import type { ChessGame, ChessComGameRaw } from '../../Types/index';
import { CHESS_COM_API, fetchWithRetry, getJson, mapWithConcurrency } from '../api/chessComApi';
import { isArchiveFinal, readCachedMonths, writeCachedMonths, type CachedMonths } from '../cache/archiveCache';
import { openingName, readPgnFeatures } from '../utils/pgnFeatures';

const MAX_PARALLEL_MONTH_REQUESTS = 8;

/** The same object without its undefined fields, so cached games stay small. */
function optional<T extends object>(fields: T): Partial<T> {
  return Object.fromEntries(Object.entries(fields).filter(([, v]) => v !== undefined)) as Partial<T>;
}
const RESULT_TTL_MS = 5 * 60 * 1000;

/** Download progress for one player, broadcast on GameService.progress as a "progress" CustomEvent. */
export interface LoadProgress {
  username: string;
  /** Months listed by Chess.com. */
  total: number;
  /** Months available so far (cached + downloaded). */
  done: number;
  /** Months served from the browser cache. */
  cached: number;
  finished: boolean;
}

interface LoadResult {
  games: ChessGame[];
  /** False when some archive could not be downloaded, so the result shouldn't be reused. */
  complete: boolean;
  /** Chess.com has no player by this name. */
  notFound?: boolean;
  /** Chess.com didn't answer the archive list request. */
  unreachable?: boolean;
}

export class GameService {
  private static readonly BASE_URL = `${CHESS_COM_API}/player`;
  private static readonly results = new Map<string, { expires: number; promise: Promise<ChessGame[]> }>();
  /** Listen for "progress" events (detail: LoadProgress) to show download progress. */
  static readonly progress = new EventTarget();

  private static emit(detail: LoadProgress) {
    this.progress.dispatchEvent(new CustomEvent<LoadProgress>("progress", { detail }));
  }

  static async fetchGameArchives(username: string): Promise<string[]> {
    try {
      const res = await getJson(`${this.BASE_URL}/${this.normalize(username)}/games/archives`);
      if (res.status === 404) {
        throw new Error('USER_NOT_FOUND');
      }
      if (!res.ok) {
        throw new Error('UNREACHABLE');
      }
      return (res.data as { archives?: string[] }).archives ?? [];
    } catch (error) {
      if (error instanceof Error && error.message === 'USER_NOT_FOUND') {
        throw error;
      }
      // Outage, rate limit or network trouble: say so rather than pretend the player has no games.
      throw new Error('UNREACHABLE');
    }
  }

  static async fetchMonthlyGames(archiveUrl: string): Promise<ChessComGameRaw[] | null> {
    try {
      const res = await fetchWithRetry(archiveUrl);
      if (!res.ok) return null;
      const data = (await res.json()) as { games: ChessComGameRaw[] };
      return data.games || [];
    } catch {
      return null;
    }
  }

  /** Usernames are case-insensitive on Chess.com; mixed case costs a redirect and splits caches. */
  static normalize(username: string): string {
    return username.trim().toLowerCase();
  }

  /** Converts one archive's raw games into the user's perspective, dropping variants and unusable games. */
  static toChessGames(rawGames: ChessComGameRaw[], userLc: string, now: number): ChessGame[] {
    const games: ChessGame[] = [];
    for (const game of rawGames) {
      if ((game.rules ?? 'chess') !== 'chess') continue;
      // Aborted games ended before both players moved; Chess.com doesn't count them either.
      if (game.white?.result === 'aborted' || game.black?.result === 'aborted') continue;

      const youAreWhite = game.white?.username?.toLowerCase() === userLc;
      const userColor = youAreWhite ? 'white' : 'black';
      const user = youAreWhite ? game.white : game.black;
      const opponent = youAreWhite ? game.black : game.white;

      if (!user || !opponent || !user.rating || !opponent.rating || !game.end_time) continue;

      const endTimeMs = game.end_time * 1000;
      if (Number.isNaN(endTimeMs) || endTimeMs <= 0 || endTimeMs > now) continue;

      const userResult = userColor === 'white' ? game.white.result : game.black.result;
      const oppResult = userColor === 'white' ? game.black.result : game.white.result;
      const result: 'win' | 'loss' | 'draw' = userResult === 'win' ? 'win' : (oppResult === 'win' ? 'loss' : 'draw');

      games.push({
        opponent: opponent.username,
        result,
        userRating: user.rating,
        opponentRating: opponent.rating,
        date: new Date(endTimeMs).toISOString(),
        time_class: game.time_class,
        gameUrl: game.url,
        endReason: result === 'win' ? oppResult : userResult,
        color: userColor,
        ...optional({ opening: openingName(game.eco) }),
        ...optional({ ...readPgnFeatures(game.pgn, youAreWhite), ...(game.time_class === 'daily' ? { clock: undefined } : {}) }),
      });
    }
    return games;
  }

