import { describe, expect, it } from "vitest";
import { agentSays, dealOf, dollars } from "./deal";

describe("contract offers", () => {
  it("reads both sports' wording", () => {
    expect(dealOf({ id: "1", label: "Bengals", note: "4 years, $12.5M a year" })).toMatchObject({ years: 4, per: 12500, total: 50000 });
    expect(dealOf({ id: "1", label: "Hawks", note: "1 year, $950K a year" })).toMatchObject({ years: 1, per: 950 });
    expect(dealOf({ id: "2", label: "Hawks", note: "3 years, about $24M, last year your choice. A rotation spot. They need a wing." })).toMatchObject({ years: 3, total: 24000, per: 8000, rest: "Last year your choice. A rotation spot. They need a wing." });
    expect(dealOf({ id: "2", label: "Hawks", note: "One year, $2.1M. A fight for minutes. Thin at guard." })).toMatchObject({ years: 1, total: 2100, rest: "A fight for minutes. Thin at guard." });
    expect(dealOf({ id: "w", label: "Wait" })).toBeNull();
  });
  it("the agent names the biggest and the best paid", () => {
    const a = { name: "Denver", d: dealOf({ id: "1", label: "", note: "4 years, $10M a year" })! };
    const b = { name: "Dallas", d: dealOf({ id: "2", label: "", note: "1 year, $14M a year" })! };
    expect(agentSays([a, b])).toMatch(/with the Denver\. The Dallas pay more/);
    expect(agentSays([a])).toMatch(/^One offer/);
    expect(dollars(40000)).toBe("$40M");
  });
});
