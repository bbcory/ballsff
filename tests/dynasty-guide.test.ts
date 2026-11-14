import { describe, expect, it } from "vitest";
import { DEFAULT_DYNASTY } from "../src/lib/dynasty";
import { dynastyGuide } from "../src/lib/dynasty-guide";

describe("dynasty guide", () => {
  it("explains the league's actual rookie draft order", () => {
    const rookie = dynastyGuide({ ...DEFAULT_DYNASTY, orderRule: "max_pf" }).find((p) => p.title === "Rookie drafts")!;
    expect(rookie.points[0]).toContain("max potential points");
    expect(rookie.points.join(" ")).toContain("champion picks last");
    const tb = dynastyGuide({ ...DEFAULT_DYNASTY, orderRule: "toilet_bowl" }).find((p) => p.title === "Rookie drafts")!;
    expect(tb.points[0]).toContain("1.01");
  });
});
