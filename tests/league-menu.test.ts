import { describe, expect, it } from "vitest";
import { leagueMenu, type MenuInput } from "../src/lib/league-menu";

const base: MenuInput = { leagueId: "L1", sport: "nfl", isDynasty: false, isKnockout: false, drafted: true, commissioner: false, formulasPublished: false };
const keys = (i: Partial<MenuInput>) => leagueMenu({ ...base, ...i }).flatMap((s) => s.items.map((x) => x.key));
const labels = (i: Partial<MenuInput>) => leagueMenu({ ...base, ...i }).map((s) => s.label);

describe("league menu", () => {
  it("never lists the same screen twice, for any kind of league", () => {
    for (const sport of ["nfl", "nba", "nhl", "mlb", "cfb"]) for (const isDynasty of [true, false]) for (const isKnockout of [true, false]) for (const drafted of [true, false]) {
      const items = leagueMenu({ ...base, sport, isDynasty, isKnockout, drafted, commissioner: true, formulasPublished: true }).flatMap((s) => s.items);
      expect(new Set(items.map((x) => x.to)).size).toBe(items.length);
      expect(items.every((x) => x.label && x.hint)).toBe(true);
    }
  });
  it("shows dynasty links only in dynasty leagues", () => {
    expect(keys({}).some((k) => k.startsWith("dynasty") || k === "scouting")).toBe(false);
    expect(keys({ isDynasty: true })).toEqual(expect.arrayContaining(["dynasty", "dynasty-rankings", "scouting", "draft-desk", "dynasty-mock"]));
    // Football dynasty leagues open the Scouting hub; other sports keep the older screen.
    expect(leagueMenu({ ...base, isDynasty: true }).flatMap((s) => s.items).find((x) => x.key === "scouting")).toMatchObject({ to: "/trades", search: { hub: "home" } });
    expect(leagueMenu({ ...base, sport: "nba", isDynasty: true }).flatMap((s) => s.items).find((x) => x.key === "scouting")).toMatchObject({ to: "/scouting", search: { league: "L1" } });
  });
  it("fits Knockout and other sports", () => {
    const ko = keys({ isKnockout: true });
    expect(ko[0]).toBe("knockout");
    expect(ko).not.toContain("playoffs");
    expect(ko).not.toContain("schedule");
    expect(keys({ sport: "nba" })).not.toContain("war-room");
    expect(keys({})).toContain("war-room");
  });
  it("puts Draft first before the draft and folds it away after", () => {
    expect(labels({ drafted: false })[0]).toBe("Draft");
    const after = leagueMenu(base);
    expect(after[0]!.label).toBe("Season");
    expect(after.find((s) => s.label === "Draft")?.collapsed).toBe(true);
    expect(keys({ drafted: false })).not.toContain("draft-recap");
  });
  it("gives commissioners their entry and keeps account links in their own group", () => {
    expect(keys({})).not.toContain("commish");
    expect(keys({ commissioner: true })).toContain("commish");
    expect(leagueMenu(base).at(-1)!.items.map((x) => x.key)).toEqual(["leagues", "notifications", "safety"]);
  });
});
