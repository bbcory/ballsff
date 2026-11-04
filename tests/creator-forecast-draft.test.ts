import { describe, expect, it } from "vitest";
import { forecastDraft } from "../src/components/creator/forecast-draft";
import type { Forecast } from "../src/lib/prediction-engine";

const f = { id: "athlete-123", player: { name: "Test Receiver" }, pos: "WR", call: "buy_low", confidence: 75,
  evidence: [{ key: "quarterback", group: "Context", label: "QB fit", value: "6 paired games", score: 80, detail: "The replacement targets this receiver more across six paired games.", scale: "context" }],
  support: [], against: [], script: [],
} as unknown as Forecast;

describe("Creator evidence-to-draft handoff", () => {
  it("preserves athlete identity, scoring and selected week in an editable buy-low graphic", () => {
    const draft = forecastDraft(f, "buy_low", "tep", 9);
    expect(draft.ids).toEqual(["athlete-123"]);
    expect(draft.preset).toBe("tep");
    expect(draft.week).toBe(9);
    expect(draft.template).toBe("buy_low");
    expect(draft.notes[f.id]?.length).toBeLessThanOrEqual(320);
    expect(draft.notes[f.id]?.length).toBeGreaterThan(0);
    expect(draft.ratings).toEqual({});
  });
  it("uses a deep-dive graphic for breakout evidence and the actual sell-high template for sells", () => {
    expect(forecastDraft(f, "breakout", "ppr", 9).template).toBe("spotlight");
    expect(forecastDraft(f, "sell_high", "half", 9).template).toBe("sell_high");
    expect(forecastDraft(f, "breakout", "ppr", 9).ids).toEqual(["athlete-123"]);
  });
});