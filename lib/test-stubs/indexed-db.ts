/**
 * As much of IndexedDB as lib/rep-outbox.ts and lib/kept-take.ts use, in memory, so a
 * test can fill a phone and see what each way out leaves on it. A transaction completes
 * once the requests made in it have been answered, as a browser's does.
 */

type Rows = Map<string, Map<string, unknown>>;

export function fakeIndexedDb() {
  const dbs = new Map<string, Rows>();
  const later = (run: () => void) => void setTimeout(run, 0);
  const open = (name: string) => {
    const req: Record<string, unknown> = {};
    later(() => {
      const fresh = !dbs.has(name);
      const stores = dbs.get(name) ?? (new Map() as Rows);
      dbs.set(name, stores);
      req.result = {
        objectStoreNames: { contains: (s: string) => stores.has(s) },
        createObjectStore: (s: string) => void stores.set(s, new Map()),
        close: () => {},
        transaction: () => {
          let asked = 0;
          const tx: Record<string, unknown> = {};
          const settle = () => later(() => { if (--asked === 0) (tx.oncomplete as (() => void) | undefined)?.(); });
          const answer = (run: () => unknown) => {
            asked++;
            const r: Record<string, unknown> = {};
            later(() => { r.result = run(); (r.onsuccess as (() => void) | undefined)?.(); settle(); });
            return r;
          };
          tx.objectStore = (s: string) => {
            const rows = stores.get(s) ?? new Map<string, unknown>();
            return {
              put: (row: { id: string }) => answer(() => void rows.set(row.id, row)),
              delete: (id: string) => answer(() => void rows.delete(id)),
              getAll: () => answer(() => [...rows.values()]),
            };
          };
          return tx;
        },
      };
      if (fresh) (req.onupgradeneeded as (() => void) | undefined)?.();
      (req.onsuccess as (() => void) | undefined)?.();
    });
    return req;
  };
  return { open, deleteDatabase: (name: string) => void dbs.delete(name), names: () => [...dbs.keys()] };
}

/** localStorage or sessionStorage, whose keys can be listed as a browser's can. */
export function fakeStorage(rows: Record<string, string> = {}): Storage {
  const s = { ...rows } as Record<string, string>;
  const own = {
    getItem: (k: string) => (Object.hasOwn(s, k) ? s[k] : null),
    setItem: (k: string, v: string) => void (s[k] = String(v)),
    removeItem: (k: string) => void delete s[k],
    clear: () => { for (const k of Object.keys(s)) delete s[k]; },
    key: (i: number) => Object.keys(s)[i] ?? null,
  };
  return new Proxy(s, {
    get: (_, k) => (k === "length" ? Object.keys(s).length : k in own ? own[k as keyof typeof own] : s[String(k)]),
    ownKeys: () => Object.keys(s),
    getOwnPropertyDescriptor: (_, k) => (Object.hasOwn(s, k) ? { enumerable: true, configurable: true, value: s[String(k)] } : undefined),
  }) as unknown as Storage;
}
