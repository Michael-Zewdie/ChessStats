import { useEffect, useState } from "react";

interface Settled<T> {
  key: string;
  value?: T;
  error?: unknown;
}

/**
 * Runs `load(key)` whenever `key` changes and returns its outcome for the current key.
 * `loading` is true from the very first render until that key's result arrives, and
 * results for a key that is no longer current are ignored.
 * `load` must be a stable (module-level) function.
 */
export function useAsyncResource<T>(key: string | undefined, load: (key: string) => Promise<T>) {
  const [settled, setSettled] = useState<Settled<T> | null>(null);

  useEffect(() => {
    if (!key) return;
    let cancelled = false;
    load(key).then(
      (value) => { if (!cancelled) setSettled({ key, value }); },
      (error) => { if (!cancelled) setSettled({ key, error }); },
    );
    return () => {
      cancelled = true;
    };
  }, [key, load]);

  const current = key && settled?.key === key ? settled : null;
  return {
    value: current?.value,
    error: current?.error,
    loading: !!key && !current,
  };
}
