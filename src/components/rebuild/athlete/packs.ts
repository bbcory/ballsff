/**
 * The catalogue's moves beyond the core (docs/arcade-packs.md). Nothing here is fetched before a game is running, and only
 * with the arcade look on. A move whose pack has not come yet is shown as the core move it is `like`.
 */
import { arcadeOn } from "@/lib/rebuild/arcade";
import { BONES } from "./athlete-data";
import { PACKS, type PackId } from "./packs/index";
import NOT_YET from "./packs/not-yet";

export type { PackId };
type Sport = "nba" | "nfl";
/** A move opened: frames as athlete.ts has them, the ball's after them from `b`. */
export interface PackClip {
  n: number;
  o: number;
  loop: boolean;
  b?: number;
  v?: readonly [number, number];
  marks?: readonly number[];
  hands?: string;
  tags?: readonly string[];
  A: Int16Array;
}
/** How a move is written in the file (scripts/athlete/pack.py). */
export interface PackRow {
  n: number;
  at: number;
  k: number;
  name: string;
  ball?: number;
  loop?: 1;
  v?: [number, number];
  marks?: number[];
  hands?: string;
  tags?: string[];
}
export interface PackFile {
  keep: number[];
  moves: Record<string, PackRow>;
  d: DataView;
}
const NB = BONES.length;
const SIZE = NB * 4 + 4;

const sportOf = (p: string) => p.slice(0, 3) as Sport;
/** Which pack each move is in. */
const home: Record<Sport, Map<string, PackId>> = { nba: new Map(), nfl: new Map() };
for (const p of Object.keys(PACKS) as PackId[]) for (const id of Object.keys(PACKS[p].like)) home[sportOf(p)].set(id, p);
/** Those the bar has turned down: never picked in a game. */
const down: Record<Sport, Set<string>> = { nba: new Set(), nfl: new Set() };
for (const [p, ids] of Object.entries(NOT_YET)) for (const id of ids) down[sportOf(p)].add(id);
const files = new Map<PackId, PackFile>();
const open: Record<Sport, Map<string, PackClip>> = { nba: new Map(), nfl: new Map() };

/** Reads what a pack holds. Its moves are opened one by one, when first needed. */
export function readPack(b: ArrayBuffer): PackFile {
  const n = new DataView(b).getUint32(0, true);
  const { keep, moves } = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))) as Omit<PackFile, "d">;
  return { keep, moves, d: new DataView(b, 4 + n) };
}
/** Opens one move of it. */
export function openMove({ keep, d }: PackFile, r: PackRow): PackClip {
  const N = keep.length;
  const A = new Int16Array(r.n * SIZE + (r.ball === undefined ? 0 : r.n * 5));
  const now = new Int32Array(N * 3 + 3);
  let p = r.at;
  const step = (x: Int32Array) => {
    for (let k = 0; k < x.length; k++) {
      let e = d.getInt8(p++);
      if (e === -128) [e, p] = [d.getInt16(p, true), p + 2];
      x[k] = x[k]! + e;
    }
  };
  let f = 0;
  for (let i = 0; i < r.k; i++) {
    const was = f;
    f += d.getUint8(p++);
    const feet = d.getUint8(p++);
    step(now);
    const o = f * SIZE;
    for (let j = 0; j < NB; j++) A[o + j * 4 + 3] = 32767;
    for (let j = 0; j < N; j++) {
      const at = o + keep[j]! * 4;
      let left = 1;
      for (let k = 0; k < 3; k++) {
        const x = now[j * 3 + k]! / 2047;
        left -= x * x;
        A[at + k] = Math.round(x * 32767);
      }
      A[at + 3] = Math.round(Math.sqrt(Math.max(0, left)) * 32767);
    }
    for (let k = 0; k < 3; k++) A[o + NB * 4 + k] = Math.max(-32767, Math.min(32767, now[N * 3 + k]! * 5));
    A[o + NB * 4 + 3] = feet;
    // The frames between.
    const a = was * SIZE;
    for (let g = was + 1; g < f; g++) {
      const u = (g - was) / (f - was);
      const m = g * SIZE;
      for (let q = 0; q < NB * 4; q += 4) {
        let dot = 0;
        for (let k = 0; k < 4; k++) dot += A[a + q + k]! * A[o + q + k]!;
        const t = dot < 0 ? -u : u;
        let l = 0;
        for (let k = 0; k < 4; k++) l += (A[a + q + k]! * (1 - u) + A[o + q + k]! * t) ** 2;
        l = 32767 / Math.sqrt(l);
        for (let k = 0; k < 4; k++) A[m + q + k] = Math.round((A[a + q + k]! * (1 - u) + A[o + q + k]! * t) * l);
      }
      for (let k = 0; k < 3; k++) A[m + NB * 4 + k] = Math.round(A[a + NB * 4 + k]! * (1 - u) + A[o + NB * 4 + k]! * u);
      A[m + NB * 4 + 3] = feet;
    }
  }
  if (r.ball !== undefined) {
    p = r.ball;
    const b = new Int32Array(5);
    for (let i = 0; i < r.n; i++) {
      step(b);
      const o = r.n * SIZE + i * 5;
      for (let k = 0; k < 3; k++) A[o + k] = b[k]! * 5;
      A[o + 3] = b[3]! * 10;
      A[o + 4] = b[4]! * 10;
    }
  }
  return { n: r.n, o: 0, loop: !!r.loop, A, ...(r.ball === undefined ? {} : { b: r.n * SIZE }), ...(r.v ? { v: r.v } : {}), ...(r.marks ? { marks: r.marks } : {}), ...(r.hands ? { hands: r.hands } : {}), ...(r.tags ? { tags: r.tags } : {}) };
}

