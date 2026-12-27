import { describe, expect, it } from "vitest";
import { HARD, RunOne, turnMove, TURNS } from "./run-one";

const go = (r: RunOne, from: number, secs: number, vx: number, vy: number) => {
  const out: string[] = [];
  for (let i = 0; i < Math.round(secs * 60); i++) {
    const m = r.step(from + i / 60, vx, vy, [vx, vy]);
    if (m) out.push(m.id);
  }
  return out;
};
describe("a hard turn with the ball", () => {
  it("straight on he only runs; to the right is a move to the right, once", () => {
    const r = new RunOne();
    expect(go(r, 0, 0.5, 0, 8)).toEqual([]);
    const m = go(r, 0.5, 0.35, 8, 2);
    expect(m.length).toBe(1);
    expect(m[0]!.endsWith("R")).toBe(true);
  });
  it("to the left, to the left; the same whichever way the field goes", () => {
    for (const s of [1, -1]) {
      const r = new RunOne();
      go(r, 0, 0.4, 0, 8 * s);
      expect(go(r, 0.4, 0.3, -8 * s, 2 * s)[0]!.endsWith("L")).toBe(true);
    }
  });
  it("the next ball begins at nought again, and he still has them", () => {
    const r = new RunOne();
    go(r, 5, 0.4, 0, 8);
    expect(go(r, 5.4, 0.3, 8, 2).length).toBe(1);
    go(r, 0.5, 0.4, 0, 8);
    expect(go(r, 0.9, 0.3, 8, 2).length).toBe(1);
  });
  it("back where he came from is a spin, and never the same one twice running", () => {
    expect(turnMove({ by: 2.8, speed: 8, beat: false }, 0, undefined).id).toMatch(/^spin/);
    for (const kind of ["beat", "sharp", "small"] as const) {
      let last: string | undefined;
      for (let n = 0; n < 12; n++) {
        const m = turnMove({ by: kind === "small" ? 0.8 : 1.4, speed: 8, beat: kind === "beat" }, n, last);
        expect(m.id.slice(0, -1)).not.toBe(last?.slice(0, -1));
        last = m.id;
      }
    }
  });
  it("how far his thumb has it decides, not how far he has come: across is a sharp one, back is a spin", () => {
    for (const [to, kind] of [[[1, 0], "sharp"], [[-0.4, -1], "round"], [[0.8, 0.8], "small"]] as const) {
      const r = new RunOne();
      go(r, 0, 0.4, 0, 8);
      const m = r.step(0.42, to[0] * 2, 5, to);
      expect(TURNS[kind].some((x) => m!.id.startsWith(x.id))).toBe(true);
    }
  });
  it("a cut that loses his man begins in the picture the rules say so, one of the big ones, and says to which side", () => {
    const r = new RunOne();
    go(r, 0, 0.4, 0, 8);
    r.beat(0.4);
    const m = r.step(0.4, 0.1, 8, [-1, 0.2])!;
    expect(TURNS.beat.some((x) => m.id === `${x.id}L`)).toBe(true);
    expect(r.won).toEqual({ id: m.id, side: -1, at: 0.4 });
  });
  it("walking, he makes none, and every one is over well before a second", () => {
    const r = new RunOne();
    go(r, 0, 0.4, 0, HARD.speed - 1);
    expect(go(r, 0.4, 0.4, 3, 0)).toEqual([]);
    for (const l of Object.values(TURNS)) for (const m of l) expect(m.secs).toBeLessThanOrEqual(0.8);
  });
});
