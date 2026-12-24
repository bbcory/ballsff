/**
 * Which dunk or layup a man does. Every one of them fits the game's own takeoff and release, so this only changes how
 * it looks, never whether it goes in.
 *
 * Both phones in an online game have to show the same one, so the choice rests only on what both already have: what
 * has happened (the game's events, with their steps) and who he is. Never Math.random, and never where he is or how fast
 * he goes, which differ a little from phone to phone: `twoPhones` leaves the side of the floor out of it.
 */
import { CT } from "@/lib/rebuild/nba/play/court";
import type { Ent, Ev, MoveKind, PPlayer } from "@/lib/rebuild/nba/play/sim";
import type { Move } from "@/components/rebuild/athlete/athlete-data";

/** What was going on when he went up. */
export interface Scene {
  kind: "dunk" | "layup";
  /** The game step he went up on. */
  n: number;
  /** Degrees off straight down the middle (90 = along the baseline), and whether he came from his own right. */
  wide: number;
  right: boolean;
  /** Caught at the rim; off an offensive rebound; just got the ball (no run at it); the other way after a stop. */
  oop: boolean;
  put: boolean;
  quick: boolean;
  fast: boolean;
  /** The dribble move he has just made, if any. */
  move: MoveKind | null;
}
export interface Finish {
  id: Move;
  /** Flipped left to right. */
  mirror: boolean;
  /** Seconds he hangs on the rim if it goes in, and with which hands. */
  hang: number;
  both: boolean;
}

interface Row {
  id: Move;
  /** How often: 0 = not him, not now. */
  w: (p: PPlayer, s: Scene) => number;
  /** It ends in his left hand as made. */
  left?: true;
  both?: true;
  /** The longest he hangs on it. */
  hang?: number;
}
const big = (p: PPlayer) => p.ht >= 81;
const small = (p: PPlayer) => p.ht <= 76;
const when = (yes: boolean, w: number, no = 0) => (yes ? w : no);

export const DUNKS: Row[] = [
  { id: "d_one", w: () => 2.6, hang: 0.25 },
  { id: "d_two", w: (p, s) => when(big(p), 3, 1.7) * when(s.fast, 0.8, 1), both: true, hang: 0.6 },
  { id: "d_toma", w: (p, s) => when(p.a.ath >= 76, 1.8, 0.25) * when(s.fast, 1.8, 1) * when(s.quick, 0.3, 1), hang: 0.4 },
  { id: "d_wind", w: (p, s) => when(p.a.ath >= 84, 1.4) * when(s.fast, 2.4, 0.7) * when(s.quick, 0, 1) },
  { id: "d_rev", w: (p, s) => when(p.a.ath >= 72, 1.3, 0.2) * when(s.wide > 40, 1.9, 0.8), both: true, hang: 0.35 },
  { id: "d_cradle", w: (p, s) => when(p.a.ath >= 80 && !big(p), 1.5) * when(s.fast, 1.8, 0.8) * when(s.quick, 0, 1), hang: 0.25 },
  { id: "d_clutch", w: (p, s) => when(p.a.ath >= 70, 1.5, 0.4) * when(s.fast, 1.5, 1), both: true, hang: 0.45 },
  { id: "d_base", w: (p, s) => when(s.wide > 48, 3.4, 0.5) * when(big(p), 0.6, 1), hang: 0.2 },
  { id: "d_stand", w: (p, s) => when(big(p), 1.8, 0.2) * when(s.quick, 3, 0.5) * when(s.fast, 0, 1), both: true, hang: 0.3 },
  { id: "d_round", w: (p, s) => when(p.a.ath >= 68, 1.5, 0.5) * when(s.quick, 0.5, 1), hang: 0.4 },
  { id: "d_glide", w: (p, s) => when(p.a.ath >= 74 && p.ht <= 82, 1.7, 0.2) * when(s.fast, 1.8, 1) * when(s.quick, 0, 1), hang: 0.2 },
];
/** Caught in the air, and put straight back. */
const OOPS: Row[] = [
  { id: "d_oop", w: () => 3, hang: 0.45 },
  { id: "d_two", w: (p) => when(big(p), 2, 1), both: true, hang: 0.6 },
  { id: "d_rev", w: (p) => when(p.a.ath >= 76, 1.4), both: true, hang: 0.4 },
  { id: "d_toma", w: (p) => when(p.a.ath >= 80, 1.2), hang: 0.4 },
];
const PUTS: Row[] = [
  { id: "d_put", w: () => 3, hang: 0.3 },
  { id: "d_stand", w: (p) => when(big(p), 1.6, 0.8), both: true, hang: 0.4 },
  { id: "d_two", w: () => 0.9, both: true, hang: 0.5 },
];

