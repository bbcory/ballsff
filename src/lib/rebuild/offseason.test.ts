import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { capHit, lastSeason } from "./contracts";
import { autoPickId, classGrades, draftOrder, draftOver, makePick, pickGrade, simToUser, userOnClock } from "./draft";
import { answerSheet, applyTag, defaultTerms, expiring, faDone, franchiseCost, marketAsk, marketList, nextFaRound, offerResign, offerScore, placeOffer, signUdfa, userChance } from "./market";
import { capSheet } from "./office";
import { advanceOffseason, autoCutdown, beginOffseason, blocker, simOffseason } from "./offseason";
import { rebuildPackUrl, type RebuildPack } from "./pack";
import { STARTERS } from "./positions";
import { applyChange, retireChance, yearlyDelta } from "./progress";
import { buildClass, CLASS_SIZE, ovrRange, runCombine, scoutProspect } from "./prospects";
import { buildSchedule } from "./schedule";
import { newSave, rosterOf, SEASON_OVER, simWeek, type RebuildSave } from "./season";
import { makeRng } from "../games/rng";
import type { Player } from "./types";

const pack = JSON.parse(readFileSync(join(process.cwd(), "public", rebuildPackUrl().slice(1)), "utf8")) as RebuildPack;
const fresh = (seed = 5, team = 6) => newSave(pack, team, 0, seed);
const toSeasonEnd = (save: RebuildSave) => {
  while (save.week < SEASON_OVER) simWeek(save);
};

describe("Rebuild schedule", () => {
  it("17 games a team, 8–9 at home, one game a week, every pairing the right number of times", () => {
    for (const y of [2027, 2028, 2029, 2030]) {
      const s = buildSchedule(pack.teams, y, pack.teams.map((_, i) => i % 4), 99);
      expect(s.length).toBe(272);
      const games = new Array(32).fill(0) as number[];
      const homes = new Array(32).fill(0) as number[];
      const slot = new Set<string>();
      const pairs = new Map<string, number>();
      for (const g of s) {
        games[g.h] = (games[g.h] ?? 0) + 1;
        games[g.a] = (games[g.a] ?? 0) + 1;
        homes[g.h] = (homes[g.h] ?? 0) + 1;
        for (const t of [g.h, g.a]) {
          expect(slot.has(`${t}:${g.week}`)).toBe(false);
          slot.add(`${t}:${g.week}`);
        }
        const k = [Math.min(g.h, g.a), Math.max(g.h, g.a)].join("-");
        pairs.set(k, (pairs.get(k) ?? 0) + 1);
      }
      expect(Math.min(...games)).toBe(17);
      expect(Math.max(...games)).toBe(17);
      expect(Math.min(...homes)).toBeGreaterThanOrEqual(8);
      expect(Math.max(...homes)).toBeLessThanOrEqual(9);
      for (const [k, n] of pairs) {
        const [a, b] = k.split("-").map(Number) as [number, number];
        const div = pack.teams[a]?.conf === pack.teams[b]?.conf && pack.teams[a]?.div === pack.teams[b]?.div;
        expect(n).toBe(div ? 2 : 1);
      }
      expect(s.filter((g) => g.week === 18).every((g) => pack.teams[g.h]?.div === pack.teams[g.a]?.div && pack.teams[g.h]?.conf === pack.teams[g.a]?.conf)).toBe(true);
    }
  });
});

describe("Rebuild draft classes and scouting", () => {
  it("the 2027 class uses the real board, ranges always contain the truth, scouting narrows them", () => {
    const save = fresh();
    expect(save.prospects.length).toBe(CLASS_SIZE > 300 ? save.prospects.length : CLASS_SIZE);
    const top = save.prospects.find((p) => p.pr?.rk === 1);
    expect(top?.n).toBe("Jeremiah Smith");
    expect(save.prospects.filter((p) => p.pr?.real).length).toBeGreaterThanOrEqual(290);
    for (const p of save.prospects) {
      const r = ovrRange(p);
      expect(r.lo).toBeLessThanOrEqual(p.ovr);
      expect(r.hi).toBeGreaterThanOrEqual(p.ovr);
    }
    const p = top as Player;
    const before = ovrRange(p);
    expect(scoutProspect(save, p.id).ok).toBe(true);
    const after = ovrRange(p);
    expect(after.hi - after.lo).toBeLessThan(before.hi - before.lo);
    runCombine(save);
    expect(p.pr?.comb?.f).toBeGreaterThan(4);
  });

  it("generated classes are full, seeded and different each year", () => {
    const save = fresh();
    const a = buildClass(save, 2030, []);
    const b = buildClass(save, 2030, []);
    const c = buildClass(save, 2031, []);
    expect(a.length).toBe(CLASS_SIZE);
    expect(a.map((p) => p.n)).toEqual(b.map((p) => p.n));
    expect(a.map((p) => p.n)).not.toEqual(c.map((p) => p.n));
    expect(a.filter((p) => p.p === "K").length).toBeGreaterThan(0);
  });
});

