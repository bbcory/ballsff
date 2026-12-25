import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { autoDepth, lineupFrom } from "@/lib/rebuild/depth";
import type { RebuildPack } from "@/lib/rebuild/pack";
import { newSave, rosterOf } from "@/lib/rebuild/season";
import { kickUnit } from "./kick-unit";

const save = newSave(JSON.parse(readFileSync("public/rebuild-data/nfl.v7.json", "utf8")) as RebuildPack, 6, 0, 3);
const L = (t: number) => lineupFrom(autoDepth(rosterOf(save, t)), rosterOf(save, t));

describe("the kicking unit", () => {
  it("without lineups is the same stand-ins as ever", () => {
    const { sim } = kickUnit("fg", 72);
    expect(sim.ents.map((e) => [e.id, e.p.n, e.p.j])).toEqual([["K", "K", "3"], ["H", "H", "9"], ...[60, 63, 66, 69, 72, 75, 78].map((j, i) => [`OL${i}`, `OL${i}`, String(j)]), ...[90, 91, 92, 93, 94, 95, 96].map((j, i) => [`DL${i}`, `DL${i}`, String(j)])]);
  });
  it("with them, every team's own kicker, punter and line are out there, nobody twice, in the same spots", () => {
    for (let t = 0; t < 32; t++) for (const kind of ["fg", "punt"] as const) {
      const [off, def] = [L(t), L((t + 9) % 32)];
      const { sim } = kickUnit(kind, 60, { off, def });
      const plain = kickUnit(kind, 60).sim;
      expect(sim.ents.map((e) => [e.id, e.role, e.x, e.y])).toEqual(plain.ents.map((e) => [e.id, e.role, e.x, e.y]));
      expect(sim.byId.get("K")!.p.id).toBe((kind === "fg" ? off.K : off.P).id);
      const real = sim.ents.map((e) => e.p.id).filter(Boolean);
      expect(new Set(real).size).toBe(real.length);
      expect(real.length, `${t} ${kind}`).toBeGreaterThanOrEqual(sim.ents.length - 2);
    }
  });
});
