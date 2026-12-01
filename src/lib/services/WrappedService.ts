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
  bestWin: ReturnType<typeof BestWinService.findBestWin>;
  nemesis: { opponent: string; losses: number } | null;
  victim: { opponent: string; wins: number } | null;
  rival: { opponent: string; games: number } | null;
  longestWinStreak: number;
  busiestDay: { date: string; games: number } | null;
  playingDays: number;
  topChild: AdoptionRelationship | null;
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
      bestWin: BestWinService.findBestWin(games),
      nemesis: nemesis.nemesisOpponent ? { opponent: nemesis.nemesisOpponent, losses: nemesis.lossesToNemesis } : null,
      victim: victim.victimOpponent ? { opponent: victim.victimOpponent, wins: victim.winsAgainstVictim } : null,
      rival: rival.rival ? { opponent: rival.rival, games: rival.totalGamesWithRival } : null,
      longestWinStreak: WinStreakService.calculate(games).longestWinStreak,
      busiestDay: dedication.dateOfMaxGames ? { date: dedication.dateOfMaxGames, games: dedication.maxGamesInOneDay } : null,
      playingDays: dedication.totalPlayingDays,
      topChild: AdoptedService.getPrimaryChild(AdoptedService.calculate(games)),
    };
  }
}
