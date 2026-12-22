import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { board, makeClass, makePick, onClock, picksInOrder, setDraftOrder, simDraft } from "./draft";
import { simGame } from "./engine";
import { advanceDay, createFranchise } from "./flow";
import { autoLines, lineProblems } from "./lines";
import { arbAward, askOf, buyoutOf, freeAgents, judgeOffer, makeContract, qualifyingFor, signPlayer, worth } from "./market";
import { capHit, capSheet, dailyBooks, sendDown, waiverExempt } from "./office";
import { answerSheet, assistStage, autoOffseason, marketDay, nextStage, pendingOf, qualify, signEntry, stageBlocks } from "./offseason";
import { nhlPackUrl, type HPack } from "./pack";
import { fitAttrs, overallOf, rankToOvr, shotTend } from "./ratings";
import { compare, measure, resetSeason, simRegularSeason } from "./realism";
import { buyoutShare, capFor, elcYears, floorFor, LOTTERY_ODDS, maxSalary, minSalary, offerSheetCost, qualifyingOffer, ROSTER_MAX, waiverExemption } from "./rules";
import { buildSchedule } from "./schedule";
import { activeOf, gameOpts, newSave, standings, type HSave } from "./season";
import { evaluate, executeTrade, hardBlocks, pickValue, playerValue, whatWouldItTake, type Offer } from "./trade";
import { traitCensus } from "./traits";
import type { HGame, HPlayer } from "./types";

if (typeof (vi as { setConfig?: unknown }).setConfig === "function") vi.setConfig({ testTimeout: 300_000 });

const pack = JSON.parse(readFileSync(join(process.cwd(), "public", nhlPackUrl().slice(1)), "utf8")) as HPack;
const fresh = (seed = 7, team = 5): HSave => createFranchise(pack, { slot: 300, team, seed });

describe("Rebuild NHL: the starting league", () => {
  it("has 32 teams with legal rosters and real contracts", () => {
    expect(pack.teams).toHaveLength(32);
    const save = fresh();
    for (let t = 0; t < 32; t++) {
      const b = dailyBooks(save, t);
      expect(b.nhl).toBeGreaterThanOrEqual(18);
      expect(b.nhl).toBeLessThanOrEqual(ROSTER_MAX);
      expect(b.contracts).toBeLessThanOrEqual(50);
      expect(save.players.filter((p) => p.t === t && p.p === "G" && p.k).length).toBeGreaterThanOrEqual(3);
    }
    // Ids are the league's own, and nobody appears twice.
    expect(new Set(pack.players.map((p) => p.id)).size).toBe(pack.players.length);
  });

  it("rates players by a formula: overall follows the attributes, rank falls steadily", () => {
    for (const p of pack.players.slice(0, 400)) expect(overallOf(p.p, p.a)).toBe(p.ovr);
    for (const g of ["F", "D", "G"] as const) {
      let last = 100;
      for (let r = 0; r < 300; r += 5) {
        const o = rankToOvr(r + 1, g);
        expect(o).toBeLessThanOrEqual(last);
        last = o;
      }
    }
    const a = fitAttrs("C", { sht: 70, pas: 70, skt: 70, hnd: 70, ofs: 70, dfs: 70, phy: 70, fo: 60, dis: 70, end: 70 }, 84);
    expect(overallOf("C", a)).toBe(84);
    expect(shotTend({ sht: 96, ofs: 96 })).toBeGreaterThan(shotTend({ sht: 77, ofs: 77 }));
  });

  it("hides development traits in sensible shares", () => {
    const save = fresh();
    const c = traitCensus(save.players.filter((p) => p.st === "nhl"));
    expect(c.tiers[3]).toBeGreaterThan(8);
    expect(c.tiers[3]).toBeLessThan(60);
    expect(c.tiers[0]).toBeGreaterThan(c.tiers[1]);
    expect(c.tiers[1]).toBeGreaterThan(c.tiers[2]);
  });
});

