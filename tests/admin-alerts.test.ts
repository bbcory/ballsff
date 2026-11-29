import { describe, expect, it } from "vitest";

import { cameBack, cleanAdminPrefs, namesLine } from "../src/lib/admin-alerts";

const now = Date.parse("2026-11-29T18:00:00Z");
const iso = (minAgo: number) => new Date(now - minAgo * 60_000).toISOString();

describe("admin alerts", () => {
  it("prefs keep health on by default and ignore junk", () => {
    expect(cleanAdminPrefs({ active: true, nope: 1 })).toEqual({ active: true, signups: false, leagues: false, feedback: true, daily: false, health: true });
  });
  it("only counts people back after two hours away, once per two hours, never the admin", () => {
    const fresh = [
      { user_id: "a", started_at: iso(1) },
      { user_id: "b", started_at: iso(1) },
      { user_id: "c", started_at: iso(1) },
      { user_id: "admin", started_at: iso(1) },
      { user_id: "d", started_at: iso(1) },
    ];
    const prev = new Map([["a", now - 5 * 3_600_000], ["b", now - 30 * 60_000], ["d", now - 4 * 3_600_000]]);
    expect(cameBack(fresh, prev, { d: iso(60) }, new Set(["admin"]), now)).toEqual(["a", "c"]);
  });
  it("names read naturally", () => {
    expect(namesLine(["Chris"], "opened the app")).toBe("Chris opened the app");
    expect(namesLine(["Chris", "Jake"], "opened the app")).toBe("Chris and Jake opened the app");
    expect(namesLine(["Chris", "Jake", "Ty", "Bo"], "opened the app")).toBe("Chris, Jake and 2 others opened the app");
  });
});
