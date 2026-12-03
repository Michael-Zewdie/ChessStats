// Everything the HUD dashboard shows, computed once from the player's games and Chess.com stats.
// Fun stats come from the same services as the classic dashboard, so the numbers always agree.

import type { ChessGame, ChessProfileStats } from '../../Types/index';
import { MINIMUM_GAME_COUNTS } from '../config/gameThresholds';
import { BestWinService } from './FunStats/BestWinService';
import { WorstLossService } from './FunStats/WorstLossService';
import { WinStreakService } from './FunStats/WinStreakService';
import { LosingStreakService } from './FunStats/LosingStreakService';
import { DedicationService } from './FunStats/DedicationService';
import { RivalService } from './FunStats/RivalService';
import { NemesisService } from './FunStats/NemesisService';
import { VictimService } from './FunStats/VictimService';
import { AdoptedService } from './FunStats/AdoptedService';

export type TimeClass = 'rapid' | 'blitz' | 'bullet' | 'daily';
const ORDER: TimeClass[] = ['rapid', 'blitz', 'bullet', 'daily'];

export interface ClassReadout {
  key: TimeClass;
  games: number;
  wins: number;
  losses: number;
  draws: number;
  winRate: number;
  current: number;
  best: number;
  /** Last rating of each UTC day played, oldest first (t = ms at UTC midnight). */
  series: { t: number; rating: number }[];
}

export type OpponentTag = 'nemesis' | 'victim' | 'rival';

export interface OpponentContact {
  name: string;
  games: number;
  wins: number;
  losses: number;
  draws: number;
  /** Your score against them, 0..1 (draws count half). */
  score: number;
  lastPlayed: string;
  tags: OpponentTag[];
}

export interface HudModel {
  classes: ClassReadout[];
  totals: { games: number; wins: number; losses: number; draws: number; winRate: number; firstGame: string; lastGame: string; playingDays: number };
  opponents: OpponentContact[];
  bestWin: ReturnType<typeof BestWinService.findBestWin>;
  worstLoss: ReturnType<typeof WorstLossService.findWorstLoss>;
  winStreak: number;
  lossStreak: number;
  busiestDay: { day: string; games: number } | null;
  child: { opponent: string; streak: number; timeClass: string } | null;
  parent: { opponent: string; streak: number; timeClass: string } | null;
}

const statKey = (tc: TimeClass) => `chess_${tc}` as const;

export class HudService {
  static readonly RADAR_CONTACTS = 10;

  static build(games: ChessGame[], stats: ChessProfileStats | null): HudModel {
    const byClass = new Map<TimeClass, ChessGame[]>();
    for (const g of games) {
      const tc = g.time_class as TimeClass;
      if (!ORDER.includes(tc)) continue;
      const list = byClass.get(tc) ?? [];
      list.push(g);
      byClass.set(tc, list);
    }

    const classes: ClassReadout[] = ORDER
      .filter((tc) => (byClass.get(tc)?.length ?? 0) >= MINIMUM_GAME_COUNTS[tc.toUpperCase() as keyof typeof MINIMUM_GAME_COUNTS])
      .map((tc) => {
        const list = byClass.get(tc)!;
        const wins = list.filter((g) => g.result === 'win').length;
        const losses = list.filter((g) => g.result === 'loss').length;
        const lastByDay = new Map<string, number>();
        for (const g of list) lastByDay.set(g.date.slice(0, 10), g.userRating);
        const series = [...lastByDay].map(([day, rating]) => ({ t: Date.parse(`${day}T00:00:00Z`), rating }));
        const fromGames = { current: list[list.length - 1].userRating, best: Math.max(...series.map((p) => p.rating)) };
        const official = stats?.[statKey(tc)];
        return {
          key: tc,
          games: list.length,
          wins,
          losses,
          draws: list.length - wins - losses,
          winRate: Math.round((wins / list.length) * 100),
          current: official?.last?.rating ?? fromGames.current,
          best: Math.max(official?.best?.rating ?? 0, fromGames.best),
          series,
        };
      });

    const wins = games.filter((g) => g.result === 'win').length;
    const losses = games.filter((g) => g.result === 'loss').length;
    const dedication = DedicationService.calculate(games);
    const adopted = AdoptedService.calculate(games);
    const child = AdoptedService.getPrimaryChild(adopted);
    const parent = AdoptedService.getPrimaryParent(adopted);

    return {
      classes,
      totals: {
        games: games.length,
        wins,
        losses,
        draws: games.length - wins - losses,
        winRate: games.length ? Math.round((wins / games.length) * 100) : 0,
        firstGame: games[0]?.date ?? '',
        lastGame: games[games.length - 1]?.date ?? '',
        playingDays: dedication.totalPlayingDays,
      },
      opponents: this.contacts(games),
      bestWin: BestWinService.findBestWin(games),
      worstLoss: WorstLossService.findWorstLoss(games),
      winStreak: WinStreakService.calculate(games).longestWinStreak,
      lossStreak: LosingStreakService.calculate(games).worstLosingStreak,
      busiestDay: dedication.dateOfMaxGames ? { day: dedication.dateOfMaxGames, games: dedication.maxGamesInOneDay } : null,
      child: child ? { opponent: child.opponent, streak: child.streakLength, timeClass: child.timeClass } : null,
      parent: parent ? { opponent: parent.opponent, streak: parent.streakLength, timeClass: parent.timeClass } : null,
    };
  }

  /** Your most-played opponents, plus your nemesis and victim if they aren't among them. */
  static contacts(games: ChessGame[]): OpponentContact[] {
    const map = new Map<string, OpponentContact>();
    for (const g of games) {
      const c = map.get(g.opponent) ?? { name: g.opponent, games: 0, wins: 0, losses: 0, draws: 0, score: 0, lastPlayed: g.date, tags: [] };
      c.games++;
      if (g.result === 'win') c.wins++;
      else if (g.result === 'loss') c.losses++;
      else c.draws++;
      if (g.date > c.lastPlayed) c.lastPlayed = g.date;
      map.set(g.opponent, c);
    }
    for (const c of map.values()) c.score = (c.wins + c.draws / 2) / c.games;

    const tags: [string | null, OpponentTag][] = [
      [NemesisService.calculate(games).nemesisOpponent, 'nemesis'],
      [VictimService.calculate(games).victimOpponent, 'victim'],
      [RivalService.calculate(games).rival, 'rival'],
    ];
    for (const [name, tag] of tags) if (name) map.get(name)?.tags.push(tag);

    const top = [...map.values()].sort((a, b) => b.games - a.games).slice(0, this.RADAR_CONTACTS);
    for (const c of map.values()) if (c.tags.length && !top.includes(c)) top.push(c);
    return top;
  }

  /** Stable pseudo-random angle (radians) for placing an opponent on the radar. */
  static bearing(name: string): number {
    let h = 2166136261;
    for (let i = 0; i < name.length; i++) h = Math.imul(h ^ name.charCodeAt(i), 16777619);
    // Final avalanche (murmur3 fmix32) so similar names like "opp_1" and "opp_2" don't cluster.
    h ^= h >>> 16;
    h = Math.imul(h, 0x85ebca6b);
    h ^= h >>> 13;
    h = Math.imul(h, 0xc2b2ae35);
    h ^= h >>> 16;
    return ((h >>> 0) / 4294967296) * Math.PI * 2;
  }
}
