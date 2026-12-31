/**
 * Their faces while they play (arcade): teeth at the rim, a roar after a dunk, a block or a basket with the foul, a wince for the man under it, and a
 * calm face again a moment later. Before this all ten had the same blank face from the tip to the horn.
 *
 * Only the look: it reads what the rules say has happened and says nothing back. A face is only numbers his head's paint reads (athlete/mood.ts), so
 * there is nothing to download or build, and whoever has no arcade head stays as he was.
 */
import type { Ent, Ev } from "@/lib/rebuild/nba/play/sim";
import type { Athlete } from "../../athlete/athlete";
import { Face, type Features } from "../../athlete/mood";
import { GRIN, JAW, SHOUT, WINCE } from "./scene-faces";

type Look = Partial<Features>;
/** On his way up to the rim: teeth together, brows down. */
export const TEETH: Look = { open: 0.42, smile: 0.35, teeth: 1, wide: 0.45, brow: -0.35, inner: -0.8, eyes: -0.25, under: 0.5, fold: 0.8, frown: 0.8 };
/** After it: at the top of his voice. */
export const ROAR: Look = { open: 1, smile: 0.35, teeth: 1, wide: 0.25, brow: -0.1, inner: -0.75, eyes: -0.2, under: 0.6, fold: 1, frown: 0.8 };
/** Letting go of a jumper: his eyes on it, lips together. */
export const AIM: Look = { press: 0.45, eyes: 0.25, brow: 0.15, up: 0.5, frown: 0.2 };
export const WHAT: Look = { open: 0.5, smile: -0.45, wide: -0.1, brow: 0.9, inner: 0.7, eyes: 0.5, frown: 0.4 };
export const OH: Look = { open: 0.75, smile: -0.4, wide: -0.4, brow: 1.1, inner: 0.3, eyes: 0.8 };

const ROAR_WIDE: Look = { ...ROAR, eyes: 0.6, brow: 0.6, inner: -0.2, frown: 0 };
const CHEER: Look = { open: 0.7, smile: 1, teeth: 1, wide: 0.5, brow: 0.7, eyes: 0.5, under: 0.6, fold: 0.8 };
const SUNK: Look = { open: 0.1, smile: -0.8, brow: 0.3, inner: 0.9, eyes: -0.6, frown: 0.5 };
/** What it is worth, so a small thing never takes a big one off his face; steps it stays (60 a second). */
interface Worn {
  f: Look;
  rank: number;
  to: number;
}
type Man = Pick<Ent, "i" | "side" | "team" | "shot" | "jump" | "down">;

/** Pure: who wears what. By the rules' own steps, so it stands still when the game does. */
export class PlayLooks {
  private readonly on = new Map<number, Worn>();
  private basket: { e: number; n: number; under: number | undefined } | null = null;
  private put(e: number | undefined, f: Look, rank: number, n: number, steps: number) {
    if (e === undefined || e < 0) return;
    const w = this.on.get(e);
    if (!w || w.to <= n || rank >= w.rank) this.on.set(e, { f, rank, to: n + steps });
  }
  hears(ev: Ev) {
    const n = ev.n;
    if (ev.k === "make" && ev.kind !== "ft") {
      const under = ev.under ?? ev.over;
      this.basket = { e: ev.e, n, under };
      if (ev.kind === "dunk") (this.put(ev.e, ROAR, 3, n, 105), this.put(under, WINCE, 3, n, 90));
      else if (ev.pts === 3 || ev.oop) this.put(ev.e, GRIN, 1, n, 80);
    } else if (ev.k === "block") (this.put(ev.by, ROAR, 3, n, 95), this.put(ev.e, WHAT, 2, n, 70));
    else if (ev.k === "foul") {
      // (With the basket, before or after the whistle: the best thing there is.)
      const and1 = ev.shots === 1 || (this.basket?.e === ev.on && n - this.basket.n < 50);
      if (and1) this.put(ev.on, ROAR, 4, n, 85);
      else this.put(ev.on, WINCE, 2, n, 60);
      this.put(ev.by, WHAT, 2, n, 100);
    } else if (ev.k === "steal") (this.put(ev.by, GRIN, 1, n, 60), this.put(ev.e, WHAT, 1, n, 50));
    else if (ev.k === "down") this.put(ev.e, OH, 2, n, 75);
    // (Somebody else has his place now.)
    else if (ev.k === "sub") this.clear();
  }
  /** His face at step `n`, or null for his own. */
  of(e: Man, n: number): Look | null {
    let w = this.on.get(e.i);
    // (Another game, or an older moment of this one.)
    if (w && w.to - n > 130) (this.on.delete(e.i), (w = undefined));
    const s = e.shot;
    // (At the line it is over.)
    if (s && s.kind === "ft") return AIM;
    if (w && w.to > n && w.rank > 1) return w.f;
    if (s && s.kind === "dunk") return TEETH;
    if (s && s.kind === "layup") return JAW;
    if (s && s.kind === "jumper") return AIM;
    if (w && w.to > n) return w.f;
    if (w) this.on.delete(e.i);
    return e.jump > 0 && !s ? JAW : null;
  }
  /** The last horn, held: the winners at the top of their voices with their eyes wide, the losers sunk. Told again every picture. */
  horn(i: number, won: boolean, n: number) {
    this.on.set(i, { f: !won ? SUNK : i % 2 ? CHEER : ROAR_WIDE, rank: 9, to: n + 100 });
  }
  /** He is shouting about it just now. */
  roars(i: number, n: number) {
    const w = this.on.get(i);
    return !!w && w.f === ROAR && w.to > n && w.to - n <= 130;
  }
  clear() {
    this.on.clear();
    this.basket = null;
  }
}

/** The ten on the floor. `frame` once a picture; `off` when a scene has their faces. */
export class PlayFaces {
  readonly looks = new PlayLooks();
  private readonly of = new WeakMap<Athlete, { face: Face; t: number }>();
  private readonly live = new Set<Athlete>();
  frame(ents: readonly Man[], rigs: readonly { built: Athlete | null }[], n: number, dt: number) {
    for (const e of ents) {
      const a = rigs[e.i]?.built;
      if (!a) continue;
      const f = this.looks.of(e, n);
      if (!f && !this.live.has(a)) continue;
      let w = this.of.get(a);
      if (!w) this.of.set(a, (w = { face: new Face(a, 0, false), t: 0 }));
      this.live.add(a);
      w.face.wears(f ?? {});
      // (Quicker than in a scene: a dunk is over in half a second.)
      w.face.frame(dt * 1.7);
      // (Back to his own: a second later nothing of it is left, and he costs nothing again.)
      w.t = f ? 0 : w.t + dt;
      if (w.t > 0.8) (w.face.still(), w.face.frame(0), this.live.delete(a));
    }
  }
  off() {
    for (const a of this.live) {
      const w = this.of.get(a);
      if (w) (w.face.feels("calm"), w.face.still(), w.face.frame(0));
    }
    this.live.clear();
    this.looks.clear();
  }
}
