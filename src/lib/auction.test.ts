import { describe, expect, it } from "vitest";

import { auctionBudgets, bidProblem, clampBidSeconds, maxBid, nextNominator } from "./auction";

describe("auction drafts", () => {
  it("keeps $1 for every other empty spot", () => {
    expect(maxBid(200, 15)).toBe(186);
    expect(maxBid(10, 1)).toBe(10);
    expect(maxBid(5, 5)).toBe(1);
    expect(maxBid(50, 0)).toBe(0);
  });

  it("works out budgets from the pick board", () => {
    const picks = [
      { teamId: "a", playerId: "p1", price: 60 },
      { teamId: "a", playerId: null, price: null },
      { teamId: "a", playerId: null, price: null },
      { teamId: "b", playerId: "p2", price: 1 },
      { teamId: "b", playerId: "p3", price: null }, // simulated pick, no price
      { teamId: "b", playerId: null, price: null },
    ];
    expect(auctionBudgets(["a", "b"], picks, 100)).toEqual([
      { teamId: "a", spent: 60, left: 40, open: 2, maxBid: 39 },
      { teamId: "b", spent: 1, left: 99, open: 1, maxBid: 99 },
    ]);
  });

  it("rotates nominations and skips full teams", () => {
    const open = new Map([["a", 2], ["b", 0], ["c", 1]]);
    expect(nextNominator(["a", "b", "c"], "a", open)).toBe("c");
    expect(nextNominator(["a", "b", "c"], "c", open)).toBe("a");
    expect(nextNominator(["a", "b", "c"], null, open)).toBe("a");
    expect(nextNominator(["a", "b", "c"], "a", new Map([["a", 1]]))).toBe("a");
    expect(nextNominator(["a", "b"], "a", new Map())).toBeNull();
  });

  it("checks bids", () => {
    const team = { teamId: "a", spent: 0, left: 20, open: 5, maxBid: 16 };
    expect(bidProblem({ amount: 10, highBid: 9, isHighBidder: false, team })).toBeNull();
    expect(bidProblem({ amount: 9, highBid: 9, isHighBidder: false, team })).toBe("Bid more than $9.");
    expect(bidProblem({ amount: 17, highBid: 9, isHighBidder: false, team })).toContain("max bid is $16");
    expect(bidProblem({ amount: 12, highBid: 9, isHighBidder: true, team })).toBe("You already have the high bid.");
    expect(bidProblem({ amount: 12, highBid: 9, isHighBidder: false, team: { ...team, open: 0 } })).toBe("Your roster is full.");
  });

  it("keeps the bid clock between 10 and 60 seconds", () => {
    expect(clampBidSeconds(90)).toBe(60);
    expect(clampBidSeconds(5)).toBe(10);
    expect(clampBidSeconds(20)).toBe(20);
  });
});
