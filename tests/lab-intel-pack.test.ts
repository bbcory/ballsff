import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { LabIntel } from "@/lib/lab-boards";
import { isPackedCore, packExtra, packIntel, packUsage, unpackExtra, unpackIntel, unpackUsage } from "@/lib/lab-intel-pack";

const usage = {
  a: [
    { w: 1, team: "CIN", tgt: 8, tgtShare: 0.708901060038599, air: null, car: 0, carShare: null, ppr: 13.8, wopr: 0, rec: 5, tds: 1, x: { xfp: 15.78, ybc: -6 } },
    { w: 3, team: "CIN", tgt: null, tgtShare: null, air: 0.2, car: 4, carShare: 0.135, ppr: 0, x: {} },
  ],
  b: [{ w: 2, team: "LV", tgt: 0, tgtShare: 0, air: 0, car: 30, carShare: 1, ppr: -1.2, recEpa: null, x: { dpick: 102 } }],
  c: [],
  // A traded player, and a live-merged week with no extras at all.
  d: [{ w: 4, team: "JAX", tgt: 1, tgtShare: 0.1, air: 0, car: 0, carShare: null, ppr: 2 }, { w: 9, team: "DEN", tgt: 2, tgtShare: 0.2, air: 0.1, car: 1, carShare: 0.05, ppr: 4, x: { xfp: 3 } }],
} as unknown as LabIntel["usage"];
const extra: NonNullable<LabIntel["extra"]> = {
  a: { snap: { "1": 0.9, "3": 0.5 }, rz: { "1": 2 }, gl: {}, adv: { deepTgt: { "1": 0, "2": 3, "7": 1 }, pff_grOff: { "3": 71.4 }, none: {} } },
  b: { snap: {}, rz: {}, gl: { "16": 1 } },
  c: { snap: {}, rz: {}, gl: {}, adv: {} },
};

describe("the Lab's facts, packed and unpacked", () => {
  it("usage comes back exactly: nulls, zeros, missing fields, empty extras, players with no rows", () => {
    const back = unpackUsage(JSON.parse(JSON.stringify(packUsage(usage))));
    expect(back).toEqual(usage);
    expect("tds" in back["b"]![0]!).toBe(false);
    expect("x" in (back["d"]![0]! as object)).toBe(false);
    expect((back["a"]![1]! as { x?: object }).x).toEqual({});
    expect(Object.keys(back)).toEqual(Object.keys(usage));
  });
  it("the extra stats come back exactly: gaps between weeks, empty stats, a player with no adv at all", () => {
    const back = unpackExtra(JSON.parse(JSON.stringify(packExtra(extra))));
    expect(back).toEqual(extra);
    expect("adv" in back["b"]!).toBe(false);
    expect(back["a"]!.adv!["none"]).toEqual({});
  });
  it("the whole thing: two answers, and the facts with or without the second", () => {
    const intel = { season: 2026, week: 17, lastWeek: 16, usage, extra, allowed: [], games: [{ week: 17, home: "CIN", away: "CLE" }], odds: [], weather: [], rostered: { a: 88.1 }, rosPrev: {}, partialWeeks: [16] } as LabIntel;
    const { core, extra: px } = packIntel(intel);
    expect(isPackedCore(JSON.parse(JSON.stringify(core)))).toBe(true);
    expect(isPackedCore(intel)).toBe(false);
    expect(unpackIntel(core, px)).toEqual(intel);
    const alone = unpackIntel(core, null);
    expect(alone.extra).toBeUndefined();
    expect(alone.usage).toEqual(usage);
    const none = packIntel({ ...intel, extra: undefined } as LabIntel);
    expect([none.core.hasExtra, none.extra]).toEqual([false, null]);
  });
  it("real Lab data (when the rig's copy is on this machine) survives the trip and is well under two thirds the size", () => {
    const file = "scripts/lab-speed/public/data/intel.json";
    if (!existsSync(file)) return;
    const text = readFileSync(file, "utf8");
    const intel = JSON.parse(text) as LabIntel;
    const { core, extra: px } = packIntel(intel);
    const [a, b] = [JSON.stringify(core), JSON.stringify(px)];
    expect(unpackIntel(JSON.parse(a), JSON.parse(b))).toEqual(intel);
    expect(a.length + b.length).toBeLessThan(text.length * 0.62);
  });
});
