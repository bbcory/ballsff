import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { BallGame, playGame, type GameSetup } from "./engine";
import { autoCard, baseOf, buildSide } from "./lineup";
import { mlbPackUrl, type MlbPack } from "./pack";
import { batterRates, hitterOvr, ovrOf, pitchCap, pitcherRates, staFromCap, toRating, zOf } from "./ratings";
import { MLB_TARGETS, simSeasons } from "./realism";
import { activeList, fortyCount, playerMap } from "./roster";
import { RULES, taxOwed } from "./rules";
import { divisionOrder, myGameToday, newSave, openManaged, openSeason, seedsOf, simDay, simToEnd, type MlbSave } from "./season";
import { TRAIT_SHARE, ceilingRead, traitCensus, traitRead } from "./traits";
import { B, PI, isPitcherPos } from "./types";
import { anchorLeague, captureNorm, runProgression } from "./develop";
import { canDraft, onTheClock, slotValue } from "./draft";
import { advanceDay, rosterProblem, signNow, simToDecision, simYear } from "./flow";
import { parseMlbSlot } from "./store";
import { avgOf, ipOf, playText } from "./view";
import { marketAsk, payrollOf, surplusValue } from "./money";
import { advanceWinter, blocker, ensureWinter, faReply, freeAgents, makeOffer, simWinter, stageOf } from "./offseason";
import { measure } from "./realism";
import { orgOf } from "./roster";
import { taxLine } from "./rules";
import { evaluate, hardBlocks, shopPlayer, whatWouldItTake } from "./trade";

if (typeof (vi as { setConfig?: unknown }).setConfig === "function") vi.setConfig({ testTimeout: 240_000 });

const pack = JSON.parse(readFileSync(join(process.cwd(), "public", mlbPackUrl().slice(1)), "utf8")) as MlbPack;
const fresh = (seed = 5, team = 0): MlbSave => {
  const s = newSave(pack, team, 200, seed);
  s.assist["roster"] = true;
  return s;
};

describe("Rebuild MLB pack", () => {
  it("has 30 clubs, unique player ids and legal 40-man rosters", () => {
    expect(pack.teams).toHaveLength(30);
    const ids = new Set(pack.players.map((p) => p.id));
    expect(ids.size).toBe(pack.players.length);
    for (let t = 0; t < 30; t++) {
      const forty = pack.players.filter((p) => p.t === t && p.r40);
      expect(forty.length).toBeLessThanOrEqual(40);
      expect(forty.length).toBeGreaterThanOrEqual(34);
      // Enough arms and catchers in the organization to field a club all year.
      const org = pack.players.filter((p) => p.t === t);
      expect(org.filter((p) => isPitcherPos(p.p)).length).toBeGreaterThanOrEqual(30);
      expect(org.filter((p) => p.p === "C").length).toBeGreaterThanOrEqual(4);
      expect(forty.every((p) => p.c)).toBe(true);
    }
  });

  it("plays the real schedule: 2,430 games, 162 a club, 81 at home", () => {
    expect(pack.games).toHaveLength(2430);
    for (let t = 0; t < 30; t++) {
      expect(pack.games.filter((g) => g[2] === t || g[3] === t)).toHaveLength(162);
      expect(pack.games.filter((g) => g[2] === t)).toHaveLength(81);
    }
  });

  it("keeps every rating on the scale, with overall coming from the ratings", () => {
    for (const p of pack.players) {
      for (const v of [...(p.h ?? []), ...(p.pt ?? [])]) {
        expect(v).toBeGreaterThanOrEqual(20);
        expect(v).toBeLessThanOrEqual(99);
      }
      expect(p.ovr).toBe(ovrOf(p, pack.env));
      expect(p.pot).toBeGreaterThanOrEqual(p.ovr);
    }
    // A sensible top of the league: a handful of 90s, not dozens.
    const stars = pack.players.filter((p) => p.t >= 0 && p.ovr >= 90).length;
    expect(stars).toBeGreaterThanOrEqual(8);
    expect(stars).toBeLessThanOrEqual(40);
  });
});

