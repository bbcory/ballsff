/**
 * Rebuild NHL — saves on the device. Same store as the other sports ("bb-rebuild", stores "saves" and
 * "meta") in its own slot range (300-302), so nobody else's saves or the store's version are touched.
 * Browser only: every function returns quietly on the server.
 */
import { NHL_PACK_VERSION, nhlPackUrl, type HPack } from "./pack";
import { STAGE_NAME } from "./offseason";
import { dateOf, NHL_SLOT0, NHL_SLOTS, ROUND_NAME, standings, type HSave } from "./season";
import { seasonLabel } from "./types";

const DB = "bb-rebuild";
const STORE = "saves";
const META = "meta";

export interface NhlSaveMeta {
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
        const fail = () => {
          db.close();
          reject(tx.error ?? new Error("Couldn't save on this device."));
        };
        tx.oncomplete = () => {
          db.close();
          resolve(req ? (req.result as T) : undefined);
        };
        tx.onerror = fail;
        tx.onabort = fail;
      }),
  );
}

const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** "Dec 22". */
export function shortDay(save: Pick<HSave, "start">, day: number): string {
  const d = dateOf(save, day);
  return `${MON[d.getUTCMonth()]} ${d.getUTCDate()}`;
}
/** Where the save stands, in a few words. */
export function whenOf(save: HSave): string {
  if (save.phase === "season") return shortDay(save, save.day);
  if (save.phase === "playoffs") return ROUND_NAME[(save.po?.round ?? 1) - 1] ?? "Playoffs";
  return save.off ? STAGE_NAME[save.off.stage] : "Summer";
}
/** Wins, losses, overtime losses. */
export function recordOf(save: HSave, t = save.team): string {
  const r = standings(save)[t];
  return r ? `${r.w}-${r.l}-${r.otl}` : "0-0-0";
}
export function metaOf(save: HSave): NhlSaveMeta {
  const t = save.teams[save.team];
  return { slot: save.slot, teamName: t?.n ?? "", teamAb: t?.ab ?? "", color: t?.c ?? "#444444", color2: t?.c2 ?? "#ffffff", season: save.season, when: `${seasonLabel(save.season)} · ${whenOf(save)}`, record: recordOf(save), updated: save.updated };
}

/** `i` is 0-2, the slot as the person sees it. */
export async function listNhlSaves(): Promise<(NhlSaveMeta | null)[]> {
  const out: (NhlSaveMeta | null)[] = [];
  for (let i = 0; i < NHL_SLOTS; i++) out.push(((await run<NhlSaveMeta>(META, "readonly", (s) => s.get(NHL_SLOT0 + i))) as NhlSaveMeta | undefined) ?? null);
  return out;
}
export async function loadNhlSave(i: number): Promise<HSave | null> {
  const save = (await run<HSave>(STORE, "readonly", (s) => s.get(NHL_SLOT0 + i))) as HSave | undefined;
  return save && save.slot === NHL_SLOT0 + i && Array.isArray(save.players) ? save : null;
}
export async function writeNhlSave(save: HSave): Promise<void> {
  await run(STORE, "readwrite", (s) => s.put(save, save.slot));
  await run(META, "readwrite", (s) => s.put(metaOf(save), save.slot));
}
export async function deleteNhlSave(i: number): Promise<void> {
  await run(STORE, "readwrite", (s) => s.delete(NHL_SLOT0 + i));
  await run(META, "readwrite", (s) => s.delete(NHL_SLOT0 + i));
}
/** The address of a hockey save ("h0", "h1", "h2"). */
export const nhlSlotParam = (i: number) => `h${i}`;

let packed: Promise<HPack> | null = null;
/** The starting league (a file on our own site, downloaded once per visit). */
export function loadNhlPack(): Promise<HPack> {
  packed ??= fetch(nhlPackUrl(NHL_PACK_VERSION))
    .then((r) => {
      if (!r.ok) throw new Error("The league data didn't load. Check your connection and try again.");
      return r.json() as Promise<HPack>;
    })
    .catch((e: Error) => {
      packed = null;
      throw e;
    });
  return packed;
}