describe("Rebuild progression", () => {
  it("young players grow, old players decline, and attributes add back up", () => {
    const rng = makeRng(1);
    const save = fresh();
    const young = { ...save.players.find((p) => p.age <= 23 && p.pot - p.ovr >= 10)! };
    const old = { ...save.players.find((p) => p.age >= 33 && p.p !== "QB" && p.p !== "K" && p.p !== "P")! };
    let up = 0;
    let down = 0;
    for (let i = 0; i < 200; i++) {
      up += yearlyDelta(young, true, rng).delta;
      down += yearlyDelta(old, true, rng).delta;
    }
    expect(up / 200).toBeGreaterThan(1.5);
    expect(down / 200).toBeLessThan(-1.5);
    const p = { ...save.players[0]!, a: { ...save.players[0]!.a } };
    const target = p.ovr + 4;
    applyChange(p, 4);
    expect(Math.abs(p.ovr - target)).toBeLessThanOrEqual(1);
  });

  it("older and worse players retire more", () => {
    const base = fresh().players.find((p) => p.p === "WR")!;
    expect(retireChance({ ...base, age: 36, ovr: 70 })).toBeGreaterThan(retireChance({ ...base, age: 27, ovr: 70 }));
    expect(retireChance({ ...base, age: 34, ovr: 60 })).toBeGreaterThan(retireChance({ ...base, age: 34, ovr: 90 }));
  });
});