export const LAYUPS: Row[] = [
  { id: "l_over", w: () => 2 },
  { id: "l_scoop", w: (p, s) => when(big(p), 0.5, 1.6) * when(s.fast, 1.5, 1) * when(s.quick, 0.4, 1) },
  { id: "l_roll", w: (p, s) => when(p.a.ins >= 62, 1.6, 0.6) * when(s.fast, 1.6, 1) },
  { id: "l_rev", w: (p, s) => when(s.wide > 34, 2.6, 0.5) * when(big(p), 0.5, 1) },
  { id: "l_euro", w: (p, s) => when(big(p), 0.3, 1.5) * when(s.move !== null, 1.8, 1) * when(s.fast, 1.5, 1) * when(s.quick, 0.2, 1), left: true },
  { id: "l_hop", w: (p, s) => 1.3 * when(s.move !== null, 1.6, 1) * when(s.fast, 0.4, 1) },
  { id: "l_spin", w: (p, s) => when(s.move === "spin", 5, when(p.a.hnd >= 72, 0.9, 0.2)) * when(s.fast || s.quick, 0.2, 1), left: true },
  { id: "l_float", w: (p, s) => when(small(p), 1.8, when(big(p), 0.3, 1)) * when(s.fast, 0.3, 1) },
  { id: "l_under", w: (p, s) => 1.4 * when(s.quick, 1.5, 1) * when(s.fast, 0.3, 1) },
  { id: "l_power", w: (p, s) => when(big(p), 3, when(small(p), 0.4, 1)) * when(s.quick || s.put, 2, 1) * when(s.fast, 0.3, 1) },
  { id: "l_quick", w: (p, s) => when(big(p), 0.4, 1.4) * when(s.quick, 1.5, 1) },
  { id: "l_high", w: (p) => when(small(p), 1.7, when(big(p), 0.4, 1)) },
  { id: "l_switch", w: (p, s) => when(p.a.hnd >= 66 && !big(p), 1.3, 0.2) * when(s.quick, 0.5, 1), left: true },
];

/** Career: the set he picked is what shows, every time. A set with room in it still varies inside itself. */
const CHOSEN: Record<string, Move[]> = {
  one: ["d_one", "d_glide", "d_base"],
  two: ["d_two", "d_stand", "d_clutch"],
  tomahawk: ["d_toma"],
  windmill: ["d_wind"],
  fingerroll: ["l_roll"],
  euro: ["l_euro"],
  reverse: ["l_rev"],
};
/** Career, with nothing special on: the plain ones, never one he would have to unlock. */
const PLAIN_LAY: Move[] = ["l_over", "l_power", "l_quick", "l_high", "l_scoop"];
const ROW = new Map([...DUNKS, ...OOPS, ...PUTS, ...LAYUPS].reverse().map((r) => [r.id, r]));

/** 0…1 out of a few words and numbers, the same on every phone. */
export function roll(...of: (string | number)[]): number {
  let h = 2166136261;
  for (const c of of.join("|")) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822519);
  h = Math.imul(h ^ (h >>> 13), 3266489917);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** The pick. `not` = what he, and the game, did last (newest first): not again if there is anything else. */
