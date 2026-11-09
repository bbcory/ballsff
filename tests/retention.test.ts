import { describe, expect, it } from "vitest";
import { cohortTable, dailyActive, firstDaysFeatures } from "../src/lib/retention";

const now = Date.parse("2026-11-09T12:00:00Z");
const day = 86_400_000;
const iso = (t: number) => new Date(t).toISOString();

describe("retention", () => {
  const profiles = [
    { user_id: "a", created_at: iso(now - 20 * day), last_seen_at: iso(now - 1 * day) },
    { user_id: "b", created_at: iso(now - 20 * day), last_seen_at: iso(now - 19.5 * day) },
    { user_id: "c", created_at: iso(now - 2 * day), last_seen_at: iso(now - 0.5 * day) },
  ];
  it("cohorts", () => {
    const rows = cohortTable(profiles, now, 4);
    expect(rows.length).toBe(4);
    const old = rows.find((r) => r.signups === 2)!;
    expect(old.d1).toBe(50);
    expect(old.d7).toBe(50);
    expect(old.d30).toBeNull();
  });
  it("daily actives and first-days features", () => {
    const events = [
      { user_id: "a", created_at: iso(now - 19 * day), feature: "Cards" },
      { user_id: "b", created_at: iso(now - 19.8 * day), feature: "Live" },
      { user_id: "a", created_at: iso(now - 1 * day), feature: "Live" },
    ];
    const d = dailyActive(events, now, 30);
    expect(d.days.length).toBe(30);
    expect(d.mau).toBe(2);
    const f = firstDaysFeatures(events, profiles, now);
    expect(f.cohort).toBe(2);
    expect(f.features[0]).toMatchObject({ feature: "Cards", stayedPct: 100, leftPct: 0 });
  });
});
