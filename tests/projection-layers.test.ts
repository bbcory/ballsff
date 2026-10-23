import { describe, expect, it } from "vitest";
import { alignment, layerEffects, LAYER_CAPS, type PbpContext } from "@/lib/projection-layers";

const def = (midEpa: number, outEpa: number, pressures = 30) => ({ midTgt: 100, midEpa: midEpa * 100, outTgt: 200, outEpa: outEpa * 200, dropbacks: 200, pressures, plays: 380, games: 6 });
const off = { plays: 380, games: 6, dropbacks: 200, pressures: 30, targets: 200, air: 1600, rzTargets: 30 };
const ctx: PbpContext = {
  defense: { BAD: def(0, 1.5), AVG: def(0.1, 0.1), RUSH: def(0.1, 0.1, 80) },
  offense: { NYJ: off },
  receivers: { wr: { team: "NYJ", targets: 50, midTargets: 5, air: 600, rzTargets: 12, games: 6 } },
};
const wr = { id: "wr", position: "WR", team: "NYJ", touches: 8, deep: true };

describe("matchup layers", () => {
  it("classifies an outside receiver from where his targets go", () => {
    expect(alignment(ctx.receivers.wr)).toBe("outside");
  });
  it("an outside receiver vs a defense that leaks outside gets a boost, capped at 8%", () => {
    const slot = layerEffects(ctx, { ...wr, opponent: "BAD" }).find((e) => e.key === "slot")!;
    expect(slot.scale[0]!.mult).toBeGreaterThan(1);
    expect(slot.scale[0]!.mult).toBeLessThanOrEqual(1 + LAYER_CAPS.slot);
  });
  it("a heavy pass rush trims a deep receiver, never by more than 4%", () => {
    const p = layerEffects(ctx, { ...wr, opponent: "RUSH" }).find((e) => e.key === "pressure")!;
    expect(p.scale[0]!.mult).toBeLessThan(1);
    expect(p.scale[0]!.mult).toBeGreaterThanOrEqual(1 - LAYER_CAPS.pressure);
  });
  it("a big red-zone share lifts touchdowns", () => {
    const v = layerEffects(ctx, { ...wr, opponent: "AVG" }).find((e) => e.key === "volume")!;
    expect(v.scale.find((s) => s.prefixes[0] === "rec_td")!.mult).toBeGreaterThan(1);
  });
});
