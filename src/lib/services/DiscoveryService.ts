// Curious stats from a player's games: things Chess.com doesn't show you. Each one is null when there
// isn't enough data for it to mean something, and the thresholds are deliberately conservative.
// Games are expected oldest first (as GameService returns them). Hours and days use the viewer's
// time zone, like the Dedication stat.

import type { ChessGame } from '../../Types/index';
import { openingFamily } from '../utils/pgnFeatures';
import { WorstLossService } from './FunStats/WorstLossService';

export interface Split { games: number; wins: number; draws: number; losses: number; winRate: number }
export interface OpeningStat extends Split { name: string }
export interface GameRef { opponent: string; gameUrl?: string; date: string }

export interface Discoveries {
  /** How you do with each color. */
  colors: { white: Split; black: Split } | null;
  /** Your usual first move with White, and with Black. share is 0..100. */
  firstMove: { white: { move: string; share: number } | null; black: { move: string; share: number } | null } | null;
  /** Most played opening family, and your best and worst by win rate. */
  openings: { top: OpeningStat; best: OpeningStat; worst: OpeningStat } | null;
  /** How your wins and losses finish: checkmate, resignation, time or abandonment. Counts. */
  endings: { wins: Endings; losses: Endings } | null;
  /** Your quickest win by checkmate, in moves. */
  fastestMate: (GameRef & { moves: number }) | null;
  /** Your longest game, in moves. */
  longestGame: (GameRef & { moves: number; result: ChessGame['result'] }) | null;
  /** The win with the least time left on your clock (live games), and how many wins had under 10s left. */
  clutch: (GameRef & { seconds: number; underTen: number }) | null;
  /** Win rate in the game straight after a loss vs straight after a win (same sitting). */
  tilt: { afterLoss: number; afterWin: number; lossSamples: number; winSamples: number } | null;
  /** Win rate by hour of day. */
  hours: { byHour: { hour: number; games: number; winRate: number }[]; best: { hour: number; winRate: number; games: number }; worst: { hour: number; winRate: number; games: number } } | null;
  /** Win rate in your first 3 games of a day vs your 10th game onwards. */
  fatigue: { early: number; late: number; earlyGames: number; lateGames: number } | null;
  /** Wins against players rated 200+ above you, and the biggest gap. */
  giantSlayer: { count: number; biggest: GameRef & { gap: number; opponentRating: number } } | null;
  /** Your score compared with what the ratings predicted, in percentage points per game. */
  odds: { delta: number; games: number } | null;
  /** Share of games you castled kingside, queenside or not at all (0..100). */
  castling: { kingside: number; queenside: number; none: number; games: number } | null;
  /** Pawns you promoted, and how many became something other than a queen. */
  promotions: { total: number; under: number } | null;
  /** En passant captures, and the latest game you did it in. */
  enPassant: (GameRef & { count: number }) | null;
  /** Straight rematches after losing to someone: how often you won them. */
  revenge: { tries: number; wins: number; winRate: number } | null;
}

export type Endings = { mate: number; resign: number; time: number; abandon: number };

const SESSION_GAP_MS = 30 * 60 * 1000;
const rate = (wins: number, games: number) => (games ? Math.round((wins / games) * 100) : 0);

function split(games: ChessGame[]): Split {
  let wins = 0, draws = 0, losses = 0;
  for (const g of games) {
    if (g.result === 'win') wins++;
    else if (g.result === 'loss') losses++;
    else draws++;
  }
  return { games: games.length, wins, draws, losses, winRate: rate(wins, games.length) };
}

const ref = (g: ChessGame): GameRef => ({ opponent: g.opponent, gameUrl: g.gameUrl, date: g.date });
const score = (g: ChessGame) => (g.result === 'win' ? 1 : g.result === 'draw' ? 0.5 : 0);

/** Games after each time control's first few, when the rating no longer starts from a placeholder. */
function settled(games: ChessGame[]): ChessGame[] {
  const seen: Record<string, number> = {};
  return games.filter((g) => (seen[g.time_class] = (seen[g.time_class] ?? 0) + 1) > WorstLossService.SETTLING_GAMES);
}

function mostCommon(values: string[]): { value: string; count: number } | null {
  const counts = new Map<string, number>();
  for (const v of values) counts.set(v, (counts.get(v) ?? 0) + 1);
  let best: { value: string; count: number } | null = null;
  for (const [value, count] of counts) if (!best || count > best.count) best = { value, count };
  return best;
}

export class DiscoveryService {
  static build(games: ChessGame[]): Discoveries {
    return {
      colors: this.colors(games),
      firstMove: this.firstMove(games),
      openings: this.openings(games),
      endings: this.endings(games),
      fastestMate: this.fastestMate(games),
      longestGame: this.longestGame(games),
      clutch: this.clutch(games),
      tilt: this.tilt(games),
      hours: this.hours(games),
      fatigue: this.fatigue(games),
      giantSlayer: this.giantSlayer(games),
      odds: this.odds(games),
      castling: this.castling(games),
      promotions: this.promotions(games),
      enPassant: this.enPassant(games),
      revenge: this.revenge(games),
    };
  }

