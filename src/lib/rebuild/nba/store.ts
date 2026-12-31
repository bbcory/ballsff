/**
 * Rebuild NBA — saves on the device and the starting-league pack. Same device store as football
 * ("bb-rebuild", stores "saves" and "meta"), in its own slot range (100+), so nothing about
 * football's saves or the store's version changes. Browser only.
 */
import { fitNumbers } from "./nums";
import { arcadeOn } from "../arcade";
import { nbaBiosUrl, nbaPackUrl, NBA_PACK_VERSION, type NbaBios, type NbaPack } from "./pack";
import { recordOf } from "./league";
import { mendCoachNames } from "./people";
import { NBA_SLOT_BASE, NBA_SLOTS, type NbaSave } from "./save";

const DB = "bb-rebuild";
const STORE = "saves";
const META = "meta";

export interface NbaSaveMeta {
  slot: number;
  team: number;
  teamName: string;
  teamAb: string;
  color: string;
  color2: string;
  season: number;
  record: string;
  phase: string;
  updated: number;
  era?: string;
  story?: string;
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

const key = (slot: number) => NBA_SLOT_BASE + slot;

export function metaOf(save: NbaSave): NbaSaveMeta {
  const t = save.teams[save.team];
  const m: NbaSaveMeta = {
    slot: save.slot,
    team: save.team,
    teamName: t ? `${t.city} ${t.n}` : "",
    teamAb: t?.ab ?? "",
    color: t?.c ?? "#444444",
    color2: t?.c2 ?? "#ffffff",
    season: save.season,
    record: recordOf(save, save.team),
    phase: save.phase,
    updated: save.updated,
  };
  if (save.era) m.era = save.era;
  if (save.story) m.story = save.story.id;
  return m;
}

export async function listNbaSaves(): Promise<(NbaSaveMeta | null)[]> {
  const out: (NbaSaveMeta | null)[] = [];
  for (let slot = 0; slot < NBA_SLOTS; slot++) out.push(((await run<NbaSaveMeta>(META, "readonly", (s) => s.get(key(slot)))) as NbaSaveMeta | undefined) ?? null);
  return out;
}

export async function loadNbaSave(slot: number): Promise<NbaSave | null> {
  const save = ((await run<NbaSave>(STORE, "readonly", (s) => s.get(key(slot)))) as NbaSave | undefined) ?? null;
  if (!save || save.sport !== "nba") return null;
  mendCoachNames(save);
  fitNumbers(save);
  return save;
}

export async function writeNbaSave(save: NbaSave): Promise<void> {
  fitNumbers(save);
  await run(STORE, "readwrite", (s) => s.put(save, key(save.slot)));
  await run(META, "readwrite", (s) => s.put(metaOf(save), key(save.slot)));
}

export async function deleteNbaSave(slot: number): Promise<void> {
  await run(STORE, "readwrite", (s) => s.delete(key(slot)));
  await run(META, "readwrite", (s) => s.delete(key(slot)));
}

let packPromise: Promise<NbaPack> | null = null;
/** The starting-league pack (fetched once per app session). */
export function loadNbaPack(): Promise<NbaPack> {
  if (!packPromise) {
    packPromise = fetch(nbaPackUrl(NBA_PACK_VERSION))
      .then((r) => {
        if (!r.ok) throw new Error("The league data didn't load. Check your connection and try again.");
        return r.json() as Promise<NbaPack>;
      })
      .catch((e) => {
        packPromise = null;
        throw e;
      });
  }
  return packPromise;
}

/**
 * The overalls made over (scripts/rebuild-data/nba-rate.ts), and with them fair trades: on for every new franchise in the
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
export function loadNewFranchisePack(): Promise<NbaPack> {
  if (!newRatings()) return loadNbaPack();
  return fetch(nbaPackUrl(2)).then((r) => (r.ok ? (r.json() as Promise<NbaPack>) : loadNbaPack()));
}

/**
 * The blocks mend (engine.ts `blk2`), on with the new overalls (they were counted together) for every new franchise in the new look:
 * `?blocks=1` turns it off in this browser for tests, `?blocks=2` on again. A franchise keeps what it began with.
 */
export const newBlocks = (): boolean => mendOn("blocks");
/** The fouls mend (engine.ts `ft2`), the same way on the word "fouls". */
export const newFouls = (): boolean => mendOn("fouls");

function mendOn(word: "blocks" | "fouls"): boolean {
  if (!arcadeOn()) return false;
  try {
    const q = new URLSearchParams(window.location.search).get(word);
    if (q === "1" || q === "2") window.localStorage.setItem(`bb-${word}`, q);
    return window.localStorage.getItem(`bb-${word}`) !== "1";
  } catch {
    return true;
  }
}

let biosPromise: Promise<NbaBios> | null = null;
export function loadNbaBios(): Promise<NbaBios> {
  if (!biosPromise) {
    biosPromise = fetch(nbaBiosUrl(NBA_PACK_VERSION))
      .then((r) => (r.ok ? (r.json() as Promise<NbaBios>) : ({} as NbaBios)))
      .catch(() => {
        biosPromise = null;
        return {} as NbaBios;
      });
  }
  return biosPromise;
}

/** The route's slot text for a basketball save ("n0", "n1", "n2"). */
export const nbaSlotParam = (slot: number) => `n${slot}`;
export const parseNbaSlot = (param: string): number | null => {
  const m = /^n(\d)$/.exec(param);
  if (!m) return null;
  const n = Number(m[1]);
  return n >= 0 && n < NBA_SLOTS ? n : null;
};
