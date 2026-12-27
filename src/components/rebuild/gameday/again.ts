/**
 * A great catch or a hurdle once more, slowly and from the side (ONE ON ONE, TWO ON TWO). The down is not filmed: a twin of it with the same luck is made beside it, every press is noted
 * with the step it came in, and afterwards the twin plays it again. So nothing of the real one is touched or counted twice. Stands the twin anywhere else than the real one did, there is
 * no replay. A tap ends it; never after two balls in a row.
 */
import type { AirPractice } from "@/lib/rebuild/play/air-practice";
import { FIELD_W } from "@/lib/rebuild/play/design";
import type { RunMove } from "@/lib/rebuild/play/air-practice";
import type { CamWant } from "./stage3d";

/** Off, there is none; turning it on is this one line, once Cory has seen it. */
export const AGAIN = { on: false, /** Steps before the moment and after it, and how fast they pass. */ before: 42, after: 36, pace: 0.5 };
/** (Pages on this PC can look at it early with ?again=1; that is not in the app people get.) */
const early = (): boolean => import.meta.env?.DEV === true && typeof window !== "undefined" && window.location.search.includes("again=1");
export const againOn = (): boolean => AGAIN.on || early();

const TOLD = ["thumb", "run", "press", "snap", "throwTo2"] as const;
type Any = Record<string, (...a: unknown[]) => unknown>;
type Call = readonly [step: number, name: string, args: unknown[]];

export class Again {
  private calls: Call[] = [];
  private stood: number[] = [];
  private inside = 0;
  private steps = 0;
  private told = 0;
  /** The step the great thing happens in; whose it is. */
  at: number | null = null;
  what: "catch" | "hurdle" | null = null;
  /** The side it is seen from: not the one the other man is on, unless a fence is there. */
  private from: 1 | -1 = 1;
  /** No room there: seen more from behind, so that the other man stands beside him and not before him. */
  private tight = false;
  constructor(readonly real: AirPractice, readonly twin: AirPractice) {
    const r = real as unknown as Any;
    for (const name of TOLD) {
      const does = r[name];
      if (typeof does !== "function") continue;
      r[name] = (...a: unknown[]) => {
        if (!this.inside) this.calls.push([this.steps, name, a]);
        return this.within(() => does.apply(real, a));
      };
    }
    const steps = r["step"]!;
    r["step"] = (...a: unknown[]) => {
      const out = this.within(() => steps.apply(real, a));
      this.steps++;
      this.stood.push(real.wr.x, real.wr.y);
      this.sees();
      return out;
    };
  }
  private within<T>(does: () => T): T {
    this.inside++;
    try {
      return does();
    } finally {
      this.inside--;
    }
  }
  private looks() {
    const s = this.real, m = s.wr, c = s.ents.filter((e) => e.side !== m.side).sort((a, b) => Math.hypot(a.x - m.x, a.y - m.y) - Math.hypot(b.x - m.x, b.y - m.y))[0];
    this.from = c && c.x > m.x ? -1 : 1;
    if (m.x + this.from * 8 < 0 || m.x + this.from * 8 > FIELD_W) (this.from = this.from === 1 ? -1 : 1), (this.tight = true);
    else this.tight = false;
  }
  /** Is this it? The hurdle comes after the catch, and is what one wants to see then. */
  private sees() {
    const s = this.real, e = s.end, move = (s as { move?: RunMove | null }).move;
    if (this.what === null && e && (s.mode === "corner" || s.me.side === "d" ? e.kind === "picked" && e.perfect : (e.kind === "caught" || e.kind === "saved") && (e.perfect || e.over))) (this.at = this.steps), (this.what = "catch"), this.looks();
    if (this.what !== "hurdle" && move?.kind === "hurdle" && move.won && s.me.side === "o") (this.at = this.steps), (this.what = "hurdle"), this.looks();
  }
  /** The twin, up to a moment before it; false: it isn't the same. */
  begins(): boolean {
    if (this.at === null || this.told) return false;
    const from = Math.max(1, this.at - AGAIN.before);
    while (this.told < from) this.step();
    return Math.abs(this.twin.wr.x - this.stood[from * 2 - 2]!) + Math.abs(this.twin.wr.y - this.stood[from * 2 - 1]!) < 1e-6;
  }
  private n = 0;
  step() {
    const t = this.twin as unknown as Any;
    for (; this.n < this.calls.length && this.calls[this.n]![0] <= this.told; this.n++) t[this.calls[this.n]![1]]?.(...this.calls[this.n]![2]);
    this.twin.step();
    this.told++;
  }
  /** How far through it is, 0 to 1. */
  get through() {
    return this.at === null ? 1 : Math.max(0, Math.min(1, (this.told - this.at + AGAIN.before) / (AGAIN.before + AGAIN.after)));
  }
  get over() {
    return this.at === null || this.told >= Math.min(this.at + AGAIN.after, this.steps);
  }
  /** Low, from the side there is more field on, and coming round a little as it goes. */
  shot(): CamWant {
    const m = this.twin.wr;
    return { fx: m.x, fy: m.y, back: 8.9, height: 2.2, ahead: 0, lookUp: 2.4, speed: 7, orbit: this.from * (this.tight ? 0.65 - this.through * 0.35 : 1.35 - this.through * 0.55), round: true, flip: false, lift: 0, pan: 1 };
  }
}
