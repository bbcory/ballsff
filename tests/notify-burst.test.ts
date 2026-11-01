import { describe, expect, it } from "vitest";
import { allowPush, digestMessage, groupByUser } from "../src/lib/notify-burst";

describe("notify burst rules", () => {
  it("caps non-urgent pushes at 3 per window", () => {
    expect(allowPush("player_news", 2)).toBe(true);
    expect(allowPush("player_news", 3)).toBe(false);
  });
  it("always pushes urgent trade alerts", () => {
    expect(allowPush("trades", 50)).toBe(true);
  });
  it("bundles several news items into one push", () => {
    const d = digestMessage([{ title: "a", body: "x" }, { title: "b", body: "y" }, { title: "c", body: "z" }]);
    expect(d?.title).toBe("Player news (3 updates)");
  });
  it("groups items per user", () => {
    const g = groupByUser([{ users: ["u1", "u2"], item: 1 }, { users: ["u1"], item: 2 }]);
    expect(g.get("u1")).toEqual([1, 2]);
    expect(g.get("u2")).toEqual([1]);
  });
});
