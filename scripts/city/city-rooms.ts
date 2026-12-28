/**
 * City · what is heard inside a room of Coral Street, over the muffled street: two who talk and the next chair's
 * clippers at FRESH CUTS, somebody else's pack torn at PACK DAY, the till at DRIP SHOP. Pure: time goes in, what
 * starts next comes out, and the till is made here. His own cut and his own pack sound on their pages (audio/rooms.ts).
 */
import { RATE, type Rand } from "@/components/rebuild/gameday/audio/bodies";

export type RoomName = "DRIP SHOP" | "FRESH CUTS" | "PACK DAY" | "THE SHOE WALL" | "YOUR PLACE";
export type RoomThing = "man" | "woman" | "laugh" | "clippers" | "tear" | "till";
export interface RoomCue {
  what: RoomThing;
  at: number;
  vol: number;
  /** −1 left, 1 right. */
  pan: number;
}

/** Each thing of a room: when it is first heard, and how long until the next (seconds, from and to). */
type Own = {
  what: "talk" | "clippers" | "tear" | "till";
  first: number;
  every: [number, number];
  pan: number;
};
const IN: Partial<Record<RoomName, readonly Own[]>> = {
  "FRESH CUTS": [
    { what: "talk", first: 0.8, every: [5, 11], pan: 0.45 },
    { what: "clippers", first: 2, every: [4, 9], pan: -0.5 },
  ],
  "PACK DAY": [
    { what: "tear", first: 2.5, every: [6, 13], pan: -0.55 },
    { what: "talk", first: 5, every: [12, 22], pan: 0.4 },
  ],
  "DRIP SHOP": [
    { what: "till", first: 2.2, every: [13, 26], pan: -0.4 },
    { what: "talk", first: 6, every: [10, 20], pan: 0.3 },
  ],
};

export class RoomPlan {
  private doers: { own: Own; at: number }[] = [];
  private out: RoomCue[] = [];
  constructor(private readonly r: Rand) {}
  private in(a: number, b: number) {
    return a + (b - a) * this.r();
  }
  /** Through a door at `t` (null: out into the street). */
  enter(room: RoomName | null, t: number) {
    this.out = [];
    this.doers = ((room && IN[room]) || []).map((own) => ({ own, at: t + own.first }));
  }
  private say(what: RoomThing, at: number, vol: number, pan: number) {
    this.out.push({ what, at, vol, pan });
  }
  /** Everything that starts before `until`, in order. */
  next(until: number): RoomCue[] {
    for (const d of this.doers) {
      while (d.at < until) {
        const { what, pan, every } = d.own;
        let t = d.at;
        if (what === "talk") {
          let who = this.r() < 0.5;
          for (let k = 0, n = 2 + Math.floor(this.r() * 4); k < n; k++) {
            const said = this.r() < 0.12 ? "laugh" : who ? "man" : "woman";
            this.say(said, t, 0.045, pan + (who ? 0.1 : -0.1));
            t += this.in(0.9, 2.2);
            who = !who;
          }
        } else if (what === "clippers") this.say("clippers", t, 0.022, pan);
        else if (what === "tear") {
          for (let k = 0; k < 4; k++) this.say("tear", t + k * 0.12, 0.05, pan);
        } else this.say("till", t, 0.05, pan);
        d.at = t + this.in(...every);
      }
    }
    const now = this.out.filter((c) => c.at < until).sort((a, b) => a.at - b.at);
    this.out = this.out.filter((c) => c.at >= until);
    return now;
  }
}

/** A shop's till: the key knocks, the drawer jumps out, and its little bell rings. Peak 1 at most. */
export function till(r: Rand): Float32Array<ArrayBuffer> {
  const o = new Float32Array(Math.round(0.9 * RATE));
  let low = 0;
  for (let i = 0; i < o.length; i++) {
    const t = i / RATE;
    low += (r() * 2 - 1 - low) * 0.18;
    let x = 0;
    // (Two keys, then the drawer running out to its stop.)
    for (const at of [0.01, 0.1]) if (t >= at) x += low * 1.6 * Math.exp(-(t - at) / 0.006);
    if (t >= 0.2 && t < 0.36) x += low * 0.5;
    if (t >= 0.36) x += low * 1.8 * Math.exp(-(t - 0.36) / 0.02);
    if (t >= 0.22) {
      const u = t - 0.22;
      for (const [f, a, gone] of [
        [2093, 0.45, 0.28],
        [4186, 0.2, 0.16],
        [5640, 0.09, 0.09],
      ] as const)
        x += Math.sin(2 * Math.PI * f * u) * a * Math.exp(-u / gone) * Math.min(1, u / 0.002);
    }
    o[i] = Math.max(-1, Math.min(1, x)) * Math.min(1, (o.length - i) / 1200);
  }
  return o;
}

/** How loud the bay is from where he stands (z: the sea is toward −z, the street runs from 31 down to −72). */
export const seaFrom = (z: number): number =>
  0.6 + 1.5 * Math.max(0, Math.min(1, (31 - z) / 103)) ** 1.5;
