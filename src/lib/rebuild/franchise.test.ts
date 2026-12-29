import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { makeRng, mixSeed } from "../games/rng";
import { playedThisWeek } from "./hq";
import { allPro, awardRace, offScore } from "./awards";
import { autoDepth, isActive, lineupFrom } from "./depth";
import { answerCall, completeCall, drives, finishCall, startCall, userGameNow, winProb, wpSeries } from "./live";
import { addNews, latestNews, NEWS_MAX } from "./news";
import { beginOffseason, simOffseason, advanceOffseason } from "./offseason";
import { expectedWins, goalFor, ownerReview, takeJob } from "./owner";
import { rebuildPackUrl, type RebuildPack } from "./pack";
import { addTrust, answerHoldout, judgePromises, makePromise, startHoldouts, traitsOf, trustOf } from "./people";
import { careerTotals, checkGameRecords, hofFinalists, legacyScore, RECORD_DEFS } from "./records";
import { customBook, fitOf } from "./schemes";
import { migrateSave, newSave, rosterOf, SAVE_VERSION, SEASON_OVER, simWeek, type RebuildSave } from "./season";
import { defMatch, Game, simGame, type Answer } from "./sim";
import { coachById, coachingCarousel, fireCoach, hireCoach, rankSchemes, setBook, setScheme, sideCtx, staffOf, yearBook } from "./staff";

const pack = JSON.parse(readFileSync(join(process.cwd(), "public", rebuildPackUrl().slice(1)), "utf8")) as RebuildPack;
const fresh = (seed = 5, team = 6) => newSave(pack, team, 0, seed);
const toSeasonEnd = (save: RebuildSave) => {
  while (save.week < SEASON_OVER) simWeek(save);
};
const clone = (s: RebuildSave) => JSON.parse(JSON.stringify(s)) as RebuildSave;

describe("Rebuild staffs, schemes and playbooks", () => {
  const save = fresh();

  it("every team starts with its real head coach and coordinators", () => {
    for (let t = 0; t < 32; t++) {
      const { s, hc, oc, dc } = staffOf(save, t);
      expect(s).toBeTruthy();
      expect(hc?.real).toBe(1);
      expect(oc && dc).toBeTruthy();
      expect(s!.book.off.length).toBe(10);
      expect(s!.book.def.length).toBe(7);
    }
    const kc = save.teams.findIndex((t) => t.nick === "Chiefs");
    expect(staffOf(save, kc).hc?.n).toBe("Andy Reid");
    const tb = save.teams.findIndex((t) => t.nick === "Buccaneers");
    // Todd Bowles calls his own defense.
    expect(save.staff[tb]?.dc).toBe(save.staff[tb]?.hc);
  });

  it("schemes are picked from the roster: the chosen scheme fits at least as well as most", () => {
    for (let t = 0; t < 32; t += 5) {
      const s = save.staff[t]!;
      const ranked = rankSchemes(save, t, "off", s.book.off);
      expect(ranked[0]?.scheme).toBe(s.off);
    }
  });

  it("fit is +3 / +1 / 0 / −2 and Multiple is +1 for everyone", () => {
    const qb = save.players.find((p) => p.p === "QB" && p.arch === "Scrambler")!;
    expect(fitOf(qb, "option", "off")).toBe(3);
    expect(fitOf(qb, "multi", "off")).toBe(1);
    const k = save.players.find((p) => p.p === "K")!;
    expect(fitOf(k, "west", "off")).toBe(0);
  });

  it("game-day context is centered: an average staff adds almost nothing", () => {
    const c = sideCtx(save, 0)!;
    expect(c.off.length).toBe(10);
    expect(Math.abs(c.unitOff)).toBeLessThan(2.5);
    expect(c.pen).toBeGreaterThan(0.75);
    expect(c.pen).toBeLessThan(1.15);
  });

  it("playbooks grow in the scheme's focus areas and drift elsewhere; custom books keep the total", () => {
    const b = [75, 75, 75, 75, 75, 75, 75, 75, 75, 75];
    const g = yearBook(b, [0, 1], false);
    expect(g[0]).toBe(77);
    expect(g[5]).toBe(74);
    expect(customBook(b, [95, 95, 50, 50, 75, 75, 75, 75, 75, 90])).toBeNull(); // total went up
    expect(customBook(b, [95, 95, 50, 50, 75, 75, 75, 75, 75, 85].map((v, i) => (i === 9 ? 65 : v)))).not.toBeNull();
    expect(customBook(b, [96, 54, 75, 75, 75, 75, 75, 75, 75, 75])).toBeNull(); // over 95
  });

  it("the user can only change staff, scheme and playbook in the offseason", () => {
    const s = clone(save);
    s.week = 5;
    expect(fireCoach(s, "OC").ok).toBe(false);
    expect(setScheme(s, "off", "power").ok).toBe(false);
    s.week = 0;
    expect(fireCoach(s, "OC").ok).toBe(true);
    const cand = s.coaches.find((c) => c.t === -1 && c.side === "off" && c.ovr < 82)!;
    expect(hireCoach(s, cand.id, "OC").ok).toBe(true);
    expect(staffOf(s, s.team).oc?.id).toBe(cand.id);
    expect(save.staff[save.team]!.off).toBeTruthy();
    const book = [...s.staff[s.team]!.book.off];
    const moved = book.map((v, i) => (i === 0 ? Math.min(95, v + 3) : i === 1 ? Math.max(50, v - 3) : v));
    expect(setBook(s, "off", moved).ok).toBe(true);
  });

  it("the carousel keeps every team staffed and never rehires a coach his team just fired", () => {
    const s = clone(save);
    toSeasonEnd(s);
    beginOffseason(s);
    const fired = new Map<string, number>();
    const moves = coachingCarousel(s, s.team);
    for (const m of moves) if (m.kind === "fired") fired.set(m.coach, m.t);
    for (let t = 0; t < 32; t++) {
      if (t === s.team) continue;
      const st = s.staff[t]!;
      expect(st.hc && st.oc && st.dc).toBeTruthy();
      for (const id of [st.hc, st.oc, st.dc]) expect(fired.get(id)).not.toBe(t);
    }
  });
});

