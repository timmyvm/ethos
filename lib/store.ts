/**
 * What this phone keeps, and what this tab does. The one way in to both.
 *
 * A browser may say no. With "Block all cookies" on, Safari and Chrome throw at the word
 * `localStorage` itself, so even asking its `typeof` took every page down; a full one is
 * read and will not be written to. So nothing here throws, and what the browser will not
 * keep is kept in memory: for as long as the page stands, which is long enough to be
 * asked six questions, talk, and see it scored. A reload is a new phone, and the one
 * screen that should say so asks `forgets`.
 *
 * On a server there is no phone, so nothing is kept at all: in its memory, what one
 * person wrote would be the next one's.
 *
 * The scripts in the head run before this is here, and look for themselves.
 */

export interface Store {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
  /** Every name there is something under. */
  keys(): string[];
  /** What is put here will not be there the next time this page is opened. It is tried, so it is true as it is said. */
  forgets(): boolean;
}

const TRY_KEY = "ethos.keeps";

function store(browser: () => Storage | null | undefined): Store {
  /** What the browser would not take, and (null) what it would not let go of. Another storage is another phone, and starts with none. */
  let kept = new Map<string, string | null>();
  let of: Storage | null | undefined;
  /** Undefined on a server, null where the browser says no. */
  const real = () => {
    let s: Storage | null | undefined;
    try { s = browser(); } catch { s = null; }
    if (s !== of) { of = s; kept = new Map(); }
    return s;
  };
  const did = (act: () => void) => { try { act(); return true; } catch { return false; } };
  return {
    getItem(key) {
      const s = real();
      if (kept.has(key)) return kept.get(key) ?? null;
      try { return s?.getItem(key) ?? null; } catch { return null; }
    },
    setItem(key, value) {
      const s = real();
      if (s === undefined) return;
      if (s && did(() => s.setItem(key, value))) kept.delete(key);
      else kept.set(key, value);
    },
    removeItem(key) {
      const s = real();
      if (!s || did(() => s.removeItem(key))) kept.delete(key);
      else kept.set(key, null);
    },
    keys() {
      const s = real();
      const names = new Set<string>();
      did(() => { for (let i = 0; i < (s?.length ?? 0); i++) { const k = s!.key(i); if (k !== null) names.add(k); } });
      for (const [k, v] of kept) if (v === null) names.delete(k); else names.add(k);
      return [...names];
    },
    forgets() {
      const s = real();
      return s !== undefined && (s === null || !did(() => { s.setItem(TRY_KEY, "1"); s.removeItem(TRY_KEY); }));
    },
  };
}

/** One of this phone's databases of recordings, which are too big for a key: null where there is none, where the browser will not say, or where another tab is in the way of it. */
export function openStore(name: string, table: string): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    let req: IDBOpenDBRequest;
    /* blocked, the name alone throws */
    try { req = indexedDB.open(name, 1); } catch { return resolve(null); }
    req.onupgradeneeded = () => { if (!req.result.objectStoreNames.contains(table)) req.result.createObjectStore(table, { keyPath: "id" }); };
    req.onsuccess = () => resolve(req.result);
    req.onerror = req.onblocked = () => resolve(null);
  });
}
export function dropStore(name: string): void {
  try { indexedDB.deleteDatabase(name); } catch {}
}

export const phoneStore: Store = store(() => (typeof localStorage === "undefined" ? undefined : localStorage));
export const tabStore: Store = store(() => (typeof sessionStorage === "undefined" ? undefined : sessionStorage));
