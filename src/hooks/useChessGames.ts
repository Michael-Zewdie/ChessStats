import { ChessDataService } from "../lib/data/chessDataService";
import type { ChessGame } from "../Types/index";
import { useAsyncResource } from "./useAsyncResource";

const NO_GAMES: ChessGame[] = [];
const loadGames = (username: string) => ChessDataService.fetchChessGames(username);
const isUserNotFound = (err: unknown) => err instanceof Error && err.message === 'USER_NOT_FOUND';

export function useChessGames(username: string | undefined) {
  const { value, error, loading } = useAsyncResource(username, loadGames);

  return {
    games: value ?? NO_GAMES,
    loading,
    error: error && !isUserNotFound(error) ? "Failed to fetch chess games." : null,
    userNotFound: isUserNotFound(error),
  };
}
