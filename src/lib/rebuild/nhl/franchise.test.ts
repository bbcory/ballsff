/** The franchise layer: people, coaches, owner, awards, the assistant, coached games, saves and what screens read. */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { finishLive, gameInterest, liveGame, liveSim, playNext, rosterProblem, startLive, stepDay } from "./assistant";
import { AWARDS, careerOf, type AwardKey } from "./awards";
import { candidates, hireCoach, systemFit } from "./coaches";
import { createFranchise } from "./flow";
import { autoLines, lineProblems } from "./lines";
import { capSheet } from "./office";
import { autoOffseason } from "./offseason";
import { goalFor, strengthRanks } from "./owner";
import { nhlPackUrl, type HPack } from "./pack";
import { callMeeting, meetingBlock, moodParts, moodTarget, nameCaptain, promiseRole, room } from "./people";
import { offOf, overallOf } from "./ratings";
import { activeOf, playerOf, type HSave } from "./season";
import { metaOf } from "./store";

if (typeof (vi as { setConfig?: unknown }).setConfig === "function") vi.setConfig({ testTimeout: 300_000 });
const pack = JSON.parse(readFileSync(join(process.cwd(), "public", nhlPackUrl().slice(1)), "utf8")) as HPack;
const at = (ab: string) => pack.teams.findIndex((t) => t.ab === ab);
const fresh = (team = at("CHI"), seed = 7): HSave => createFranchise(pack, { slot: 300, team, seed });

describe("Rebuild NHL: the first day", () => {
  it("has charged the cap since opening night, so nobody starts with months of free room", () => {
    const s = fresh();
    for (let t = 0; t < 32; t++) {
      const c = capSheet(s, t);
      expect(c.canAdd).toBeGreaterThan(-50);
      expect(c.canAdd).toBeLessThan(45_000);
    }
  });
  it("gives the letters to the players who really wear them, by id", () => {
    for (const [ab, l] of Object.entries(pack.letters ?? {})) {
      if (!l.c) continue;
      expect(pack.players.find((p) => p.id === l.c)?.t).toBe(at(ab));
      expect(room(fresh(at(ab))).c).toBe(l.c);
    }
  });
  it("doesn't need a 99 in everything to rate a star, and stars still drive play", () => {
    const top = pack.players.filter((p) => p.p !== "G" && p.ovr >= 95);
    expect(top.length).toBeGreaterThan(3);
    for (const p of top) {
      expect(overallOf(p.p, p.a)).toBe(p.ovr);
      expect(["sht", "pas", "skt", "hnd", "ofs", "dfs", "phy"].filter((k) => (p.a[k as "sht"] ?? 0) >= 99).length).toBeLessThan(4);
      expect(offOf(p)).toBeGreaterThan(85);
    }
  });
  it("puts natural centers in the middle and never moves a star winger there", () => {
    const s = fresh();
    for (let t = 0; t < 32; t++) {
      const men = activeOf(s, t);
      const l = autoLines(men, s.coaches[t]);
      expect(lineProblems(l, men).filter((x) => !/backup/.test(x))).toEqual([]);
      for (const row of l.f) {
        const c = playerOf(s, row[1] ?? "");
        if (c && c.p !== "C") expect(c.ovr).toBeLessThan(80);
      }
    }
  });
});

describe("Rebuild NHL: people", () => {
  it("explains every mood with reasons that add up", () => {
    const s = fresh();
    for (const p of activeOf(s, s.team)) {
      const sum = 60 + moodParts(s, p).reduce((n, x) => n + x.v, 0);
      expect(moodTarget(s, p)).toBe(Math.max(5, Math.min(98, sum)));
    }
  });
  it("changes the captain, and the old one minds", () => {
    const s = fresh();
    const old = room(s).c ?? "";
    const next = activeOf(s, s.team).find((p) => p.p === "D" && p.id !== old)!;
    expect(nameCaptain(s, next.id)).toContain(next.n);
    expect(room(s).c).toBe(next.id);
    expect(moodParts(s, playerOf(s, old)!).some((x) => x.label === "Lost the captaincy")).toBe(true);
  });
  it("allows one meeting at a time and records a promise", () => {
    const s = fresh();
    expect(meetingBlock(s)).toBeNull();
    expect(callMeeting(s).length).toBeGreaterThan(5);
    expect(meetingBlock(s)).toContain("today");
    const p = activeOf(s, s.team).find((x) => x.p === "C")!;
    promiseRole(s, p.id, 2);
    expect(room(s).promise[p.id]?.line).toBe(2);
  });
});

describe("Rebuild NHL: the bench and the owner", () => {
  it("hires a coach from the list and swaps the system with him", () => {
    const s = fresh();
    const c = candidates(s)[0]!;
    expect(hireCoach(s, c.n)).toContain(c.n);
    expect(s.coaches[s.team]?.n).toBe(c.n);
    expect(Math.abs(systemFit(s, s.team))).toBeLessThan(3);
  });
  it("sets a goal from the strength of the lineup", () => {
    const s = fresh();
    expect(s.owner?.goal).toBe(goalFor(strengthRanks(s)[s.team]!));
    expect(goalFor(1)).toBe("final");
    expect(goalFor(32)).toBe("build");
  });
});

describe("Rebuild NHL: a coached game", () => {
  it("plays the same way every time from the same plans, and can't be replayed for a better score", () => {
    const s = fresh(at("EDM"));
    let g = startLive(s);
    for (let i = 0; i < 12 && !g; i++) {
      stepDay(s);
      g = startLive(s);
    }
    expect(g).toBeTruthy();
    expect(gameInterest(s, g!).score).toBeGreaterThanOrEqual(0);
    playNext(s, g!, { ride: "ride" });
    playNext(s, g!, { pace: "push" });
    const copy = JSON.parse(JSON.stringify(s)) as HSave;
    expect(liveSim(copy, liveGame(copy)!).box()).toEqual(liveSim(s, g!).box());
    const box = finishLive(s)!;
    expect([g!.hs, g!.as]).toEqual([box.score[0], box.score[1]]);
    expect(finishLive(copy)?.score).toEqual(box.score);
    expect(startLive(s)?.id).not.toBe(g!.id);
  });
});

describe("Rebuild NHL: a full year with the franchise layer", () => {
  it("hands out every award, reaches the next season legal, and saves to a sensible size", () => {
    const s = fresh(at("BOS"), 21);
    for (let i = 0; i < 400 && s.phase !== "offseason"; i++) stepDay(s);
    expect(s.phase).toBe("offseason");
    const y = s.awards?.[2027];
    for (const k of Object.keys(AWARDS) as AwardKey[]) expect(y?.[k]?.n, k).toBeTruthy();
    expect(y?.stars).toHaveLength(6);
    const ross = y?.ross;
    if (ross && playerOf(s, ross.id)) expect(careerOf(s, ross.id).gp).toBeGreaterThan(0);
    autoOffseason(s);
    expect(s.phase).toBe("season");
    expect(rosterProblem(s)).toBeNull();
    for (const p of s.players) expect(overallOf(p.p, p.a)).toBe(p.ovr);
    // Nobody good is left buried in the minors to make the cap work.
    expect(s.players.filter((p) => p.st === "ahl" && p.t !== s.team && p.ovr >= 84).length).toBeLessThan(6);
    expect(metaOf(s).when).toContain("2027-28");
    expect(JSON.stringify(s).length).toBeLessThan(4_000_000);
    expect(JSON.stringify(s)).not.toMatch(/undefined|NaN/);
  });
});
