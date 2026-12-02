// Year-in-review numbers for the Wrapped card, computed from one calendar year (UTC) of games
// with the same fun-stat services the dashboard uses.

import type { ChessGame } from '../../Types/index';
import { AdoptedService, type AdoptionRelationship } from './FunStats/AdoptedService';
import { BestWinService } from './FunStats/BestWinService';
import { DedicationService } from './FunStats/DedicationService';
import { NemesisService } from './FunStats/NemesisService';
import { RivalService } from './FunStats/RivalService';
import { VictimService } from './FunStats/VictimService';
import { WinStreakService } from './FunStats/WinStreakService';

export const MIN_WRAPPED_GAMES = 10;

export interface HeadToHead {
  opponent: string;
  games: number;
  wins: number;
  losses: number;
  draws: number;
}

export interface WrappedStats {
  year: number;
  totalGames: number;
  wins: number;
  losses: number;
  draws: number;
  winRate: number;
  topTimeClass: string;
  topTimeClassGames: number;
  ratingStart: number;
  ratingEnd: number;
  ratingPeak: number;
  /** Last rating of each day played in the top time class, oldest first. */
  ratingSeries: { date: string; rating: number }[];
  /** Games per month, January first. */
  gamesByMonth: number[];
  bestWin: ReturnType<typeof BestWinService.findBestWin>;
  nemesis: HeadToHead | null;
  victim: HeadToHead | null;
  rival: HeadToHead | null;
  longestWinStreak: number;
  busiestDay: { date: string; games: number } | null;
  playingDays: number;
  topChild: AdoptionRelationship | null;
}

function headToHead(games: ChessGame[], opponent: string | null): HeadToHead | null {
  if (!opponent) return null;
  const record = { opponent, games: 0, wins: 0, losses: 0, draws: 0 };
  for (const g of games) {
    if (g.opponent !== opponent) continue;
    record.games++;
    if (g.result === 'win') record.wins++;
    else if (g.result === 'loss') record.losses++;
    else record.draws++;
  }
  return record;
}

export class WrappedService {
  /** Defaults to the current year, or last year during January when there is little to show yet. */
  static defaultYear(now = new Date()): number {
    const year = now.getUTCFullYear();
    return now.getUTCMonth() === 0 ? year - 1 : year;
  }

  static gamesInYear(games: ChessGame[], year: number): ChessGame[] {
    const prefix = `${year}-`;
    return games.filter((g) => g.date.startsWith(prefix));
  }

  /** Null when the year has too few games to say anything. */
  static compute(allGames: ChessGame[], year: number): WrappedStats | null {
    const games = this.gamesInYear(allGames, year);
    if (games.length < MIN_WRAPPED_GAMES) return null;

    const wins = games.filter((g) => g.result === 'win').length;
    const losses = games.filter((g) => g.result === 'loss').length;

    const perClass = new Map<string, ChessGame[]>();
    for (const g of games) {
      const list = perClass.get(g.time_class) ?? [];
      list.push(g);
      perClass.set(g.time_class, list);
    }
    const [topTimeClass, topGames] = [...perClass.entries()].sort((a, b) => b[1].length - a[1].length)[0];

    const nemesis = NemesisService.calculate(games);
    const victim = VictimService.calculate(games);
    const rival = RivalService.calculate(games);
    const dedication = DedicationService.calculate(games);

    const lastRatingByDay = new Map<string, number>();
    for (const g of topGames) lastRatingByDay.set(g.date.slice(0, 10), g.userRating);
    const gamesByMonth = new Array<number>(12).fill(0);
    for (const g of games) gamesByMonth[Number(g.date.slice(5, 7)) - 1]++;

    return {
      year,
      totalGames: games.length,
      wins,
      losses,
      draws: games.length - wins - losses,
      winRate: Math.round((wins / games.length) * 100),
      topTimeClass,
      topTimeClassGames: topGames.length,
      ratingStart: topGames[0].userRating,
      ratingEnd: topGames[topGames.length - 1].userRating,
      ratingPeak: topGames.reduce((peak, g) => Math.max(peak, g.userRating), 0),
      ratingSeries: [...lastRatingByDay].map(([date, rating]) => ({ date, rating })),
      gamesByMonth,
      bestWin: BestWinService.findBestWin(games),
      nemesis: headToHead(games, nemesis.nemesisOpponent),
      victim: headToHead(games, victim.victimOpponent),
      rival: headToHead(games, rival.rival),
      longestWinStreak: WinStreakService.calculate(games).longestWinStreak,
      busiestDay: dedication.dateOfMaxGames ? { date: dedication.dateOfMaxGames, games: dedication.maxGamesInOneDay } : null,
      playingDays: dedication.totalPlayingDays,
      topChild: AdoptedService.getPrimaryChild(AdoptedService.calculate(games)),
    };
  }
}
