import type { ChessGame } from '../../../Types/index';

type BestWin = {
  opponent: string;
  /** Opponent's rating minus yours at the time; negative when you were the higher rated. */
  ratingDiff: number;
  userRating: number;
  opponentRating: number;
  timeClass: string;
  gameUrl?: string;
}

export class BestWinService {
  /**
   * The strongest opponent you've beaten: your win against the highest-rated player, in any time
   * control. Wins where the opponent abandoned (left without playing on) don't count.
   *
   * This used to be the biggest rating gap, but a new account's first games in each time control are
   * played at a placeholder rating (often a few hundred), so that picked early wins against weak players.
   */
  static findBestWin(games: ChessGame[]): BestWin | null {
    if (!games?.length) return null;

    let best: ChessGame | null = null;
    for (const game of games) {
      if (game.result !== 'win' || !game.opponentRating || game.endReason === 'abandoned') continue;
      if (!best || game.opponentRating > best.opponentRating) best = game;
    }
    if (!best) return null;

    return {
      opponent: best.opponent,
      ratingDiff: best.opponentRating - best.userRating,
      userRating: best.userRating,
      opponentRating: best.opponentRating,
      timeClass: best.time_class,
      gameUrl: best.gameUrl
    };
  }
}