export function pickFinish(p: PPlayer, s: Scene, righty: boolean, st = "", not: readonly string[] = []): Finish {
  const set = CHOSEN[st];
  const rows = set ? set.map((id) => ROW.get(id)!) : s.kind === "layup" ? (p.cx ? PLAIN_LAY.map((id) => ROW.get(id)!) : LAYUPS) : s.oop ? OOPS : s.put ? PUTS : DUNKS;
  // Everybody leans to a few of his own.
  const at = rows.map((r) => ({ r, w: (set ? 1 : r.w(p, s)) * (0.45 + 1.4 * roll(p.id, r.id)) }));
  let open = at.filter((x) => x.w > 0);
  for (let k = not.length; k > 0; k--) {
    const fresh = open.filter((x) => !not.slice(0, k).includes(x.r.id));
    if (fresh.length) {
      open = fresh;
      break;
    }
  }
  let u = roll("finish", s.n, p.id) * open.reduce((t, x) => t + x.w, 0);
  const r = (open.find((x) => (u -= x.w) <= 0) ?? open[open.length - 1] ?? at[0]!).r;
  // A dunk is his strong hand; a layup is the outside one, if he has a second one worth using.
  const right = s.kind === "dunk" || p.a.hnd < 60 || s.wide < 12 ? righty : s.right;
  const h = roll("hang", s.n, p.id);
  return { id: r.id, mirror: right === !!r.left, hang: s.kind === "dunk" && r.hang && h > 0.4 ? r.hang * (0.55 + 0.75 * (h - 0.4)) * (big(p) ? 1.15 : 1) : 0, both: !!r.both };
}

/** Follows a game's events and says what each finish is. One for each court. */
export class Finishes {
  /** An online game: only what is exactly the same on both phones counts. */
  twoPhones = false;
  /** Steps when each man last: got the ball, took an offensive rebound, was thrown a lob, made a dribble move. */
  private got: number[] = [];
  private reb: number[] = [];
  private lob: number[] = [];
  private moved: { n: number; k: MoveKind }[] = [];
  /** The last time the ball went the other way off a stop. */
  private stop = -9999;
  private his = new Map<string, string[]>();
  private all: string[] = [];

  see(ev: Ev, ents: readonly Ent[], righty: (i: number) => boolean): Finish | null {
    if (ev.k === "pass") {
      this.got[ev.to] = ev.n;
      this.lob[ev.to] = ev.lob ? ev.n : -9999;
    } else if (ev.k === "reb") {
      this.got[ev.e] = ev.n;
      if (ev.off) this.reb[ev.e] = ev.n;
    }
    if (ev.k === "move") this.moved[ev.e] = { n: ev.n, k: ev.move };
    else if (ev.k === "flip") this.stop = ev.live ? ev.n : -9999;
    if (ev.k !== "gather" || (ev.kind !== "dunk" && ev.kind !== "layup")) return null;
    const e = ents[ev.e];
    if (!e) return null;
    const ago = (l: (number | undefined)[]) => ev.n - (l[ev.e] ?? -9999);
    const dx = e.x - CT.rimX;
    const mv = this.moved[ev.e];
    const two = this.twoPhones;
    const angle = two ? roll("side", ev.n) * 75 : (Math.abs(Math.atan2(dx, Math.max(0.01, e.y - CT.rimY))) * 180) / Math.PI;
    const s: Scene = {
      kind: ev.kind,
      n: ev.n,
      wide: angle,
      right: two ? (roll("hand", ev.n) < 0.7) === righty(ev.e) : dx > 0,
      oop: ev.kind === "dunk" && ago(this.lob) < 90,
      put: ago(this.reb) < 60,
      quick: ago(this.got) < 50,
      fast: ev.n - this.stop < 330,
      move: mv && ev.n - mv.n < 75 ? mv.k : null,
    };
    const mine = this.his.get(e.pl.id) ?? [];
    const f = pickFinish(e.pl, s, righty(ev.e), e.shot?.st, [...mine.slice(0, 2), ...this.all.slice(0, 1), ...mine.slice(2)]);
    this.his.set(e.pl.id, [f.id, ...mine].slice(0, 4));
    this.all = [f.id, ...this.all].slice(0, 2);
    return f;
  }
}
/** Nobody said which (the bench, a phone that joined in the middle of one). */
export const plainFinish = (p: PPlayer, kind: "dunk" | "layup", righty: boolean, st = ""): Finish => pickFinish(p, { kind, n: 0, wide: 0, right: righty, oop: false, put: false, quick: false, fast: false, move: null }, righty, st);
