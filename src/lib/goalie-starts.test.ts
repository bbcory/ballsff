import { describe, expect, it } from "vitest";
import { dayAdjusted } from "./hoops.server";

const g = (id: string) => ({ id, positions: ["G"], proj: 10, injury: null } as any);
describe("hockey probable goalies", () => {
  it("named starter gets full projection, backup gets zero", () => {
    const game = { probables: ["1", "99"] };
    expect(dayAdjusted("nhl", g("1"), game)).toBe(10);
    expect(dayAdjusted("nhl", g("2"), game)).toBe(0);
  });
  it("no goalies named keeps the 60% share", () => {
    expect(dayAdjusted("nhl", g("1"), { probables: [] })).toBe(6);
  });
});
