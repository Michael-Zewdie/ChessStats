import type { ChessGame } from '../../../Types/index';

export interface WorstLossStats {
  worstLossScore: number;
  totalLosses: number;
}

export class WorstLossService {
  static calculate(games: ChessGame[]): WorstLossStats {
    if (!games?.length) {
      return { worstLossScore: 0, totalLosses: 0 };
    }
    
    const losses = games.filter(game => game.result === 'loss');
    const totalLosses = losses.length;
    
    const worstLoss = this.findWorstLoss(games);
    const worstLossScore = worstLoss ? worstLoss.ratingDiff : 0;
    
    return {
      worstLossScore,
      totalLosses
    };
  }

  /** Games played while a time control's rating is still settling, starting from Chess.com's placeholder. */
  static readonly SETTLING_GAMES = 20;

  /**
   * The loss with the biggest rating gap in your favor. Skips each time control's first
   * SETTLING_GAMES games (your rating there was a placeholder, not your strength) and games
   * you abandoned. Falls back to every loss if that leaves none.
   */
  static findWorstLoss(games: ChessGame[]): {
    opponent: string; 
    ratingDiff: number; 
    userRating: number; 
    opponentRating: number; 
    timeClass: string;
    gameUrl?: string;
  } | null {
    if (!games?.length) return null;

    const seen: Record<string, number> = {};
    const settled = new Set<ChessGame>();
    for (const game of [...games].sort((a, b) => a.date.localeCompare(b.date))) {
      seen[game.time_class] = (seen[game.time_class] ?? 0) + 1;
      if (seen[game.time_class] > this.SETTLING_GAMES) settled.add(game);
    }

    const isLoss = (game: ChessGame) => game.result === 'loss' && !!game.opponentRating && !!game.userRating;
    const preferred = games.filter((g) => isLoss(g) && settled.has(g) && g.endReason !== 'abandoned');
    const losses = preferred.length ? preferred : games.filter(isLoss);
    
    if (!losses.length) return null;
    
    const worstLoss = losses.reduce((worst, current) => {
      const currentDiff = current.userRating - current.opponentRating;
      const worstDiff = worst.userRating - worst.opponentRating;
      return currentDiff > worstDiff ? current : worst;
    });

    return {
      opponent: worstLoss.opponent,
      ratingDiff: worstLoss.userRating - worstLoss.opponentRating,
      userRating: worstLoss.userRating,
      opponentRating: worstLoss.opponentRating,
      timeClass: worstLoss.time_class,
      gameUrl: worstLoss.gameUrl
    };
  }
}