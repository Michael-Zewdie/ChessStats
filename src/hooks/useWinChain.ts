import { useCallback, useEffect, useRef, useState } from "react";
import { WinChainService, type WinChain, type WinChainProgress } from "../lib/services/WinChainService";
import type { ChessGame } from "../Types/index";

type Status = "idle" | "searching" | "done" | "error";

/** On-demand win chain search for one player, remembering the last result between visits. */
export function useWinChain(username: string | undefined, games: ChessGame[]) {
  const [state, setState] = useState<{ key?: string; chain: WinChain | null; status: Status; progress: WinChainProgress | null }>(
    { chain: null, status: "idle", progress: null }
  );
  const abortRef = useRef<AbortController | null>(null);

  // Load the cached chain whenever the player changes; cancel any search for the previous one.
  useEffect(() => {
    if (!username) return;
    const cached = WinChainService.readCached(username);
    setState({ key: username, chain: cached, status: cached ? "done" : "idle", progress: null });
    return () => abortRef.current?.abort();
  }, [username]);

  const run = useCallback((continueFrom?: WinChain) => {
    if (!username) return;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setState((s) => ({ ...s, status: "searching", progress: null }));

    WinChainService.find(username, games, {
      signal: controller.signal,
      continueFrom,
      onProgress: (progress) => setState((s) => (controller.signal.aborted ? s : { ...s, progress })),
    })
      .then((chain) => {
        if (controller.signal.aborted) return;
        WinChainService.writeCached(username, chain);
        setState({ key: username, chain, status: "done", progress: null });
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        setState((s) => ({ ...s, status: "error", progress: null }));
      });
  }, [username, games]);

  const current = state.key === username ? state : { chain: null, status: "idle" as Status, progress: null };
  return {
    chain: current.chain,
    status: current.status,
    progress: current.progress,
    search: () => run(),
    keepSearching: () => current.chain && run(current.chain),
  };
}
