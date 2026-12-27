import { describe, expect, it } from "vitest";
import { PARK_TEAMS } from "@/lib/park/game/teams";
import { MET_MAX, REMEMBERS, remembers, type MetHow, type MetTeam } from "./remembers";

const HOWS: MetHow[] = ["won", "lost", "close", "poster"];

describe("they remember you", () => {
  it("every Park team has somebody who speaks, and he is one of their three", () => {
    expect(Object.keys(REMEMBERS).sort()).toEqual(PARK_TEAMS.map((t) => t.id).sort());
    for (const t of PARK_TEAMS) expect(t.players.map((p) => p.n), t.id).toContain(REMEMBERS[t.id as MetTeam].who);
  });
  it("thirty-two lines, none twice, short, plain, and about nothing but the game", () => {
    const all = Object.values(REMEMBERS).flatMap((x) => HOWS.map((h) => x.lines[h]));
    expect(all).toHaveLength(32);
    expect(new Set(all).size).toBe(32);
    for (const t of all) {
      expect(t.length, t).toBeLessThanOrEqual(MET_MAX);
      expect(t).not.toMatch(/\b(bet|odds|wager|cash|dollar|money)\b|\$|—|;/i);
    }
  });
  it("whoever is named in a line is on that team", () => {
    const names = new Map(PARK_TEAMS.flatMap((t) => t.players.map((p) => [p.n, t.id] as const)));
    for (const [team, x] of Object.entries(REMEMBERS))
      for (const h of HOWS) for (const [name, at] of names) if (new RegExp(`\\b${name}\\b`).test(x.lines[h])) expect(at, `${name} in "${x.lines[h]}"`).toBe(team);
  });
  it("a first meeting says nothing; after that a poster comes first, then a close game, then who won", () => {
    expect(remembers("sunday", undefined)).toBeNull();
    expect(remembers("sunday", { won: true, margin: 6 })).toMatchObject({ who: "Pops", how: "won" });
    expect(remembers("sunday", { won: false, margin: 6 })?.how).toBe("lost");
    expect(remembers("sunday", { won: false, margin: 2 })?.how).toBe("close");
    expect(remembers("sunday", { won: true, margin: 1, poster: true })?.how).toBe("poster");
    expect(remembers("watch", { won: true, margin: 9 })?.t).toBe("You won.");
  });
});
