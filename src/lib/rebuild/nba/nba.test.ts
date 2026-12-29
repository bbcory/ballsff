import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import "./wire";
import { incomingLimit, levels, zoneOf } from "./cba";
import { ovrRange } from "./dev";
import { lotteryPool } from "./draft";
import { ERAS, eraSave, type GamesData } from "./era";
import { newSave, standings } from "./league";
import { finishLive, openLive, startLive } from "./live";
import { payroll, waive } from "./office";
import { simOffseason } from "./offseason";
import type { NbaBios, NbaPack } from "./pack";
import { byId, rosterOf, salaryIn, type NbaSave } from "./save";
import { simDay, userGameToday } from "./season";
import { answerMoment, goalNow, momentOf, startStory, storyMan } from "./story";
import { answer, checkDeal, executeDeal, type Deal } from "./trade";

const json = <T,>(f: string) => JSON.parse(readFileSync(`public/${f}`, "utf8")) as T;
const pack = json<NbaPack>("rebuild-data/nba.v1.json");
const HANDS_OFF = { rotation: true, roster: true, scout: true, resign: true, fa: true, draft: true, gleague: true };
const std = (s: NbaSave, t: number) => rosterOf(s, t).filter((p) => p.r !== "tw").length;
const start = (o: Partial<Parameters<typeof newSave>[1]> = {}) => {
  const s = newSave(pack, { slot: 0, team: 0, seed: 77, start: "today", ...o });
  s.assist = { ...HANDS_OFF };
  return s;
};
const playSeason = (s: NbaSave) => {
  for (let i = 0; s.phase !== "off" && i < 500; i++) simDay(s);
};

describe("a season and the summer after it", () => {
  let s: NbaSave;
  let ppg = 0;
  let fg = 0;
  let tpa = 0;
  beforeAll(() => {
    s = start({ start: "opening" });
    playSeason(s);
    const t = s.players.filter((p) => p.t >= 0).reduce((a, p) => ({ pts: a.pts + p.s.pts, fgm: a.fgm + p.s.fgm, fga: a.fga + p.s.fga, tpa: a.tpa + p.s.tpa }), { pts: 0, fgm: 0, fga: 0, tpa: 0 });
    ppg = t.pts / (30 * 82);
    fg = t.fgm / t.fga;
    tpa = t.tpa / (30 * 82);
  }, 60_000);

  it("everyone plays 82 and the league looks like the real one", () => {
    const rows = standings(s);
    expect(rows.every((r) => r.w + r.l === 82)).toBe(true);
    expect(rows.reduce((n, r) => n + r.w, 0)).toBe(30 * 41);
    expect(ppg).toBeGreaterThan(106);
    expect(ppg).toBeLessThan(120);
    expect(fg).toBeGreaterThan(0.45);
    expect(fg).toBeLessThan(0.49);
    expect(tpa).toBeGreaterThan(32);
    expect(tpa).toBeLessThan(42);
  });
  it("sixteen playoff teams, best of seven, one champion, awards given", () => {
    const po = s.po!;
    expect(po.series.length).toBe(15);
    expect(po.series.every((x) => Math.max(...x.w) === 4 && Math.min(...x.w) < 4)).toBe(true);
    expect(po.champ).toBeGreaterThanOrEqual(0);
    expect(s.aw?.mvp?.n).toBeTruthy();
  });
  it("the lottery gives sixteen teams odds that add up", () => {
    const pool = lotteryPool(s);
    expect(pool.length).toBe(16);
    expect(pool.reduce((n, x) => n + x.odds, 0)).toBeCloseTo(1, 5);
  });
  it("comes back next year with legal rosters, real contracts and nobody lost or doubled", () => {
    const season = s.season;
    simOffseason(s);
    expect(s.phase).toBe("reg");
    expect(s.season).toBe(season + 1);
    s.teams.forEach((_, t) => {
      expect(std(s, t)).toBeGreaterThanOrEqual(14);
      expect(std(s, t)).toBeLessThanOrEqual(15);
      expect(payroll(s, t)).toBeGreaterThan(levels(s.cap).cap * 0.7);
    });
    expect(new Set(s.players.map((p) => p.id)).size).toBe(s.players.length);
    for (const p of s.players) if (p.t >= 0 && p.r === "nba") expect(salaryIn(p, s.season), p.n).toBeGreaterThan(0);
    expect(s.games.length).toBeGreaterThan(1190);
    expect(Number.isFinite(JSON.stringify(s).length)).toBe(true);
    expect(JSON.stringify(s)).not.toContain("null,null,null,null");
  });
  it("ratings hold steady over the years instead of creeping up", () => {
    const n90 = s.players.filter((p) => p.t >= 0 && p.ovr >= 90).length;
    expect(n90).toBeGreaterThanOrEqual(6);
    expect(n90).toBeLessThanOrEqual(20);
  });
});

