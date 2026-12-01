import type { GameData } from '../../Components/MonthlyStats/RatingProgressionChart/RatingProgressionChart';
import type { ChessGame } from '../../Types/index';

export class monthlyStatsService {
  /** Rating points per time class. Expects games sorted oldest first, as GameService returns them. */
  static toChartData(games: ChessGame[]): Record<string, GameData[]> {
    const chartData: Record<string, GameData[]> = {};

    for (const game of games) {
      (chartData[game.time_class] ??= []).push({
        date: game.date.split('T')[0],
        rating: game.userRating,
        time_class: game.time_class
      });
    }

    return chartData;
  }

  static getTimeClassStats(games: ChessGame[]) {
    const stats: Record<string, { firstGameDate: string; totalGames: number }> = {};
    
    games.forEach(game => {
      if (!stats[game.time_class]) {
        stats[game.time_class] = {
          firstGameDate: game.date,
          totalGames: 0
        };
      }
      
      stats[game.time_class].totalGames++;
      
      if (game.date < stats[game.time_class].firstGameDate) {
        stats[game.time_class].firstGameDate = game.date;
      }
    });
    
    return stats;
  }
}