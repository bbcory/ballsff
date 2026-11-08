import { describe, expect, it } from "vitest";
import { changedRows, fingerprint, rowChanged, sameValue, stableStringify, WriteMemo } from "../src/lib/write-diff";

describe("write-diff", () => {
  it("treats jsonb key reordering as unchanged", () => {
    expect(stableStringify({ b: 1, a: { d: 2, c: 3 } })).toBe(stableStringify({ a: { c: 3, d: 2 }, b: 1 }));
    expect(sameValue({ rec: 4, yds: 52 }, { yds: 52, rec: 4 })).toBe(true);
  });

  it("matches values the way the database hands them back", () => {
    expect(sameValue(null, undefined)).toBe(true);
    expect(sameValue(12, "12")).toBe(true);
    expect(sameValue("2026-11-08T21:00:00Z", "2026-11-08T21:00:00+00:00")).toBe(true);
    expect(sameValue("2026-11-08T21:00:00Z", "2026-11-08T21:00:01+00:00")).toBe(false);
    expect(sameValue("Q4 2:01", "Q4 2:00")).toBe(false);
    expect(sameValue(0, null)).toBe(false);
    expect(sameValue(false, null)).toBe(false);
  });

  it("finds only new or changed rows", () => {
    const stored = new Map([
      ["1", { sequence: 1, text: "Kickoff", home_score: 0 }],
      ["2", { sequence: 2, text: "Run for 4", home_score: 0 }],
    ]);
    const rows = [
      { sequence: 1, text: "Kickoff", home_score: 0 },
      { sequence: 2, text: "Run for 5", home_score: 0 }, // corrected
      { sequence: 3, text: "Pass for 12", home_score: 0 }, // new
    ];
    expect(changedRows(rows, stored, (r) => String(r["sequence"])).map((r) => r.sequence)).toEqual([2, 3]);
  });

  it("ignores stamped fields but honors the heartbeat", () => {
    const now = Date.parse("2026-11-08T21:10:00Z");
    const row = { id: "g1", home_score: 7, updated_at: "2026-11-08T21:10:00Z" };
    const fresh = { id: "g1", home_score: 7, updated_at: "2026-11-08T21:09:30Z" };
    const old = { id: "g1", home_score: 7, updated_at: "2026-11-08T21:05:00Z" };
    const opts = { heartbeat: { field: "updated_at", maxAgeMs: 90_000, now }, ignore: ["updated_at"] };
    expect(rowChanged(row, fresh, opts)).toBe(false);
    expect(rowChanged(row, old, opts)).toBe(true);
    expect(rowChanged({ ...row, home_score: 14 }, fresh, opts)).toBe(true);
    expect(rowChanged(row, undefined, opts)).toBe(true);
  });

  it("memo remembers fingerprints and stays bounded", () => {
    const memo = new WriteMemo(2);
    memo.remember("a", fingerprint({ x: 1, updated_at: "t1" }, ["updated_at"]));
    expect(memo.same("a", fingerprint({ updated_at: "t2", x: 1 }, ["updated_at"]))).toBe(true);
    memo.remember("b", "1");
    memo.remember("c", "1");
    expect(memo.same("a", fingerprint({ x: 1 }))).toBe(false);
    expect(memo.same("c", "1")).toBe(true);
  });
});
