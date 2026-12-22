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