describe("Rebuild engine: staffs and play calls", () => {
  const save = fresh(11);
  const L = (t: number) => lineupFrom(autoDepth(rosterOf(save, t)), rosterOf(save, t));

  it("a game with no play-caller is identical whether or not ask is wired (coordinators decide)", () => {
    const ctx = [sideCtx(save, 3)!, sideCtx(save, 9)!] as [never, never];
    const a = simGame(L(3), L(9), makeRng(77), { keepPlays: true, ctx });
    const b = new Game(L(3), L(9), makeRng(77), { keepPlays: true, ctx, ask: () => null }).run();
    expect(b.hs).toBe(a.hs);
    expect(b.as).toBe(a.as);
    expect(b.plays?.length).toBe(a.plays?.length);
  });

  it("the game pauses for a question and goes on after the answer", () => {
    let asked = 0;
    const g = new Game(L(1), L(2), makeRng(5), { keepPlays: true, ask: (q) => (q.side === 0 && q.kind === "off" && asked < 3 ? (asked++, undefined) : null) });
    expect(g.advance()).toBe(false);
    expect(g.waiting?.kind).toBe("off");
    g.answer("deep");
    g.advance();
    g.answer("screen");
    g.advance();
    g.answer(null);
    expect(g.advance()).toBe(true);
    expect(g.result().hs + g.result().as).toBeGreaterThan(0);
  });

  it("calls matter the way they should: blitzes get home but lose to screens, stacked boxes stop runs", () => {
    expect(defMatch("blitz", "screen").comp).toBeGreaterThan(0);
    expect(defMatch("blitz", "medium").sack).toBeGreaterThan(1);
    expect(defMatch("run", "inside").run).toBeLessThan(0);
    expect(defMatch("run", "pa").comp).toBeGreaterThan(0);
    expect(defMatch("deep", "deep").comp).toBeLessThan(0);
    expect(defMatch("spy", "qbrun").run).toBeLessThan(-1);
    expect(defMatch(null, "deep")).toEqual({ run: 0, comp: 0, sack: 1, int: 1, yac: 1 });
  });

  it("over many snaps, inside runs into a stacked box do worse than into a deep zone", () => {
    const run = (d: "run" | "deep") => {
      let yds = 0;
      let n = 0;
      for (let s = 0; s < 40; s++) {
        const g = new Game(L(4), L(5), makeRng(500 + s), { keepPlays: true, ask: (q) => (q.kind === "off" && q.off === 0 ? "inside" : q.kind === "def" && q.off === 0 ? d : null) });
        const r = g.run();
        for (const p of r.plays ?? []) if (p.o === 0 && p.k === "run") (yds += p.y), n++;
      }
      return yds / Math.max(1, n);
    };
    expect(run("deep")).toBeGreaterThan(run("run"));
  });

  it("calling a game: same calls give the same game, and leaving hands the rest to the coordinators", () => {
    const a = clone(save);
    const s = startCall(a, "full");
    expect(s).toBeTruthy();
    const calls: (Answer | null)[] = ["deep", "inside", null, "screen", "pa", "quick", "blitz", "base"];
    let i = 0;
    while (!s!.game.over && i < 8) {
      const w = s!.game.waiting!;
      const want = calls[i++]!;
      const ok = w.kind === "def" ? (["base", "blitz", "deep", "run", "spy"].includes(want as string) ? want : null) : w.kind === "fourth" ? null : ["base", "blitz"].includes(want as string) ? null : want;
      answerCall(a, s!, ok);
    }
    // Leave now: the coordinators finish.
    const answers = [...a.call!.answers];
    const left = finishCall(a)!;
    // Replaying exactly the same calls by hand, then coordinator calls, lands on the same score.
    const b = clone(save);
    const s2 = startCall(b, "full")!;
    for (const ans of answers) answerCall(b, s2, ans as Answer | null);
    while (!s2.game.over) answerCall(b, s2, null);
    const done = completeCall(b, s2);
    expect(done.hs).toBe(left.hs);
    expect(done.as).toBe(left.as);
    expect(userGameNow(a)).toBeUndefined();
    expect(a.call).toBeUndefined();
  });

  it("a game the coordinators finished is this week's final, not a bye, until the week is played out", () => {
    const a = clone(save);
    expect(playedThisWeek(a)).toBeUndefined();
    startCall(a, "full");
    finishCall(a);
    expect(userGameNow(a)).toBeUndefined();
    expect(playedThisWeek(a)?.week).toBe(a.week);
    simWeek(a);
    expect(playedThisWeek(a)).toBeUndefined();
  });

  it("Key Moments stops between a handful and 18 times", () => {
    const a = clone(save);
    const s = startCall(a, "moments")!;
    let stops = 0;
    while (!s.game.over) {
      stops++;
      answerCall(a, s, null);
    }
    expect(stops).toBeLessThanOrEqual(18);
    expect(stops).toBeGreaterThanOrEqual(3);
  });

  it("win probability: tied at kickoff is near the pregame edge, a late lead is near certain", () => {
    expect(winProb(0, 1, 900, 0, 25, 0)).toBeGreaterThan(0.45);
    expect(winProb(0, 1, 900, 0, 25, 0)).toBeLessThan(0.6);
    expect(winProb(14, 4, 60, 1, 30, 0)).toBeGreaterThan(0.97);
    expect(winProb(-3, 4, 20, 0, 85, 0)).toBeGreaterThan(winProb(-3, 4, 20, 0, 20, 0));
    const g = simGame(L(6), L(7), makeRng(3), { keepPlays: true });
    const wp = wpSeries(g.plays!, 0);
    expect(wp.length).toBe(g.plays!.length);
    expect(drives(g.plays!).length).toBeGreaterThan(12);
  });
});

