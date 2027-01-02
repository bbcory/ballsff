/**
 * The informative TikToks (Dec 18, 2026; Cory: "make sure these are smart and have context"). The fixture is the
 * shared fake league, given what real weeks have: roster and start %, shares, a starter who just got hurt, one
 * who has been on IR since Week 6, a player with no tag who isn't expected to play, and projections that move.
 */
import { describe, expect, it } from "vitest";

import type { LabPlayer } from "../../src/lib/lab";
import { allowedNumbers, checkPost, gameDayTime, numbersIn, planDay } from "../../src/lib/post-agent";
import { writeWithoutAi } from "../../src/lib/post-agent-writer";
import * as gameDay from "../../src/lib/post-agent-videos/game-day";
import { missingWhy, playingThisWeek } from "../../src/lib/post-agent-videos/info";
import * as intel from "../../src/lib/post-agent-videos/intel-report";
import type { BuildInput } from "../../src/lib/post-agent-videos/shared";
import * as startSit from "../../src/lib/post-agent-videos/start-sit";
import * as waiver from "../../src/lib/post-agent-videos/waiver-wire";
import { makeFixture } from "./fixture";

const SUNDAY_10AM = "2026-12-20T15:00:00Z";

function league() {
  const { pool, intel: i, extra } = makeFixture();
  const all = pool.players;
  const byTeamPos = new Map<string, LabPlayer[]>();
  for (const p of all) (byTeamPos.get(`${p.team}|${p.pos}`) ?? byTeamPos.set(`${p.team}|${p.pos}`, []).get(`${p.team}|${p.pos}`)!).push(p);
  // Shares within each room, each week.
  for (const list of byTeamPos.values()) {
    const weeks = new Set(list.flatMap((p) => (i.usage[p.id] ?? []).map((w) => w.w)));
    for (const wk of weeks) {
      const rows = list.map((p) => i.usage[p.id]!.find((w) => w.w === wk)).filter(Boolean) as Array<NonNullable<ReturnType<typeof Array.prototype.find>>> as Array<{ tgt: number | null; car: number; tgtShare: number | null; carShare: number | null }>;
      const t = rows.reduce((s, r) => s + (r.tgt ?? 0), 0), c = rows.reduce((s, r) => s + r.car, 0);
      for (const r of rows) { r.tgtShare = t ? (r.tgt ?? 0) / t : 0; r.carShare = c ? r.car / c : 0; }
    }
  }
  const rostered: Record<string, number> = {}, started: Record<string, number> = {};
  const order = new Map<string, number>();
  for (const list of byTeamPos.values()) [...list].sort((a, b) => b.ppg - a.ppg).forEach((p, k) => order.set(p.id, k));
  for (const p of all) {
    const k = order.get(p.id)!;
    rostered[p.id] = k === 0 ? 96 : k === 1 ? 30 + (Number(p.id.slice(1)) % 25) : 4 + (Number(p.id.slice(1)) % 15);
    started[p.id] = k === 0 ? 70 : 25;
    // Projections move around the season average.
    p.week = Math.round(p.ppg * (0.8 + (Number(p.id.slice(1)) % 5) * 0.1) * 10) / 10;
  }
  Object.assign(i, { rostered, started });
  const leads = all.filter((p) => order.get(p.id) === 0);
  const rb = leads.find((p) => p.pos === "RB" && p.ppg >= 12)!;
  rb.injury = "Out"; rb.week = 0;
  const backup = all.find((p) => p.team === rb.team && p.pos === "RB" && order.get(p.id) === 1)!;
  backup.week = Math.max(backup.week, backup.ppg + 4, 12);
  const longIr = leads.find((p) => p.pos === "WR" && p.ppg >= 12 && p.team !== rb.team)!;
  longIr.injury = "IR"; i.usage[longIr.id] = i.usage[longIr.id]!.filter((w) => w.w <= 6);
  const silent = leads.find((p) => p.pos === "WR" && p.id !== longIr.id && p.team !== rb.team)!;
  silent.week = 0; silent.why = ["Health -20.0", "Not expected to play"];
  return { pool, intel: i, extra, all, rb, backup, longIr, silent };
}

