import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import "./nba/wire";
import { setGoal as nbaGoal } from "./nba/people";
import { newSave as nbaNew } from "./nba/league";
import type { NbaPack } from "./nba/pack";
import { goalOf } from "./owner";
import type { RebuildPack } from "./pack";
import { newSave, teamOverall } from "./season";
import { setGoal as mlbGoal } from "./mlb/people";
import { newSave as mlbNew } from "./mlb/season";
import type { MlbPack } from "./mlb/pack";

const read = <T>(f: string) => JSON.parse(readFileSync(`public/rebuild-data/${f}`, "utf8")) as T;

describe("the new owner goals", () => {
  it("asks for the Super Bowl only from the best two, and once in three years", () => {
    const s = newSave(read<RebuildPack>("nfl.v7.json"), 0, 0, 5);
    const old = s.teams.map((_, t) => goalOf(s, t, 1));
    expect(old.every((g) => g === "sb")).toBe(true);
    s.goals2 = 1;
    const ovr = s.teams.map((_, t) => teamOverall(s, t).ovr);
    s.teams.forEach((_, t) => {
      const best = ovr.filter((v) => v >= ovr[t]!).length <= 2;
      expect(goalOf(s, t, 1)).toBe(best ? "sb" : "conf");
      expect(goalOf(s, t, 30)).toBe("grow");
      s.job!.hist = [{ s: 2025, t, goal: "sb", met: false, w: 10, l: 7, sec: 50 }, { s: 2026, t, goal: "conf", met: false, w: 10, l: 7, sec: 40 }];
      expect(goalOf(s, t, 1)).toBe("conf");
      s.job!.hist = [];
    });
  });
  it("never asks a basketball GM for the goal he was just judged on", () => {
    const s = nbaNew(read<NbaPack>("nba.v1.json"), { slot: 0, team: 3, seed: 5, start: "opening" });
    s.goals2 = 1;
    nbaGoal(s);
    const first = s.job.goal!;
    s.job.judged = first;
    nbaGoal(s);
    expect(s.job.goal).not.toBe(first);
  });
  it("never asks a baseball GM for it either", () => {
    const s = mlbNew(read<MlbPack>("mlb.v1.json"), 3, 200, 5);
    s.goals2 = 1;
    mlbGoal(s);
    const first = s.owner!.goal;
    s.owner!.judged = first;
    mlbGoal(s);
    expect(s.owner!.goal).not.toBe(first);
  });
});
