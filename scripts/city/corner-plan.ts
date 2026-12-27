/**
 * When anything is heard on the City's first corner, and from where. Pure: time goes in, what starts next comes out, so an hour of it can be looked
 * at in a test. Nothing is on a clock: everybody has a time of their own, and leaves gaps. By night the gulls are gone, the crickets sing, fewer
 * people talk, and one man is alone with the ball.
 */
import type { Rand } from "@/components/rebuild/gameday/audio/bodies";

export type Thing = "wave" | "gull" | "man" | "woman" | "child" | "laugh" | "turned" | "palms" | "mast" | "cricket" | "ballSoft" | "ballHard" | "net" | "rim" | "shoe" | "hands" | "arena";
export interface Cue {
  what: Thing;
  /** Which of its kinds, 0 to 1 (of however many there are). */
  pick: number;
  at: number;
  vol: number;
  /** −1 left, 1 right. */
  pan: number;
  /** 0 beside you, 1 at the end of the town. */
  far: number;
  rate: number;
}
/** Where things are, for somebody who stands behind you and looks down the street to the sea (corner-scene.ts). */
export const PLACE = { sea: 0, stand: 0.5, court: 0.68, shops: -0.55, tram: -0.05, music: -0.3 } as const;

/** One who has things to do: does them, and says when he is next. */
type Doer = { day: boolean; night: boolean; at: number; go: (t: number, night: boolean) => number };

