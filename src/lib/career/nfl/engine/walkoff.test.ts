import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { RebuildPack } from "@/lib/rebuild/pack";
import { newSave, rosterOf } from "@/lib/rebuild/season";
import type { Player } from "@/lib/rebuild/types";
import { FIELD_W } from "@/lib/rebuild/play/design";
import { lineupOf, lineups } from "./me";
import { WALK, WalkOff } from "./walkoff";

const save = newSave(JSON.parse(readFileSync("public/rebuild-data/nfl.v7.json", "utf8")) as RebuildPack, 6, 0, 3);
const side = (t: number) => ({ name: "T", ab: "T", c: "#111", c2: "#eee", ovr: 80, roster: rosterOf(save, t) });
const best = (pos: string) => rosterOf(save, 6).filter((p) => p.p === pos).sort((a, b) => b.ovr - a.ovr)[0]!;
const scene = (pos: string) => {
  const me: Player = { ...best(pos), id: "me-1" };
  const { inn, out } = lineups(side(6) as never, me);
  const them = lineupOf(side(20) as never);
  const off = ["RB", "WR", "TE", "QB"].includes(pos);
  return WalkOff.of({ side: off ? "o" : "d", off: off ? out : them, def: off ? them : out, los: 40, down: 1, togo: 10, seed: 5 }, me, inn);
};
describe("career football: he comes off", () => {
  it("at every position a team-mate runs on to his spot and he jogs to his own bench, nobody jumping", () => {
    for (const pos of ["RB", "WR", "TE", "QB", "EDGE", "LB", "CB", "S"]) {
      const w = scene(pos)!;
      expect(w, pos).toBeTruthy();
      const side = ["RB", "WR", "TE", "QB"].includes(pos) ? "o" : "d";
      expect(w.sub.id).not.toBe("me-1");
      expect([w.sub.side, w.sub.p.p, w.me.side], pos).toEqual([side, pos, side]);
      expect(w.sim.ents.filter((e) => e.id === "me-1")).toHaveLength(1);
      expect(new Set(w.sim.ents.map((e) => e.id)).size).toBe(23);
      for (let i = 0; i < 6.5 * 60; i++) {
        const was = [w.me.x, w.me.y, w.sub.x, w.sub.y] as const;
        w.step();
        expect(Math.hypot(w.me.x - was[0], w.me.y - was[1]), pos).toBeLessThan(0.24);
        expect(Math.hypot(w.sub.x - was[2], w.sub.y - was[3]), pos).toBeLessThan(0.24);
        if (i > WALK * 60) expect(Math.hypot(w.sub.x - w.sub.sx, w.sub.y - w.sub.sy), pos).toBeLessThan(0.01);
      }
      expect(w.done).toBe(true);
      expect(side === "o" ? w.me.x < 0 : w.me.x > FIELD_W, pos).toBe(true);
      expect(Math.hypot(w.sub.x - w.sub.sx, w.sub.y - w.sub.sy)).toBeLessThan(0.01);
      expect(w.sim.result).toBeNull();
    }
  });
});
