import { describe, expect, it, vi } from "vitest";
const arcade = vi.hoisted(() => ({ on: true, here: true }));
vi.mock("../athlete/football-set", async (o) => ({ ...(await o<object>()), arcadeFootball: () => arcade.on }));
vi.mock("../athlete/packs", async (o) => ({ ...(await o<object>()), has: () => arcade.here }));
import { PACKS } from "../athlete/packs/index";
import { LOT_CLOCK } from "@/lib/park/football/lot/door";
import { FLIP, flipLasts, parkAfter, parkCatch, parkFence, parkPass, parkPitch, type Reach } from "./park-moves";
import type { Pass } from "./quarterback";

const easy: Pass = { kind: "bullet", far: 16, across: 0, back: 0, heat: 8, beside: false, way: 0.1 };
const go = (p: Partial<Pass>) => parkPass(undefined, { ...easy, ...p });

describe("throws at the Lot", () => {
  it("go by what is in front of him", () => {
    expect(go({ across: 5, way: 0.6 })).toBe("thRunSling");
    expect(go({ across: 5, way: -0.5 })).toBe("thRunAcross");
    expect(go({ across: -5, way: 0.2 })).toBe("thRunAcross");
    expect(go({ heat: 2.2 })).toBe("thLeap");
    expect(go({ far: 7, way: 0.8 })).toBe("thPeekR");
    expect(go({ far: 7, way: -0.8 })).toBe("thPeekL");
    expect(parkPitch()).toBe("qbPitchLot");
  });
  it("leave the rest as it is anywhere", () => {
    // Set, with time, down the field; too far to flick; caught already; a man at his side; thrown away.
    for (const p of [{}, { far: 34, across: -5 }, { heat: 0.8 }, { heat: 2.2, way: 0.7 }, { heat: 2, beside: true }, { kind: "away", across: 6 }, { far: 7, way: 0.8, heat: 2, beside: true }] as Partial<Pass>[]) expect(go(p), JSON.stringify(p)).toBeNull();
    expect(parkPass("sidearm", { ...easy, across: 5 })).toBeNull();
  });
  it("are always the same for the same throw", () => {
    for (let i = 0; i < 20; i++) expect(go({ heat: 1.2 + i * 0.05 })).toBe("thLeap");
  });
  it("wait for their pack, and for the arcade look", () => {
    arcade.here = false;
    expect([go({ across: 5, way: 0.6 }), parkPitch()]).toEqual([null, "qbPitch"]);
    [arcade.here, arcade.on] = [true, false];
    expect([go({ across: 5, way: 0.6 }), parkPitch()]).toEqual([null, "qbPitch"]);
    arcade.on = true;
  });
  it("are all in the pack", () => {
    for (const id of ["thRunSling", "thRunAcross", "thLeap", "thPeekR", "thPeekL", "qbPitchLot", "ctLotOver", "ctLotFence", "ctLotPop", "clLotHere", "clLotDust"]) expect(PACKS["nfl-park"].like[id], id).toBeTruthy();
  });
});

describe("catches at the Lot", () => {
  const plain: Reach = { look: "hands", man: 5, off: 2, fence: 12, line: 1, ahead: 0.2, right: 0 };
  const take = (p: Partial<Reach>) => parkCatch({ ...plain, ...p })?.id ?? null;
  it("go by the man, the fence and where the ball comes down", () => {
    expect(take({ look: "jump", man: 0.8, off: 0.5 })).toBe("ctLotOver");
    expect(take({ look: "toe", fence: 1.4 })).toBe("ctLotFence");
    expect(take({ look: "dive", ahead: 0.9 })).toBe("ctLotPop");
    // His hand goes to the fence, whichever side it is on.
    expect([parkCatch({ ...plain, look: "toe", fence: 1, line: 1 })?.flip, parkCatch({ ...plain, look: "toe", fence: 1, line: -1 })?.flip]).toEqual([true, false]);
  });
  it("leave the rest as it is anywhere", () => {
    // Nobody between him and it; no fence to reach; too far to come up from; an easy one.
    for (const p of [{ look: "jump", man: 0.8, off: 2.6 }, { look: "jump", man: 2 }, { look: "toe", fence: 2.8 }, { look: "dive", ahead: 1.6 }, {}] as Partial<Reach>[]) expect(take(p), JSON.stringify(p)).toBeNull();
  });
  it("have something to say only after a big one", () => {
    expect([parkAfter("ctLotOver", 6), parkAfter("ctChest", 22), parkAfter("ctChest", 6), parkAfter(undefined, 3)]).toEqual(["clLotHere", "clLotDust", null, null]);
  });
});

describe("up the fence after a score", () => {
  const at = { x: 37, y: 101, speed: 6, lit: true, tall: 2.05, wide: 40 };
  it("starts where his feet meet it, on either side, and faces it", () => {
    const [r, l] = [parkFence(at)!, parkFence({ ...at, x: 3 })!];
    expect(40.5 - r.x).toBeCloseTo(1.1 * 2.05, 5);
    expect(l.x + 0.5).toBeCloseTo(1.1 * 2.05, 5);
    expect([r.face, l.face]).toEqual([Math.PI / 2, -Math.PI / 2]);
    expect(r.y).toBeGreaterThan(at.y);
  });
  it("is over before the next play, however late he starts", () => {
    expect(FLIP.pick + FLIP.there + flipLasts).toBeLessThan((LOT_CLOCK.after + LOT_CLOCK.mine) / 60);
  });
  it("is only for a man on fire, running, with the fence near", () => {
    for (const p of [{ lit: false }, { speed: 1 }, { x: 20 }, { x: 33 }]) expect(parkFence({ ...at, ...p })).toBeNull();
    expect(PACKS["nfl-wild"].like["clFence"]).toBeTruthy();
  });
});
