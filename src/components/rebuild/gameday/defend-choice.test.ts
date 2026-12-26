import { describe, expect, it } from "vitest";
import { type AskedD, chooseDefend, DEFENDS, defends, within } from "./defend-choice";

const ask = (stance: AskedD["stance"], ends: AskedD["ends"], ahead: number, right: number, high: number, more: Partial<AskedD> = {}): AskedD => ({ n: 1, stance, ends, at3: { ahead, right, high }, hands: "both", foe: null, ...more });

describe("what a defender makes of a ball", () => {
  it("a hand that is there anyway: every one of them is found for a ball where its own hand is", () => {
    for (const [id, m] of Object.entries(DEFENDS)) {
      const c = ask(m.feet === "grass" ? "stand" : m.feet, m.end, ...m.at, { hands: m.one ? "right" : "both", foe: m.behind ? ({ id: "wr", far: 1, hands: true, up: true } as AskedD["foe"]) : null });
      expect(defends(c).some((x) => x.id === id && Math.hypot(x.left.ahead, x.left.right, x.left.up) < 0.01), id).toBe(true);
    }
  });
  it("picks it only when the rules say it is his, and goes for it even when he is short", () => {
    for (const ends of ["knocked", "robbed", "short"] as const) expect(DEFENDS[chooseDefend(ask("jump", ends, 0.2, 0, 1.1), [])!.id]!.end).toBe("knocked");
    expect(DEFENDS[chooseDefend(ask("jump", "caught", 0.05, 0, 1.12), [])!.id]!.end).toBe("caught");
  });
  it("mirrors: the same ball on the other side is the same move turned over", () => {
    const [a, b] = [1, -1].map((s) => chooseDefend(ask("jump", "knocked", 0.15, 0.3 * s, 0.8, { hands: s > 0 ? "right" : "left" }), [])!);
    expect(a!.id).toBe(b!.id);
    expect(a!.flip).not.toBe(b!.flip);
  });
  it("never the same twice running where another will do", () => {
    const last: string[] = [];
    for (let i = 0; i < 12; i++) {
      const id = chooseDefend(ask("jump", "knocked", 0.21, 0.03, 1.1, { n: i }), last)!.id;
      expect(id).not.toBe(last[0]);
      last.unshift(id);
    }
  });
  it("a hand past a man's shoulder needs a man", () => {
    expect(defends(ask("jump", "knocked", 0.4, -0.09, 0.86)).some((x) => x.id === "dfBehind")).toBe(false);
  });
  it("always goes for one he doesn't get to, in a jump, wherever it is", () => {
    for (const [a, r, h] of [[-1.2, -0.1, 1.4], [0.6, 0.75, 1.1], [-0.33, -0.13, 1], [2, 0, 0.4]] as const) expect(chooseDefend(ask("jump", "short", a, r, h), []), `${a} ${r} ${h}`).not.toBeNull();
    const w = within({ ahead: 2, right: 0, high: 0.82 });
    expect(w.ahead).toBeCloseTo(0.4);
  });
  it("a ball that hops between them has his hand on it as well: one that is there, or none of these", () => {
    const foe = { id: "wr", far: 0.9, hands: true, up: true, ends: "bobbled" } as unknown as AskedD["foe"];
    expect(chooseDefend(ask("jump", "robbed", -0.9, 0.9, 1.6, { foe }), [])).toBeNull();
    const c = chooseDefend(ask("jump", "robbed", 0.2, 0.05, 1.1, { foe }), [])!;
    expect(Math.hypot(c.left.ahead, c.left.right)).toBeLessThan(0.3);
  });
  it("laid out he is like anybody", () => {
    for (const st of ["dive", "stretch"] as const) for (const e of ["caught", "knocked", "short"] as const) expect(chooseDefend(ask(st, e, 0.3, -0.3, 0.6), [])).toBeNull();
  });
  it("has nothing for a ball he is nowhere near", () => {
    expect(chooseDefend(ask("stand", "knocked", 1.5, 0, 2.2), [])).toBeNull();
  });
});
