/**
 * A phone for the save checks, in memory: localStorage, the small part of IndexedDB the stores use, and fetch() of the
 * app's own files from public/. `dumpPhone` writes everything on it to a file, `loadPhone` puts it back. No database,
 * no account, nothing leaves the machine.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { deserialize, serialize } from "bun:jsc";

const local = new Map<string, string>();
/** Database name → store name → key → value (kept as a structured clone, as a phone does). */
const dbs = new Map<string, Map<string, Map<IDBValidKey, unknown>>>();
const g = globalThis as unknown as Record<string, unknown>;
g["localStorage"] = {
  getItem: (k: string) => local.get(k) ?? null,
  setItem: (k: string, v: string) => void local.set(k, String(v)),
  removeItem: (k: string) => void local.delete(k),
  clear: () => local.clear(),
  key: (i: number) => [...local.keys()][i] ?? null,
  get length() {
    return local.size;
  },
};
const later = (f: () => void) => queueMicrotask(f);
g["indexedDB"] = {
  open(name: string) {
    const had = dbs.has(name);
    const stores = dbs.get(name) ?? new Map<string, Map<IDBValidKey, unknown>>();
    dbs.set(name, stores);
    const db = {
      objectStoreNames: { contains: (n: string) => stores.has(n) },
      createObjectStore: (n: string) => void stores.set(n, new Map()),
      close() {},
      transaction() {
        const tx: Record<string, unknown> = { error: null, abort: () => later(() => (tx["onabort"] as () => void)?.()) };
        tx["objectStore"] = (n: string) => {
          const s = stores.get(n)!;
          const ask = (result: () => unknown) => {
            const req: Record<string, unknown> = {};
            req["result"] = result();
            later(() => (req["onsuccess"] as () => void)?.());
            return req;
          };
          return {
            get: (k: IDBValidKey) => ask(() => (s.has(k) ? structuredClone(s.get(k)) : undefined)),
            put: (v: unknown, k: IDBValidKey) => ask(() => (s.set(k, structuredClone(v)), k)),
            delete: (k: IDBValidKey) => ask(() => void s.delete(k)),
            getAll: () => ask(() => [...s.values()].map((v) => structuredClone(v))),
            getAllKeys: () => ask(() => [...s.keys()]),
          };
        };
        // (After every request in it has answered.)
        later(() => later(() => (tx["oncomplete"] as () => void)?.()));
        return tx;
      },
    };
    const req: Record<string, unknown> = { result: db };
    later(() => {
      if (!had) (req["onupgradeneeded"] as () => void)?.();
      (req["onsuccess"] as () => void)?.();
    });
    return req;
  },
};
const real = globalThis.fetch;
g["fetch"] = async (url: unknown, o?: RequestInit) => (typeof url === "string" && url.startsWith("/") ? new Response(readFileSync(join(process.cwd(), "public", url.split("?")[0]!))) : real(url as string, o));

export function dumpPhone(file: string, extra: unknown) {
  writeFileSync(file, serialize({ local, dbs, extra }, { binaryType: "nodebuffer" }) as unknown as Uint8Array);
}
export function loadPhone<T>(file: string): T {
  const x = deserialize(readFileSync(file)) as { local: typeof local; dbs: typeof dbs; extra: T };
  local.clear();
  dbs.clear();
  for (const [k, v] of x.local) local.set(k, v);
  for (const [k, v] of x.dbs) dbs.set(k, v);
  return x.extra;
}
