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
