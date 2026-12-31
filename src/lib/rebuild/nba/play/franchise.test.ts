import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import "../wire";
import { newSave, standings } from "../league";
import { finishLive } from "../live";
import type { NbaPack } from "../pack";
import type { NbaSave } from "../save";
import { simDay, userGameToday } from "../season";
import { BX } from "../types";
import { bookPlayed, PlayedGame, startPlayed, type Amount } from "./franchise";
import { HZ } from "./sim";

const pack = JSON.parse(readFileSync("public/rebuild-data/nba.v1.json", "utf8")) as NbaPack;
/** A save sitting on a night you play. */
function night(seed = 5): NbaSave {
  const s = newSave(pack, { slot: 0, team: 3, seed, start: "today" } as Parameters<typeof newSave>[1]);
  for (let k = 0; k < 10 && !userGameToday(s); k++) simDay(s);
  return s;
}
/** Play it through with nobody touching the phone. */
function play(s: NbaSave, amount: Amount, leaveAfter = -1) {
  startPlayed(s);
  const game = new PlayedGame(s, userGameToday(s)!, amount);
  let stretches = 0;
  while (game.carry()) {
    if (stretches++ === leaveAfter) {
      for (let k = 0; k < 40 * HZ; k++) game.hoop!.step();
      game.leave();
      break;
    }
    const h = game.hoop!;
    for (let k = 0; k < 60 * 60 * 40 && h.phase !== "final"; k++) h.step();
    expect(h.phase).toBe("final");
    game.settle();
  }
  return { game, stretches };
}

describe("playing a franchise game", () => {
  for (const amount of ["crunch", 2, 4] as const) {
    it(`${amount === "crunch" ? "crunch time" : `${amount} minutes a quarter`}: a true 48-minute game that adds up, and the day goes on`, () => {
      const s = night();
      const g0 = userGameToday(s)!;
      const before = standings(s)[s.team]!;
      const { game, stretches } = play(s, amount);
      expect(game.over).toBe(true);
      expect(stretches).toBeGreaterThanOrEqual(amount === "crunch" ? 1 : 4);
      const r = game.result();
      expect(r.hs).not.toBe(r.as);
      expect(r.hs + r.as).toBeGreaterThan(130);
      for (const [lines, total, q] of [[r.hl, r.hs, r.q[0]], [r.al, r.as, r.q[1]]] as const) {
        expect(lines.reduce((a, l) => a + l[BX.pts]!, 0)).toBe(total);
        expect(q.reduce((a, v) => a + v, 0)).toBe(total);
        // 240 minutes a team, plus 25 an overtime.
        expect(Math.abs(lines.reduce((a, l) => a + l[BX.min]!, 0) - (240 + 25 * r.ot))).toBeLessThan(2);
        for (const l of lines) {
          expect(l[BX.pts]).toBe(l[BX.fgm]! * 2 + l[BX.tpm]! + l[BX.ftm]!);
          expect(l[BX.pf]).toBeLessThanOrEqual(6);
          expect(l[BX.fgm]).toBeLessThanOrEqual(l[BX.fga]!);
        }
        expect(lines.filter((l) => l[BX.gs]).length).toBe(5);
      }
      const id = bookPlayed(s, game);
      expect(id).toBe(g0.id);
      const g = s.games.find((x) => x.id === g0.id)!;
      expect([g.hs, g.as]).toEqual([r.hs, r.as]);
      expect(s.live).toBeUndefined();
      expect(s.box[g0.id]!.hl).toEqual(r.hl);
      const after = standings(s)[s.team]!;
      expect(after.w + after.l).toBe(before.w + before.l + 1);
      // It can't be booked twice.
      expect(bookPlayed(s, game)).toBeNull();
    }, 60_000);
  }

  it("leaving in the middle keeps what you played and the bench finishes it", () => {
    const s = night(6);
    const { game } = play(s, 4, 1);
    expect(game.over).toBe(true);
    const r = game.result();
    expect(r.hl.reduce((a, l) => a + l[BX.pts]!, 0)).toBe(r.hs);
    expect(Math.abs(r.hl.reduce((a, l) => a + l[BX.min]!, 0) - (240 + 25 * r.ot))).toBeLessThan(2);
    expect(bookPlayed(s, game)).not.toBeNull();
  }, 60_000);

  // A reload in the middle of a game: what was written down at the last change of possession is what comes back.
  for (const [name, opts] of [["old look", {}], ["arcade", { arcade: true, flow: true, plays: true, stunts: true, guard: true }]] as const) {
    it(`${name}: a reloaded game goes on with its score, clock, fouls, five and ball`, () => {
      let s = night(8);
      startPlayed(s, "arcade" in opts);
      let game = new PlayedGame(s, userGameToday(s)!, 4, opts);
      let reloads = 0;
      let marks = 0;
      let stretches = 0;
      while (game.carry()) {
        stretches++;
        let h = game.hoop!;
        for (let k = 0; k < 60 * 60 * 40 && h.phase !== "final"; k++) {
          h.step();
          if (!game.mark()) continue;
          game.keep(s);
          if (++marks % 9 !== 0) continue;
          const was = { score: [...h.score], left: h.gclock / HZ, fouls: [...h.fouls], five: [0, 1].map((t) => h.ents.filter((x) => x.team === t).map((x) => x.pl.id)) };
          const ball = s.live!.stand!.game.game["ball"];
          s = JSON.parse(JSON.stringify(s)) as NbaSave;
          game = new PlayedGame(s, userGameToday(s)!, 4, opts);
          const e = game.live.sim;
          expect([e.sides[0].score, e.sides[1].score]).toEqual(was.score);
          expect(e.left).toBeCloseTo(was.left, 3);
          if (!game.carry()) break;
          h = game.hoop!;
          reloads++;
          expect([...h.score]).toEqual(was.score);
          expect(h.gclock / HZ).toBeCloseTo(was.left, 1);
          expect([...h.fouls]).toEqual(was.fouls.map((f) => Math.min(4, f)));
          const now5 = [0, 1].map((t) => h.ents.filter((x) => x.team === t).map((x) => x.pl.id));
          expect(now5).toEqual(was.five);
          expect(h.offTeam).toBe(ball);
          expect(game.begun).toBe(true);
        }
        game.settle();
        game.keep(s);
      }
      expect(reloads).toBeGreaterThan(3);
      expect(stretches).toBeGreaterThanOrEqual(4);
      const r = game.result();
      for (const [lines, total] of [[r.hl, r.hs], [r.al, r.as]] as const) {
        expect(lines.reduce((a, l) => a + l[BX.pts]!, 0)).toBe(total);
        expect(Math.abs(lines.reduce((a, l) => a + l[BX.min]!, 0) - (240 + 25 * r.ot))).toBeLessThan(2);
        for (const l of lines) expect(l[BX.pf]).toBeLessThanOrEqual(6);
      }
      expect(bookPlayed(s, game)).not.toBeNull();
    }, 120_000);
  }

  it("opening the franchise without the game keeps what was played", () => {
    const s = night(9);
    startPlayed(s);
    const game = new PlayedGame(s, userGameToday(s)!, 4);
    game.carry();
    let marks = 0;
    for (let k = 0; k < 60 * 60 * 10 && marks < 8; k++) {
      game.hoop!.step();
      if (game.mark()) (marks++, game.keep(s));
    }
    const at = [...game.hoop!.score];
    const copy = JSON.parse(JSON.stringify(s)) as NbaSave;
    const g = userGameToday(copy)!;
    expect(finishLive(copy)).toBe(g.id);
    // (The box keeps the whole game; the quarters are never below what was on the board when the app closed.)
    const done = copy.games.find((x) => x.id === g.id)!;
    expect(done.hs!).toBeGreaterThanOrEqual(at[0]!);
    expect(done.as!).toBeGreaterThanOrEqual(at[1]!);
    expect(copy.live).toBeUndefined();
  }, 60_000);

  it("an app closed mid-game is finished by the engine, and the same night never plays differently", () => {
    const s = night(7);
    startPlayed(s);
    const copy = JSON.parse(JSON.stringify(s)) as NbaSave;
    const a = new PlayedGame(s, userGameToday(s)!, 2);
    const b = new PlayedGame(copy, userGameToday(copy)!, 2);
    a.carry();
    b.carry();
    for (let k = 0; k < 2000; k++) {
      a.hoop!.step();
      b.hoop!.step();
    }
    expect(a.hoop!.print()).toBe(b.hoop!.print());
    // The phone died here: all the save has is that the game is on.
    const id = finishLive(copy);
    expect(id).not.toBeNull();
    expect(copy.games.find((x) => x.id === id)!.hs).toBeGreaterThan(50);
  }, 60_000);
});