describe("Rebuild MLB ratings", () => {
  it("turns a rating into a rate and back", () => {
    expect(toRating(zOf(73))).toBe(73);
    expect(staFromCap(pitchCap(72))).toBe(72);
    const avg = batterRates([60, 60, 60, 60, 60, 60, 60, 60, 60], pack.env);
    expect(avg.k).toBeCloseTo(pack.env.k, 6);
    expect(avg.bb).toBeCloseTo(pack.env.bb, 6);
    expect(pitcherRates([60, 60, 60, 60, 60, 60], pack.env).k).toBeCloseTo(pack.env.k, 6);
  });

  it("rates better tools higher and harder positions higher for the same bat", () => {
    const base: [number, number, number, number, number, number, number, number, number] = [60, 60, 60, 60, 60, 60, 60, 60, 60];
    const slugger = [...base] as typeof base;
    slugger[2] = 85;
    expect(hitterOvr(slugger, "1B", pack.env)).toBeGreaterThan(hitterOvr(base, "1B", pack.env));
    expect(hitterOvr(base, "SS", pack.env)).toBeGreaterThan(hitterOvr(base, "1B", pack.env));
    expect(batterRates(slugger, pack.env).hrc).toBeGreaterThan(batterRates(base, pack.env).hrc);
  });
});

function oneGame(seed: number, extra: Partial<GameSetup> = {}): GameSetup {
  const save = fresh(3);
  openSeason(save);
  const map = playerMap(save);
  const rest = { recent: () => [0, 0, 0] as [number, number, number] };
  const side = (t: number) => {
    const all = save.players.filter((p) => p.t === t);
    const card = autoCard(all, t, save.env);
    return buildSide(map, all, t, card, save.coaches[t], 1, save.env, baseOf(save.env), rest, 7, save.season, card.rot[0] as string);
  };
  return { seed, home: side(8), away: side(12), env: save.env, pf: 1, pfh: 1, ...extra };
}

describe("Rebuild MLB engine", () => {
  it("plays the same game from the same seed, and a different one from another", () => {
    const a = playGame(oneGame(77, { log: true }));
    const b = playGame(oneGame(77, { log: true }));
    expect(b.score).toEqual(a.score);
    expect(b.plays).toEqual(a.plays);
    const scores = new Set([1, 2, 3, 4, 5, 6, 7, 8].map((s) => playGame(oneGame(s)).score.join("-")));
    expect(scores.size).toBeGreaterThan(3);
  });

  it("keeps a box score that adds up", () => {
    for (let seed = 1; seed <= 25; seed++) {
      const r = playGame(oneGame(seed, { log: true }));
      for (const s of [0, 1] as const) {
        const runs = r.line[s].reduce((a, b) => a + b, 0);
        expect(runs).toBe(r.score[s]);
        const bat = Object.values(r.bat[s]);
        expect(bat.reduce((n, l) => n + (l[B.r] as number), 0)).toBe(r.score[s]);
        expect(bat.reduce((n, l) => n + (l[B.h] as number), 0)).toBe(r.hits[s]);
        // Runs charged to the other side's pitchers equal the runs scored.
        const pit = Object.values(r.pit[s === 0 ? 1 : 0]);
        expect(pit.reduce((n, l) => n + (l[PI.r] as number), 0)).toBe(r.score[s]);
        expect(pit.reduce((n, l) => n + (l[PI.er] as number), 0)).toBeLessThanOrEqual(r.score[s]);
        // Plate appearances = at bats + walks + hit by pitch + sacrifice flies (+ bunts, which only you can call).
        for (const l of bat) expect(l[B.pa]).toBe((l[B.ab] as number) + (l[B.bb] as number) + (l[B.hbp] as number) + (l[B.sf] as number));
      }
      expect(r.score[0]).not.toBe(r.score[1]);
      // Outs: the visitors bat nine full innings at least; the home side may skip its last turn.
      const outs = (s: 0 | 1) => Object.values(r.pit[s]).reduce((n, l) => n + (l[PI.outs] as number), 0);
      expect(outs(1)).toBe(r.innings * 3);
      expect(outs(0)).toBeLessThanOrEqual(r.innings * 3);
      expect(outs(0)).toBeGreaterThanOrEqual((r.innings - 1) * 3);
      // One win, one loss.
      const dec = (i: number) => [...Object.values(r.pit[0]), ...Object.values(r.pit[1])].reduce((n, l) => n + (l[i] as number), 0);
      expect(dec(PI.w)).toBe(1);
      expect(dec(PI.l)).toBe(1);
      expect(dec(PI.sv)).toBeLessThanOrEqual(1);
    }
  });

  it("pauses for the manager, takes the answers, and replays the same game from them", () => {
    const setup = oneGame(31, { log: true, manage: 1, answers: [] });
    const game = new BallGame(setup);
    const answers: string[] = [];
    let asks = 0;
    let guard = 0;
    while (!game.done && guard++ < 5000) {
      const ask = game.step();
      if (!ask) continue;
      asks++;
      // Take the bench coach's suggestion when there is one, then play the batter.
      const a = ask.suggest && asks % 2 === 0 ? ask.suggest : "go";
      answers.push(a);
      (setup.answers as string[]).push(a);
    }
    expect(game.done).toBe(true);
    expect(asks).toBeGreaterThan(0);
    const first = game.result();
    const again = new BallGame({ ...oneGame(31, { log: true, manage: 1 }), answers: [...answers] }).run();
    expect(again.score).toEqual(first.score);
    expect(again.plays).toEqual(first.plays);
    // A different call can change the game, but never the past: with no answers the bench finishes it.
    const bench = new BallGame(oneGame(31, { manage: 1, answers: [] })).run();
    expect(bench.score[0] + bench.score[1]).toBeGreaterThan(0);
  });
});