const base = (day: string, postAt: string): BuildInput & { league: LabPlayer[] } => {
  const L = league();
  return { day, seed: 3, episode: 1, pool: L.pool, intel: L.intel, recent: new Set(), extra: L.extra, postAt, league: L.all };
};

const numbersOk = (mod: { onScreen: (d: Record<string, unknown>) => string[] }, r: { data: Record<string, unknown>; facts: Record<string, unknown> }) => {
  const ok = allowedNumbers(r.facts);
  return mod.onScreen(r.data).flatMap((t) => numbersIn(t).filter((n) => !ok.has(String(n))));
};

describe("playingThisWeek", () => {
  const L = league();
  it("refuses an injury tag, no projection, a 'not expected to play' with no tag, and a game already started", () => {
    expect(playingThisWeek(L.rb)).toBe(false);
    expect(playingThisWeek(L.silent)).toBe(false);
    expect(missingWhy(L.silent)).toBe("not expected to play");
    const fine = L.all.find((p) => p.pos === "QB" && p.week > 0 && !p.injury)!;
    expect(playingThisWeek(fine)).toBe(true);
    expect(playingThisWeek({ ...fine, kickoff: "2026-12-20T18:00:00Z" }, "2026-12-20T18:05:00Z")).toBe(false);
  });
});

describe("start-sit", () => {
  const input = base("2026-12-20", SUNDAY_10AM);
  const r = startSit.build(input);
  it("builds and only shows numbers from the facts", () => {
    if ("fail" in r) throw new Error(r.fail);
    expect(numbersOk(startSit, r)).toEqual([]);
  });
  it("every call is someone playing, never a top scorer, and the projection agrees with the verdict", () => {
    if ("fail" in r) return;
    const by = new Map(input.league.map((p) => [p.name, p]));
    for (const c of (r.data as { calls: Array<{ name: string; verdict: string; why: string }> }).calls) {
      const p = by.get(c.name)!;
      expect(playingThisWeek(p, input.postAt)).toBe(true);
      if (c.verdict === "START") expect(p.week).toBeGreaterThan(p.ppg);
      else expect(p.week).toBeLessThan(p.ppg);
      expect(c.why.length).toBeGreaterThan(10);
    }
  });
});

describe("waiver-wire", () => {
  it("picks players under 45% rostered who are playing; Wednesday under 25%", () => {
    for (const day of ["2026-12-15", "2026-12-16"]) {
      const input = base(day, `${day}T18:24:00Z`);
      const r = waiver.build(input);
      if ("fail" in r) continue;
      expect(numbersOk(waiver, r)).toEqual([]);
      const by = new Map(input.league.map((p) => [p.name, p]));
      for (const p of (r.facts as { picks: Array<{ name: string; rostered: number }> }).picks) {
        expect(p.rostered).toBeLessThan(day === "2026-12-16" ? 26 : 45);
        expect(playingThisWeek(by.get(p.name)!)).toBe(true);
      }
    }
  });
});

describe("intel-report", () => {
  const L = league();
  const input = { ...base("2026-12-19", "2026-12-19T18:24:00Z"), pool: L.pool, intel: L.intel, league: L.all };
  const r = intel.build(input);
  it("finds the next man up for a starter who just got hurt, never for an IR stint from Week 6", () => {
    if ("fail" in r) throw new Error(r.fail);
    expect(numbersOk(intel, r)).toEqual([]);
    const items = (r.facts as { items: Array<{ kind: string; name: string; replacing?: string }> }).items;
    expect(items).toHaveLength(3);
    expect(items.some((x) => x.replacing === L.longIr.name)).toBe(false);
    for (const it of items) expect(playingThisWeek(L.all.find((p) => p.name === it.name)!)).toBe(true);
  });
});