describe("Rebuild NHL: a game", () => {
  const save = fresh(11);
  const game = save.schedule.find((g) => g.hs == null) as HGame;

  it("is the same game every time for the same seed, and a different one for another", () => {
    const a = simGame(gameOpts(save, game));
    const b = simGame(gameOpts(save, game));
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
    const other = fresh(12);
    const c = simGame(gameOpts(other, other.schedule.find((g) => g.id === game.id) as HGame));
    expect(JSON.stringify(c.ev)).not.toBe(JSON.stringify(a.ev));
  });

  it("has a box score that agrees with itself", () => {
    for (const g of save.schedule.filter((x) => x.hs == null).slice(0, 40)) {
      const box = simGame(gameOpts(save, g));
      expect(box.score[0]).not.toBe(box.score[1]);
      for (const s of [0, 1] as const) {
        const o = (1 - s) as 0 | 1;
        const lines = Object.values(box.sk[s]);
        const goals = lines.reduce((n, l) => n + (l.g ?? 0), 0);
        // A shootout win adds one to the score without a scorer.
        const shootoutWin = box.ot === 2 && box.score[s] > box.score[o] ? 1 : 0;
        expect(goals).toBe(box.score[s] - shootoutWin);
        expect(lines.reduce((n, l) => n + (l.a ?? 0), 0)).toBeLessThanOrEqual(goals * 2);
        expect(lines.reduce((n, l) => n + (l.sog ?? 0), 0)).toBeGreaterThanOrEqual(goals);
        const against = Object.values(box.gl[o]).reduce((n, l) => n + (l.sa ?? 0), 0);
        const allowed = Object.values(box.gl[o]).reduce((n, l) => n + (l.ga ?? 0), 0);
        expect(allowed).toBeLessThanOrEqual(goals);
        expect(against).toBeGreaterThanOrEqual(allowed);
        expect(lines.filter((l) => (l.toi ?? 0) > 0).length).toBe(18);
      }
    }
  });

  it("lets the better team win more often", () => {
    const rows = standings(save);
    const order = [...rows].sort((a, b) => b.pts / Math.max(1, b.gp) - a.pts / Math.max(1, a.gp)).map((r) => r.t);
    const best = order[0] as number;
    const worst = order[31] as number;
    let wins = 0;
    const n = 80;
    for (let i = 0; i < n; i++) {
      const g: HGame = { id: `t${i}`, d: save.day + i * 3, h: i % 2 ? best : worst, a: i % 2 ? worst : best };
      const box = simGame(gameOpts(save, g));
      const bestIsHome = g.h === best;
      if (box.score[0] > box.score[1] === bestIsHome) wins++;
    }
    expect(wins / n).toBeGreaterThan(0.55);
  });

  it("builds lines with no holes for every team", () => {
    // A day of roster upkeep first: the starting snapshot has real injuries in it.
    const day = fresh(13);
    advanceDay(day, { upkeepMine: () => true });
    for (let t = 0; t < 32; t++) expect(lineProblems(autoLines(activeOf(day, t), day.coaches[t]), activeOf(day, t))).toEqual([]);
  });
});

describe("Rebuild NHL: the rules as data", () => {
  it("carries the 2026-27 numbers", () => {
    expect(capFor(2027)).toBe(104000);
    expect(floorFor(2027)).toBe(76900);
    expect(capFor(2028)).toBe(113500);
    expect(maxSalary(2027)).toBe(20800);
    expect(minSalary(2027)).toBe(850);
    expect(minSalary(2030)).toBe(1000);
    expect([elcYears(18), elcYears(21), elcYears(22), elcYears(24), elcYears(25)]).toEqual([3, 3, 2, 1, 0]);
    expect(buyoutShare(25)).toBeCloseTo(1 / 3);
    expect(buyoutShare(26)).toBeCloseTo(2 / 3);
    expect(LOTTERY_ODDS).toHaveLength(16);
    expect(LOTTERY_ODDS.reduce((a, b) => a + b, 0)).toBeCloseTo(100, 5);
    expect(waiverExemption(18, false)).toEqual([5, 160]);
    expect(waiverExemption(18, true)).toEqual([6, 80]);
    expect(qualifyingOffer(900, 2028)).toBeGreaterThanOrEqual(900);
    expect(offerSheetCost(1000, 2027).picks).toEqual([]);
    expect(offerSheetCost(12000, 2027).picks.length).toBeGreaterThanOrEqual(4);
  });

  it("builds an 84-game schedule with 42 at home, nobody playing three days running", () => {
    const games = buildSchedule(pack.teams, 2028, 5);
    expect(games).toHaveLength(1344);
    for (let t = 0; t < 32; t++) {
      const mine = games.filter((g) => g.h === t || g.a === t).sort((a, b) => a.d - b.d);
      expect(mine).toHaveLength(84);
      const home = mine.filter((g) => g.h === t).length;
      expect(Math.abs(home - 42)).toBeLessThanOrEqual(1);
      for (let i = 2; i < mine.length; i++) expect((mine[i] as HGame).d - (mine[i - 2] as HGame).d).toBeGreaterThanOrEqual(2);
      expect(new Set(mine.map((g) => g.d)).size).toBe(84);
    }
  });
});

