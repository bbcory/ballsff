import { describe, expect, it } from "vitest";
import { GRAPH_METRIC_KEYS } from "@/lib/lab-graph-keys";
import { GRAPH_METRICS } from "@/lib/lab-graphs";
import { CARD_VIEWS } from "@/components/cards/card-views";
import { REGIONS, REGION_LABEL } from "@/lib/injury-regions";
import { SCORING_PRESETS } from "@/lib/lab-presets";

describe("light lists the routes check at launch", () => {
  it("graph names match the real graph list, in order", () => {
    expect([...GRAPH_METRIC_KEYS]).toEqual(GRAPH_METRICS.map((m) => m.key));
  });
  it("card views, body regions and scoring presets are all there", () => {
    expect(CARD_VIEWS).toContain("packs");
    expect(CARD_VIEWS).toContain("binder");
    expect(REGIONS.length).toBe(Object.keys(REGION_LABEL).length);
    expect(REGIONS).toContain("knee");
    expect(SCORING_PRESETS.map((p) => p.key)).toEqual(["ppr", "half", "std", "sf", "tep"]);
  });
});