describe("Rebuild owner, people and news", () => {
  it("goals follow the preseason rank and expected wins fall with it", () => {
    expect(goalFor(1)).toBe("sb");
    expect(goalFor(12)).toBe("po");
    expect(goalFor(30)).toBe("grow");
    expect(expectedWins(1)).toBeGreaterThan(expectedWins(32));
  });

  it("a GM below 15 security is fired after his first season and picks a new job from worse teams", () => {
    const s = fresh(21);
    toSeasonEnd(s);
    s.job.since = s.season - 2;
    s.job.sec = 5;
    s.job.goal = "sb";
    beginOffseason(s);
    if (s.history[s.history.length - 1]!.finish[s.team] !== 5) {
      expect(s.job.fired).toBeTruthy();
      expect(s.job.fired!.offers.length).toBe(3);
      expect(advanceOffseason(s).ok).toBe(false);
      const to = s.job.fired!.offers[0]!;
      expect(takeJob(s, to).ok).toBe(true);
      expect(s.team).toBe(to);
      expect(s.job.fired).toBeUndefined();
    }
  });

  it("firing off (or Sandbox) never fires", () => {
    const s = fresh(22);
    toSeasonEnd(s);
    s.settings.firing = false;
    s.job.since = s.season - 3;
    s.job.sec = 0;
    beginOffseason(s);
    expect(s.job.fired).toBeUndefined();
    void ownerReview;
  });

  it("traits are fixed per player, two or three, never Loyal and Money first together", () => {
    const s = fresh();
    for (const p of s.players.slice(0, 400)) {
      const t = traitsOf(p);
      expect(t.length).toBeGreaterThanOrEqual(2);
      expect(t.length).toBeLessThanOrEqual(3);
      expect(t.includes("L") && t.includes("M")).toBe(false);
      expect(traitsOf(p)).toEqual(t);
    }
  });

  it("holdouts don't play; paying ends it; promises are judged", () => {
    const s = fresh(31);
    s.week = 1;
    const out = startHoldouts(s);
    for (const p of out) expect(isActive(p)).toBe(false);
    const p = rosterOf(s, s.team).find((x) => x.ovr >= 82 && x.k)!;
    p.ho = 1;
    expect(isActive(p)).toBe(false);
    const talk = answerHoldout(s, p.id, "wait");
    expect(talk.ok).toBe(true);
    delete p.ho;
    makePromise(s, p, "notrade");
    const before = trustOf(p);
    judgePromises(s, "season");
    expect(trustOf(p)).toBe(Math.min(100, before + 10));
    addTrust(p, -500);
    expect(trustOf(p)).toBe(0);
  });

  it("the feed keeps the newest headlines", () => {
    const s = fresh();
    for (let i = 0; i < NEWS_MAX + 20; i++) addNews(s, { k: "game", txt: `h${i}` });
    expect(s.news.length).toBe(NEWS_MAX);
    expect(latestNews(s, 1)[0]?.txt).toBe(`h${NEWS_MAX + 19}`);
  });
});

