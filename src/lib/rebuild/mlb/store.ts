/**
 * Rebuild MLB — saves on the device. Same device store as football ("bb-rebuild", stores "saves" and
 * "meta") in its own slot range (200+), so football's and basketball's saves and the store's version are
 * untouched. Browser only: every function returns quietly on the server.
 */
import { MLB_SLOT0, MLB_SLOTS, type MlbSave } from "./season";
import { STAGE_NAME, type Stage } from "./offseason";
import { dateLabel } from "./rules";

const DB = "bb-rebuild";
const STORE = "saves";
const META = "meta";

export interface MlbSaveMeta {
  slot: number;
  teamName: string;
  teamAb: string;
  color: string;
  color2: string;
  season: number;
  when: string;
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
        tx.oncomplete = () => (db.close(), resolve(req ? (req.result as T) : undefined));
        tx.onerror = () => reject(tx.error ?? new Error("Couldn't save on this device."));
        tx.onabort = () => reject(tx.error ?? new Error("Couldn't save on this device."));
      }),
  );
}

/** Where the save stands, in a few words: "Jun 14", "Winter · Free agency", "October". */
export function whenOf(save: MlbSave): string {
  if (save.phase === "season") return dateLabel(save.day0, save.day);
  if (save.phase === "post") return "October";
  if (save.phase === "over") return "Season over";
  return `Winter · ${STAGE_NAME[save.stage as Stage] ?? ""}`;
}
export const recordOf = (save: MlbSave, t = save.team) => {
  const r = save.rec[t];
  return r ? `${r.w}-${r.l}` : "0-0";
};
export function metaOf(save: MlbSave): MlbSaveMeta {
  const t = save.teams[save.team];
  return { slot: save.slot, teamName: t?.n ?? "", teamAb: t?.ab ?? "", color: t?.c ?? "#444444", color2: t?.c2 ?? "#ffffff", season: save.season, when: whenOf(save), record: save.phase === "winter" ? `${t?.w ?? 0}-${t?.l ?? 0}` : recordOf(save), updated: save.updated };
}

/** `i` is 0-2, the slot as the person sees it. */
export async function listMlbSaves(): Promise<(MlbSaveMeta | null)[]> {
  const out: (MlbSaveMeta | null)[] = [];
  for (let i = 0; i < MLB_SLOTS; i++) out.push(((await run<MlbSaveMeta>(META, "readonly", (s) => s.get(MLB_SLOT0 + i))) as MlbSaveMeta | undefined) ?? null);
  return out;
}
export async function loadMlbSave(i: number): Promise<MlbSave | null> {
  const save = (await run<MlbSave>(STORE, "readonly", (s) => s.get(MLB_SLOT0 + i))) as MlbSave | undefined;
  return save && save.sport === "mlb" ? save : null;
}
export async function writeMlbSave(save: MlbSave): Promise<void> {
  await run(STORE, "readwrite", (s) => s.put(save, save.slot));
  await run(META, "readwrite", (s) => s.put(metaOf(save), save.slot));
}
export async function deleteMlbSave(i: number): Promise<void> {
  await run(STORE, "readwrite", (s) => s.delete(MLB_SLOT0 + i));
  await run(META, "readwrite", (s) => s.delete(MLB_SLOT0 + i));
}

/** The route's slot text for a baseball save ("m0", "m1", "m2"). */
export const mlbSlotParam = (i: number) => `m${i}`;
export function parseMlbSlot(param: string): number | null {
  const m = /^m(\d)$/.exec(param);
  const n = m ? Number(m[1]) : -1;
  return n >= 0 && n < MLB_SLOTS ? n : null;
}