export class CornerPlan {
  private out: Cue[] = [];
  private doers: Doer[];
  constructor(private readonly r: Rand, start = 0) {
    const r0 = (a: number, b: number) => start + this.in(a, b);
    this.doers = [
      { day: true, night: true, at: r0(-1.5, 0.5), go: (t, n) => (this.say("wave", t, 0.17 * this.in(0.55, 1) * (n ? 0.85 : 1), this.in(-0.5, 0.5), 0.35), t + (n ? this.in(7, 10.5) : this.in(5.6, 8.6))) },
      // (Smaller ones in between, farther along the beach.)
      { day: true, night: true, at: r0(1.5, 4), go: (t, n) => (this.say("wave", t, 0.06 * this.in(0.5, 1), this.in(-0.9, 0.9), 0.55, this.in(1.05, 1.2)), t + (n ? this.in(6, 10) : this.in(4, 7.5))) },
      { day: true, night: false, at: r0(2, 5), go: (t) => (this.say("gull", t, this.r() < 0.4 ? 0.14 : 0.06, this.in(-0.85, 0.85), this.in(0.35, 0.65), this.in(0.94, 1.06)), t + (this.r() < 0.3 ? this.in(2, 4) : this.in(9, 22))) },
      { day: true, night: true, at: r0(0.6, 1.5), go: (t, n) => this.talk(t, PLACE.stand - 0.12, 0.16, 0.3, n ? [9, 20] : [3, 8]) },
      { day: true, night: false, at: r0(5, 9), go: (t) => this.talk(t, PLACE.shops, 0.12, 0.42, [5, 12]) },
      { day: true, night: false, at: r0(8, 14), go: (t) => (this.say("child", t, 0.12, this.in(0.55, 0.8), 0.5), t + (this.r() < 0.25 ? this.in(1.2, 2) : this.in(13, 28))) },
      { day: true, night: true, at: r0(4, 9), go: (t, n) => (this.say("turned", t, n ? 0.075 : 0.095, PLACE.stand, 0.06), t + (n ? this.in(13, 28) : this.r() < 0.3 ? this.in(1.4, 2.2) : this.in(8, 17))) },
      { day: true, night: true, at: r0(3, 8), go: (t) => (this.say("palms", t, 0.075, this.in(-0.5, 0.6), 0.15), t + this.in(9, 17)) },
      { day: true, night: true, at: r0(2, 7), go: (t) => (this.say("mast", t, 0.02, this.in(-0.3, 0.35), 0.45), t + this.in(7, 16)) },
      { day: true, night: true, at: r0(0.8, 2), go: (t, n) => this.court(t, n) },
      { day: false, night: true, at: r0(0.5, 3), go: (t) => (this.say("cricket", t, 0.018, -0.6, 0.05), t + this.in(8, 17)) },
      { day: false, night: true, at: r0(3, 7), go: (t) => (this.say("cricket", t, 0.015, 0.7, 0.08, 1.06), t + this.in(9, 19)) },
      { day: false, night: true, at: r0(18, 40), go: (t) => (this.say("arena", t, this.in(0.09, 0.15), -0.2, 0.93), t + this.in(35, 80)) },
    ];
  }
  private in(a: number, b: number) {
    return a + (b - a) * this.r();
  }
  private say(what: Thing, at: number, vol: number, pan: number, far: number, rate = this.in(0.97, 1.03)) {
    this.out.push({ what, pick: this.r(), at, vol, pan: Math.max(-1, Math.min(1, pan)), far, rate });
  }
  /** Two of them, turn about, for a while; then nobody says anything. */
  private talk(from: number, pan: number, vol: number, far: number, rest: readonly [number, number]): number {
    const end = from + this.in(8, 17);
    let [t, who] = [from, this.r() < 0.5];
    while (t < end) {
      const laughs = this.r() < 0.14;
      this.say(laughs ? "laugh" : who ? "man" : "woman", t, vol, pan + (who ? 0.08 : -0.08), far, this.in(0.94, 1.06));
      t += this.in(0.9, 2.4);
      if (this.r() < 0.75) who = !who;
    }
    return t + this.in(...rest);
  }
  /** He dribbles, goes, shoots; it bounces away until somebody has it. By night he is alone and takes his time. */
  private court(from: number, night: boolean): number {
    const [pan, far, v, pace] = [PLACE.court, 0.42, 0.21, night ? 0.58 : 0.46];
    const p = (what: Thing, t: number, k: number, side = 0) => this.say(what, t, v * k, pan + side, far, this.in(0.96, 1.04));
    let t = from;
    const n = 3 + Math.floor(this.r() * 6), side = this.in(-0.15, 0.08);
    for (let k = 0; k < n; k++) {
      const hard = k > n - 3;
      p(hard ? "ballHard" : "ballSoft", t, hard ? 0.95 : 0.7, side + k * 0.02);
      if (!night && this.r() < 0.3) p("shoe", t + this.in(0.1, 0.3), 0.3, side);
      t += (hard ? 0.78 : 1) * pace * this.in(0.92, 1.08);
    }
    t += this.in(0.95, 1.2);
    const goes = this.r() < 0.55;
    p(goes ? "net" : "rim", t, 0.82, 0.12);
    let [b, h] = [t + (goes ? 0.42 : 0.75), 0.55];
    for (let k = 0, m = 2 + Math.floor(this.r() * 3); k < m; k++, b += h, h *= 0.76) p("ballSoft", b, 0.6 * 0.8 ** k, 0.12 - k * 0.05);
    p("hands", b, 0.4);
    return b + (night ? this.in(1.6, 4.5) : this.in(0.5, 2));
  }

  /** Everything that starts before `until`, in order. */
  next(until: number, night: boolean): Cue[] {
    for (const d of this.doers) {
      // (Not his hour: he waits, and doesn't make up for it when it comes.)
      if (night ? !d.night : !d.day) {
        d.at = Math.max(d.at, until + 0.5);
        continue;
      }
      while (d.at < until) d.at = Math.max(d.at + 0.2, d.go(d.at, night));
    }
    const now = this.out.filter((c) => c.at < until).sort((a, b) => a.at - b.at);
    this.out = this.out.filter((c) => c.at >= until);
    return now;
  }
  /** What had been meant for later is dropped (the hour has changed; it was off for a while), and it goes on from here. */
  from(t: number) {
    this.out = [];
    for (const d of this.doers) d.at = Math.max(d.at, t + this.in(0.2, 5));
  }
}
