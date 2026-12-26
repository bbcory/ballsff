import { describe, expect, it, vi } from "vitest";
const arcade = vi.hoisted(() => ({ on: true, here: true }));
vi.mock("../athlete/football-set", async (o) => ({ ...(await o<object>()), arcadeFootball: () => arcade.on }));
vi.mock("../athlete/packs", async (o) => ({ ...(await o<object>()), has: () => arcade.here }));
import { PACKS } from "../athlete/packs/index";
import { parkPass, parkPitch } from "./park-moves";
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
    for (const id of ["thRunSling", "thRunAcross", "thLeap", "thPeekR", "thPeekL", "qbPitchLot"]) expect(PACKS["nfl-park"].like[id], id).toBeTruthy();
  });
});