describe("Rebuild MLB season", () => {
  it("sets legal Opening Day rosters and fills every card", () => {
    const save = fresh(9);
    openSeason(save);
    for (let t = 0; t < 30; t++) {
      const act = activeList(save, t);
      expect(act.length).toBe(RULES.active);
      expect(act.filter((p) => isPitcherPos(p.p)).length).toBeLessThanOrEqual(RULES.pitchers);
      expect(act.filter((p) => p.p === "C").length).toBeGreaterThanOrEqual(2);
      expect(fortyCount(save, t)).toBeLessThanOrEqual(RULES.fortyMan);
      const card = save.cards[t]!;
      expect(card.vr).toHaveLength(9);
      expect(card.vl).toHaveLength(9);
      expect(card.rot).toHaveLength(5);
      expect(new Set(card.vr.map((x) => x[1])).size).toBe(9);
    }
  });

  it("plays a whole season with legal rosters every day, then October down to one champion", () => {
    const save = fresh(21, 14);
    openSeason(save);
    let guard = 0;
    while (save.phase === "season" && guard++ < 250) {
      simDay(save);
      if (save.phase !== "season") break;
      if (guard % 9 === 0)
        for (let t = 0; t < 30; t++) {
          const act = activeList(save, t);
          const sept = save.day >= 161;
          expect(act.length).toBeLessThanOrEqual(sept ? RULES.activeSept : RULES.active);
          expect(act.length).toBeGreaterThanOrEqual(24);
          expect(fortyCount(save, t)).toBeLessThanOrEqual(RULES.fortyMan);
        }
    }
    expect(save.phase).toBe("post");
    for (const r of save.rec) expect(r.w + r.l).toBe(162);
    expect(save.rec.reduce((n, r) => n + r.w, 0)).toBe(2430);
    for (const lg of [0, 1]) {
      const seeds = seedsOf(save, lg);
      expect(new Set(seeds).size).toBe(6);
      for (let d = 0; d < 3; d++) expect(seeds.slice(0, 3)).toContain(divisionOrder(save, lg, d)[0]);
    }
    simToEnd(save);
    expect(save.phase).toBe("over");
    expect(save.post?.champ).toBeGreaterThanOrEqual(0);
    expect(save.history).toHaveLength(1);
    const ws = save.post!.series.find((s) => s.key === "wsa")!;
    expect(Math.max(...ws.w)).toBe(4);
  });

  it("lets you manage your own game without changing anyone else's day", () => {
    const save = fresh(4, 8);
    openSeason(save);
    while (!myGameToday(save)) simDay(save);
    const g = myGameToday(save)!;
    const { ask } = openManaged(save, g, [], 7);
    // Either the game reached a moment from the seventh on, or it ended without one.
    if (ask) expect(ask.inning).toBeGreaterThanOrEqual(7);
    save.call = { gid: g.id, answers: ask ? ["auto"] : [], from: 7 };
    simDay(save);
    expect(g.hs).toBeGreaterThanOrEqual(0);
    expect(save.box[String(g.id)]).toBeTruthy();
    expect(save.call).toBeUndefined();
  });
});

