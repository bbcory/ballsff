import { describe, expect, it } from "vitest";
import type { GameAsk, GameMode } from "../../contract";
import { makeRng } from "@/lib/games/rng";
import type { PPlayer } from "@/lib/rebuild/nba/play/sim";
import { CALLS, HoopSim } from "@/lib/rebuild/nba/play/sim";
import { CareerGame, momentsFor, runsFor } from "./game";
import { toGame } from "./player";
import { mePlayer } from "./player.test";
import { Thumb } from "./thumb";

const POS = ["PG", "SG", "SF", "PF", "C"] as const;
export function squad(tag: string, lvl: number, n = 10): PPlayer[] {
  return Array.from({ length: n }, (_, k) => {
    const pos = POS[k % 5]!;
    const big = k % 5;
    const v = lvl - (k >= 5 ? 6 : 0);
    return { id: `${tag}${k}`, n: `${tag.toUpperCase()} Player${k}`, j: String(k + 10), p: pos, ht: 74 + big * 2.5, wt: 190 + big * 16, a: { ins: v + big * 2, mid: v, tp: v - big * 3, ft: v, hnd: v - big * 4, pas: v - big * 3, orb: v - 12 + big * 6, drb: v - 8 + big * 5, idf: v - 10 + big * 5, pdf: v - big * 2, stl: v - 5, blk: v - 16 + big * 6, ath: v, iq: v }, td: { us: 50, t3: 40 - big * 6, rim: 45 + big * 6, fd: 40 } };
  });
}
export function askFor(mode: GameMode, seed = 11, over: Partial<GameAsk> = {}): GameAsk {
  const player = over.player ?? mePlayer(1, 1, 25);
  const side = (tag: string, name: string, lvl: number) => ({ name, ab: tag.toUpperCase(), c: "#112233", c2: "#ffffff", ovr: lvl + 2, roster: squad(tag, lvl) });
  const ask: GameAsk = { sport: "nba", mode, level: "pro", seed, player, us: side("u", "Us", 76), them: side("t", "Them", 76), home: true, role: { starter: true, share: 0.7 }, trust: 60, chem: 60, ...over };
  // The world hands him over already on his team's roster (in place of the teammate at his position).
  const at = ["PG", "SG", "SF", "PF", "C"].indexOf(ask.player.pos);
  return { ...ask, us: { ...ask.us, roster: (ask.us.roster as PPlayer[]).map((p, k) => (k === at ? toGame(ask.player) : p)) } };
}
/** Play a whole career game with a scripted thumb. */
export function playOut(ask: GameAsk, skill = 0.7) {
  const game = new CareerGame(ask);
  const rng = makeRng(ask.seed + 5);
  let steps = 0;
  let stretches = 0;
  while (game.carry()) {
    stretches++;
    const thumb = new Thumb(game.hoop!, rng, skill);
    let guard = 0;
    for (;;) {
      thumb.press();
      if (game.tick() || guard++ > 60 * 60 * 8) break;
      steps++;
    }
    game.settle();
  }
  return { game, result: game.result(), steps, stretches };
}

