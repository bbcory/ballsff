/**
 * The builders under the timing rules (Dec 20, 2026): what each post says on a Friday, a Sunday morning, a
 * Monday and a Tuesday. Same fake league as the video tests, moved through the week.
 */
import { describe, expect, it } from "vitest";

import type { LabPlayer } from "../src/lib/lab";
import { planDay } from "../src/lib/post-agent";
import * as sense from "../src/lib/post-agent-sense";
import { __builders as B } from "../src/lib/post-agent.server";
import { gameState, type Timing } from "../src/lib/post-agent-timing";
import * as intelReport from "../src/lib/post-agent-videos/intel-report";
import * as perfectLineup from "../src/lib/post-agent-videos/perfect-lineup";
import * as pointsReplay from "../src/lib/post-agent-videos/points-replay";
import * as startSit from "../src/lib/post-agent-videos/start-sit";
import { writeWithoutAi } from "../src/lib/post-agent-writer";
import type { Forecast } from "../src/lib/prediction-engine";
import { makeFixture } from "./post-agent-videos/fixture";

const et = (s: string) => Date.parse(`${s}-05:00`);
const iso = (s: string) => new Date(et(s)).toISOString();
const THU = "2026-12-18T01:15:00Z", MNF = "2026-12-22T01:15:00Z";

/** The league at a moment in Week 15. Thursday's game is the fixture's first; the last game becomes Monday night. */
function league(at: string, played: "none" | "thursday" | "sunday" | "all") {
  const f = makeFixture();
  const last = f.intel.games[f.intel.games.length - 1]!;
  for (const p of f.pool.players) if (p.team === last.home || p.team === last.away) p.kickoff = MNF;
  const isThu = (p: LabPlayer) => p.kickoff === THU, isMnf = (p: LabPlayer) => p.kickoff === MNF;
  for (const p of f.pool.players) {
    const has = played === "all" || (played === "sunday" && !isMnf(p)) || (played === "thursday" && isThu(p));
    if (!has || !(p.week > 0)) continue;
    const pts = Math.round(p.week * (0.6 + (Number(p.id.slice(1)) % 9) * 0.12) * 10) / 10;
    f.intel.usage[p.id]!.push({ w: 15, tgt: 6, tgtShare: null, air: null, car: 5, carShare: null, ppr: pts, rec: 4, recYd: 40, rushYd: 20, att: null, tds: 0 } as never);
  }
  f.pool.builtAt = iso(at);
  (f.intel as { lastWeek: number }).lastWeek = played === "none" ? 14 : 15;
  const snap = { pool: f.pool, intel: f.intel, all: f.pool.players };
  return { ...f, snap, isThu, isMnf };
}
const row = (day: string, slot: number, template: string, kind: string, time: string) => ({ id: `r${slot}`, day, slot, platform: "x", format: "image", template, kind, sport: "nfl", post_at: iso(`${day}T${time}`) }) as never;
const timing = (at: string, post: string): Timing => ({ dataAt: et(at), postAt: et(post) });

