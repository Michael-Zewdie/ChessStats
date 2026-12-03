import type { ChessProfile, rawChessProfile, ChessProfileStats } from '../../Types/index';

type ModeStats = NonNullable<ChessProfileStats['chess_blitz']>;

// Returns a copy rather than mutating: API responses are shared between callers.
export function normalizeBestRating(control: ModeStats | undefined): ModeStats | undefined {
  if (!control) return control;
  if (!control.best || control.best.rating === 100 || control.best.rating < control.last.rating) {
    return { ...control, best: { ...control.last } };
  }
  return control;
}

export function toChessProfileStats(raw: ChessProfileStats): ChessProfileStats {
  return {
    chess_daily: normalizeBestRating(raw.chess_daily),
    chess_rapid: normalizeBestRating(raw.chess_rapid),
    chess_bullet: normalizeBestRating(raw.chess_bullet),
    chess_blitz: normalizeBestRating(raw.chess_blitz),
    tactics: raw.tactics,
    puzzle_rush: raw.puzzle_rush,
  };
}

export function toChessProfile(raw: rawChessProfile): ChessProfile {
  return {
    avatar: raw.avatar ?? "",
    player_id: raw.player_id ?? 0,
    name: raw.name ?? "",
    username: raw.username ?? "",
    followers: raw.followers ?? 0,
    country: raw.country ?? "",
    status: raw.status ?? "basic",
    streaming_platforms: Array.isArray(raw.streaming_platforms) ? raw.streaming_platforms : [],
    ...(raw.title ? { title: raw.title } : {}),
  };
}