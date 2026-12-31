/**
 * Rebuild — saves on the device (IndexedDB) and the starting-league pack.
 * Browser only: every function returns quietly on the server. Cloud sync of
 * saves comes in a later phase; until then a save lives on the device it was
 * started on.
 */
import { fitNumbers } from "./nums";
import { arcadeOn } from "./arcade";
import { rebuildPackUrl, REBUILD_PACK_VERSION, type RebuildPack } from "./pack";
import { migrateSave, SAVE_SLOTS, SAVE_VERSION, type RebuildSave } from "./season";

const DB = "bb-rebuild";
const STORE = "saves";
const META = "meta";

export interface SaveMeta {
  slot: number;
  team: number;
  teamName: string;
  teamAb: string;
  color: string;
  season: number;
  week: number;
  record: string;
  updated: number;
}

function open(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === "undefined") return Promise.resolve(null);
  return new Promise((resolve) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
      if (!db.objectStoreNames.contains(META)) db.createObjectStore(META);
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => resolve(null);
  });
}

function run<T>(store: string, mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T> | void): Promise<T | undefined> {
  return open().then(
    (db) =>
      new Promise<T | undefined>((resolve, reject) => {
        if (!db) return resolve(undefined);
        const tx = db.transaction(store, mode);
        const req = fn(tx.objectStore(store));
        tx.oncomplete = () => resolve(req ? (req.result as T) : undefined);
        tx.onerror = () => reject(tx.error ?? new Error("Couldn't save on this device."));
        tx.onabort = () => reject(tx.error ?? new Error("Couldn't save on this device."));
      }),
  );
}

export function metaOf(save: RebuildSave, record: string): SaveMeta {
  const t = save.teams[save.team];
  return {
    slot: save.slot,
    team: save.team,
    teamName: t?.n ?? "",
    teamAb: t?.ab ?? "",
    color: t?.c ?? "#444444",
    season: save.season,
    week: save.week,
    record,
    updated: save.updated,
  };
}

export async function listSaves(): Promise<(SaveMeta | null)[]> {
  const out: (SaveMeta | null)[] = [];
  for (let slot = 0; slot < SAVE_SLOTS; slot++) out.push(((await run<SaveMeta>(META, "readonly", (s) => s.get(slot))) as SaveMeta | undefined) ?? null);
  return out;
}

export async function loadSave(slot: number): Promise<RebuildSave | null> {
  const save = ((await run<RebuildSave>(STORE, "readonly", (s) => s.get(slot))) as RebuildSave | undefined) ?? null;
  if (!save) return null;
  const up = (save.v ?? 1) < SAVE_VERSION ? migrateSave(save, await loadPack()) : save;
  fitNumbers(up);
  return up;
}

export async function writeSave(save: RebuildSave, record: string): Promise<void> {
  // (Whoever joined since the last time: draft picks arrive with no number.)
  fitNumbers(save);
  await run(STORE, "readwrite", (s) => s.put(save, save.slot));
  await run(META, "readwrite", (s) => s.put(metaOf(save, record), save.slot));
}

export async function deleteSave(slot: number): Promise<void> {
  await run(STORE, "readwrite", (s) => s.delete(slot));
  await run(META, "readwrite", (s) => s.delete(slot));
}

let packPromise: Promise<RebuildPack> | null = null;

/** The starting-league pack (fetched once per app session). */
export function loadPack(): Promise<RebuildPack> {
  if (!packPromise) {
    packPromise = fetch(rebuildPackUrl(REBUILD_PACK_VERSION))
      .then((r) => {
        if (!r.ok) throw new Error("The league data didn't load. Check your connection and try again.");
        return r.json() as Promise<RebuildPack>;
      })
      .catch((e) => {
        packPromise = null;
        throw e;
      });
  }
  return packPromise;
}

/**
 * The overalls made over (scripts/rebuild-data/rate2.ts), and with them fair trades: on for every new franchise in the
 * new look (`?ratings=1` turns them off in this browser for tests, `?ratings=2` on again). For a new franchise alone:
 * Play Now, online, ranked, career and the saves already made keep the file they have.
 */
function newRatings(): boolean {
  if (!arcadeOn()) return false;
  try {
    const q = new URLSearchParams(window.location.search).get("ratings");
    if (q === "1" || q === "2") window.localStorage.setItem("bb-ratings", q);
    return window.localStorage.getItem("bb-ratings") !== "1";
  } catch {
    return true;
  }
}
/** The pack a new franchise starts from. */
export function loadNewFranchisePack(): Promise<RebuildPack> {
  if (!newRatings()) return loadPack();
  return fetch(rebuildPackUrl(8)).then((r) => (r.ok ? (r.json() as Promise<RebuildPack>) : loadPack()));
}