describe("game-day", () => {
  it("covers a game that hasn't started, with everyone named playing, and lists who's out", () => {
    const L = league();
    const input = { ...base("2026-12-20", SUNDAY_10AM), pool: L.pool, intel: L.intel, league: L.all };
    const r = gameDay.build(input);
    if ("fail" in r) throw new Error(r.fail);
    expect(numbersOk(gameDay, r)).toEqual([]);
    const ids = (r.facts as { ids: string[] }).ids;
    for (const id of ids) expect(playingThisWeek(L.all.find((p) => p.id === id)!)).toBe(true);
    const d = r.data as { away: { code: string }; home: { code: string } };
    expect(gameDay.gameFor(L.all, L.intel.games, 15, input.postAt).some((g) => g.home === d.home.code)).toBe(true);
  });
  it("fails cleanly when no game is coming up", () => {
    expect("fail" in gameDay.build(base("2026-12-16", "2026-12-16T18:00:00Z"))).toBe(true);
  });
});

describe("informative schedule", () => {
  it("times the Game Day Breakdown three hours before the day's last kickoff", () => {
    expect(gameDayTime("2026-12-20", ["2026-12-20T18:00:00Z", "2026-12-20T21:25:00Z", "2026-12-21T01:20:00Z"])).toBe("17:18");
    expect(gameDayTime("2026-12-19", ["2026-12-19T22:00:00Z", "2026-12-20T01:20:00Z"])).toBe("17:18");
  });
  it("ignores games the schedule hasn't timed yet (midnight Eastern) and days without games", () => {
    expect(gameDayTime("2026-12-26", ["2026-12-27T05:00:00Z"])).toBeNull();
    expect(gameDayTime("2026-12-16", [])).toBeNull();
  });
  it("swaps in another informative post when there's no game and keeps it an hour from the fifth video", () => {
    const sat = planDay("2026-12-26", []);
    const info = sat.filter((p) => p.slot >= 14);
    expect(info.map((p) => p.slot)).toEqual([14, 15]);
    expect(info[0]!.template).toBe("intel-report");
    const early = planDay("2026-12-25", ["2026-12-25T21:30:00Z"]).filter((p) => p.slot >= 14);
    const mins = early.map((p) => Number(p.time.slice(0, 2)) * 60 + Number(p.time.slice(3)));
    expect(Math.abs(mins[0]! - mins[1]!)).toBeGreaterThanOrEqual(60);
  });
  it("waivers on Tuesday, intel Wednesday, a breakdown on game nights", () => {
    expect(planDay("2026-12-15").find((p) => p.slot === 14)!.template).toBe("waiver-wire");
    expect(planDay("2026-12-16").find((p) => p.slot === 14)!.template).toBe("intel-report");
    expect(planDay("2026-12-21", ["2026-12-22T01:15:00Z"]).find((p) => p.slot === 14)!.template).toBe("game-day");
  });
});

describe("captions", () => {
  it("every informative post gets a caption that passes the fact check", () => {
    const runs: Array<[{ id: string; build: (i: BuildInput) => unknown }, BuildInput]> = [
      [startSit, base("2026-12-20", SUNDAY_10AM)], [waiver, base("2026-12-15", "2026-12-15T18:24:00Z")],
      [intel, base("2026-12-19", "2026-12-19T18:24:00Z")], [gameDay, base("2026-12-20", SUNDAY_10AM)],
    ];
    for (const [mod, input] of runs) {
      const r = mod.build(input) as { facts: Record<string, unknown> } | { fail: string };
      expect("fail" in r, `${mod.id}: ${"fail" in r ? r.fail : ""}`).toBe(false);
      if ("fail" in r) continue;
      for (let w = 1; w <= 6; w++) {
        const out = writeWithoutAi(mod.id as Parameters<typeof checkPost>[0], r.facts, w);
        expect(checkPost(mod.id as Parameters<typeof checkPost>[0], out, r.facts, 3), `${mod.id}: ${JSON.stringify(out)}`).toEqual([]);
      }
    }
  });
});
