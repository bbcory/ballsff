import { describe, expect, it } from "vitest";
import { darkAt, FILLS, LEAVES, leavesAt, Leaving, LOOKS, nearAt, PATIENCE, walksOff } from "./leaves";
import type { Shot } from "./opening";

describe("the walk off after his last home game", () => {
  it("he walks, stops, turns round once and goes on, facing the way he goes", () => {
    let was = leavesAt(0);
    expect([was.pace, was.turned]).toEqual([1, 0]);
    for (let t = 0.05; t <= LEAVES.all; t += 0.05) {
      const now = leavesAt(t);
      expect(now.gone).toBeGreaterThanOrEqual(was.gone);
      expect(now.turned).toBeGreaterThanOrEqual(was.turned);
      // (Never backwards or sideways: he only turns where he stands.)
      if (now.turned > 0.001 && now.turned < 1.999) expect(now.pace).toBeLessThan(0.01);
      was = now;
    }
    expect(was.turned).toBe(2);
    expect(was.pace).toBe(1);
  });
  it("the camera is at its nearest while he looks at us, and it is dark on him before the card comes", () => {
    expect(nearAt(LEAVES.stop - 0.4)).toBe(0);
    expect(nearAt(LEAVES.back - 0.3)).toBe(1);
    expect(darkAt(LEAVES.on)).toBe(0);
    expect(darkAt(LEAVES.all - 0.1)).toBeGreaterThan(0.9);
    // (More than half the picture, and a raised hand still in it.)
    expect(FILLS).toBeGreaterThan(0.5);
    expect(LOOKS + 0.5 / FILLS).toBeGreaterThan(1.3);
    expect(LOOKS - 0.5 / FILLS).toBeLessThan(-0.05);
  });
  const run = (make: () => Shot<string, number> | null) => {
    const l = new Leaving<string, number>(), key = {}, said: number[] = [];
    let drawn = 0, done = 0, cut = 0;
    const once = (of: object | null) => l.frame(of, { cue: (id) => void said.push(Number(id)) }, 1 / 30, make, (_s, _c, first) => void (drawn++, first && cut++), () => void done++);
    return { once, key, all: () => ({ drawn, done, cut, said: said.length }) };
  };
  const shot = (): Shot<string, number> => ({ T: 1, view: "", cues: [{ id: "4", move: "clArms", at: 0.5, flip: false, top: true, in: 0.2 }], cam: (t) => t, step: () => undefined });
  it("is shown once, says so once, and its last picture stays", () => {
    const r = run(shot);
    for (let i = 0; i < 90; i++) expect(r.once(r.key)).toBe(true);
    expect(r.all()).toEqual({ drawn: 90, done: 1, cut: 1, said: 1 });
  });
  it("without the flag nothing happens; if he can't be shown the card comes at once, once", () => {
    const r = run(shot);
    expect(r.once(null)).toBe(false);
    expect(r.all()).toEqual({ drawn: 0, done: 0, cut: 0, said: 0 });
    const n = run(() => null);
    for (let i = 0; i < 9; i++) expect(n.once(n.key)).toBe(false);
    expect(n.all().done).toBe(1);
  });
});

describe("whether he walks off", () => {
  const yes = { lastHome: true as const, arcade: true, seen: false, stood: true };
  it("once, after his last home game, in the new look, with a field he stood on", () => {
    expect(walksOff(yes)).toBe(true);
    for (const o of [{ lastHome: undefined }, { arcade: false }, { seen: true }, { stood: false }]) expect(walksOff({ ...yes, ...o })).toBe(false);
  });
  it("where it can't be drawn the last card doesn't wait for ever, and never comes before the scene is over", () => {
    expect(PATIENCE).toBeGreaterThan(LEAVES.all + 5);
    expect(PATIENCE).toBeLessThan(20);
  });
});
