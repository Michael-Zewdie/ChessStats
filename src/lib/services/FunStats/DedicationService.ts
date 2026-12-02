import type { ChessGame } from '../../../Types/index';

export interface DedicationStats {
  maxGamesInOneDay: number;
  dateOfMaxGames: string | null;
  totalPlayingDays: number;
}

export class DedicationService {
  static calculate(games: ChessGame[]): DedicationStats {
    if (!games?.length) {
      return { maxGamesInOneDay: 0, dateOfMaxGames: null, totalPlayingDays: 0 };
    }
    
    const gamesByDate = new Map<string, number>();
    
    // Calendar days in the viewer's time zone, so an evening session isn't split at midnight UTC.
    for (const game of games) {
      const day = DedicationService.localDay(game.date);
      gamesByDate.set(day, (gamesByDate.get(day) ?? 0) + 1);
    }
    
    const [dateOfMaxGames, maxGamesInOneDay] = Array.from(gamesByDate.entries())
      .reduce(([maxDate, maxCount], [date, count]) => 
        count > maxCount ? [date, count] : [maxDate, maxCount]
      , [null as string | null, 0]);
    
    return {
      maxGamesInOneDay,
      dateOfMaxGames,
      totalPlayingDays: gamesByDate.size
    };
  }
  
  /** YYYY-MM-DD of an ISO timestamp in the viewer's time zone. */
  static localDay(iso: string): string {
    const d = new Date(iso);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  /** Formats a YYYY-MM-DD day as that same calendar day (parsing it as UTC would show the day before in the Americas). */
  static formatDate(day: string): string {
    const [y, m, d] = day.split('-').map(Number);
    const date = new Date(y, m - 1, d);
    return date.toLocaleDateString('en-US', { 
      year: 'numeric', 
      month: 'short', 
      day: 'numeric' 
    });
  }
}