describe("the money rules", () => {
  const lv = levels(165_000);
  it("orders the lines and names the zones", () => {
    expect(lv.floor).toBeLessThan(lv.cap);
    expect(lv.cap).toBeLessThan(lv.tax);
    expect(lv.tax).toBeLessThan(lv.apron1);
    expect(lv.apron1).toBeLessThan(lv.apron2);
    expect(zoneOf(lv.cap - 1, lv)).not.toBe(zoneOf(lv.apron2 + 1, lv));
  });
  it("over the first apron you can't take back more than you send", () => {
    expect(incomingLimit(20_000, 165_000, true)).toBe(20_000);
    expect(incomingLimit(20_000, 165_000, false)).toBeGreaterThan(20_000);
  });
  it("turns down lopsided salary, someone else's player, and a robbery", () => {
    const s = start();
    const by = (t: number) => rosterOf(s, t).filter((p) => p.c && !p.c.k).sort((a, b) => salaryIn(b, s.season) - salaryIn(a, s.season));
    const star = by(5)[0]!;
    const small = by(0)[by(0).length - 1]!;
    const bad: Deal = { a: 0, b: 5, give: [small.id], get: [star.id] };
    const chk = checkDeal(s, bad);
    expect(chk.ok && answer(s, bad).yes).toBe(false);
    expect(checkDeal(s, { a: 0, b: 5, give: [], get: [star.id] }).ok).toBe(false);
  });
  it("a legal deal moves both players and both payrolls", () => {
    const s = start();
    const a = rosterOf(s, 0).filter((p) => p.c && !p.c.k);
    const b = rosterOf(s, 5).filter((p) => p.c && !p.c.k);
    const d = a.flatMap((x) => b.map((y): Deal => ({ a: 0, b: 5, give: [x.id], get: [y.id] }))).find((x) => checkDeal(s, x).ok)!;
    const before = payroll(s, 0);
    const out = salaryIn(byId(s, d.give[0])!, s.season);
    const inn = salaryIn(byId(s, d.get[0])!, s.season);
    executeDeal(s, d);
    expect(byId(s, d.give[0])!.t).toBe(5);
    expect(byId(s, d.get[0])!.t).toBe(0);
    expect(Math.abs(payroll(s, 0) - (before - out + inn))).toBeLessThan(2);
  });
  it("a waived player's guaranteed money stays on the books", () => {
    const s = start();
    const p = rosterOf(s, 0).filter((x) => x.c && !x.c.k).sort((a, b) => salaryIn(b, s.season) - salaryIn(a, s.season))[3]!;
    const before = payroll(s, 0);
    expect(waive(s, p.id).ok).toBe(true);
    expect(p.t).toBe(-1);
    expect(payroll(s, 0)).toBeGreaterThan(before * 0.9);
  });
});

describe("live games", () => {
  const toGame = (s: NbaSave) => {
    while (!userGameToday(s)) simDay(s);
    return userGameToday(s)!.id;
  };
  it("watching a game ends exactly as simming it would", () => {
    const a = start();
    const id = toGame(a);
    const b = structuredClone(a);
    simDay(a);
    startLive(b, "watch");
    finishLive(b);
    const x = a.games.find((g) => g.id === id)!;
    const y = b.games.find((g) => g.id === id)!;
    expect([y.hs, y.as]).toEqual([x.hs, x.as]);
    expect(b.day).toBe(a.day);
  });
  it("a game the bench finishes is booked and the day moves on: the hub never waits on it", () => {
    const s = start();
    const id = toGame(s);
    const day = s.day;
    startLive(s, "coach");
    finishLive(s);
    expect(s.games.find((g) => g.id === id)!.hs).toBeDefined();
    expect(s.day).toBeGreaterThan(day);
    expect(userGameToday(s)?.id).not.toBe(id);
  });
  it("closing the app and coming back can't reroll a coached game", () => {
    const s = start();
    toGame(s);
    startLive(s, "coach");
    const l = openLive(s)!;
    for (let i = 0; i < 60; i++) l.step();
    l.act({ k: "timeout" });
    for (let i = 0; i < 30; i++) l.step();
    s.live!.acts = l.acts;
    s.live!.at = l.sim.n;
    const m = openLive(s)!;
    expect(m.sim.sides.map((x) => x.score)).toEqual(l.sim.sides.map((x) => x.score));
    expect(m.sim.left).toBe(l.sim.left);
  });
});