describe("Rebuild NHL: the front office", () => {
  it("adds up a cap sheet and charges it by the day", () => {
    const save = fresh();
    const s = capSheet(save, save.team);
    expect(s.total).toBe(s.roster + s.buried + s.dead);
    expect(s.cap).toBe(104000);
    const before = save.paid[save.team] as number;
    advanceDay(save, { upkeepMine: () => true });
    expect(save.paid[save.team] as number).toBeGreaterThan(before);
  });

  it("puts a player who isn't exempt on waivers when he's sent down", () => {
    const save = fresh();
    const vet = activeOf(save, save.team).find((p) => !p.inj && !waiverExempt(save, p) && !p.k?.cl) as HPlayer;
    const r = sendDown(save, vet.id);
    expect(r.ok).toBe(true);
    expect(save.waivers.some((w) => w.id === vet.id)).toBe(true);
  });

  it("prices a buyout at two-thirds over twice the years (a third under 26)", () => {
    const save = fresh();
    save.phase = "offseason";
    const p = save.players.find((q) => q.t === save.team && q.k && q.k.cap.length - (save.season - q.k.s) >= 2 && q.age >= 28) as HPlayer;
    const b = buyoutOf(save, p);
    expect(b).not.toBeNull();
    const left = (p.k as NonNullable<HPlayer["k"]>).cap.length - (save.season - (p.k as NonNullable<HPlayer["k"]>).s);
    expect((b as NonNullable<typeof b>).amt).toHaveLength(left * 2);
    let owed = 0;
    for (let i = 0; i < left; i++) owed += (p.k as NonNullable<HPlayer["k"]>).sal[save.season - (p.k as NonNullable<HPlayer["k"]>).s + i] as number;
    expect((b as NonNullable<typeof b>).total).toBe(Math.round((owed * 2) / 3));
  });

  it("pays more for better players, and a player gives his reason when he says no", () => {
    expect(worth(92, "C", 2027)).toBeGreaterThan(worth(84, "C", 2027));
    expect(worth(84, "C", 2027)).toBeGreaterThan(worth(76, "C", 2027));
    expect(worth(84, "C", 2030)).toBeGreaterThan(worth(84, "C", 2027));
    expect(worth(99, "C", 2027)).toBeLessThanOrEqual(maxSalary(2027));
    const save = fresh();
    save.phase = "offseason";
    const fa = save.players.find((p) => p.t !== save.team && p.t >= 0 && p.st === "nhl" && p.ovr >= 82 && p.age >= 27) as HPlayer;
    const ask = askOf(save, fa, save.season, false);
    const low = judgeOffer(save, fa, save.team, Math.round(ask.aav * 0.6), ask.years, save.season, false);
    expect(low.ok).toBe(false);
    expect(low.why.length).toBeGreaterThan(5);
    expect(signPlayer(save, fa.id, save.team, 30000, 3).ok).toBe(false);
    expect(signPlayer(save, fa.id, save.team, ask.aav, 9).ok).toBe(false);
    const k = makeContract(fa, save.season, ask.aav, 3);
    expect(k.cap).toHaveLength(3);
    expect(qualifyingFor({ ...fa, k }, save.season + 3)).toBeGreaterThanOrEqual(Math.min(ask.aav, 1000));
    const award = arbAward(save, fa, save.season);
    expect(award.aav).toBeGreaterThan(0);
  });
});

