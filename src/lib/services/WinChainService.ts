// "Win chain to a GM": you beat A, who beat B, who beat a grandmaster.
//
// Greedy beam search upwards. At each hop, the highest-rated opponents beaten by the
// current players are shortlisted, ranked by their best current rating, and the top
// few have their recent games checked for a win over a GM. Months are read newest
// first and reading stops as soon as a GM win turns up, which keeps downloads small.
//
// Measured on real accounts (439 to 2116 rated): most chains are 2-5 hops and take
// 15-60 requests, a few MB over the network (5-35 MB of JSON once decompressed) and
// roughly 10-30 seconds. That is why the search only runs when asked and its result
// is cached.

import type { ChessGame, ChessComGameRaw } from '../../Types/index';
import { CHESS_COM_API, fetchWithRetry, getJson } from '../api/chessComApi';
import { GameService } from './gameService';

const MAX_HOPS = 6;
const BEAM = 3;
const SHORTLIST = 6;
const CANDIDATE_MONTHS = 2;
const ENOUGH_WINS = 40;
const CACHE_PREFIX = 'chessstats:winchain:v1:';
const CACHE_TTL_MS = 30 * 24 * 60 * 60 * 1000;

export interface ChainLink {
  winner: string;
  loser: string;
  winnerRating: number;
  loserRating: number;
  timeClass: string;
  date: string;
  gameUrl?: string;
}

export interface WinChain {
  /** links[0].winner is the searched player; when reachedGM, the last loser is a GM. */
  links: ChainLink[];
  reachedGM: boolean;
  /** The searched player is a GM themselves. */
  isGM: boolean;
  searchedAt: number;
}

export interface WinChainProgress {
  hop: number;
  checking: string;
  furthest: ChainLink[];
}

interface SearchNode {
  username: string;
  path: ChainLink[];
}

interface SearchOptions {
  onProgress?: (progress: WinChainProgress) => void;
  signal?: AbortSignal;
  /** Continue from the end of an earlier partial chain instead of starting over. */
  continueFrom?: WinChain;
}

function throwIfAborted(signal?: AbortSignal) {
  if (signal?.aborted) throw new DOMException('Search cancelled', 'AbortError');
}

async function loadGMs(): Promise<Set<string>> {
  const res = await getJson(`${CHESS_COM_API}/titled/GM`);
  if (!res.ok) throw new Error(`Could not load the GM list (${res.status})`);
  return new Set((res.data as { players: string[] }).players.map((p) => p.toLowerCase()));
}

function winsAsLinks(username: string, games: ChessGame[]): ChainLink[] {
  return games
    .filter((g) => g.result === 'win')
    .map((g) => ({
      winner: username,
      loser: g.opponent,
      winnerRating: g.userRating,
      loserRating: g.opponentRating,
      timeClass: g.time_class,
      date: g.date,
      gameUrl: g.gameUrl,
    }));
}

function bestGMWin(wins: ChainLink[], gms: Set<string>): ChainLink | undefined {
  return wins
    .filter((w) => gms.has(w.loser.toLowerCase()))
    .sort((a, b) => b.loserRating - a.loserRating)[0];
}

/** Wins from a player's most recent months, stopping early once a GM win (or plenty of wins) is found. */
async function recentWins(username: string, gms: Set<string>, signal?: AbortSignal): Promise<ChainLink[]> {
  const archives = await getJson(`${CHESS_COM_API}/player/${GameService.normalize(username)}/games/archives`);
  if (!archives.ok) return [];
  const urls = ((archives.data as { archives?: string[] }).archives ?? []).slice(-CANDIDATE_MONTHS).reverse();

  const wins: ChainLink[] = [];
  const now = Date.now();
  for (const url of urls) {
    if (bestGMWin(wins, gms) || wins.length >= ENOUGH_WINS) break;
    throwIfAborted(signal);
    const res = await fetchWithRetry(url, signal);
    if (!res.ok) continue;
    const { games = [] } = (await res.json()) as { games?: ChessComGameRaw[] };
    wins.push(...winsAsLinks(username, GameService.toChessGames(games, username.toLowerCase(), now)));
  }
  return wins;
}