describe("Rebuild MLB realism", () => {
  it("matches real MLB league numbers with no settings touched", () => {
    const r = simSeasons(pack, 3, 101);
    for (const key of r.misses) console.log(`${MLB_TARGETS[key].label}: ${r.values[key]} (real ${MLB_TARGETS[key].real}, band ${MLB_TARGETS[key].lo}-${MLB_TARGETS[key].hi})`);
    expect(r.misses).toEqual([]);
  });
});

describe("Rebuild MLB rules and traits", () => {
  it("charges the luxury tax by the real rates", () => {
    expect(taxOwed(244000, 2026, 0)).toBe(0);
    expect(taxOwed(254000, 2026, 0)).toBe(2000);
    expect(taxOwed(254000, 2026, 2)).toBe(5000);
    // $30M over, first year: 20% of 30 + 12% of the 10 past the first surcharge line.
    expect(taxOwed(274000, 2026, 0)).toBe(6000 + 1200);
  });

  it("hands out rare traits rarely, and a read always contains the truth once known", () => {
    const save = fresh(12);
    const census = traitCensus(save.players);
    const total = census.reduce((a, b) => a + b, 0);
    expect(census[3] / total).toBeGreaterThan(TRAIT_SHARE[3] * 0.6);
    expect(census[3] / total).toBeLessThan(TRAIT_SHARE[3] * 1.6);
    // Not every Franchise player is among the best rated: some hide among low overalls.
    const hidden = save.players.filter((p) => p.t >= 0 && p.dev === 3 && p.ovr < 60).length;
    expect(hidden).toBeGreaterThan(0);
    for (const p of save.players.slice(0, 600)) {
      const c = ceilingRead(save.seed, save.season, p);
      expect(c.lo).toBeLessThanOrEqual(p.pot);
      expect(c.hi).toBeGreaterThanOrEqual(p.pot);
      const read = traitRead(save.seed, save.season, p);
      if (read.conf === "known") expect(read.tier).toBe(p.dev);
    }
  });
});

