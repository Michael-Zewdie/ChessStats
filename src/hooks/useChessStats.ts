import { ChessDataService } from "../lib/data/chessDataService";
import { useAsyncResource } from "./useAsyncResource";

const loadStats = (username: string) => ChessDataService.fetchUserStats(username);

export function useChessStats(username: string | undefined) {
  const { value, error, loading } = useAsyncResource(username, loadStats);

  return {
    stats: value ?? null,
    loading,
    error: error ? "Failed to fetch user stats." : null,
  };
}