describe("expansion", () => {
  it("adds two teams that draft, fill out and play a full season", () => {
    const s = start({ start: "opening", seed: 3 });
    s.lg.exp = { y: s.season, teams: [], step: 1, prot: [], names: ["Emeralds", "Scorpions"], taken: [], pool: [] };
    playSeason(s);
    simOffseason(s);
    expect(s.teams.length).toBe(32);
    expect([0, 1].map((c) => s.teams.filter((t) => t.conf === c).length)).toEqual([16, 16]);
    expect(new Set(s.lg.exp!.taken.map((x) => x[0])).size).toBe(s.lg.exp!.taken.length);
    playSeason(s);
    expect(standings(s).every((r) => r.w + r.l === 82)).toBe(true);
  }, 60_000);
});

describe("past eras", () => {
  const data = json<GamesData>("games-data/nba.v1.json");
  const bios = json<NbaBios>("rebuild-data/nba-bios.v1.json");
  it.each(ERAS.map((e) => e.y))("%i starts with full teams, a schedule and the real draft class", (year) => {
    const s = eraSave(data, bios, pack, { slot: 0, team: 0, seed: 1, year });
    expect(s.teams.length).toBeGreaterThanOrEqual(29);
    s.teams.forEach((_, t) => expect(rosterOf(s, t).length, s.teams[t]!.n).toBeGreaterThanOrEqual(11));
    expect(s.games.length).toBeGreaterThan(1150);
    expect(s.players.filter((p) => p.t === -2).length).toBeGreaterThan(50);
    expect(s.players.every((p) => p.ovr >= 40 && p.ovr <= 99)).toBe(true);
  });
  it("has the right names in 2002-03", () => {
    const s = eraSave(data, bios, pack, { slot: 0, team: 0, seed: 1, year: 2003 });
    const top = s.players.filter((p) => p.t >= 0).sort((a, b) => b.ovr - a.ovr).slice(0, 12).map((p) => p.n);
    expect(top).toContain("Tim Duncan");
    const cls = s.players.filter((p) => p.t === -2).sort((a, b) => a.pr!.rk - b.pr!.rk).slice(0, 10).map((p) => p.n);
    expect(cls).toContain("LeBron James");
  });
});

describe("one player's story", () => {
  it("sets targets, asks for decisions, and answering clears them", () => {
    const s = start({ start: "opening", seed: 5 });
    const man = rosterOf(s, 0).sort((a, b) => b.ovr - a.ovr)[0]!;
    startStory(s, man.id);
    expect(s.story!.goals.length).toBe(3);
    let asked = 0;
    for (let i = 0; s.phase !== "off" && i < 500; i++) {
      simDay(s);
      const m = momentOf(s);
      if (m) {
        asked++;
        expect(m.list.length).toBe(2);
        expect(answerMoment(s, m.list[asked % 2]!.k).length).toBeGreaterThan(5);
        expect(momentOf(s)).toBeNull();
      }
    }
    expect(asked).toBeLessThanOrEqual(6);
    for (const g of s.story!.goals) expect(goalNow(s, storyMan(s)!, g).now).toBeTruthy();
    expect(s.story!.log.some((l) => /targets/.test(l.t))).toBe(true);
  }, 60_000);
});

describe("scouting", () => {
  it("shows a range that always holds the true rating", () => {
    const s = start();
    for (const p of s.players.filter((x) => x.t === -2)) {
      const r = ovrRange(s.seed, p);
      expect(p.ovr).toBeGreaterThanOrEqual(r.lo);
      expect(p.ovr).toBeLessThanOrEqual(r.hi);
    }
  });
});
