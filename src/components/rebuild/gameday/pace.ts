/**
 * Football's picture levels, and the watch that turns them down on a phone that can't keep up. Pure (no three.js), so
 * it can be tested. 0 is everything; each step takes the most expensive thing nobody will miss next.
 */
import { arcadeOn } from "@/lib/rebuild/arcade";
import { Beat } from "./beat";

export interface Tier {
  /** Pixels per point, at most. */
  pixels: number;
  /** Smooth edges: samples a pixel. */
  edges: number;
  /** Shadow picture size (0 = just the soft spot under each man), how soft, and how often it is redrawn. */
  shadow: number;
  soft: number;
  every: number;
  /** Steps in the glow (0 = none). */
  glow: number;
  /** Blur behind (and in front of) a close-up. */
  blur: boolean;
  /** Blades of grass that catch the light. */
  grass: boolean;
}
export const TIERS: readonly Tier[] = [
  { pixels: 2, edges: 4, shadow: 2048, soft: 3.2, every: 1, glow: 4, blur: true, grass: true },
  { pixels: 1.6, edges: 4, shadow: 1024, soft: 2, every: 1, glow: 4, blur: true, grass: true },
  { pixels: 1.35, edges: 2, shadow: 1024, soft: 1.6, every: 2, glow: 3, blur: false, grass: true },
  { pixels: 1.1, edges: 0, shadow: 0, soft: 1, every: 1, glow: 0, blur: false, grass: false },
];

/** This level with that many smooth-edge samples instead of its own. The same object every time, or a picture of the same size is made anew for nothing. */
const others = new Map<string, Tier>();
export function keepEdges(t: Tier, edges: number): Tier {
  if (t.edges === edges) return t;
  const key = `${TIERS.indexOf(t)}|${edges}`, was = others.get(key);
  if (was) return was;
  const made = { ...t, edges };
  others.set(key, made);
  return made;
}

/**
 * The men the camera sits behind, drawn a size finer (hands, arms, helmet). `on` is the one switch. `men` is how many of them at each level
 * above: a phone that gets slow goes from six to three to none by itself.
 * New look only: with it off nobody is drawn finer than on the live site.
 */
export const NEAR = { on: true, men: [6, 3, 0, 0] };
/** Who, the ones right in front of the camera first: the quarterback, the back, the center, then the rest of the line. */
const FRONT = ["QB", "RB", "OL2", "OL1", "OL3", "OL0"];
export const nearMan = (side: string, role: string, level: number) => NEAR.on && arcadeOn() && side === "o" && FRONT.slice(0, NEAR.men[level] ?? 0).includes(role);

// (A new name, Dec 27, 2026: under the old one good phones were kept as slow ones, for how long they had loaded.)
const KEY = "bb-field-look-2";
const KEEP = 14 * 86400_000;
/** The level this phone settled on last time (kept two weeks), so it doesn't stutter its way down again every game. */
export function savedTier(now = Date.now()): number {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "null") as { q?: number; at?: number } | null;
    return v && typeof v.q === "number" && now - (v.at ?? 0) < KEEP ? Math.max(0, Math.min(TIERS.length - 1, Math.round(v.q))) : 0;
  } catch {
    return 0;
  }
}
export function saveTier(q: number, now = Date.now()) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ q, at: now }));
  } catch {
    // Private browsing: it finds its level again next time.
  }
}

/** A new level is a new screen and a new shadow picture, one long picture (100 to 250 ms) on some phones: never while the ball is live, or it is the snap that hangs. This long it waits at most (seconds). */
export const HOLDS = 9;
/** Nothing to miss: before the snap, or a moment after the whistle. */
export const calmNow = (phase: string, over: number, held: number, crawls = false): boolean => crawls || phase === "pre" || over > 0.5 || held > HOLDS;
/** Under 20 pictures a second for two seconds: such a phone is helped at once, whatever is going on. (One more long picture is nothing there.) */
export class Crawl {
  private last = -1;
  private slow = 0;
  /** Once a picture. True while it crawls. */
  tick(now: number): boolean {
    const gap = this.last < 0 ? 0 : now - this.last;
    this.last = now;
    // (More than a second is a pause or a phone call, not a slow phone. A few quick pictures between slow ones don't make it a fast one.)
    if (gap <= 1000) this.slow = gap > 50 ? Math.min(4000, this.slow + gap) : Math.max(0, this.slow - gap * 2);
    return this.slow >= 2000;
  }
  /** Still loading: that says nothing. */
  reset() {
    [this.last, this.slow] = [-1, 0];
  }
}

/** Slower than this (about 48 pictures a second) for a stretch and the picture gets lighter. */
const SLOW = 21;
/** How long it has to be slow, and how long a new level gets before it is judged. */
const PATIENCE = 1100;
const SETTLE = 900;

/**
 * Watches the time between pictures. `tick(now)` gives back the new level when it changes. A phone in Low Power Mode is
 * held to 30 a second whatever it draws: that is told by how even it is (beat.ts). Where it can't be told, a lighter picture is
 * tried; if it didn't make it any faster it is undone and 30 becomes the mark to beat.
 */
export class Pace {
  private readonly beat = new Beat();
  private idle = -1;
  private last = -1;
  private avg = 16;
  private slow = 0;
  private wait = 1500;
  private before = 0;
  private from = -1;
  private mark = SLOW;
  private gap = false;
  constructor(public level = 0) {}
  /** It is still loading: how slow that is says nothing about how it will play. Counts from the start again afterwards. */
  skip(now = -1) {
    // (Nothing is drawn meanwhile: that is how fast this phone goes by itself.)
    if (now >= 0 && this.idle >= 0) this.beat.blank(now - this.idle);
    this.idle = now;
    this.last = -1;
    this.slow = 0;
    this.gap = false;
    if (this.from < 0) this.avg = 16;
    this.wait = Math.max(this.wait, SETTLE);
  }
  tick(now: number): number | null {
    let dt = now - this.last;
    const first = this.last < 0;
    this.last = now;
    this.idle = -1;
    if (!first) this.beat.drew(dt);
    // (A pause, a phone call, the first picture: not a slow phone. One long gap after another is.)
    const gap = dt > 250;
    const again = gap && this.gap;
    this.gap = gap;
    if (first || dt <= 0 || (gap && !again)) return null;
    dt = Math.min(dt, 250);
    if (this.wait > 0) {
      this.wait -= dt;
      this.avg += (Math.min(dt, 60) - this.avg) * 0.08;
      if (this.wait > 0) return null;
      // Judged: did the last step help?
      if (this.from >= 0 && !this.beat.heavy && this.before > 30 && this.before < 36.5 && this.avg > this.before * 0.93 && this.avg < 36.5) {
        this.level = this.from;
        this.from = -1;
        this.mark = 39;
        this.slow = 0;
        return this.level;
      }
      this.from = -1;
      return null;
    }
    this.avg += (Math.min(dt, 60) - this.avg) * 0.05;
    // (Held at 30 by the phone itself, evenly: not slow, and nothing to try.)
    this.slow = this.avg > (this.beat.held ? 39 : this.mark) ? this.slow + dt : Math.max(0, this.slow - dt * 2);
    if (this.slow < PATIENCE || this.level >= TIERS.length - 1) return null;
    this.before = this.avg;
    this.from = this.level;
    this.slow = 0;
    this.wait = SETTLE;
    this.level++;
    return this.level;
  }
}
