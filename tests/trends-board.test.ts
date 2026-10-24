import { describe, expect, it } from "vitest";
import { positionLeaders, pushRecent, snapStreaks, trendValue, usageMoves } from "@/lib/trends-board";
import type { LabIntel, UsageWeek } from "@/lib/lab-boards";
import type { LabPlayer } from "@/lib/lab";

const P = (id: string, pos: string, injury = ""): LabPlayer => ({ id, name: id, pos, team: "DET", injury } as unknown as LabPlayer);
const W = (w: number, tgtShare: number): UsageWeek => ({ w, tgt: 5, tgtShare, air: null, car: 0, carShare: 0, ppr: 10 });
const intel = (usage: Record<string, UsageWeek[]>, snap: Record<string, Record<string, number>>, lastWeek = 4): LabIntel =>
  ({ lastWeek, usage, extra: Object.fromEntries(Object.entries(snap).map(([k, v]) => [k, { snap: v, rz: {}, gl: {} }])) } as unknown as LabIntel);

describe("trends board", () => {
  it("orders leaders by last-3 average", () => {
    const i = intel({ a: [W(1, 0.1), W(2, 0.2), W(3, 0.2)], b: [W(1, 0.3), W(2, 0.3), W(3, 0.3)] }, {});
    expect(positionLeaders([P("a", "WR"), P("b", "WR")], i, "WR", "tgtShare").map((r) => r.player.id)).toEqual(["b", "a"]);
  });
  it("cameo games (under 20% snaps) never count; min-snap raises the floor; healthy hides tagged", () => {
    const i = intel({ a: [W(1, 0.3), W(2, 0.3), W(3, 0.0), W(4, 0.0)] }, { a: { 1: 80, 2: 80, 3: 10, 4: 40 } });
    expect(positionLeaders([P("a", "WR")], i, "WR", "tgtShare", 5, { window: 0 })[0]!.value).toBe(20);
    // Only two games at 50%+ — below the 3-game season minimum, so he drops off.
    expect(positionLeaders([P("a", "WR")], i, "WR", "tgtShare", 5, { window: 0, minSnap: 50 })).toEqual([]);
    expect(positionLeaders([P("a", "WR", "Q")], i, "WR", "tgtShare", 5, { healthy: true })).toEqual([]);
  });
  it("snap streak excludes injury-tagged and players who missed the latest week", () => {
    const snaps = { 1: 50, 2: 60, 3: 70, 4: 80 };
    const u = [W(1, 0.2), W(2, 0.2), W(3, 0.2), W(4, 0.2)];
    const i = intel({ ok: u, hurt: u, bye: u.slice(0, 3).concat(W(2, 0.2)).slice(0, 3) }, { ok: snaps, hurt: snaps, bye: snaps });
    expect(snapStreaks([P("ok", "WR"), P("hurt", "WR", "Q"), P("bye", "WR")], i, "WR", "up").map((r) => r.player.id)).toEqual(["ok"]);
  });
  it("usage move compares last game to previous games", () => {
    const i = intel({ a: [W(1, 0.1), W(2, 0.1), W(3, 0.1), W(4, 0.3)] }, {});
    const m = usageMoves([P("a", "WR")], i, "WR");
    expect(m[0]?.key).toBe("tgtShare");
    expect(m[0]?.delta).toBe(20);
  });
  it("recent history keeps last 5 unique", () => {
    expect(pushRecent(["a", "b", "c", "d", "e"], "c")).toEqual(["c", "a", "b", "d", "e"]);
    expect(pushRecent(["a", "b", "c", "d", "e"], "f")).toEqual(["f", "a", "b", "c", "d"]);
  });
});

describe("advanced trend stats", () => {
  const base = { lastWeek: 2, usage: { a: [{ w: 1, tgt: 8, tgtShare: 0.2, air: null, car: 0, carShare: 0, ppr: 10 }] },
    extra: { a: { snap: {}, rz: {}, gl: {}, adv: { drops: { 1: 2 }, contested: { 1: 3 } } } } } as unknown as LabIntel;
  it("drop rate = drops / targets", () => { expect(trendValue(base, "a", 1, "dropRate")).toBe(25); });
  it("reads advanced counts and leaves missing weeks blank", () => {
    expect(trendValue(base, "a", 1, "contested")).toBe(3);
    expect(trendValue(base, "a", 1, "catchable")).toBeNull();
    expect(trendValue(base, "a", 2, "drops")).toBeNull();
  });
});

import { minQualifyingGames, volumeFloor } from "../src/lib/trends-board";
describe("leader qualifying minimums", () => {
  it("season boards need half the weeks played, at least 3", () => {
    expect(minQualifyingGames(0, 7)).toBe(4);
    expect(minQualifyingGames(0, 2)).toBe(3);
  });
  it("last-5 window needs 3 games", () => expect(minQualifyingGames(5, 7)).toBe(3));
  it("yards per route run needs 12 routes/game for WRs", () => expect(volumeFloor("pff_yprr", "WR")).toEqual({ field: "routes", min: 12 }));
  it("QB pass stats need 15 attempts/game", () => expect(volumeFloor("pff_btt", "QB")).toEqual({ field: "att", min: 15 }));
});
