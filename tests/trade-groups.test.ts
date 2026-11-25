import { describe, expect, it } from "vitest";
import { groupDeals, offerIsPrivate, type DealLike } from "../src/lib/trade-groups";

const deal = (id: string, status: string, day: number, parties: Array<[string, boolean, boolean]>): DealLike => ({
  id, status, createdAt: `2026-11-${String(day).padStart(2, "0")}T12:00:00Z`,
  parties: parties.map(([teamId, isProposer, accepted]) => ({ teamId, isProposer, acceptedAt: accepted ? "x" : null })),
});
const trades = [
  deal("done-old", "executed", 1, [["me", true, true], ["b", false, true]]),
  deal("mine-sent", "pending", 20, [["me", true, true], ["b", false, false]]),
  deal("to-me-new", "pending", 21, [["c", true, true], ["me", false, false]]),
  deal("to-me-old", "pending", 18, [["b", true, true], ["me", false, false]]),
  deal("others", "pending", 19, [["b", true, true], ["c", false, false]]),
  deal("review-others", "in_review", 20, [["b", true, true], ["c", false, true]]),
  deal("review-mine", "in_review", 20, [["me", true, true], ["c", false, true]]),
  deal("rejected", "rejected", 15, [["me", true, true], ["c", false, false]]),
  deal("done-new", "executed", 10, [["b", true, true], ["c", false, true]]),
];

describe("deal groups", () => {
  it("puts what needs you first, oldest first, then the rest in a sensible order", () => {
    const g = groupDeals(trades, "me", { isCommish: false, leagueVote: false });
    expect(g.map((x) => x.key)).toEqual(["answer", "waiting", "review", "league", "done", "closed"]);
    expect(g[0]!.deals.map((d) => d.id)).toEqual(["to-me-old", "to-me-new"]);
    expect(g.find((x) => x.key === "review")!.deals.map((d) => d.id).sort()).toEqual(["review-mine", "review-others"]);
    expect(g.find((x) => x.key === "done")!.deals.map((d) => d.id)).toEqual(["done-new", "done-old"]);
    expect(g.find((x) => x.key === "closed")!.deals.map((d) => d.id)).toEqual(["rejected"]);
  });
  it("gives a commissioner (or a voting league) the reviews they must rule on, never their own deal", () => {
    const g = groupDeals(trades, "me", { isCommish: true, leagueVote: false });
    expect(g.find((x) => x.key === "ruling")!.deals.map((d) => d.id)).toEqual(["review-others"]);
    expect(g.find((x) => x.key === "review")!.deals.map((d) => d.id)).toEqual(["review-mine"]);
    expect(groupDeals(trades, "me", { isCommish: false, leagueVote: true }).some((x) => x.key === "ruling")).toBe(true);
  });
  it("leaves out empty groups and caps settled lists", () => {
    expect(groupDeals([], "me", { isCommish: false, leagueVote: false })).toEqual([]);
    const many = Array.from({ length: 12 }, (_, i) => deal(`d${i}`, "executed", i + 1, [["b", true, true], ["c", false, true]]));
    expect(groupDeals(many, "me", { isCommish: false, leagueVote: false })[0]!.deals).toHaveLength(8);
  });
});

describe("offerIsPrivate", () => {
  it("hides open and declined offers from teams not in them", () => {
    expect(offerIsPrivate("pending", ["a", "b"], ["c"])).toBe(true);
    expect(offerIsPrivate("rejected", ["a", "b"], ["c"])).toBe(true);
    expect(offerIsPrivate("cancelled", ["a", "b"], [])).toBe(true);
  });
  it("shows them to the teams in the deal", () => {
    expect(offerIsPrivate("pending", ["a", "b"], ["b"])).toBe(false);
  });
  it("accepted deals are public (review, completed, vetoed)", () => {
    for (const s of ["in_review", "executed", "accepted", "vetoed"]) expect(offerIsPrivate(s, ["a", "b"], ["c"])).toBe(false);
  });
});
