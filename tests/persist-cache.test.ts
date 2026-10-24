import { describe, expect, it } from "vitest";
import { isPersistable, usableEntries, PERSIST_VERSION, type Blob } from "../src/lib/persist-cache";

describe("screen cache", () => {
  it("saves standings but never draft, chat, waivers, trades, predict or live", () => {
    expect(isPersistable(["engine", "standings", "L1"])).toBe(true);
    expect(isPersistable(["engine", "draft", "L1"])).toBe(false);
    expect(isPersistable(["engine", "draft-queue", "L1"])).toBe(false);
    expect(isPersistable(["engine", "waivers", "L1"])).toBe(false);
    expect(isPersistable(["engine", "trades", "L1"])).toBe(false);
    expect(isPersistable(["chat", "threads"])).toBe(false);
    expect(isPersistable(["predict", "wallet"])).toBe(false);
    expect(isPersistable(["score-game", "nfl", "1"])).toBe(false);
  });

  const blob: Blob = {
    v: PERSIST_VERSION,
    owner: "u1",
    entries: {
      a: { key: ["engine", "standings", "L1"], at: 1_000, data: 1 },
      b: { key: ["engine", "standings", "L2"], at: 1_000 - 4 * 86_400_000, data: 2 },
    },
  };

  it("does not restore another account's copies", () => {
    expect(usableEntries(blob, "u2", 2_000)).toHaveLength(0);
  });
  it("drops copies older than 3 days and old versions", () => {
    expect(usableEntries(blob, "u1", 2_000)).toHaveLength(1);
    expect(usableEntries({ ...blob, v: PERSIST_VERSION - 1 }, "u1", 2_000)).toHaveLength(0);
  });
});