/** The move itself, if its pack is here. */
export function packClip(id: string, sport: Sport): PackClip | undefined {
  if (!files.size) return undefined;
  const c = open[sport].get(id);
  if (c) return c;
  const p = home[sport].get(id);
  const f = p && files.get(p);
  if (!f) return undefined;
  const made = openMove(f, f.moves[id]!);
  open[sport].set(id, made);
  return made;
}
/** Every move of a pack that is here, with its plain name (the second and third men of a tackle have none). */
export const packNames = (p: PackId): [id: string, name: string][] => Object.entries(files.get(p)?.moves ?? {}).map(([id, r]) => [id, r.name]);
/** The core move it stands in for (itself, if it is one). */
export function likeOf(id: string, sport: Sport): string {
  const p = home[sport].get(id);
  return p ? PACKS[p].like[id]! : id;
}
/** Is this move here now, and good enough for a game? (A core move always is.) */
export const has = (id: string, sport: Sport) => {
  const p = home[sport].get(id);
  return !p || (files.has(p) && !down[sport].has(id));
};
/** Whichever to play: the move, or what it is like while its pack is still on its way. Ask once, as the move starts: the
 *  answer changes when the pack comes. */
export const ready = <T extends string = string>(id: string, sport: Sport) => (has(id, sport) ? id : likeOf(id, sport)) as T;

const STORE = "bb-moves";
const urlOf = (p: PackId) => `/rebuild-data/athlete/pack-${p}-${PACKS[p].file}.bin`;
/** From this phone if it has it, else the network, and kept. (No store in a private tab: then it is just fetched.) */
async function bytes(url: string): Promise<ArrayBuffer> {
  const store = typeof caches === "undefined" ? null : await caches.open(STORE).catch(() => null);
  const kept = await store?.match(url).catch(() => undefined);
  if (kept) return kept.arrayBuffer();
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${url} ${r.status}`);
  await store?.put(url, r.clone()).catch(() => undefined);
  return r.arrayBuffer();
}
const asked = new Map<PackId, Promise<boolean>>();
/** Asks for a pack now. True once it is here; false if it could not be had (it can be asked for again). */
export function want(p: PackId): Promise<boolean> {
  if (!PACKS[p].file || !arcadeOn()) return Promise.resolve(false);
  let w = asked.get(p);
  if (!w) {
    w = bytes(urlOf(p)).then(
      (b) => {
        files.set(p, readPack(b));
        return true;
      },
      () => {
        asked.delete(p);
        return false;
      },
    );
    asked.set(p, w);
  }
  return w;
}
/** Only a screen that shows them asks for these (`want`): before the game, the park, the tackles of ONE ON ONE, and the scenes of a career. No game fetches them. */
export const ON_ASKING = /-(pregame|park|lay|talk)$/;
const begun = new Set<Sport>();
/** Once a game is running: the sport's packs, one after another, out of the way of everything else. */
export function packsSoon(sport: Sport, after = 5000) {
  if (begun.has(sport) || !arcadeOn() || typeof window === "undefined") return;
  begun.add(sport);
  const list = (Object.keys(PACKS) as PackId[]).filter((p) => sportOf(p) === sport && PACKS[p].file && !ON_ASKING.test(p));
  const wait = (ms: number) => new Promise<void>((ok) => setTimeout(ok, ms));
  void (async () => {
    await wait(after);
    for (let go = 0; go < 3; go++) {
      let all = true;
      for (const p of list) {
        if (!(await want(p))) all = false;
        await wait(250);
      }
      if (all) break;
      await wait(20000);
    }
    begun.delete(sport);
    // Older versions of the packs are thrown away.
    if (typeof caches === "undefined") return;
    const now = new Set((Object.keys(PACKS) as PackId[]).map((p) => new URL(urlOf(p), location.href).href));
    const store = await caches.open(STORE).catch(() => null);
    for (const k of (await store?.keys()) ?? []) if (!now.has(k.url)) await store!.delete(k);
  })().catch(() => undefined);
}