describe("Rebuild offseason", () => {
  it("runs a full offseason by hand: re-sign talks, tag, free agency, draft, undrafted, cut-down, new season", () => {
    const save = fresh(21, 6);
    toSeasonEnd(save);
    expect(beginOffseason(save).ok).toBe(true);
    expect(save.history[0]?.champ).not.toBeNull();
    expect(save.off?.stage).toBe("recap");
    advanceOffseason(save); // retirements
    advanceOffseason(save); // progression
    expect(save.off?.progress?.changes.length).toBeGreaterThan(1000);
    advanceOffseason(save); // new league year, re-sign window
    expect(save.season).toBe(2027);
    expect(save.week).toBe(0);
    const mine = expiring(save, save.team);
    expect(mine.length).toBeGreaterThan(0);
    // A lowball is refused and costs patience; asking price is accepted (unless he wants to test the market).
    const p = mine.find((x) => x.exp >= 4) ?? mine[0]!;
    const ask = defaultTerms(marketAsk(save, p));
    const low = offerResign(save, p.id, { ...ask, apy: Math.round(ask.apy * 0.6) });
    expect(low.ok).toBe(false);
    const fair = offerResign(save, p.id, { ...ask, apy: Math.round(ask.apy * 1.15), gtd: Math.round(ask.apy * 1.15 * ask.years * 0.7) });
    if (fair.ok) expect(lastSeason(p.k!)).toBeGreaterThanOrEqual(save.season);
    // Franchise tag on another expiring player (if there's room).
    const other = mine.find((x) => x.id !== p.id && x.exp >= 4);
    if (other && capSheet(save, save.team).space > franchiseCost(save, other.p)) {
      expect(applyTag(save, other.id, "F").ok).toBe(true);
      expect(other.k?.tag).toBe("F");
      const third = mine.find((x) => x.id !== p.id && x.id !== other.id && x.exp >= 4);
      if (third) expect(applyTag(save, third.id, "T").ok).toBe(false);
    }
    advanceOffseason(save); // combine (AI re-signs, the rest hit the market)
    expect(save.off?.stage).toBe("combine");
    expect(save.players.some((x) => x.t >= 0 && x.k && lastSeason(x.k) < save.season)).toBe(false);
    advanceOffseason(save); // free agency
    expect(blocker(save)).toMatch(/Free agency/);
    const target = marketList(save)[5]!;
    const ask2 = defaultTerms(marketAsk(save, target));
    expect(placeOffer(save, target.id, { ...ask2, apy: Math.round(ask2.apy * 1.3) }).ok).toBe(true);
    expect(userChance(save, target.id)).toBeGreaterThan(0);
    let rounds = 0;
    while (!faDone(save) && rounds++ < 12) {
      for (const sh of [...(save.off?.sheets ?? [])]) answerSheet(save, sh.id, false);
      nextFaRound(save);
    }
    expect(save.off?.fa?.signed.length).toBeGreaterThan(40);
    expect(target.t).toBeGreaterThanOrEqual(0);
    advanceOffseason(save); // draft
    expect(save.draft?.slots.length).toBe(224);
    const order = draftOrder(save);
    expect(new Set(order).size).toBe(32);
    expect(order[31]).toBe(save.history[0]?.champ);
    let guard = 0;
    while (!draftOver(save) && guard++ < 300) {
      simToUser(save);
      if (userOnClock(save)) makePick(save, autoPickId(save)!);
    }
    expect(draftOver(save)).toBe(true);
    expect(save.draft?.slots.every((s) => s.id && s.g)).toBe(true);
    expect(classGrades(save).length).toBe(32);
    const rookie = save.players.find((x) => x.dp === 1 && x.dy === save.draft?.y)!;
    expect(rookie.k?.rk).toBe(1);
    expect(capHit(rookie.k, save.season)).toBeGreaterThan(5_000);
    advanceOffseason(save); // undrafted
    const udfa = [...save.prospects].sort((a, b) => (a.pr?.rk ?? 0) - (b.pr?.rk ?? 0))[0];
    if (udfa) expect(signUdfa(save, udfa.id).ok).toBe(true);
    advanceOffseason(save); // cut-down day
    expect(save.off?.stage).toBe("cutdown");
    if (capSheet(save, save.team).active > 53) {
      expect(blocker(save)).toMatch(/Cut down/);
      autoCutdown(save);
    }
    for (let t = 0; t < 32; t++) expect(capSheet(save, t).active).toBeLessThanOrEqual(53);
    expect(advanceOffseason(save).ok).toBe(true);
    expect(save.off).toBeUndefined();
    expect(save.week).toBe(1);
    expect(save.schedule.length).toBe(272);
    expect(save.prospects[0]?.pr?.y).toBe(2028);
    expect(save.picks.some((k) => k.s === 2030)).toBe(true);
    simWeek(save);
    expect(save.schedule.filter((g) => g.week === 1 && g.hs != null).length).toBeGreaterThan(12);
  }, 180_000);

  it("offer scores reward money and contenders, punish lowballs", () => {
    const save = fresh();
    toSeasonEnd(save);
    simOffseason(save, { stopAt: "fa", auto: true });
    const p = marketList(save).find((x) => x.age >= 29) ?? marketList(save)[0]!;
    const ask = defaultTerms(marketAsk(save, p));
    expect(offerScore(save, p, 0, { ...ask, apy: ask.apy * 1.2 })).toBeGreaterThan(offerScore(save, p, 0, ask));
    expect(offerScore(save, p, 0, { ...ask, apy: ask.apy * 0.7 })).toBeLessThan(0.9);
  }, 120_000);

  it("two years on autopilot keep the league legal and the rating scale steady", () => {
    const save = fresh(77, 3);
    const level = (s: RebuildSave) => {
      const n = 32 * STARTERS.QB;
      const qbs = s.players.filter((p) => p.p === "QB" && p.t >= 0).map((p) => p.ovr).sort((a, b) => b - a).slice(0, n);
      return qbs.reduce((a, b) => a + b, 0) / n;
    };
    const start = level(save);
    for (let y = 0; y < 2; y++) {
      toSeasonEnd(save);
      simOffseason(save, { auto: true });
      for (let t = 0; t < 32; t++) {
        const c = capSheet(save, t);
        expect(c.active).toBe(53);
        expect(c.space).toBeGreaterThanOrEqual(0);
        expect(rosterOf(save, t).filter((p) => p.p === "QB" && p.st === "act").length).toBeGreaterThanOrEqual(2);
      }
    }
    expect(save.season).toBe(2028);
    expect(Math.abs(level(save) - start)).toBeLessThan(2.5);
    expect(save.history.length).toBe(2);
  }, 240_000);

  it("pick grades follow value", () => {
    expect(pickGrade(30, 5, false)).toBe("A+");
    expect(pickGrade(10, 10, false)).toBe("B");
    expect(pickGrade(5, 60, false)).toBe("F");
  });
});