describe("Rebuild awards, records and history", () => {
  it("records start from the real book; a big game breaks one with a headline", () => {
    const s = fresh();
    expect(s.records["s-sks"]?.n).toBe("Myles Garrett");
    expect(s.records["g-fgl"]?.v).toBe(68);
    expect(Object.keys(s.records).length).toBe(RECORD_DEFS.length);
    const qb = s.players.find((p) => p.p === "QB" && p.t >= 0)!;
    checkGameRecords(s, { [qb.id]: { py: 600 } });
    expect(s.records["g-py"]?.n).toBe(qb.n);
    expect(s.records["g-py"]?.prev?.n).toBe("Norm Van Brocklin");
    expect(s.news.some((n) => n.k === "record")).toBe(true);
  });

  it("career totals include the real career before the save", () => {
    const s = fresh();
    const rodgers = s.players.find((p) => p.n === "Aaron Rodgers");
    if (rodgers) expect(careerTotals(s, rodgers.id).py ?? 0).toBeGreaterThan(60000);
  });

  it("season awards and All-Pro come out of a full season", () => {
    const s = fresh(41);
    toSeasonEnd(s);
    expect(awardRace(s, "mvp", 3).length).toBe(3);
    expect(allPro(s).length).toBe(23);
    beginOffseason(s);
    const mvp = s.awards.find((a) => a.k === "mvp" && a.s === s.season);
    expect(mvp).toBeTruthy();
    expect(s.awards.filter((a) => a.k === "opow").length).toBe(18 - pack.week + 1);
    expect(offScore({ py: 300, ptd: 3 })).toBeGreaterThan(offScore({ py: 200 }));
  });

  it("five seasons on autopilot: staffs full, playbooks in range, Hall of Fame finalists appear", () => {
    const s = fresh(51);
    for (let y = 0; y < 5; y++) {
      toSeasonEnd(s);
      simOffseason(s, { auto: true });
    }
    for (let t = 0; t < 32; t++) {
      const st = s.staff[t]!;
      expect(st.hc && st.oc && st.dc).toBeTruthy();
      for (const v of [...st.book.off, ...st.book.def]) {
        expect(v).toBeGreaterThanOrEqual(50);
        expect(v).toBeLessThanOrEqual(95);
      }
    }
    expect(Array.isArray(hofFinalists(s))).toBe(true);
    const fresh0 = fresh();
    const rodgers = fresh0.players.find((p) => p.n === "Aaron Rodgers");
    if (rodgers) expect(legacyScore(fresh0, rodgers.id, "QB")).toBeGreaterThan(205);
    expect(coachById(s, s.staff[0]!.hc)).toBeTruthy();
  }, 240_000);

  it("older saves pick up the franchise systems", () => {
    const s = fresh();
    const old = clone(s) as Partial<RebuildSave> & { v: number };
    old.v = 3;
    delete old.staff;
    delete old.coaches;
    delete old.job;
    const up = migrateSave(old as RebuildSave, pack);
    expect(up.v).toBe(SAVE_VERSION);
    expect(up.staff.length).toBe(32);
    expect(up.job.sec).toBe(60);
    void mixSeed;
  });
});
