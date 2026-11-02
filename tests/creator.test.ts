import { describe, expect, it } from "vitest";
import { eligibleSlot, orderQueue, submissionSchema, type StreamSubmission } from "../src/lib/creator";
const base = { handle: "@viewer", preset: "ppr", mode: "start_sit", sideA: ["a"], sideB: ["b"] };
describe("Creator submissions", () => {
  it("accepts exactly one player per Start/Sit side", () => {
    expect(submissionSchema.safeParse(base).success).toBe(true);
    expect(submissionSchema.safeParse({ ...base, sideA: ["a", "c"] }).success).toBe(false);
  });
  it("supports 4 players on either trade side and rejects duplicates", () => {
    expect(submissionSchema.safeParse({ ...base, mode: "trade", sideA: ["a", "c", "d", "e"], sideB: ["b", "f", "g", "h"] }).success).toBe(true);
    expect(submissionSchema.safeParse({ ...base, sideB: ["a"] }).success).toBe(false);
  });
  it("lineup players require unique assigned slots", () => {
    expect(submissionSchema.safeParse({ ...base, mode: "lineup", sideA: ["a", "b"], sideB: [], slots: ["RB1", "RB2"] }).success).toBe(true);
    expect(submissionSchema.safeParse({ ...base, mode: "lineup", sideA: ["a", "b"], sideB: [], slots: ["RB1", "RB1"] }).success).toBe(false);
  });
  it("flex accepts RB/WR/TE but not QB; superflex accepts QB", () => {
    expect(eligibleSlot("QB", "FLEX")).toBe(false);
    expect(eligibleSlot("WR", "FLEX")).toBe(true);
    expect(eligibleSlot("QB", "SFLEX")).toBe(true);
    expect(eligibleSlot("TE", "RB1")).toBe(false);
  });
  it("app-priority submissions precede FIFO standard submissions", () => {
    const rows = [{ ticket: 1, is_app_user: false }, { ticket: 3, is_app_user: true }, { ticket: 2, is_app_user: true }] as StreamSubmission[];
    expect(orderQueue(rows).map((s) => s.ticket)).toEqual([2, 3, 1]);
  });
});