  /**
   * All of the user's standard-chess games, oldest first. Rejects with USER_NOT_FOUND when Chess.com
   * has no such player and UNREACHABLE when it doesn't answer; months that fail to download are left
   * out. Concurrent and repeated calls share one download.
   */
  static fetchChessGames(username: string): Promise<ChessGame[]> {
    const key = this.normalize(username);
    const hit = this.results.get(key);
    if (hit && hit.expires > Date.now()) return hit.promise;

    const load = this.loadChessGames(key);
    const promise = load.then((r) => {
      if (r.notFound) throw new Error('USER_NOT_FOUND');
      if (r.unreachable) throw new Error('UNREACHABLE');
      return r.games;
    });
    const entry = { expires: Infinity, promise };
    this.results.set(key, entry);
    load.then((r) => {
      if (r.complete) entry.expires = Date.now() + RESULT_TTL_MS;
      else if (this.results.get(key) === entry) this.results.delete(key);
    });
    return promise;
  }

  private static async loadChessGames(username: string): Promise<LoadResult> {
    const userLc = username.toLowerCase();
    const now = Date.now();

    try {
      const [archives, cached] = await Promise.all([
        this.fetchGameArchives(username),
        readCachedMonths(userLc, now),
      ]);

      const isCached = (url: string) => !!cached[url] && isArchiveFinal(url, now);
      const toDownload = archives.filter((url) => !isCached(url));
      const cachedCount = archives.length - toDownload.length;
      let done = cachedCount;
      this.emit({ username: userLc, total: archives.length, done, cached: cachedCount, finished: false });

      let complete = archives.length > 0;
      const downloaded = new Map<string, ChessGame[]>();
      await mapWithConcurrency(toDownload, MAX_PARALLEL_MONTH_REQUESTS, async (url) => {
        const raw = await this.fetchMonthlyGames(url);
        if (raw) downloaded.set(url, this.toChessGames(raw, userLc, now));
        else complete = false;
        this.emit({ username: userLc, total: archives.length, done: ++done, cached: cachedCount, finished: false });
      });
      this.emit({ username: userLc, total: archives.length, done, cached: cachedCount, finished: true });

      // Remember every finished month we now hold, and drop months no longer listed.
      const toCache: CachedMonths = {};
      let cacheChanged = false;
      for (const url of archives) {
        if (isCached(url)) {
          toCache[url] = cached[url];
        } else if (downloaded.has(url) && isArchiveFinal(url, now)) {
          toCache[url] = { fetchedAt: now, games: downloaded.get(url)! };
          cacheChanged = true;
        }
      }
      if (cacheChanged || Object.keys(toCache).length !== Object.keys(cached).length) {
        void writeCachedMonths(userLc, toCache, now);
      }

      // Same order as before: archive order, then a stable sort by date.
      const chessGames = archives
        .flatMap((url) => (isCached(url) ? cached[url].games : downloaded.get(url) ?? []))
        .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

      return { games: chessGames, complete };
    } catch (error) {
      const notFound = error instanceof Error && error.message === 'USER_NOT_FOUND';
      return { games: [], complete: false, notFound, unreachable: !notFound };
    }
  }
}
