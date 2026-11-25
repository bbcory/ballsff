import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { makeRng } from "../games/rng";
import { autoDepth, lineupFrom } from "./depth";
import { DEFAULT_PLAN, setPlan, targetShares } from "./gameplan";
import { rebuildPackUrl, type RebuildPack } from "./pack";
import { coordinatorTip, FORMATIONS, PLAYS, scorePlay, targetFor } from "./playsheet";
import { newSave, rosterOf, simWeek } from "./season";
import { encodeDef, encodeOff, formEffect, Game, matchUp, parseDef, parseOff, simGame, type Question } from "./sim";
import { sideCtx } from "./staff";

const pack = JSON.parse(readFileSync(join(process.cwd(), "public", rebuildPackUrl().slice(1)), "utf8")) as RebuildPack;

describe("Rebuild play calling 2.0 and the game plan", () => {
  const save = newSave(pack, 6, 0, 3);
  const L = (t: number) => lineupFrom(autoDepth(rosterOf(save, t)), rosterOf(save, t));

  it("calls round-trip as plain strings (saved with the game) and old names still work", () => {
    const o = { c: "pa" as const, f: "uc" as const, t: "x1", id: "uc-boot", tempo: "h" as const, to: true };
    expect(parseOff(encodeOff(o))).toMatchObject(o);
    expect(parseOff("deep")).toEqual({ c: "deep" });
    expect(parseDef(encodeDef({ cov: "man", pres: "blitz", dbl: "y" }))).toEqual({ cov: "man", pres: "blitz", dbl: "y" });
    expect(parseDef("run")).toEqual({ cov: "zone", pres: "box" });
    expect(parseOff("nonsense")).toBeNull();
  });

  it("every formation has six plays; heavy wins short yardage, empty can't run", () => {
    for (const { f } of FORMATIONS) expect(PLAYS[f].length).toBe(6);
    expect(formEffect("heavy", "inside", 1).run).toBeGreaterThan(formEffect("gun", "inside", 1).run);
    expect(formEffect("empty", "inside", 5).run).toBeLessThan(-0.5);
    expect(matchUp({ cov: "deep", pres: "four" }, "deep").comp).toBeLessThan(0);
    expect(matchUp({ cov: "zone", pres: "box" }, "pa").comp).toBeGreaterThan(0);
  });

  it("the coordinator's tip fits the snap: runs on 4th-and-inch, not on 3rd-and-long", () => {
    const base: Question = { kind: "off", side: 0, q: 2, clock: 600, down: 3, togo: 1, yl: 50, score: [0, 0], off: 0 };
    const short = coordinatorTip(base, undefined);
    expect(["inside", "qbrun", "outside", "quick"]).toContain(short.play.c);
    const long = coordinatorTip({ ...base, togo: 12 }, undefined);
    expect(["inside", "outside"]).not.toContain(long.play.c);
    const vsBlitz = scorePlay(PLAYS.gun[4]!, "gun", { ...base, togo: 8, look: { cov: "man", pres: "blitz" } }, undefined);
    const vsDeep = scorePlay(PLAYS.gun[4]!, "gun", { ...base, togo: 8, look: { cov: "deep", pres: "four" } }, undefined);
    expect(vsBlitz).toBeGreaterThan(vsDeep - 0.5);
  });

  it("feeding a receiver raises his target share a lot", () => {
    const t = save.team;
    const wr2 = L(t).WR[1]!;
    const share = (feature: string[]) => {
      let tg = 0;
      let att = 0;
      for (let s = 0; s < 30; s++) {
        const c0 = sideCtx(save, t)!;
        const c1 = sideCtx(save, (t + 5) % 32)!;
        c0.plan = { ...DEFAULT_PLAN, feature };
        const g = simGame(L(t), L((t + 5) % 32), makeRng(900 + s), { ctx: [c0, c1] });
        tg += g.players[wr2.id]?.tg ?? 0;
        att += Object.entries(g.players).filter(([id]) => g.side[id] === 0).reduce((n, [, l]) => n + (l.pa ?? 0), 0);
      }
      return tg / Math.max(1, att);
    };
    const plain = share([]);
    const fed = share([wr2.id]);
    expect(fed).toBeGreaterThan(plain * 1.4);
    expect(fed).toBeGreaterThan(0.25);
  });

  it("the play's target follows the featured player on pass plays", () => {
    const l = L(save.team);
    const focus = l.WR[2]!;
    const plan = { ...DEFAULT_PLAN, feature: [focus.id] };
    expect(targetFor(PLAYS.uc[3]!, l, plan)?.id).toBe(focus.id);
    expect(targetFor(PLAYS.uc[0]!, l, plan)?.id).toBe(l.RB[0]?.id);
  });

  it("a called play with a chosen receiver throws to him", () => {
    const l0 = L(1);
    const te = l0.TE[0]!;
    let thrown = 0;
    const g = new Game(l0, L(2), makeRng(4), { keepPlays: true, ask: (q) => (q.kind === "off" && q.off === 0 ? encodeOff({ c: "medium", f: "gun", t: te.id }) : null) });
    const r = g.run();
    for (const p of r.plays ?? []) if (p.o === 0 && (p.k === "pass" || p.k === "inc" || p.k === "int") && !/throws it away/.test(p.txt)) {
      expect(p.w).toBe(te.id);
      thrown++;
    }
    expect(thrown).toBeGreaterThan(5);
  });

  it("the plan is saved with the save and feeds every game", () => {
    const s = newSave(pack, 6, 0, 8);
    const wr = L(6).WR[1]!;
    setPlan(s, { feature: [wr.id], balance: 1 });
    for (let i = 0; i < 3; i++) simWeek(s);
    const sh = targetShares(s).find((x) => x.p.id === wr.id);
    expect(sh?.share ?? 0).toBeGreaterThan(0.2);
  });
});
