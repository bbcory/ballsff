import { describe, expect, it } from "vitest";
import { DEFAULT_DYNASTY } from "./dynasty";
import { dynastyGuide } from "./dynasty-guide";

describe("dynastyGuide", () => {
  it("uses the league's rookie rounds and taxi size", () => {
    const pages = dynastyGuide({ ...DEFAULT_DYNASTY, rookieRounds: 5, taxiSize: 3 });
    expect(pages.find((p) => p.title === "Rookie drafts")!.lead).toContain("5 rounds");
    expect(pages.find((p) => p.title === "Taxi squad")!.lead).toContain("up to 3");
  });
  it("says the taxi squad is off when disabled", () => {
    const pages = dynastyGuide({ ...DEFAULT_DYNASTY, taxiEnabled: false });
    expect(pages.find((p) => p.title === "Taxi squad")!.lead).toContain("turned off");
  });
});
