import { useEffect, useState } from "react";
import { GameService, type LoadProgress } from "../lib/services/gameService";

/** Latest game-download progress for this player, from GameService's progress events. */
export function useLoadProgress(username: string | undefined): LoadProgress | null {
  const key = username ? GameService.normalize(username) : "";
  const [progress, setProgress] = useState<LoadProgress | null>(null);

  useEffect(() => {
    if (!key) return;
    const onProgress = (e: Event) => {
      const detail = (e as CustomEvent<LoadProgress>).detail;
      if (detail.username === key) setProgress(detail);
    };
    GameService.progress.addEventListener("progress", onProgress);
    return () => GameService.progress.removeEventListener("progress", onProgress);
  }, [key]);

  return progress?.username === key ? progress : null;
}