  static readonly MIN_COLOR_GAMES = 20;
  static colors(games: ChessGame[]): Discoveries['colors'] {
    const white = split(games.filter((g) => g.color === 'white'));
    const black = split(games.filter((g) => g.color === 'black'));
    return white.games >= this.MIN_COLOR_GAMES && black.games >= this.MIN_COLOR_GAMES ? { white, black } : null;
  }

  static firstMove(games: ChessGame[]): Discoveries['firstMove'] {
    const side = (color: 'white' | 'black') => {
      const moves = games.filter((g) => g.color === color && g.first).map((g) => g.first!);
      const top = moves.length >= this.MIN_COLOR_GAMES ? mostCommon(moves) : null;
      return top ? { move: top.value, share: Math.round((top.count / moves.length) * 100) } : null;
    };
    const white = side('white');
    const black = side('black');
    return white || black ? { white, black } : null;
  }

  static openings(games: ChessGame[]): Discoveries['openings'] {
    const byFamily = new Map<string, ChessGame[]>();
    for (const g of games) {
      if (!g.opening) continue;
      const fam = openingFamily(g.opening);
      byFamily.set(fam, [...(byFamily.get(fam) ?? []), g]);
    }
    const all = [...byFamily].map(([name, list]) => ({ name, ...split(list) }));
    if (!all.length) return null;
    const min = Math.max(15, Math.round(games.length * 0.02));
    const eligible = all.filter((o) => o.games >= min);
    if (eligible.length < 2) return null;
    const top = [...all].sort((a, b) => b.games - a.games)[0];
    const byRate = [...eligible].sort((a, b) => b.winRate - a.winRate || b.games - a.games);
    return { top, best: byRate[0], worst: byRate[byRate.length - 1] };
  }

  static endings(games: ChessGame[]): Discoveries['endings'] {
    const tally = (list: ChessGame[]): Endings => ({
      mate: list.filter((g) => g.endReason === 'checkmated').length,
      resign: list.filter((g) => g.endReason === 'resigned').length,
      time: list.filter((g) => g.endReason === 'timeout').length,
      abandon: list.filter((g) => g.endReason === 'abandoned').length,
    });
    const wins = games.filter((g) => g.result === 'win');
    const losses = games.filter((g) => g.result === 'loss');
    return wins.length + losses.length >= 20 ? { wins: tally(wins), losses: tally(losses) } : null;
  }

  /** Games from the normal starting position (custom-position games have no `first` move recorded). */
  private static standard(g: ChessGame): boolean {
    return g.first !== undefined && !!g.moves;
  }

  static fastestMate(games: ChessGame[]): Discoveries['fastestMate'] {
    let best: ChessGame | null = null;
    for (const g of games) {
      // The quickest mate possible is Fool's Mate: Black mates on move 2.
      if (g.result !== 'win' || g.endReason !== 'checkmated' || !this.standard(g) || g.moves! < 2) continue;
      if (!best || g.moves! < best.moves!) best = g;
    }
    return best ? { ...ref(best), moves: best.moves! } : null;
  }

  static longestGame(games: ChessGame[]): Discoveries['longestGame'] {
    let best: ChessGame | null = null;
    for (const g of games) if (this.standard(g) && (!best || g.moves! > best.moves!)) best = g;
    return best ? { ...ref(best), moves: best.moves!, result: best.result } : null;
  }

  static clutch(games: ChessGame[]): Discoveries['clutch'] {
    let best: ChessGame | null = null;
    let underTen = 0;
    for (const g of games) {
      if (g.result !== 'win' || g.clock === undefined || g.time_class === 'daily') continue;
      if (g.clock < 10) underTen++;
      if (!best || g.clock < best.clock!) best = g;
    }
    return best && best.clock! < 10 ? { ...ref(best), seconds: best.clock!, underTen } : null;
  }

  static readonly MIN_TILT_SAMPLES = 50;
  static tilt(games: ChessGame[]): Discoveries['tilt'] {
    let afterLossGames = 0, afterLossWins = 0, afterWinGames = 0, afterWinWins = 0;
    for (let i = 1; i < games.length; i++) {
      const prev = games[i - 1];
      const cur = games[i];
      if (Date.parse(cur.date) - Date.parse(prev.date) > SESSION_GAP_MS) continue;
      if (prev.result === 'loss') {
        afterLossGames++;
        if (cur.result === 'win') afterLossWins++;
      } else if (prev.result === 'win') {
        afterWinGames++;
        if (cur.result === 'win') afterWinWins++;
      }
    }
    if (afterLossGames < this.MIN_TILT_SAMPLES || afterWinGames < this.MIN_TILT_SAMPLES) return null;
    return { afterLoss: rate(afterLossWins, afterLossGames), afterWin: rate(afterWinWins, afterWinGames), lossSamples: afterLossGames, winSamples: afterWinGames };
  }

