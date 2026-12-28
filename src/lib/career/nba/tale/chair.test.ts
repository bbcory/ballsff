/** Chapter 2, "The Chair by the Door": every scene can come up, every answer is offered, and no running career ever sees it. */
import { describe, expect, it } from "vitest";
import { checkPack, fakeCareer } from "../../tale/check";
import { startTale, taleStep, type TaleKit } from "../../tale/engine";
import type { CareerSave } from "../../contract";
import { CHAIR } from "./chair";

type World = { stage: string; season: number; pro?: { ph: string; starter: boolean | null; drafted?: { pick: number } }; hist: { stage: string }[]; wk: number };
const make = (i: number): CareerSave => {
  const s = fakeCareer(i);
  return { ...s, world: { stage: "pro", season: 2030, wk: 0, hist: [], pro: { ph: "season", starter: false, drafted: { pick: 1 + (i % 6), round: 1, t: 0 } } } };
};

describe("chapter 2", () => {
  it("has nothing wrong with it", () => {
    const wrong = /* Chapter 2's scenes: chapter 1 needs the draft's own steps, which the check's stand-in world has none of (call.test.ts plays it). */ checkPack({ ...CHAIR, moments: CHAIR.moments.filter((m) => !m.id.startsWith("nba.call.")) }, {
      careers: 600,
      make,
      turn: (s, rng) => {
        const w = structuredClone(s.world) as World;
        w.wk += 1;
        if (w.pro!.ph === "season" && w.wk > 90) w.pro!.ph = "review";
        if (w.wk > 30) w.pro!.starter = w.pro!.starter || rng.next() < 0.15;
        const won = rng.next() < 0.45;
        const facts = [...s.facts, { k: won ? "game.win" : "game.loss", v: "XX", s: 1, at: w.wk }] as CareerSave["facts"];
        const stats = { pts: rng.int(28), ast: rng.int(9), tov: rng.int(6), min: rng.int(34), nkFed: rng.int(2), nkMissed: rng.int(2), nkMin: rng.int(3), dzPts: rng.int(12), dzFed: rng.int(2), lastMine: rng.int(2), dzLast: rng.int(2) };
        // (Half the steps are a practice or a day off.)
        const game = w.pro!.ph === "season" && rng.next() < 0.5 ? { won, margin: won ? 5 : -5, stats, started: !!w.pro!.starter, ...(rng.next() < 0.5 ? { other: { pts: rng.int(25) } } : {}) } : undefined;
        return { save: { ...s, world: w, facts }, ...(game ? { game } : {}) };
      },
    });
    expect(wrong).toEqual([]);
  }, 200_000);

  it("never plays in a career that was not started with it", () => {
    const k = { world: { now: () => ({ stage: "pro", when: "", season: 1, team: "" }) }, tale: [CHAIR] } as unknown as TaleKit;
    const old = make(1);
    const s = { ...old, tale: { v: 1 as const, people: {}, marks: {}, seen: {}, open: [], threads: {}, notes: {} } };
    expect(taleStep([CHAIR], k, s, { games: 1 }).came).toBe(0);
    expect(startTale([CHAIR], old).tale!.people["dez"]?.name).toBe("Dez Hollis");
  });
});
