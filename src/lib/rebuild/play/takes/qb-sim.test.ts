import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { autoDepth, lineupFrom } from "@/lib/rebuild/depth";
import { newSave, rosterOf } from "@/lib/rebuild/season";
import { makeRng } from "@/lib/games/rng";
import { PASS_PLAYS } from "../design";
import { PlaySim } from "../sim";
import type { QbTake } from "./qb";

const save = newSave(JSON.parse(readFileSync("public/rebuild-data/nfl.v7.json", "utf8")), 6, 0, 3);
const side = (t: number) => lineupFrom(autoDepth(rosterOf(save, t)), rosterOf(save, t));
function down(what: QbTake | undefined) {
  const make = (by?: string) =>
    new PlaySim({
      off: side(1),
      def: side(8),
      play: PASS_PLAYS[0]!,
      look: "zone",
      los: 30,
      rng: makeRng(5),
      arcade: { o: 0, d: 0 },
      ...(by && what ? { take: { by, what } } : {}),
    });
  return make(make().qb.id);
}

describe("takeovers that change what men run", () => {
  it("Total Control: a tap sends him deep, then in, then back as drawn; a second man takes it over", () => {
    const sim = down("audible");
    const [a, b] = sim.targets.map((e) => e.role);
    const drawn = { ...(sim.routes as Record<string, { name: string }>) };
    const name = (slot: string) => (sim.routes as Record<string, { name: string }>)[slot]?.name;
    expect(sim.reroute(a!)).toBe(true);
    expect(name(a!)).toBe("Go");
    sim.reroute(a!);
    expect(name(a!)).toBe("In");
    sim.reroute(b!);
    expect(name(a!)).toBe(drawn[a!]!.name);
    expect(name(b!)).toBe("Go");
    sim.snap();
    expect(sim.reroute(b!)).toBe(false);
  });
  it("without it nothing changes a route", () => {
    const sim = down(undefined);
    expect(sim.reroute(sim.targets[0]!.role)).toBe(false);
  });
  it("Off Script: rolled out, his men leave their routes; in the pocket they don't", () => {
    for (const roll of [false, true]) {
      const sim = down("script");
      sim.snap();
      for (let i = 0; i < 150 && sim.phase === "live"; i++) {
        if (roll) sim.moveQb(1, -0.1);
        sim.step();
      }
      expect(!!sim.takeMemo["broke"]).toBe(roll);
    }
  });
});