  static hours(games: ChessGame[]): Discoveries['hours'] {
    const buckets = Array.from({ length: 24 }, () => ({ games: 0, wins: 0 }));
    for (const g of games) {
      const b = buckets[new Date(g.date).getHours()];
      b.games++;
      if (g.result === 'win') b.wins++;
    }
    const byHour = buckets.map((b, hour) => ({ hour, games: b.games, winRate: rate(b.wins, b.games) }));
    // An hour needs a real sample before it can be called your best or worst.
    const min = Math.max(25, Math.round(games.length * 0.03));
    const eligible = byHour.filter((h) => h.games >= min);
    if (eligible.length < 3) return null;
    const sorted = [...eligible].sort((a, b) => b.winRate - a.winRate || b.games - a.games);
    return { byHour, best: sorted[0], worst: sorted[sorted.length - 1] };
  }

  static readonly MIN_FATIGUE_SAMPLES = 30;
  static fatigue(games: ChessGame[]): Discoveries['fatigue'] {
    let day = '';
    let index = 0;
    const early = { games: 0, wins: 0 };
    const late = { games: 0, wins: 0 };
    for (const g of games) {
      const d = new Date(g.date);
      const key = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
      index = key === day ? index + 1 : 1;
      day = key;
      const bucket = index <= 3 ? early : index >= 10 ? late : null;
      if (!bucket) continue;
      bucket.games++;
      if (g.result === 'win') bucket.wins++;
    }
    if (early.games < this.MIN_FATIGUE_SAMPLES || late.games < this.MIN_FATIGUE_SAMPLES) return null;
    return { early: rate(early.wins, early.games), late: rate(late.wins, late.games), earlyGames: early.games, lateGames: late.games };
  }

  static readonly GIANT_GAP = 200;
  static giantSlayer(games: ChessGame[]): Discoveries['giantSlayer'] {
    let count = 0;
    let biggest: ChessGame | null = null;
    for (const g of settled(games)) {
      if (g.result !== 'win' || g.endReason === 'abandoned') continue;
      const gap = g.opponentRating - g.userRating;
      if (gap < this.GIANT_GAP) continue;
      count++;
      if (!biggest || gap > biggest.opponentRating - biggest.userRating) biggest = g;
    }
    return biggest ? { count, biggest: { ...ref(biggest), gap: biggest.opponentRating - biggest.userRating, opponentRating: biggest.opponentRating } } : null;
  }

  static readonly MIN_ODDS_GAMES = 100;
  static odds(games: ChessGame[]): Discoveries['odds'] {
    const list = settled(games);
    if (list.length < this.MIN_ODDS_GAMES) return null;
    let expected = 0, actual = 0;
    for (const g of list) {
      expected += 1 / (1 + Math.pow(10, (g.opponentRating - g.userRating) / 400));
      actual += score(g);
    }
    return { delta: Math.round(((actual - expected) / list.length) * 1000) / 10, games: list.length };
  }

  static castling(games: ChessGame[]): Discoveries['castling'] {
    // Only games long enough that castling was a real choice.
    const list = games.filter((g) => g.moves !== undefined && g.moves >= 15 && g.first !== undefined);
    if (list.length < 30) return null;
    const k = list.filter((g) => g.castle === 'K').length;
    const q = list.filter((g) => g.castle === 'Q').length;
    const pct = (n: number) => Math.round((n / list.length) * 100);
    return { kingside: pct(k), queenside: pct(q), none: 100 - pct(k) - pct(q), games: list.length };
  }

  static promotions(games: ChessGame[]): Discoveries['promotions'] {
    let total = 0, under = 0;
    for (const g of games) {
      total += g.promos ?? 0;
      under += g.underpromos ?? 0;
    }
    return total ? { total, under } : null;
  }

  static enPassant(games: ChessGame[]): Discoveries['enPassant'] {
    let count = 0;
    let last: ChessGame | null = null;
    for (const g of games) {
      if (!g.enPassant) continue;
      count += g.enPassant;
      last = g;
    }
    return last ? { ...ref(last), count } : null;
  }

  static readonly MIN_REVENGE = 10;
  static revenge(games: ChessGame[]): Discoveries['revenge'] {
    let tries = 0, wins = 0;
    for (let i = 1; i < games.length; i++) {
      const prev = games[i - 1];
      const cur = games[i];
      if (prev.result !== 'loss' || cur.opponent !== prev.opponent) continue;
      if (Date.parse(cur.date) - Date.parse(prev.date) > SESSION_GAP_MS) continue;
      tries++;
      if (cur.result === 'win') wins++;
    }
    return tries >= this.MIN_REVENGE ? { tries, wins, winRate: rate(wins, tries) } : null;
  }
}