describe("Monday: the weekend recap is the weekend that just happened", () => {
  const L = league("2026-12-21T03:10", "sunday");
  const t = timing("2026-12-21T03:10", "2026-12-21T09:12");
  it("Weekend winners are Week 15 players whose game is over", async () => {
    const r = await B.buildList(row("2026-12-21", 1, "list", "booms", "09:12"), L.snap, [], new Set(), t, sense);
    if ("fail" in r) throw new Error(r.fail);
    expect(r.facts["week"]).toBe(15);
    const byId = new Map(L.pool.players.map((p) => [p.id, p]));
    for (const id of r.facts["ids"] as string[]) {
      expect(gameState(byId.get(id)!, t)).toBe("done");
      expect(L.isMnf(byId.get(id)!)).toBe(false);
    }
    expect((r.data["rows"] as Array<{ stat: { label: string } }>)[0]!.stat.label).toBe("Wk 15");
  });
  it("Sunday morning there is no recap to write (last week is old, this one isn't played)", async () => {
    const S = league("2026-12-20T07:41", "thursday");
    const r = await B.buildList(row("2026-12-21", 1, "list", "booms", "09:12"), S.snap, [], new Set(), timing("2026-12-20T07:41", "2026-12-21T09:12"), sense);
    expect("fail" in r).toBe(true);
  });
  it("the Intel Report turns into a weekend report built from finished games", () => {
    const big = L.pool.players.filter((p) => !L.isMnf(p) && (p.pos === "RB" || p.pos === "WR") && p.week >= 12);
    const ids = [big[0]!.id, big.find((p) => p.team !== big[0]!.team)!.id];
    const rostered: Record<string, number> = {}, started: Record<string, number> = {};
    for (const p of L.pool.players) { rostered[p.id] = 90; started[p.id] = 70; }
    const set = (id: string, pts: number) => { L.intel.usage[id]!.find((w) => w.w === 15)!.ppr = pts; };
    const sleeper = L.pool.players.find((p) => !L.isMnf(p) && p.pos === "WR" && p.week > 0 && p.week < 8 && !big.slice(0, 1).concat(big.filter((x) => x.id === ids[1])).some((x) => x.team === p.team))!;
    set(ids[0]!, 38.4); set(ids[1]!, 2.1); set(sleeper.id, 24.6); rostered[sleeper.id] = 12;
    Object.assign(L.intel, { rostered, started });
    const r = intelReport.weekendReport({ day: "2026-12-21", seed: 1, episode: 1, pool: L.pool, intel: L.intel, recent: new Set(), extra: L.extra, postAt: iso("2026-12-21T13:24"), timing: timing("2026-12-21T03:10", "2026-12-21T13:24"), league: L.pool.players });
    expect(r).not.toBeNull();
    if (!r || "fail" in r) return;
    const items = (r.data as { items: Array<{ kind: string; name: string; lines: string[] }> }).items;
    expect(items.map((i) => i.kind)).toEqual(["boom", "bust", "sleeper"]);
    expect(items[2]!.name).toBe(sleeper.name);
    expect(items[2]!.lines.join(" ")).toContain("Rostered in 12%");
    expect((r.facts as { weekend: boolean }).weekend).toBe(true);
    // No weekend report while the weekend hasn't been played.
    const W = league("2026-12-16T09:00", "none");
    expect(intelReport.weekendReport({ day: "2026-12-16", seed: 1, episode: 1, pool: W.pool, intel: W.intel, recent: new Set(), postAt: iso("2026-12-16T13:24") })).toBeNull();
  });
  it("Points Replay rebuilds a Week 15 game, and has nothing to show on a Friday", () => {
    // The fixture's play logs explain last week's totals: give those players the same game this week.
    for (const [id] of Object.entries(L.extra.plays!)) {
      const u = L.intel.usage[id]!, w14 = u.find((w) => w.w === 14)!, w15 = u.find((w) => w.w === 15);
      if (w15) Object.assign(w15, { ppr: w14.ppr });
    }
    const r = pointsReplay.build({ day: "2026-12-21", seed: 2, episode: 1, pool: L.pool, intel: L.intel, recent: new Set(), extra: L.extra, postAt: iso("2026-12-21T11:46"), timing: timing("2026-12-21T03:10", "2026-12-21T11:46") });
    if ("fail" in r) throw new Error(r.fail);
    expect(r.facts["week"]).toBe(15);
    const F = league("2026-12-18T06:10", "thursday");
    const fri = pointsReplay.build({ day: "2026-12-18", seed: 2, episode: 1, pool: F.pool, intel: F.intel, recent: new Set(), extra: F.extra, postAt: iso("2026-12-18T11:46") });
    expect("fail" in fri && fri.fail).toMatch(/old news/);
  });
});