describe("Rebuild MLB money and trades", () => {
  const save = fresh(99, 16);
  ensureWinter(save);
  const all = save.players.filter((p) => p.t >= 0);

  it("adds up a payroll and charges tax only over the line", () => {
    for (let t = 0; t < 30; t++) {
      const pay = payrollOf(save, t);
      expect(pay.total).toBe(pay.salaries + pay.owed);
      expect(pay.tax > 0).toBe(pay.taxable > taxLine(save.season));
      expect(pay.room).toBe(pay.budget - pay.total - pay.tax);
    }
  });

  it("values a star on a cheap deal highly, an overpaid veteran below zero, and no minor leaguer below zero", () => {
    const cheapStar = all.filter((p) => p.ovr >= 88 && p.p !== "RP" && p.c && p.c.k !== "deal" && p.sv < 172 * 4);
    expect(cheapStar.length).toBeGreaterThan(0);
    for (const p of cheapStar) expect(surplusValue(save, p)).toBeGreaterThan(60_000);
    const overpaid = all.filter((p) => p.c?.k === "deal" && p.ovr <= 68 && (p.c.y[0] ?? 0) >= 20_000 && p.c.y.length >= 3);
    expect(overpaid.length).toBeGreaterThan(0);
    for (const p of overpaid) expect(surplusValue(save, p)).toBeLessThan(0);
    for (const p of all.filter((x) => !x.r40)) expect(surplusValue(save, p)).toBeGreaterThanOrEqual(0);
  });

  it("refuses a star for a bench player or a pile of fringe prospects, and says why", () => {
    const star = all.filter((p) => p.t !== 16 && p.ovr >= 92 && p.c?.nt !== 1)[0]!;
    const mine = orgOf(save, 16).filter((p) => p.r40).sort((a, b) => a.ovr - b.ovr);
    const one = evaluate(save, { a: 16, b: star.t, fromA: [mine[0]!.id], fromB: [star.id] });
    expect(one.ok).toBe(false);
    expect(one.reasons.length).toBeGreaterThan(0);
    expect(one.gap).toBeGreaterThan(50_000);
    const pile = orgOf(save, 16).filter((p) => !p.r40).sort((a, b) => a.pot - b.pot).slice(0, 8).map((p) => p.id);
    expect(evaluate(save, { a: 16, b: star.t, fromA: pile, fromB: [star.id] }).ok).toBe(false);
  });

  it("finds a package the other club would really take, and offers for a player you shop", () => {
    const target = all.filter((p) => p.t !== 16 && p.lv === 0 && p.ovr >= 74 && p.ovr <= 78 && p.c?.nt !== 1)[2]!;
    const give = whatWouldItTake(save, 16, target.id);
    expect(give).not.toBeNull();
    const deal = { a: 16, b: target.t, fromA: give!, fromB: [target.id] };
    expect(hardBlocks(save, deal)).toEqual([]);
    expect(evaluate(save, deal).ok).toBe(true);
    const best = orgOf(save, 16).filter((p) => p.r40).sort((a, b) => b.ovr - a.ovr)[1]!;
    const offers = shopPlayer(save, best.id);
    expect(offers.length).toBeGreaterThan(0);
    for (const o of offers) expect(evaluate(save, { a: 16, b: o.t, fromA: [best.id], fromB: o.give }).ok).toBe(true);
  });

  it("prices free agents by what they should produce, and tells you when an offer is short", () => {
    const fas = freeAgents(save);
    const top = fas[0]!;
    const low = fas.find((p) => p.ovr <= 62)!;
    expect(marketAsk(save, top).aav).toBeGreaterThan(marketAsk(save, low).aav * 3);
    const ask = marketAsk(save, top);
    expect(faReply(save, top, { years: ask.years, aav: Math.round(ask.aav * 0.5) }).ok).toBe(false);
    expect(faReply(save, top, { years: ask.years, aav: Math.round(ask.aav * 1.2) }).ok).toBe(true);
    expect(makeOffer(save, top.id, { years: 0, aav: 1000 }).ok).toBe(false);
  });

  it("sets draft slot values from the real scale", () => {
    expect(slotValue(1)).toBeGreaterThan(10_000);
    expect(slotValue(30)).toBeGreaterThan(2_500);
    expect(slotValue(30)).toBeLessThan(slotValue(10));
    expect(slotValue(400)).toBe(150);
  });
});

