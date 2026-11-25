import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { makeRng } from "../../games/rng";
import { autoDepth, lineupFrom, type Lineup } from "../depth";
import { rebuildPackUrl, type RebuildPack } from "../pack";
import { newSave, rosterOf } from "../season";
import type { AttrKey, Player } from "../types";
import { DEF_LOOKS, FIELD_W, PASS_PLAYS } from "./design";
import { PlaySim, runBot, type PlayResult } from "./sim";

const pack = JSON.parse(readFileSync(join(process.cwd(), "public", rebuildPackUrl().slice(1)), "utf8")) as RebuildPack;

describe("Jump In: one down of passing", () => {
  const save = newSave(pack, 6, 0, 3);
  const L = (t: number) => lineupFrom(autoDepth(rosterOf(save, t)), rosterOf(save, t));
  const sample = (off: (t: number) => Lineup, def: (t: number) => Lineup, per = 2) => {
    const out: PlayResult[] = [];
    let seed = 1;
    for (let o = 0; o < 32; o += 2) for (const play of PASS_PLAYS) for (const look of DEF_LOOKS) for (let k = 0; k < per; k++) out.push(runBot({ off: off(o), def: def((o + 7) % 32), play, look, los: 30, rng: makeRng(seed++) }));
    return out;
  };
  const line = (rs: PlayResult[]) => {
    const att = rs.filter((r) => r.kind !== "sack");
    const cmp = att.filter((r) => r.kind === "pass");
    return { cmp: cmp.length / att.length, ypa: cmp.reduce((s, r) => s + r.yards, 0) / att.length, int: att.filter((r) => r.kind === "int").length / att.length, sack: rs.filter((r) => r.kind === "sack").length / rs.length };
  };
  const tweak = (l: Lineup, pick: (l: Lineup) => (Player | undefined)[], keys: AttrKey[], to: number): Lineup => {
    const ids = new Set(pick(l).map((p) => p?.id));
    const fix = (p: Player | undefined) => (p && ids.has(p.id) ? { ...p, a: { ...p.a, ...Object.fromEntries(keys.map((k) => [k, to])) } } : p);
    const arr = (ps: Player[]) => ps.map((p) => fix(p) as Player);
    return { ...l, QB: fix(l.QB) as Player, RB: arr(l.RB), WR: arr(l.WR), TE: arr(l.TE), OT: arr(l.OT), IOL: arr(l.IOL), EDGE: arr(l.EDGE), IDL: arr(l.IDL), LB: arr(l.LB), CB: arr(l.CB), S: arr(l.S) };
  };

  it("the same seed and the same inputs give the same play", () => {
    const o = () => ({ off: L(6), def: L(20), play: PASS_PLAYS[1]!, look: "man" as const, los: 40, rng: makeRng(99) });
    expect(runBot(o())).toEqual(runBot(o()));
  });

  it("every play lines up 11 on 11 inside the field, with five targets", () => {
    for (const play of PASS_PLAYS)
      for (const look of DEF_LOOKS) {
        const sim = new PlaySim({ off: L(3), def: L(9), play, look, los: 25, rng: makeRng(1) });
        expect(sim.ents.filter((e) => e.side === "o")).toHaveLength(11);
        expect(sim.ents.filter((e) => e.side === "d")).toHaveLength(11);
        expect(sim.targets).toHaveLength(5);
        for (const e of sim.ents) expect(e.x > 0 && e.x < FIELD_W).toBe(true);
        for (const r of sim.targets) expect(sim.routePath(r).length).toBeGreaterThan(1);
      }
  });

  it("an average thumb lands in a believable range", () => {
    const s = line(sample(L, L));
    expect(s.cmp).toBeGreaterThan(0.5);
    expect(s.cmp).toBeLessThan(0.75);
    expect(s.ypa).toBeGreaterThan(5.5);
    expect(s.ypa).toBeLessThan(13);
    expect(s.int).toBeLessThan(0.06);
    expect(s.sack).toBeGreaterThan(0.01);
    expect(s.sack).toBeLessThan(0.12);
  });

  it("ratings set the limits: accuracy, the line and coverage all show up", () => {
    const acc: AttrKey[] = ["ths", "thm", "thd", "tup", "awr"];
    const good = line(sample((t) => tweak(L(t), (l) => [l.QB], acc, 97), L));
    const bad = line(sample((t) => tweak(L(t), (l) => [l.QB], acc, 55), L));
    expect(good.cmp).toBeGreaterThan(bad.cmp + 0.04);
    const wall = line(sample((t) => tweak(L(t), (l) => [...l.OT, ...l.IOL], ["pbk"], 97), L));
    const sieve = line(sample((t) => tweak(L(t), (l) => [...l.OT, ...l.IOL], ["pbk"], 50), L));
    expect(sieve.sack).toBeGreaterThan(wall.sack + 0.02);
    const lock = line(sample(L, (t) => tweak(L(t), (l) => [...l.CB, ...l.S, ...l.LB], ["man", "zon"], 97)));
    const soft = line(sample(L, (t) => tweak(L(t), (l) => [...l.CB, ...l.S, ...l.LB], ["man", "zon"], 50)));
    expect(soft.cmp).toBeGreaterThan(lock.cmp + 0.03);
  }, 60_000);

  it("arm strength caps how far the ball goes", () => {
    const far = (thp: number) => {
      const sim = new PlaySim({ off: tweak(L(6), (l) => [l.QB], ["thp"], thp), def: L(20), play: PASS_PLAYS[2]!, look: "deep", los: 20, rng: makeRng(5), ease: 4 });
      sim.snap();
      for (let i = 0; i < 60 * 5; i++) sim.step();
      const wr = sim.targets.find((r) => r.role === "WR1")!;
      expect(sim.throwTo(wr.id, 0.6)).toBe(true);
      return Math.hypot((sim.ball.air?.x1 ?? 0) - sim.qb.x, (sim.ball.air?.y1 ?? 0) - sim.qb.y);
    };
    expect(far(99)).toBeGreaterThan(far(60) + 8);
  });

  it("a throw can't happen before the snap or after the play is over, and a sack ends it", () => {
    const sim = new PlaySim({ off: L(6), def: L(20), play: PASS_PLAYS[0]!, look: "blitz", los: 30, rng: makeRng(3) });
    expect(sim.throwTo(sim.targets[0]!.id)).toBe(false);
    sim.snap();
    for (let i = 0; i < 60 * 12 && !sim.result; i++) sim.step();
    expect(sim.result?.kind === "sack" || sim.result?.kind === "away").toBe(true);
    expect(sim.throwTo(sim.targets[0]!.id)).toBe(false);
  });
});