async function bestCurrentRating(username: string): Promise<number> {
  try {
    const res = await getJson(`${CHESS_COM_API}/player/${GameService.normalize(username)}/stats`);
    if (!res.ok) return 0;
    const stats = res.data as Record<string, { last?: { rating?: number } } | undefined>;
    return Math.max(0, ...['chess_bullet', 'chess_blitz', 'chess_rapid'].map((k) => stats[k]?.last?.rating ?? 0));
  } catch {
    return 0;
  }
}

export class WinChainService {
  static async find(username: string, userGames: ChessGame[], options: SearchOptions = {}): Promise<WinChain> {
    const { onProgress, signal, continueFrom } = options;
    const gms = await loadGMs();
    const result = (links: ChainLink[], reachedGM: boolean, isGM = false): WinChain =>
      ({ links, reachedGM, isGM, searchedAt: Date.now() });

    if (gms.has(username.toLowerCase())) return result([], true, true);

    const visited = new Set([username.toLowerCase()]);
    let frontier: SearchNode[];
    if (continueFrom?.links.length) {
      continueFrom.links.forEach((l) => visited.add(l.loser.toLowerCase()));
      frontier = [{ username: continueFrom.links.at(-1)!.loser, path: continueFrom.links }];
    } else {
      frontier = [{ username, path: [] }];
    }
    let furthest: ChainLink[] = continueFrom?.links ?? [];

    const firstHop = frontier[0].path.length + 1;
    for (let hop = firstHop; hop < firstHop + MAX_HOPS; hop++) {
      const pool: { link: ChainLink; path: ChainLink[] }[] = [];

      for (const node of frontier) {
        throwIfAborted(signal);
        onProgress?.({ hop, checking: node.username, furthest });
        const wins = node.path.length === 0 && node.username === username
          ? winsAsLinks(username, userGames)
          : await recentWins(node.username, gms, signal);

        const gmWin = bestGMWin(wins, gms);
        if (gmWin) return result([...node.path, gmWin], true);
        wins.forEach((link) => pool.push({ link, path: node.path }));
      }

      // Shortlist the highest-rated players beaten, then rank them by their best current rating.
      pool.sort((a, b) => b.link.loserRating - a.link.loserRating);
      const shortlist: typeof pool = [];
      for (const entry of pool) {
        const key = entry.link.loser.toLowerCase();
        if (visited.has(key)) continue;
        visited.add(key);
        shortlist.push(entry);
        if (shortlist.length === SHORTLIST) break;
      }
      if (!shortlist.length) break;

      throwIfAborted(signal);
      const ratings = await Promise.all(shortlist.map((e) => bestCurrentRating(e.link.loser)));
      const next = shortlist
        .map((entry, i) => ({ entry, rating: ratings[i] || entry.link.loserRating }))
        .sort((a, b) => b.rating - a.rating)
        .slice(0, BEAM);

      frontier = next.map(({ entry }) => ({ username: entry.link.loser, path: [...entry.path, entry.link] }));
      furthest = frontier[0].path;
    }

    return result(furthest, false);
  }

  static readCached(username: string): WinChain | null {
    try {
      const raw = localStorage.getItem(CACHE_PREFIX + username.toLowerCase());
      if (!raw) return null;
      const chain = JSON.parse(raw) as WinChain;
      return Date.now() - chain.searchedAt < CACHE_TTL_MS ? chain : null;
    } catch {
      return null;
    }
  }

  static writeCached(username: string, chain: WinChain): void {
    try {
      localStorage.setItem(CACHE_PREFIX + username.toLowerCase(), JSON.stringify(chain));
    } catch {
      // Storage full or disabled; the chain just isn't remembered.
    }
  }
}
