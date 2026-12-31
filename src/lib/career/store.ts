/** Career mode — saves on the phone (their own device store, "bb-career"), three spots a sport. Browser only. */
import type { CareerSave, CareerSport } from "./contract";
import type { Kit } from "./core";
import { SLOTS } from "./slots";

export interface CareerCard {
  /** What is waiting, by id: the card counts only what is new since his last visit (lib/back-after.ts). */
  queue?: string[];
  sport: CareerSport;
  slot: number;
  name: string;
  num: string;
  pos: string;
  ovr: number;
  team: string;
  ab: string;
  /** The next game on his list, when there is one. Cards saved before Dec 31 get it at their next save. */
  next?: string;
  c: string;
  c2: string;
  when: string;
  line: string;
  /** Unread scenes waiting. */
  waiting: number;
  updated: number;
}
const DB = "bb-career";

function open(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === "undefined") return Promise.resolve(null);
  return new Promise((resolve) => {
    const q = indexedDB.open(DB, 1);
    q.onupgradeneeded = () => {
      for (const n of ["saves", "cards"]) if (!q.result.objectStoreNames.contains(n)) q.result.createObjectStore(n);
    };
    q.onsuccess = () => resolve(q.result);
    q.onerror = () => resolve(null);
  });
}
async function run<T>(mode: IDBTransactionMode, fn: (saves: IDBObjectStore, cards: IDBObjectStore) => IDBRequest<T> | void): Promise<T | undefined> {
  const db = await open();
  if (!db) return undefined;
  try {
    return await new Promise<T | undefined>((resolve, reject) => {
      const tx = db.transaction(["saves", "cards"], mode);
      const q = fn(tx.objectStore("saves"), tx.objectStore("cards"));
      const bad = () => reject(tx.error ?? new Error("Couldn't save on this phone. It may be out of space."));
      tx.oncomplete = () => resolve(q ? q.result : undefined);
      tx.onerror = bad;
      tx.onabort = bad;
    });
  } finally {
    db.close();
  }
}
const key = (sport: CareerSport, slot: number) => `${sport}:${slot}`;

export async function listCareers(sport: CareerSport): Promise<(CareerCard | null)[]> {
  const out: (CareerCard | null)[] = [];
  for (let i = 0; i < SLOTS; i++) out.push(((await run("readonly", (_, c) => c.get(key(sport, i) ) as IDBRequest<CareerCard | undefined>)) ?? null));
  return out;
}
/** Where a new player goes: the spot he was made for, or the first open one when somebody has it by now. -1 = all full. Never on top of anybody. */
export const spotFor = (now: readonly (CareerCard | null)[], slot: number): number => (now[slot] ? now.findIndex((c) => !c) : slot);
export async function loadCareer(sport: CareerSport, slot: number): Promise<CareerSave | null> {
  const s = await run("readonly", (x) => x.get(key(sport, slot)) as IDBRequest<CareerSave | undefined>);
  return s && s.v === 1 && s.sport === sport ? s : null;
}
export function cardOf(k: Kit, s: CareerSave, ovr: number): CareerCard {
  const p = s.player;
  const c = k.world.card(s.world, p);
  // His next game, said after the week ("Week 4, at Clemson"), for Gameday Home.
  const next = k.world.now(s.world, p).todos.find((t) => t.kind === "game")?.title.replace(": ", ", ");
  return { sport: s.sport, slot: s.slot, name: `${p.first} ${p.last}`, num: p.num, pos: p.pos, ovr, ...c, ...(next ? { next } : {}), waiting: s.story.queue.length, queue: s.story.queue.map((q) => q.id), updated: s.updated };
}
/** The save and its card go in together or not at all. */
export async function writeCareer(s: CareerSave, card: CareerCard): Promise<void> {
  await run("readwrite", (saves, cards) => {
    saves.put(s, key(s.sport, s.slot));
    cards.put(card, key(s.sport, s.slot));
  });
}
/**
 * A step that ran off the page lands only on the very career it began with: the same one in that spot, not touched since
 * (played on, another tab, a new one made there). Looked at and written in one transaction. False = nothing was written.
 */
export async function writeStep(began: Pick<CareerSave, "sport" | "slot" | "seed" | "updated">, next: CareerSave, card: CareerCard): Promise<boolean> {
  let wrote = false;
  await run("readwrite", (saves, cards) => {
    const at = key(began.sport, began.slot);
    const q = saves.get(at) as IDBRequest<CareerSave | undefined>;
    q.onsuccess = () => {
      const kept = q.result;
      if (!kept || kept.updated !== began.updated || kept.seed !== began.seed) return;
      saves.put(next, at);
      cards.put(card, at);
      wrote = true;
    };
  });
  return wrote;
}
/** A new career, only into a spot that is still empty. False = somebody is there, and they are left as they are. */
export async function writeNew(s: CareerSave, card: CareerCard): Promise<boolean> {
  let wrote = false;
  await run("readwrite", (saves, cards) => {
    const at = key(s.sport, s.slot);
    const q = saves.get(at) as IDBRequest<CareerSave | undefined>;
    q.onsuccess = () => {
      if (q.result) return;
      saves.put(s, at);
      cards.put(card, at);
      wrote = true;
    };
  });
  return wrote;
}
export async function deleteCareer(sport: CareerSport, slot: number): Promise<void> {
  await run("readwrite", (saves, cards) => {
    saves.delete(key(sport, slot));
    cards.delete(key(sport, slot));
  });
}