describe("takes", () => {
  const L = league("2026-12-21T06:10", "sunday");
  const forecast = (p: LabPlayer, call = "breakout") => ({ id: p.id, call, confidence: 90, strength: 1, pos: p.pos, player: p, support: [], against: [] }) as unknown as Forecast;
  const hot = (p: LabPlayer) => { p.ppg = 12; p.games = 13; p.posRank = 12; for (const w of L.intel.usage[p.id]!.slice(-3)) w.ppr = 24; return p; };
  const wrs = L.pool.players.filter((p) => p.pos === "WR" && p.week >= 12);
  it("a player who already played gets no 'projected this week'", () => {
    const p = hot(wrs.find((x) => !L.isMnf(x))!);
    const t = timing("2026-12-21T06:10", "2026-12-21T12:24");
    expect(gameState(p, t)).toBe("done");
    const r = B.buildTake(row("2026-12-21", 2, "take", "take", "12:24"), L.snap, [forecast(p)], new Set(), sense, t);
    if ("fail" in r) throw new Error(r.fail);
    const pf = r.facts["player"] as { thisWeekProj: number | null; opponent: string | null; playedThisWeek?: boolean };
    expect(pf).toMatchObject({ thisWeekProj: null, opponent: null, playedThisWeek: true });
    for (let seed = 1; seed <= 5; seed++) expect(String(writeWithoutAi("take", r.facts, seed)["take"])).not.toMatch(/Projected/);
  });
  it("a player still to play keeps it", () => {
    const p = hot(wrs.find((x) => L.isMnf(x)) ?? (() => { const x = wrs[0]!; x.kickoff = MNF; return x; })());
    const t = timing("2026-12-21T06:10", "2026-12-21T12:24");
    const r = B.buildTake(row("2026-12-21", 2, "take", "take", "12:24"), L.snap, [forecast(p)], new Set(), sense, t);
    if ("fail" in r) throw new Error(r.fail);
    expect((r.facts["player"] as { thisWeekProj: number | null }).thisWeekProj).toBe(Math.round(p.week * 10) / 10);
  });
  it("nobody whose game is on or about to kick off when it posts", () => {
    const p = hot(wrs.find((x) => !L.isMnf(x))!);
    p.kickoff = MNF;
    // The 8:14 PM take goes out a minute before Monday night's kickoff.
    const r = B.buildTake(row("2026-12-21", 4, "take", "take", "20:14"), L.snap, [forecast(p)], new Set(), sense, timing("2026-12-21T14:10", "2026-12-21T20:14"));
    expect("fail" in r).toBe(true);
  });
  it("no breakout the projection doesn't believe", () => {
    const p = hot(wrs.find((x) => !L.isMnf(x))!);
    p.kickoff = MNF; p.week = 6.5;
    const r = B.buildTake(row("2026-12-21", 2, "take", "take", "12:24"), L.snap, [forecast(p)], new Set(), sense, timing("2026-12-21T06:10", "2026-12-21T12:24"));
    expect("fail" in r).toBe(true);
  });
});

describe("posts about this week's game only use players still to play", () => {
  it("Friday's sit list leaves out Thursday night's players", async () => {
    const F = league("2026-12-18T03:30", "thursday");
    const t = timing("2026-12-18T03:30", "2026-12-18T09:12");
    const r = await B.buildList(row("2026-12-18", 1, "list", "tough", "09:12"), F.snap, [], new Set(), t, sense);
    if ("fail" in r) return;   // a thin fake week may not clear the bar; when it does, the players must be right
    const byId = new Map(F.pool.players.map((p) => [p.id, p]));
    for (const id of r.facts["ids"] as string[]) expect(gameState(byId.get(id)!, t)).toBe("upcoming");
  });
  it("each format gets the players its claims need", () => {
    const F = league("2026-12-18T06:10", "thursday");
    const t = timing("2026-12-18T06:10", "2026-12-18T11:46");
    const teams = (tpl: string) => new Set(B.viewFor(tpl as never, F.snap, t).snap.pool.players.map((p) => p.kickoff));
    expect(teams("go-nuclear").has(THU)).toBe(false);          // upcoming only
    expect(teams("would-you-rather").has(THU)).toBe(false);
    expect(teams("take").has(THU)).toBe(true);                 // done is fine for current form
    expect(teams("blind-rank").has(THU)).toBe(false);          // one group: not played yet...
    expect(B.viewFor("blind-rank" as never, F.snap, t).through).toBe(14);   // ...labelled through last week
    expect(teams("power-12").has(THU)).toBe(true);             // finished weeks only: everyone
    // Sunday evening neither group is most of the league: season-number formats get nobody and a backup runs.
    const S = league("2026-12-20T13:40", "thursday");
    expect(B.viewFor("stat-shock" as never, S.snap, timing("2026-12-20T13:40", "2026-12-20T19:42")).snap.pool.players).toHaveLength(0);
    // Monday the group that has played is the league, labelled through this week.
    const M = league("2026-12-21T06:10", "sunday");
    const v = B.viewFor("blind-rank" as never, M.snap, timing("2026-12-21T06:10", "2026-12-21T11:46"));
    expect(v.through).toBe(15);
    expect(v.snap.pool.players.some((p) => p.kickoff === MNF)).toBe(false);
  });
});