describe("Rebuild MLB winter", () => {
  it("walks the first winter stop by stop to a legal Opening Day", () => {
    const save = fresh(31, 9);
    ensureWinter(save);
    const seen: string[] = [stageOf(save)];
    let guard = 0;
    while (save.phase === "winter" && guard++ < 40) {
      expect(advanceWinter(save, { auto: true })).toBe(true);
      if (save.phase === "winter" && seen[seen.length - 1] !== stageOf(save)) seen.push(stageOf(save));
    }
    expect(seen).toEqual(["start", "rule5", "lottery", "fa", "intl", "arb", "spring"]);
    expect(save.phase).toBe("season");
    for (let t = 0; t < 30; t++) {
      expect(fortyCount(save, t)).toBeLessThanOrEqual(RULES.fortyMan);
      const act = activeList(save, t);
      expect(act.length).toBe(RULES.active);
      expect(act.filter((p) => isPitcherPos(p.p)).length).toBeLessThanOrEqual(RULES.pitchers);
    }
    // Every useful free agent found a club, and the July draft is laid out with a class to pick from.
    expect(freeAgents(save).filter((p) => p.ovr >= 70).length).toBeLessThanOrEqual(3);
    expect(save.draft?.picks.length).toBeGreaterThanOrEqual(590);
    expect(save.players.filter((p) => p.t === -3).length).toBeGreaterThanOrEqual(save.draft!.picks.length);
    expect(save.draft!.top).toHaveLength(RULES.lotteryPicks);
  });

  it("stops you at spring until your roster is legal, and blocks a draft pick you can't pay", () => {
    const save = fresh(8, 3);
    save.assist["roster"] = false;
    ensureWinter(save);
    let guard = 0;
    while (stageOf(save) !== "spring" && guard++ < 40) advanceWinter(save, { auto: false });
    expect(stageOf(save)).toBe("spring");
    // The winter roster is the full 40-man, so Opening Day is blocked until it is cut to 26.
    expect(blocker(save)).toMatch(/26/);
    expect(advanceWinter(save)).toBe(false);
    save.assist["roster"] = true;
    expect(advanceWinter(save)).toBe(true);
    expect(save.phase).toBe("season");
    const pick = onTheClock(save)!;
    const pricey = save.players.filter((p) => p.t === -3).sort((a, b) => (b.bonus ?? 0) - (a.bonus ?? 0))[0]!;
    const late = { ...save.draft!.picks[save.draft!.picks.length - 1]! };
    expect(canDraft(save, pick, pricey).ok).toBe(true);
    expect(canDraft(save, late, pricey).ok).toBe(false);
  });

  it("keeps the league's shape when the anchor runs on a league that hasn't changed", () => {
    const save = fresh(2, 0);
    save.norm = captureNorm(save);
    const before = save.players.map((p) => p.ovr);
    anchorLeague(save);
    expect(save.players.map((p) => p.ovr)).toEqual(before);
  });
});

describe("Rebuild MLB over several years", () => {
  it("runs three years on autopilot with nothing drifting", () => {
    const save = fresh(4242, 5);
    for (const k of ["fa", "draft"]) save.assist[k] = true;
    const count = (min: number) => save.players.filter((p) => p.t >= 0 && p.r40 && p.ovr >= min).length;
    simWinter(save);
    const start = { s90: count(90), s80: count(80), players: save.players.length };
    const seasons: MlbSave[] = [];
    for (let y = 0; y < 3; y++) {
      if (y > 0) simYearToOpening(save);
      // Legal rosters on Opening Day, every club, every year.
      for (let t = 0; t < 30; t++) {
        expect(fortyCount(save, t)).toBeLessThanOrEqual(RULES.fortyMan);
        expect(activeList(save, t).length).toBe(RULES.active);
      }
      expect(freeAgents(save).filter((p) => p.ovr >= 70).length).toBeLessThanOrEqual(4);
      const pays = save.teams.map((_, t) => payrollOf(save, t).taxable);
      const avgPay = pays.reduce((a, b) => a + b, 0) / 30;
      expect(avgPay).toBeGreaterThan(taxLine(save.season) * 0.7);
      expect(avgPay).toBeLessThan(taxLine(save.season) * 1.02);
      let guard = 0;
      while (save.phase === "season" && guard++ < 400) {
        advanceDay(save, { auto: true });
        if (guard % 30 === 0) for (let t = 0; t < 30; t++) expect(fortyCount(save, t)).toBeLessThanOrEqual(RULES.fortyMan);
      }
      // The July draft ran to the end and everyone picked signed.
      expect(save.draft?.done).toBe(true);
      seasons.push(JSON.parse(JSON.stringify({ bat: save.bat, pit: save.pit, rec: save.rec, games: save.games })) as MlbSave);
      guard = 0;
      while (save.phase === "post" && guard++ < 80) advanceDay(save, { auto: true });
      expect(save.phase).toBe("over");
      // Stars: about as many as the league started with.
      expect(count(90)).toBeGreaterThanOrEqual(start.s90 - 5);
      expect(count(90)).toBeLessThanOrEqual(start.s90 + 6);
      expect(count(80)).toBeGreaterThanOrEqual(start.s80 - 16);
      expect(count(80)).toBeLessThanOrEqual(start.s80 + 16);
    }
    const r = measure(seasons);
    for (const k of ["rpg", "avg", "obp", "slg", "hr", "k", "bb", "era", "sb", "dbl", "gdp", "homeWin"] as const) {
      expect(r.values[k], MLB_TARGETS[k].label).toBeGreaterThanOrEqual(MLB_TARGETS[k].lo);
      expect(r.values[k], MLB_TARGETS[k].label).toBeLessThanOrEqual(MLB_TARGETS[k].hi);
    }
    expect(r.values.winSd).toBeGreaterThan(7);
    expect(save.players.length).toBeLessThan(start.players + 400);
    expect(save.history).toHaveLength(3);
  });

  it("plays the same year from the same seed", () => {
    const a = fresh(77, 11);
    const b = fresh(77, 11);
    for (const s of [a, b]) { s.assist["fa"] = true; s.assist["draft"] = true; simYear(s); }
    expect(a.history[0]?.champ).toBe(b.history[0]?.champ);
    expect(a.rec).toEqual(b.rec);
    expect(a.players.map((p) => `${p.id}:${p.t}:${p.ovr}`).join()).toBe(b.players.map((p) => `${p.id}:${p.t}:${p.ovr}`).join());
  });
});