describe("Rebuild NHL: trades", () => {
  const save = fresh(21);
  const me = save.team;
  const them = (me + 3) % 32;
  const myBest = save.players.filter((p) => p.t === me && p.st === "nhl" && !p.k?.cl).sort((a, b) => b.ovr - a.ovr);
  const theirStar = save.players.filter((p) => p.t === them && p.st === "nhl").sort((a, b) => b.ovr - a.ovr)[0] as HPlayer;

  it("values a star over a depth player and an early pick over a late one", () => {
    expect(playerValue(save, theirStar)).toBeGreaterThan(playerValue(save, myBest[myBest.length - 1] as HPlayer));
    const first = save.picks.find((p) => p.r === 1 && p.y === save.season) as (typeof save.picks)[number];
    const seventh = save.picks.find((p) => p.r === 7 && p.y === save.season) as (typeof save.picks)[number];
    expect(pickValue(save, first)).toBeGreaterThan(pickValue(save, seventh) * 5);
  });

  it("turns down a star for spare parts and says why", () => {
    const scrub = myBest[myBest.length - 1] as HPlayer;
    const offer: Offer = { a: me, b: them, aGive: [{ k: "p", id: scrub.id }], bGive: [{ k: "p", id: theirStar.id }] };
    const ans = evaluate(save, offer);
    expect(ans.ok).toBe(false);
    expect(ans.reasons.length + ans.blocks.length).toBeGreaterThan(0);
  });

  it("names a price that it would then accept", () => {
    const target = save.players.filter((p) => p.t === them && p.st === "nhl" && !p.k?.cl && p.ovr >= 76 && p.ovr <= 82)[0] as HPlayer;
    const deal = whatWouldItTake(save, target.id);
    if (deal) {
      expect(deal.answer.ok).toBe(true);
      const rec = executeTrade(save, deal.offer);
      expect(rec.aGot.length).toBeGreaterThan(0);
      expect((save.players.find((p) => p.id === target.id) as HPlayer).t).toBe(me);
    }
  });

  it("blocks trades after the deadline and keeping more than half a contract", () => {
    const late = fresh(22);
    const p = late.players.filter((q) => q.t === late.team && q.st === "nhl" && q.k && !q.k.cl)[0] as HPlayer;
    const offer: Offer = { a: late.team, b: them, aGive: [{ k: "p", id: p.id, ret: 60 }], bGive: [] };
    expect(hardBlocks(late, offer).join(" ")).toContain("half");
    late.day = late.deadline + 1;
    expect(hardBlocks(late, { ...offer, aGive: [{ k: "p", id: p.id }] }).join(" ")).toContain("deadline");
  });
});

describe("Rebuild NHL: the draft", () => {
  it("draws the lottery by the rules and drafts seven rounds", () => {
    const save = fresh(31);
    simRegularSeason(save);
    let guard = 0;
    while (save.phase === "playoffs" && guard++ < 120) advanceDay(save, { upkeepMine: () => true });
    expect(save.phase).toBe("offseason");
    const year = (save.off as NonNullable<HSave["off"]>).ended;
    const before = board(save, year).length;
    expect(before).toBe(250);
    const d = setDraftOrder(save, year);
    expect(d.first).toHaveLength(32);
    expect(new Set(d.first).size).toBe(32);
    // Nobody moves up more than ten spots.
    for (const m of d.lottery.moved) expect(m).toBeLessThanOrEqual(10);
    expect(picksInOrder(save, year)).toHaveLength(224);
    simDraft(save, true);
    expect(save.draft?.done).toBe(true);
    expect(save.draft?.log).toHaveLength(224);
    expect(board(save, year)).toHaveLength(0);
    const firstPick = save.players.find((p) => p.id === save.draft?.log[0]?.id) as HPlayer;
    expect(firstPick.t).toBe(d.first[0]);
    expect(firstPick.rt).toBeGreaterThan(year);
    // Real names lead the first class; a later class is generated and never reuses a real full name.
    makeClass(save, year + 1);
    const real = new Set(pack.players.map((p) => p.n));
    for (const p of board(save, year + 1)) expect(real.has(p.n)).toBe(false);
  });
});