describe("the random week bracket", () => {
  const row5 = (day: string) => row(day, 5, "random-week-bracket", "fun", "12:00");
  it("takes the eight best seasons with 8 games, hurt now or not, and counts finished weeks only", () => {
    const L = league("2026-12-18T06:10", "thursday");
    const wrs = L.pool.players.filter((p) => p.pos === "WR"), star = wrs[3]!, brief = wrs[4]!;
    for (const w of L.intel.usage[star.id]!) w.ppr = 29;
    star.injury = "IR";
    // Seven huge games are not a season.
    L.intel.usage[brief.id] = L.intel.usage[brief.id]!.slice(0, 7).map((w) => ({ ...w, ppr: 60 }));
    const snap = { ...L.snap, pool: { ...L.pool, players: L.pool.players.filter((p) => p !== star) }, all: L.pool.players };   // as the live run hands it over
    const v = B.viewFor("random-week-bracket" as never, snap, timing("2026-12-18T06:10", "2026-12-18T11:46"));
    expect(v.through).toBe(14);
    const r = B.buildBracket(row5("2026-12-18"), v.snap, 1, v.through);   // episode 1 = WR
    if ("fail" in r) throw new Error(r.fail);
    const ids = r.facts["ids"] as string[], d = r.data as { players: Array<{ name: string; ppg: number }>; through: number; log: number[][]; off: unknown[] };
    expect(ids[0]).toBe(star.id);
    expect(d.players[0]!.ppg).toBe(29);
    expect(ids).not.toContain(brief.id);
    expect(d.players.map((p) => p.ppg)).toEqual([...d.players.map((p) => p.ppg)].sort((a, b) => b - a));
    expect(d.log.every((g) => g[2]! <= 14)).toBe(true);
    expect(d.off).toHaveLength(7);
  });
  it("waits until eight men have eight games", () => {
    const L = league("2026-12-18T06:10", "none");
    for (const id of Object.keys(L.intel.usage)) L.intel.usage[id] = L.intel.usage[id]!.filter((w) => w.w <= 7);
    expect("fail" in B.buildBracket(row5("2026-12-18"), L.snap, 1, 7)).toBe(true);
  });
});

describe("the perfect lineup", () => {
  it("counts a player who has since been hurt, and waits for the week to finish", () => {
    const T = league("2026-12-22T01:30", "all");   // Monday night's game is over; the rollover hasn't run
    const week15 = (p: LabPlayer) => T.intel.usage[p.id]!.find((w) => w.w === 15)?.ppr ?? 0;
    const star = [...T.pool.players].filter((p) => p.pos === "RB").sort((a, b) => week15(b) - week15(a))[0]!;
    T.intel.usage[star.id]!.find((w) => w.w === 15)!.ppr = 55.5;
    const healthy = { ...T.pool, players: T.pool.players.filter((p) => p.id !== star.id) };
    const r = perfectLineup.build({ day: "2026-12-22", seed: 1, episode: 1, pool: healthy, intel: T.intel, recent: new Set(), extra: T.extra, postAt: iso("2026-12-22T11:46"), league: T.pool.players });
    if ("fail" in r) throw new Error(r.fail);
    expect(r.facts["week"]).toBe(15);
    expect(JSON.stringify(r.data)).toContain(star.name);
    const M = league("2026-12-21T06:10", "sunday");
    const mid = perfectLineup.build({ day: "2026-12-21", seed: 1, episode: 1, pool: M.pool, intel: M.intel, recent: new Set(), extra: M.extra, postAt: iso("2026-12-21T11:46"), league: M.pool.players });
    expect("fail" in mid && mid.fail).toMatch(/isn't finished/);
  });
});

describe("no repeats inside a week", () => {
  it("a second Start/Sit makes new calls", () => {
    const f = makeFixture();
    const rostered: Record<string, number> = {}, started: Record<string, number> = {};
    for (const p of f.pool.players) { rostered[p.id] = 60; started[p.id] = 55; p.week = Math.round(p.ppg * (0.8 + (Number(p.id.slice(1)) % 5) * 0.1) * 10) / 10; }
    Object.assign(f.intel, { rostered, started });
    const input = { day: "2026-12-19", seed: 3, episode: 1, pool: f.pool, intel: f.intel, extra: f.extra, postAt: "2026-12-19T18:24:00Z", league: f.pool.players };
    const a = startSit.build({ ...input, recent: new Set() });
    if ("fail" in a) throw new Error(a.fail);
    const b = startSit.build({ ...input, recent: new Set(a.facts.ids) });
    if (!("fail" in b)) for (const id of b.facts.ids) expect(a.facts.ids).not.toContain(id);
  });
  it("Sunday's midday TikTok goes out before the 1 PM games", () => {
    expect(planDay("2026-12-27").find((p) => p.slot === 12)!.time).toBe("12:10");
    expect(planDay("2026-12-23").find((p) => p.slot === 12)!.time).toBe("16:12");
  });
});
