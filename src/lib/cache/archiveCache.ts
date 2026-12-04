// Persistent (IndexedDB) cache of processed monthly game archives.
//
// A Chess.com monthly archive never changes once the month is over, so there is no
// reason to download it again on the next visit. Only the processed ChessGame
// records are stored (no PGNs), keyed by player and archive URL.
//
// The cache is best-effort: if IndexedDB is unavailable, full, or fails in any way,
// every function here degrades to "nothing cached" and the app fetches as usual.

import type { ChessGame } from '../../Types/index';

const DB_NAME = 'chessstats';
const STORE = 'archives';
// Bump when ChessGame's shape or the raw-game -> ChessGame mapping changes,
// so stale entries are ignored instead of being served.
const SCHEMA_VERSION = 3; // 2: aborted games dropped, endReason added. 3: color, opening and move facts added
const MAX_PLAYERS = 25;
const MAX_ENTRY_AGE_MS = 30 * 24 * 60 * 60 * 1000;
// Grace period after a month ends before its archive is treated as final.
const FINAL_AFTER_MS = 2 * 24 * 60 * 60 * 1000;

export interface CachedMonth {
  fetchedAt: number;
  games: ChessGame[];
}

export type CachedMonths = Record<string, CachedMonth>;

interface PlayerRecord {
  player: string;
  schema: number;
  lastWritten: number;
  months: CachedMonths;
}

/** True once a `.../games/YYYY/MM` archive can no longer gain games. */
export function isArchiveFinal(archiveUrl: string, now: number): boolean {
  const match = archiveUrl.match(/\/(\d{4})\/(\d{2})$/);
  if (!match) return false;
  // Date.UTC months are 0-based, so passing the 1-based month gives the 1st of the next month.
  const monthEnd = Date.UTC(Number(match[1]), Number(match[2]), 1);
  return now - monthEnd > FINAL_AFTER_MS;
}

let dbPromise: Promise<IDBDatabase | null> | null = null;

function openDb(): Promise<IDBDatabase | null> {
  dbPromise ??= new Promise((resolve) => {
    try {
      if (typeof indexedDB === 'undefined') return resolve(null);
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        const store = req.result.createObjectStore(STORE, { keyPath: 'player' });
        store.createIndex('lastWritten', 'lastWritten');
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
  return dbPromise;
}

export async function readCachedMonths(player: string, now: number): Promise<CachedMonths> {
  const db = await openDb();
  if (!db) return {};
  return new Promise((resolve) => {
    try {
      const req = db.transaction(STORE, 'readonly').objectStore(STORE).get(player);
      req.onsuccess = () => {
        const record = req.result as PlayerRecord | undefined;
        if (!record || record.schema !== SCHEMA_VERSION) return resolve({});
        const fresh: CachedMonths = {};
        for (const [url, month] of Object.entries(record.months)) {
          if (now - month.fetchedAt < MAX_ENTRY_AGE_MS) fresh[url] = month;
        }
        resolve(fresh);
      };
      req.onerror = () => resolve({});
    } catch {
      resolve({});
    }
  });
}

/** Replaces the player's cached months, then evicts the least recently written players beyond the cap. */
export async function writeCachedMonths(player: string, months: CachedMonths, now: number): Promise<void> {
  const db = await openDb();
  if (!db) return;
  try {
    const tx = db.transaction(STORE, 'readwrite');
    const store = tx.objectStore(STORE);
    const record: PlayerRecord = { player, schema: SCHEMA_VERSION, lastWritten: now, months };
    store.put(record);

    const countReq = store.count();
    countReq.onsuccess = () => {
      let excess = countReq.result - MAX_PLAYERS;
      if (excess <= 0) return;
      const cursorReq = store.index('lastWritten').openCursor();
      cursorReq.onsuccess = () => {
        const cursor = cursorReq.result;
        if (!cursor || excess <= 0) return;
        cursor.delete();
        excess--;
        cursor.continue();
      };
    };

    await new Promise<void>((resolve) => {
      tx.oncomplete = tx.onerror = tx.onabort = () => resolve();
    });
  } catch {
    // Quota exceeded, private mode, etc. Caching is optional.
  }
}