describe("Rebuild NHL: realism (league numbers against the real NHL)", () => {
  it("lands inside the bands over two simulated seasons", () => {
    const sums: Record<string, number> = {};
    const n = 2;
    for (let i = 0; i < n; i++) {
      const save = newSave(pack, { slot: 300, team: 0, seed: 1000 + i * 77 });
      resetSeason(save);
      simRegularSeason(save);
      const m = measure(save) as Record<string, number>;
      for (const k of Object.keys(m)) sums[k] = (sums[k] ?? 0) + (m[k] as number) / n;
    }
    const rows = compare(sums as ReturnType<typeof measure>, pack.targets);
    const miss = rows.filter((r) => !r.ok).map((r) => `${r.label}: ${r.sim.toFixed(r.digits)} vs ${r.real.toFixed(r.digits)}`);
    // The game-level numbers must all be inside their bands; the season-extreme ones are noisy over two seasons.
    const core = new Set(["gpg", "spg", "sv", "ppPct", "ppOpp", "pim", "hits", "blocks", "apg", "otShare"]);
    expect(rows.filter((r) => core.has(r.key) && !r.ok).map((r) => r.label)).toEqual([]);
    expect(miss.length).toBeLessThanOrEqual(2);
  });
});

describe("Rebuild NHL: three seasons on autopilot", () => {
  it("keeps every team legal and the league steady", () => {
    const save = fresh(4242);
    const count = (n: number) => save.players.filter((p) => (p.st === "nhl" || p.st === "ir" || p.st === "ltir") && p.ovr >= n).length;
    const start85 = count(85);
    const start80 = count(80);
    for (let y = 0; y < 3; y++) {
      let guard = 0;
      let overInSeason = 0;
      while (save.phase !== "offseason" && guard++ < 400)
        advanceDay(save, {
          upkeepMine: () => true,
          regularSeasonOver: (s) => {
            overInSeason = s.paid.filter((x, t) => x - (s.lt?.[t] ?? 0) > s.cap * 1.01).length;
          },
        });
      expect(save.phase).toBe("offseason");
      if (y > 0) expect(overInSeason).toBe(0);
      if (y > 0) {
        // League numbers of a season played entirely by evolved rosters.
        const rows = compare(measure(save), pack.targets);
        const core = new Set(["gpg", "spg", "sv", "ppPct", "ppOpp", "pim", "hits", "blocks", "apg"]);
        expect(rows.filter((r) => core.has(r.key) && !r.ok).map((r) => `${r.label} ${r.sim.toFixed(3)}`)).toEqual([]);
      }
      autoOffseason(save);
      expect(save.phase).toBe("season");
      expect(save.day).toBe(0);
      expect(save.schedule).toHaveLength(1344);
      for (let t = 0; t < 32; t++) {
        const b = dailyBooks(save, t);
        const total = b.roster + b.buried + b.dead;
        expect(total, `${save.teams[t]?.ab} over the cap in ${save.season}`).toBeLessThanOrEqual(save.cap);
        expect(total, `${save.teams[t]?.ab} under the floor in ${save.season}`).toBeGreaterThanOrEqual(floorFor(save.season) * 0.97);
        expect(b.nhl).toBeLessThanOrEqual(ROSTER_MAX);
        expect(b.nhl).toBeGreaterThanOrEqual(20);
        expect(b.contracts).toBeLessThanOrEqual(50);
        const nhl = activeOf(save, t);
        expect(nhl.filter((p) => p.p === "G").length).toBeGreaterThanOrEqual(2);
        expect(nhl.every((p) => !!p.k && capHit(p, save.season) > 0)).toBe(true);
      }
      // Star counts hold: no inflation, no collapse.
      expect(Math.abs(count(85) - start85) / start85).toBeLessThan(0.12);
      expect(Math.abs(count(80) - start80) / start80).toBeLessThan(0.1);
      expect(save.players.length).toBeLessThan(3000);
      expect(save.picks.filter((p) => p.y === save.season).length).toBe(224);
      expect(board(save, save.season)).toHaveLength(250);
    }
    expect(save.history).toHaveLength(3);
    expect(save.season).toBe(2030);
  });
});