describe("a career basketball game", () => {
  it("only ever hands the buttons to his player", () => {
    const me = toGame(mePlayer(1, 1, 25));
    const sim = new HoopSim({ seed: 1, off: [], teams: [[me, ...squad("u", 75, 9)], squad("t", 75)], mode: "game", quarter: 4, human: [true, false], career: { team: 0, id: me.id, chem: 50, trust: 50 } });
    const rng = makeRng(9);
    const thumb = new Thumb(sim, rng);
    let off = 0;
    let mates = 0;
    for (let n = 0; n < 60 * 60 * 3 && sim.phase !== "final"; n++) {
      thumb.press();
      sim.step();
      const mine = sim.me();
      const role = sim.offTeam === 0 ? 0 : 1;
      expect(sim.ctrl[role]).toBe(mine ? mine.i : -1);
      const h = sim.handler();
      if (role === 0 && h) {
        off++;
        if (h !== mine) mates++;
      }
    }
    // His teammates had the ball for a good part of it and the game went on without the person touching them.
    expect(mates / off).toBeGreaterThan(0.3);
    // One team can go cold for three minutes (3 to 17 points over 16 seeds), so this looks at both.
    expect(sim.score[0]).toBeGreaterThan(2);
    expect(sim.score[0] + sim.score[1]).toBeGreaterThan(9);
    const line = sim.final().hl.find((l) => l.id === me.id)!;
    expect(line.fga + line.ast).toBeGreaterThan(0);
  });

  it("gets him the ball when he calls for it open, more from teammates who trust him", () => {
    const got = (chem: number) => {
      let caught = 0;
      for (let seed = 1; seed <= 6; seed++) {
        const me = toGame(mePlayer(1, 0, 25));
        const sim = new HoopSim({ seed, off: [...squad("u", 75, 1), me, ...squad("u", 75, 5).slice(2)], def: squad("t", 60, 5), mode: "half", human: [true, false], career: { team: 0, id: me.id, chem, trust: 50 } });
        for (let n = 0; n < 60 * 40; n++) {
          const mine = sim.me()!;
          if (sim.ball.holder !== mine.i && n % 30 === 0) sim.call(0, CALLS.ball);
          if (sim.ball.state === "held" && sim.ball.holder === mine.i && mine.act === "idle" && mine.caught < 3) caught++;
          if (sim.ball.state === "held" && sim.ball.holder === mine.i && mine.caught > 30) sim.pass(0, -1);
          sim.step();
        }
      }
      return caught;
    };
    const lo = got(10);
    const hi = got(90);
    expect(hi).toBeGreaterThan(lo);
    expect(hi).toBeGreaterThan(12);
  });

  it("a perfect jumper is worth the most in high school and less every step up", () => {
    const at = (level: "hs" | "college" | "pro") => {
      let [n, sum] = [0, 0];
      for (let seed = 1; seed <= 4; seed++) {
        const me = toGame(mePlayer(1, 0, 25));
        const sim = new HoopSim({ seed, off: [...squad("u", 75, 1), me, ...squad("u", 75, 5).slice(2)], def: squad("t", 70, 5), mode: "half", human: [true, false], career: { team: 0, id: me.id, chem: 80, trust: 50, level } });
        const thumb = new Thumb(sim, makeRng(seed), 1);
        for (let k = 0; k < 60 * 90; k++) (thumb.press(), sim.step());
        for (const e of sim.events) if (e.k === "release" && e.kind === "jumper" && e.grade === "perfect" && !e.auto) (n++, (sum += e.chance));
      }
      expect(n).toBeGreaterThan(4);
      return sum / n;
    };
    const [hs, college, pro] = [at("hs"), at("college"), at("pro")];
    expect(hs).toBeGreaterThan(0.62);
    expect(hs).toBeGreaterThan(college + 0.04);
    expect(college).toBeGreaterThan(pro + 0.04);
  }, 60_000);

  it("his ratings decide it at every level: the better shooter makes more, and so does the better finisher", () => {
    const at = (level: "hs" | "college" | "pro", up: number, kind: "jumper" | "rim") => {
      let [n, sum] = [0, 0];
      for (let seed = 1; seed <= 14; seed++) {
        const base = toGame(mePlayer(1, 0, 25));
        const me = { ...base, a: { ...base.a, tp: 72 + up, mid: 72 + up }, cx: { ...base.cx!, f: { ...base.cx!.f, dnk: 76 + up, lay: 76 + up } } };
        const sim = new HoopSim({ seed, off: [...squad("u", 75, 1), me, ...squad("u", 75, 5).slice(2)], def: squad("t", 70, 5), mode: "half", human: [true, false], career: { team: 0, id: me.id, chem: 80, trust: 50, level } });
        const thumb = new Thumb(sim, makeRng(seed), 1);
        for (let k = 0; k < 60 * 90; k++) (thumb.press(), sim.step());
        for (const e of sim.events) if (e.k === "release" && !e.auto && (kind === "jumper" ? e.kind === "jumper" && e.grade === "perfect" : e.kind === "dunk" || e.kind === "layup")) (n++, (sum += e.chance));
      }
      expect(n).toBeGreaterThan(3);
      return sum / n;
    };
    for (const level of ["hs", "college", "pro"] as const) {
      expect(at(level, 14, "jumper"), level).toBeGreaterThan(at(level, -14, "jumper") + 0.08);
      expect(at(level, 14, "rim"), level).toBeGreaterThan(at(level, -14, "rim"));
    }
  }, 60_000);

  it("plays a full game: a real score, a real line, the same every time", () => {
    const a = playOut(askFor("full"));
    const r = a.result;
    expect(a.game.over).toBe(true);
    expect(a.stretches).toBeGreaterThanOrEqual(3);
    expect(a.stretches).toBeLessThanOrEqual(6);
    // About ten minutes of basketball by hand.
    expect(a.steps / 3600).toBeGreaterThan(6);
    expect(a.steps / 3600).toBeLessThan(15);
    expect(r.score[0] + r.score[1]).toBeGreaterThan(150);
    expect(r.score[0] + r.score[1]).toBeLessThan(300);
    expect(r.won).toBe(r.score[0] > r.score[1]);
    expect(r.stats["min"]).toBeGreaterThan(24);
    expect(r.stats["min"]).toBeLessThan(50);
    expect(r.stats["pts"]).toBe(2 * (r.stats["fgm"]! - r.stats["tpm"]!) + 3 * r.stats["tpm"]! + r.stats["ftm"]!);
    expect(r.grade).toBeGreaterThanOrEqual(0);
    expect(r.grade).toBeLessThanOrEqual(100);
    expect(r.plays).toBeGreaterThan(15);
    expect(r.growth.length).toBeGreaterThan(4);
    expect(r.wear).toBeGreaterThan(0.5);
    expect(r.wear).toBeLessThanOrEqual(10);
    const b = playOut(askFor("full"));
    expect(b.result).toEqual(r);
    expect(playOut(askFor("full", 12)).result).not.toEqual(r);
  }, 60_000);

  it("plays moments: four to six short ones", () => {
    const a = playOut(askFor("moments", 21));
    expect(a.stretches).toBeGreaterThanOrEqual(4);
    expect(a.stretches).toBeLessThanOrEqual(6);
    expect(a.steps / 3600).toBeGreaterThan(1.8);
    expect(a.steps / 3600).toBeLessThan(6);
    expect(a.result.mode).toBe("moments");
    expect(a.result.stats["min"]).toBeGreaterThan(18);
  }, 60_000);

  it("gives a bench player his minutes and fewer stretches", () => {
    const a = playOut(askFor("full", 31, { role: { starter: false, share: 0.25 }, trust: 30 }));
    expect(a.result.stats["min"]).toBeGreaterThan(5);
    expect(a.result.stats["min"]).toBeLessThan(24);
    const grid = a.game.eng.sides[0].inp.grid;
    expect(runsFor(grid, a.game.idx).length).toBeGreaterThanOrEqual(1);
    expect(momentsFor(grid, a.game.idx, false).length).toBeGreaterThanOrEqual(2);
  }, 60_000);

  it("scores lower below the pros and shows his minutes on that level's clock", () => {
    const pro = playOut(askFor("moments", 41)).result;
    const hs = playOut(askFor("moments", 41, { level: "hs", us: { name: "Us", ab: "US", c: "#112233", c2: "#ffffff", ovr: 60, roster: squad("u", 58) }, them: { name: "Them", ab: "TH", c: "#aa2233", c2: "#ffffff", ovr: 60, roster: squad("t", 58) }, player: mePlayer(1, 1, 17) })).result;
    expect(hs.score[0] + hs.score[1]).toBeLessThan(pro.score[0] + pro.score[1] - 40);
    expect(hs.stats["min"]).toBeLessThanOrEqual(32);
  }, 60_000);

  it("a better thumb grades higher", () => {
    let lo = 0;
    let hi = 0;
    for (const seed of [51, 52, 53, 54]) {
      lo += playOut(askFor("full", seed), 0.15).result.grade;
      hi += playOut(askFor("full", seed), 0.95).result.grade;
    }
    expect(hi).toBeGreaterThan(lo);
  }, 120_000);
});
