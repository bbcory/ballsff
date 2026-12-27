import { describe, expect, it } from "vitest";
import type { RunMove } from "@/lib/rebuild/play/air-practice";
import { flatWay, freeArm, LOOKS, moveLook, RunOne, struts } from "./run-one";

const move = (o: Partial<RunMove>): RunMove => ({ kind: "juke", at: 1, way: 1, turn: 1.5, speed: 9, foe: null, won: false, ...o });
const of = (kind: keyof typeof LOOKS, id: string) => LOOKS[kind].some((x) => id === x.id || id === `${x.id}L` || id === `${x.id}R`);
describe("a runner's move", () => {
  it("each of the rules' moves is one picture, to its side", () => {
    const r = new RunOne(), m = move({ way: -1 });
    expect(r.step(m, 3)!.id.endsWith("L")).toBe(true);
    expect(r.step(m, 3)).toBeNull();
    expect(r.step({ ...m, won: true }, 3, 7.5)).toBeNull();
    // (When it was decided, not when he began: whoever misses, misses now.)
    expect(r.won).toEqual({ id: r.last, side: -1, at: 7.5 });
  });
  it("the big ones only with a man near him, and one that beats somebody always", () => {
    expect(of("small", moveLook(move({}), 12, 0, undefined)!.id)).toBe(true);
    expect(of("fast", moveLook(move({}), 3, 0, undefined)!.id)).toBe(true);
    expect(of("small", moveLook(move({ speed: 5.5 }), 3, 0, undefined)!.id)).toBe(true);
    expect(of("beat", moveLook(move({ won: true, speed: 5.5 }), 3, 0, undefined)!.id)).toBe(true);
  });
  it("no second one at once for a wobble, but there and back again there is", () => {
    const r = new RunOne();
    r.step(move({ at: 1 }), 3);
    expect(r.step(move({ at: 1.32, way: 1, turn: 1.1 }), 3)).toBeNull();
    expect(r.step(move({ at: 1.35, way: -1, turn: 2.1 }), 3)!.id.endsWith("L")).toBe(true);
    expect(r.step(move({ at: 1.9, way: -1, turn: 1.1 }), 3)).not.toBeNull();
  });
  it("never the same twice running, and every one is over well before a second", () => {
    for (const kind of ["juke", "spin", "hurdle"] as const) {
      let last: string | undefined;
      for (let n = 0; n < 12; n++) {
        const m = moveLook(move({ kind, way: n % 2 ? 1 : -1 }), 3, n, last)!;
        expect(m.id.replace(/[LR]$/, "")).not.toBe(last?.replace(/[LR]$/, ""));
        last = m.id;
      }
    }
    for (const l of Object.values(LOOKS)) for (const m of l) expect(m.secs).toBeLessThan(0.8);
  });
  it("knees high only for the last yards with nobody near, and it doesn't flicker", () => {
    expect(struts(9, 8, 8, false)).toBe(true);
    expect(struts(20, 30, 8, false)).toBe(false);
    expect(struts(9, 5, 8, false)).toBe(false);
    expect(struts(8, 5, 8, true)).toBe(true);
    expect(struts(8, 3, 8, true)).toBe(false);
  });
  it("the stiff arm goes to the side the corner is on, and he nearly goes down the other way round too", () => {
    for (const kind of ["stiff", "stumble"] as const) for (const way of [-1, 1] as const) expect(moveLook(move({ kind, way }), 1, 0, undefined)).toMatchObject({ id: kind === "stiff" ? "stiff4" : "truck5", flip: way > 0 });
    expect(moveLook(move({ way: 1 }), 3, 0, undefined)!.flip).toBe(false);
  });
  it("the ball is in the arm away from whoever comes, and stays where it is for anybody else", () => {
    expect(freeArm({ far: 4, side: 2, ahead: 3 }, 1)).toBe(0);
    expect(freeArm({ far: 4, side: -2, ahead: 3 }, 0)).toBe(1);
    for (const c of [null, { far: 9, side: 4, ahead: 8 }, { far: 4, side: 0.3, ahead: 4 }, { far: 4, side: 3, ahead: -3 }]) expect(freeArm(c, 1)).toBe(1);
  });
  it("flat out he looks back at who is after him, and digs with a man on his heels", () => {
    expect(flatWay(2, 0)).toBe("spLean");
    expect(flatWay(5, 0)).toBe("spLook");
    expect([flatWay(99, 0), flatWay(99, 1)]).toEqual(["", "spHigh"]);
  });
  it("the next ball begins at nought again, and he still has them", () => {
    const r = new RunOne();
    r.step(move({ at: 5 }), 3);
    r.step(null, 3);
    expect(r.step(move({ at: 0.9 }), 3)).not.toBeNull();
  });
});