describe("Rebuild NHL: an offseason played by hand", () => {
  it("walks every stage with the decisions left to you", () => {
    const save = fresh(77, 9);
    const me = save.team;
    let guard = 0;
    while (save.phase !== "offseason" && guard++ < 400) advanceDay(save, { upkeepMine: () => true });
    const off = save.off as NonNullable<HSave["off"]>;
    expect(off.stage).toBe("review");
    expect(save.season).toBe(off.ended + 1);
    expect(save.cap).toBe(capFor(save.season));

    expect(nextStage(save)).toEqual([]);
    expect(off.stage).toBe("lottery");
    expect(save.draft?.first).toHaveLength(32);

    expect(nextStage(save)).toEqual([]);
    expect(off.stage).toBe("resign");
    const mine = pendingOf(save, me);
    expect(mine.length).toBeGreaterThan(0);
    // Keep one restricted player's rights and re-sign one player at his ask; let the rest go.
    const rfa = mine.find((x) => !x.ufa);
    if (rfa) {
      expect(qualify(save, rfa.p.id)).toBe(true);
      expect(rfa.p.qo).toBeGreaterThan(0);
    }
    const keep = mine.find((x) => x.ufa && x.p.st === "nhl");
    if (keep) {
      const r = signPlayer(save, keep.p.id, me, Math.round(keep.aav * 1.15), keep.years);
      if (r.ok) expect(capHit(keep.p, save.season)).toBeGreaterThan(0);
    }
    const walking = mine.filter((x) => x.p.id !== rfa?.p.id && x.p.id !== keep?.p.id).map((x) => x.p.id);

    expect(nextStage(save)).toEqual([]);
    expect(off.stage).toBe("draft");
    // The computer teams pick until it's your turn; you take the top name on the board each time.
    expect(stageBlocks(save).join(" ")).toContain("draft");
    let picks = 0;
    guard = 0;
    while (!save.draft?.done && guard++ < 20) {
      const pk = onClock(save);
      if (!pk) break;
      expect(pk.t).toBe(me);
      const top = board(save, off.ended)[0] as HPlayer;
      expect(makePick(save, top.id)?.t).toBe(me);
      picks++;
      simDraft(save);
    }
    expect(save.draft?.done).toBe(true);
    expect(picks).toBeGreaterThan(0);

    expect(nextStage(save)).toEqual([]);
    expect(off.stage).toBe("market");
    for (const id of walking) {
      const p = save.players.find((q) => q.id === id);
      if (p) expect(p.t === -1 || p.t !== me || !!p.k).toBe(true);
    }
    // You get first crack, then the market moves a day at a time.
    const target = freeAgents(save).find((p) => p.ovr >= 74 && p.ovr <= 80) as HPlayer;
    const ask = askOf(save, target, save.season, false);
    const signed = signPlayer(save, target.id, me, Math.round(ask.aav * 1.3), ask.years);
    if (signed.ok) expect(target.t).toBe(me);
    else expect(signed.why.length).toBeGreaterThan(5);
    const before = freeAgents(save).length;
    marketDay(save);
    marketDay(save);
    expect(freeAgents(save).length).toBeLessThan(before);
    if (off.sheet) answerSheet(save, true);

    expect(nextStage(save)).toEqual([]);
    expect(off.stage).toBe("camp");
    expect(off.changes).toBeDefined();
    // Every restricted player has settled one way or another.
    expect(save.players.filter((p) => p.t === me && p.xp && !p.k)).toHaveLength(0);
    // Sign a drafted prospect, then let the assistant set the roster.
    const prospect = save.players.find((p) => p.t === me && p.st === "out" && !p.k && p.age >= 18);
    if (prospect) expect(signEntry(save, prospect.id).ok).toBe(true);
    assistStage(save);
    expect(stageBlocks(save)).toEqual([]);
    expect(nextStage(save)).toEqual([]);
    expect(save.phase).toBe("season");
    expect(save.off).toBeUndefined();
    const b = dailyBooks(save, me);
    expect(b.nhl).toBeLessThanOrEqual(ROSTER_MAX);
    expect(b.roster + b.buried + b.dead).toBeLessThanOrEqual(save.cap);
    expect(lineProblems(save.lines, activeOf(save, me))).toEqual([]);
    // And the new season plays.
    const rep = advanceDay(save, { upkeepMine: () => true });
    expect(rep.games.length).toBeGreaterThan(0);
  });
});
