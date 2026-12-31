import { describe, expect, it } from "vitest";
import { apart, CLOSE } from "@/components/park/clothes/mine";
import { jerseyOf } from "./jersey";

const card = { sport: "nba" as const, num: "7", c: "#1d4ed8", c2: "#f0b429" };

describe("his own jersey", () => {
  it("is there once he is drafted, not before, and never with the story off", () => {
    for (const season of ["hs", "college"] as const) expect(jerseyOf({ news: null, season }, card)).toBeNull();
    expect(jerseyOf(null, card)).toBeNull();
    expect(jerseyOf({ news: null, season: "rookie" }, card)).toMatchObject({ name: "No. 7 jersey", set: { top: "tank", topA: "#1d4ed8", topB: "#f0b429", number: true } });
    expect(jerseyOf({ news: "trade" as never, season: "vet" }, { ...card, sport: "nfl" })?.set.top).toBe("tee");
  });
  it("takes the new team's colors, and its number can be read", () => {
    const after = jerseyOf({ news: null, season: "vet" }, { ...card, c: "#c22f2f", c2: "#c42e30" })!;
    expect(after.set.topA).toBe("#c22f2f");
    expect(apart(after.set.topA!, after.set.topB!)).toBeGreaterThanOrEqual(CLOSE);
  });
});
