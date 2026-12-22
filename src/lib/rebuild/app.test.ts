import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { APP_TEAMS } from "./app-teams";
import { NEW_PREFS, readPrefs, readSlot, SLOTS, SPORT_KEYS, whenOf } from "./app";

describe("Rebuild's front page", () => {
  it("lists every team in the same order as the sport's own data", () => {
    const packs = { nfl: "nfl.v7", nba: "nba.v1", mlb: "mlb.v1", nhl: "nhl.v1" } as const;
    for (const k of SPORT_KEYS) {
      const f = `public/rebuild-data/${packs[k]}.json`;
      if (!existsSync(f)) continue;
      const teams = (JSON.parse(readFileSync(f, "utf8")) as { teams: { ab: string }[] }).teams;
      expect(APP_TEAMS[k].map((t) => t.ab), k).toEqual(teams.map((t) => t.ab));
    }
    for (const k of SPORT_KEYS) for (const t of APP_TEAMS[k]) expect(t.c, t.n).toMatch(/^#[0-9a-f]{6}$/);
  });
  it("gives every sport its own save slots", () => {
    const all = SPORT_KEYS.flatMap((k) => Array.from({ length: SLOTS[k].n }, (_, i) => [SLOTS[k].base + i, SLOTS[k].param(i)] as const));
    expect(new Set(all.map((x) => x[0])).size).toBe(all.length);
    expect(new Set(all.map((x) => x[1])).size).toBe(all.length);
  });
  it("reads every address back", () => {
    for (const k of SPORT_KEYS) for (let i = 0; i < SLOTS[k].n; i++) expect(readSlot(SLOTS[k].param(i))).toEqual({ k, i });
    expect(readSlot("f-ab2cde")).toEqual({ k: "friends", code: "AB2CDE" });
    expect(readSlot("whatever")).toEqual({ k: "nfl", i: 0 });
  });
  it("survives junk in storage", () => {
    expect(readPrefs(null)).toEqual(NEW_PREFS);
    expect(readPrefs("{oops")).toEqual(NEW_PREFS);
    expect(readPrefs(JSON.stringify({ seen: true, sport: "curling", teams: { nba: 999, nfl: 4 } }))).toEqual({ ...NEW_PREFS, seen: true, teams: { nfl: 4 } });
  });
  it("says where each sport's save was left", () => {
    expect(whenOf("nfl", { season: 2026, week: 12 })).toBe("2026 · Week 12");
    expect(whenOf("nfl", { season: 2027, week: 0 })).toBe("2027 offseason");
    expect(whenOf("nba", { season: 2027, phase: "off" })).toBe("2026-27 · Offseason");
    expect(whenOf("mlb", { season: 2027, when: "Jun 14" })).toBe("2027 · Jun 14");
  });
});
