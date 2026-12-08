import { describe, expect, it } from "vitest";
import { byRole, recentShare } from "../src/lib/job-holder";
import { teamNeeds } from "../src/lib/scouting";
import type { Incumbent } from "../src/lib/pro-draft";

const p = (name: string, pos: string, posRank: number, extra: Partial<Incumbent> = {}): Incumbent => ({ id: name, name, pos, posRank, ...extra });

describe("who holds the job", () => {
  it("an injured star keeps his job: Baltimore does not need a quarterback", () => {
    const ravens = [p("Lamar", "QB", 3, { status: "long", share: null, age: 29 }), p("Backup", "QB", 45, { status: "healthy", share: 0.95 })];
    const { roster } = byRole(ravens);
    expect(roster.find((r) => r.name === "Lamar")!.posRank).toBe(3);
    expect(teamNeeds("nfl", roster)["QB"]).toBe(0.15);
  });
  it("a hurt player is never treated as buried", () => {
    const r = byRole([p("Star", "RB", 5, { status: "out", share: 0 }), p("Fill", "RB", 50, { status: "healthy", share: 0.7 })]).roster;
    expect(r.find((x) => x.name === "Star")!.posRank).toBe(5);
  });
  it("a healthy, valuable player who isn't playing counts for less", () => {
    const { roster, why } = byRole([p("Name", "RB", 10, { status: "healthy", share: 0.03 }), p("Starter", "RB", 35, { status: "healthy", share: 0.6 })]);
    expect(roster.find((x) => x.name === "Name")!.posRank).toBe(40);
    expect(why.join(" ")).toContain("Name is healthy but not playing");
  });
  it("a low-value player carrying the job fills it as an ordinary starter", () => {
    const { roster } = byRole([p("Workhorse", "RB", 44, { status: "healthy", share: 0.62 })]);
    expect(roster[0]!.posRank).toBe(20);
    expect(teamNeeds("nfl", roster)["RB"]).toBe(1);
    expect(teamNeeds("nfl", [p("Workhorse", "RB", 44)])["RB"]).toBe(1.5);
  });
  it("a tight end who owns the targets closes that job", () => {
    const { roster } = byRole([p("Young TE", "TE", 26, { status: "healthy", share: 0.24, age: 23 })]);
    expect(roster[0]!.posRank).toBe(16);
    expect(teamNeeds("nfl", roster)["TE"]).toBe(0.2);
  });
  it("with no usage read, value stands as before", () => {
    const team = [p("A", "WR", 8), p("B", "WR", 70)];
    expect(byRole(team).roster).toEqual(team);
  });
  it("a star is not downgraded for a quiet stretch when nobody took his work", () => {
    const { roster } = byRole([p("Star", "WR", 6, { status: "healthy", share: 0.04 }), p("Other", "WR", 60, { status: "healthy", share: 0.08 })]);
    expect(roster[0]!.posRank).toBe(6);
  });
});

describe("recent share", () => {
  const wk = (w: number, carShare: number, team = "BAL") => ({ w, team, carShare, tgtShare: 0.1, att: null });
  it("averages the newest games with this team inside the last four weeks", () => {
    expect(recentShare("RB", [wk(10, 0.5), wk(11, 0.6), wk(12, 0.7), wk(3, 0.1)], "BAL", 12)).toBe(0.6);
  });
  it("ignores games for another team and old games", () => {
    expect(recentShare("RB", [wk(12, 0.9, "NYJ"), wk(5, 0.5)], "BAL", 12)).toBeNull();
  });
  it("reads a quarterback from his pass attempts", () => {
    expect(recentShare("QB", [{ w: 12, team: "BAL", carShare: null, tgtShare: null, att: 35 }], "BAL", 12)).toBe(1);
  });
});