describe("Rebuild MLB screens' rules", () => {
  it("stops the sim on an illegal roster, and signs a late free agent only with room", () => {
    const save = fresh(12, 6);
    ensureWinter(save);
    simWinter(save);
    save.assist["roster"] = false;
    expect(rosterProblem(save)).toBeNull();
    const down = orgOf(save, 6).filter((p) => p.r40 && p.lv > 0 && !p.inj)[0]!;
    down.lv = 0;
    expect(rosterProblem(save)).toMatch(/limit is 26/);
    expect(simToDecision(save)?.k).toBe("lineup");
    expect(save.day).toBe(0);
    down.lv = 1;
    expect(rosterProblem(save)).toBeNull();
    const fa = freeAgents(save)[0]!;
    expect(signNow(save, fa.id).ok).toBe(false); // the active roster is full
    save.assist["roster"] = true;
    while (fortyCount(save, 6) >= RULES.fortyMan) delete orgOf(save, 6).filter((p) => p.r40 && p.lv > 0)[0]!.r40;
    save.teams[6]!.budget += 60_000;
    expect(signNow(save, fa.id).ok).toBe(true);
    expect(fa.t).toBe(6);
  });

  it("caps a winter's growth, and starts draft picks far from the majors", () => {
    const save = fresh(3, 6);
    ensureWinter(save);
    simWinter(save);
    const cls = save.players.filter((p) => p.t === -3).map((p) => p.ovr);
    expect(Math.max(...cls)).toBeLessThan(68);
    const before = new Map(save.players.map((p) => [p.id, p.ovr]));
    save.norm = captureNorm(save);
    runProgression(save);
    const jumps = save.players.filter((p) => before.has(p.id)).map((p) => p.ovr - before.get(p.id)!);
    expect(Math.max(...jumps)).toBeLessThanOrEqual(22);
    expect(jumps.filter((j) => j > 14).length / jumps.length).toBeLessThan(0.01);
  });

  it("writes every kind of play as a sentence and formats a stat line", () => {
    const save = fresh(5, 6);
    for (const code of ["K", "GO", "FO", "LO", "PO", "1B", "2B", "3B", "HR", "BB", "IBB", "HBP", "E", "DP", "FC", "SF", "SH", "SB", "CS", "WP", "PC", "PH"]) {
      const t = playText(save, (id) => id || "X", [1, 0, "Al", "Bo", code, 0, 0, code === "HR" ? 2 : 0, 0, 0, "2"]);
      expect(t).toMatch(/\.$/);
      expect(t).not.toMatch(/undefined|is out/);
    }
    expect(avgOf([1, 4, 4, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0])).toBe(".250");
    expect(ipOf(20)).toBe("6.2");
    expect(parseMlbSlot("m1")).toBe(1);
    expect(parseMlbSlot("m3")).toBeNull();
    expect(parseMlbSlot("1")).toBeNull();
  });
});

function simYearToOpening(save: MlbSave) {
  let guard = 0;
  while (save.phase !== "season" && guard++ < 80) if (!advanceWinter(save, { auto: true })) break;
}
