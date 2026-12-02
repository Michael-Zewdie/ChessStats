import { useEffect, useState } from "react";
import { ChessDataService } from "../lib/data/chessDataService";

/** Avatar URLs for a few opponents, keyed by username. Missing or failed lookups are simply absent. */
export function useOpponentAvatars(usernames: (string | null | undefined)[]): Record<string, string> {
  const key = [...new Set(usernames.filter(Boolean) as string[])].sort().join("|");
  const [avatars, setAvatars] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!key) return;
    let cancelled = false;
    Promise.all(
      key.split("|").map(async (name) => [name, (await ChessDataService.fetchUserProfile(name))?.avatar ?? ""] as const)
    ).then((pairs) => {
      if (!cancelled) setAvatars(Object.fromEntries(pairs.filter(([, url]) => url)));
    });
    return () => {
      cancelled = true;
    };
  }, [key]);

  return avatars;
}
