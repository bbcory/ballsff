import { describe, expect, it } from "vitest";
import type { Man } from "@/lib/rebuild/play/air";
import { PairMan, type Played } from "./air-pair";

const T = 3;
function rig() {
  const did: string[] = [], frames: number[] = [];
  const r: Played & { did: string[]; frames: number[]; doing: string } = { doing: "", did, frames, show: (id) => (did.push(id), (r.doing = id), true), frame: (f) => (frames.push(f), f >= 31), quit: () => void (did.push("quit"), (r.doing = "")) };
  return r;
}
const man = (id: string, side: "o" | "d", x: number, foe: string, ends: string, n: number, more: object = {}) =>
  ({ id, side, tall: T, x, y: 0, vx: 0, vy: 0, dir: 0, stick: [0, 0], down: 0, leap: {}, contact: { n, who: id, at: 1, t: 1.2, press: 1, lands: 1.56, stance: "jump", ends, hands: "both", at3: { ahead: 0.2, right: 0, high: 1.1 }, body: { x, y: 0, up: 1.2, dir: 0, speed: 0 }, foe: { id: foe, far: 0.85, hands: true, up: true }, ...more } }) as unknown as Man;

describe("two men up for one ball, as they are played", () => {
  it("both get their half, are moved once, have the ball at the same frame and are down when the rules say", () => {
    const wr = man("wr", "o", 0, "cb", "caught", 1), cb = man("cb", "d", -0.6, "wr", "robbed", 2), a = new PairMan(), b = new PairMan(), [ra, rb] = [rig(), rig()];
    let moved = 0;
    for (let t = 1; t < 1.7; t += 1 / 60) {
      a.step(ra, wr, cb, t, () => void moved++);
      b.step(rb, cb, wr, t, () => void moved++);
    }
    expect([ra.did[0], rb.did[0]]).toEqual(["twOver", "twUnder"]);
    expect(moved).toBe(2);
    const at = (r: ReturnType<typeof rig>, t: number) => r.frames[Math.round((t - 1) * 60)]!;
    expect(at(ra, 1.2)).toBeCloseTo(8, 0);
    expect(at(rb, 1.2)).toBeCloseTo(8, 0);
    expect(at(ra, 1.56)).toBeCloseTo(17, 0);
    for (let i = 1; i < ra.frames.length; i++) expect(ra.frames[i]! - ra.frames[i - 1]!).toBeLessThanOrEqual(1.01);
  });
  it("the same contact asked again changes nothing; a receiver alone is none of its business", () => {
    const wr = man("wr", "o", 0, "cb", "caught", 1), a = new PairMan(), r = rig();
    for (let t = 1; t < 1.3; t += 1 / 60) expect(a.step(r, wr, null, t)).toBe(false);
    expect(r.did).toEqual([]);
  });
  it("the ball decided, a corner on his feet lets the man go once, to the side he is on, and never in the air", () => {
    const wr = { id: "wr", side: "o", tall: T, x: 0.5, y: 0 } as unknown as Man, cb = { id: "cb", side: "d", tall: T, x: 0, y: 0, vx: 2, vy: 0, dir: 0, stick: [1, 0], down: 0, leap: {}, contact: null, yields: true } as unknown as Man, a = new PairMan(), r = rig();
    a.step(r, cb, wr, 1);
    expect(r.did).toEqual([]);
    for (let t = 1.1; t < 1.6; t += 1 / 60) a.step(r, { ...cb, leap: null } as Man, wr, t);
    expect(r.did).toEqual(["twLetGo"]);
  });
  it("lets go when something else has him, and when he wants on after his landing", () => {
    const cb = man("cb", "d", 0, "wr", "knocked", 1), a = new PairMan(), r = rig();
    a.step(r, cb, null, 1.02);
    expect(a.on).toBe(true);
    r.doing = "abSide";
    expect(a.step(r, cb, null, 1.05)).toBe(false);
    const b = new PairMan(), q = rig();
    for (let t = 1; t < 1.5; t += 1 / 60) b.step(q, cb, null, t);
    const on = { ...cb, leap: null, contact: null, stick: [0, 1] } as unknown as Man;
    for (let t = 1.56; t < 1.8; t += 1 / 60) b.step(q, on, null, t);
    expect(q.did.at(-1)).toBe("quit");
  });
});
