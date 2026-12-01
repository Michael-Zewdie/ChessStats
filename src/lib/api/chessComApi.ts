// Low-level access to the Chess.com Public API.
//
// Chess.com only guarantees serial access; parallel requests may be answered with
// 429 Too Many Requests. Everything here is built around that: identical requests
// are shared instead of repeated, 429s are retried with backoff, and bulk work goes
// through a small concurrency pool.

export const CHESS_COM_API = 'https://api.chess.com/pub';

const RETRY_DELAYS_MS = [500, 1000, 2000];

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** fetch() that retries when Chess.com rate-limits the request. */
export async function fetchWithRetry(url: string, signal?: AbortSignal): Promise<Response> {
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(url, { signal });
    if (res.status !== 429 || attempt >= RETRY_DELAYS_MS.length) return res;
    await sleep(RETRY_DELAYS_MS[attempt]);
  }
}

export interface JsonResponse {
  ok: boolean;
  status: number;
  /** Parsed body for OK responses, otherwise null. Shared between callers: do not mutate. */
  data: unknown;
}

// Small endpoints (profile, stats, country, archive list) are requested from several
// places during one page view. Share one request per URL, and keep settled answers
// briefly so navigating back and forth doesn't refetch them.
const RESPONSE_TTL_MS = 5 * 60 * 1000;
const responses = new Map<string, { expires: number; promise: Promise<JsonResponse> }>();

export function getJson(url: string): Promise<JsonResponse> {
  const now = Date.now();
  const hit = responses.get(url);
  if (hit && hit.expires > now) return hit.promise;

  if (responses.size > 200) {
    for (const [key, entry] of responses) if (entry.expires <= now) responses.delete(key);
  }

  const promise = fetchWithRetry(url).then(async (res) => ({
    ok: res.ok,
    status: res.status,
    data: res.ok ? await res.json() : null,
  }));
  const entry = { expires: Infinity, promise };
  responses.set(url, entry);

  const forget = () => {
    if (responses.get(url) === entry) responses.delete(url);
  };
  promise.then((res) => {
    // Only definitive answers are worth remembering; anything else is retried next time.
    if (res.ok || res.status === 404) entry.expires = Date.now() + RESPONSE_TTL_MS;
    else forget();
  }, forget);
  return promise;
}

/** Like Promise.all(items.map(fn)), but with at most `limit` calls running at once. */
export async function mapWithConcurrency<T, R>(
  items: readonly T[],
  limit: number,
  fn: (item: T) => Promise<R>,
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const index = next++;
      results[index] = await fn(items[index]);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return results;
}