describe("free throws by hand in a franchise game", () => {
  const given = (game: PlayedGame) => !!(game.hoop as unknown as { opts: { byFt?: boolean } }).opts.byFt;
  const open = (s: NbaSave) => {
    startPlayed(s, true);
    const game = new PlayedGame(s, userGameToday(s)!, 2, { byFt: true });
    game.carry();
    return game;
  };
  it("a game begun now goes by the rating, and still does after a reload", () => {
    const s = night();
    const first = open(s);
    expect(given(first)).toBe(true);
    first.settle();
    first.keep(s);
    expect(given(open(s))).toBe(true);
  });
  it("a game half played before keeps the old window", () => {
    const s = night();
    const first = open(s);
    first.settle();
    first.keep(s);
    expect(s.live!.stand).toBeTruthy();
    delete s.live!.byFt;
    expect(given(open(s))).toBe(false);
  });
});

describe("a franchise game half played before the newer rules", () => {
  const opts = { arcade: true, byFt: true, flow: true, plays: true, stunts: true, guard: true } as const;
  /** Tonight's as the app opens it: marked as on, then played on. */
  const open = (s: NbaSave, newLook = true) => {
    startPlayed(s, newLook);
    const game = new PlayedGame(s, userGameToday(s)!, 2, opts);
    game.carry();
    const o = (game.hoop as unknown as { opts: { byFt?: boolean; lateWise?: boolean; arcade?: { aim?: boolean } } }).opts;
    return { game, rules: [!!o.byFt, !!o.lateWise, !!o.arcade?.aim] };
  };
  it("a game begun now has them, after a reload too", () => {
    const s = night();
    const first = open(s);
    expect(first.rules).toEqual([true, true, true]);
    first.game.settle();
    first.game.keep(s);
    expect(open(JSON.parse(JSON.stringify(s)) as NbaSave).rules).toEqual([true, true, true]);
  });
  it("one on without the mark never gets it, written down yet or not", () => {
    const s = night();
    const first = open(s, false);
    expect(first.rules).toEqual([false, false, false]);
    expect(open(JSON.parse(JSON.stringify(s)) as NbaSave).rules).toEqual([false, false, false]);
    first.game.settle();
    first.game.keep(s);
    expect(open(s).rules).toEqual([false, false, false]);
    expect(s.live!.byFt).toBeUndefined();
  });
});
