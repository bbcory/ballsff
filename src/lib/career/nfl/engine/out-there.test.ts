import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { makeRng } from "@/lib/games/rng";
import { footAsk } from "../../../../../scripts/film/ask";
import { autoStep } from "./auto";
import { CareerSession } from "./session";

it("the end is only seen by somebody who was out there, the last field has him in it, and looking changes nothing in the books", { timeout: 120_000 }, () => {
  const pack = JSON.parse(readFileSync("public/rebuild-data/nfl.v7.json", "utf8"));
  const seen = { now: 0, later: 0, not: 0 };
  for (const pos of ["QB", "WR", "LB", "CB"])
    for (let seed = 1; seed <= 6; seed++) {
      const g = new CareerSession(footAsk(pack, pos, seed), { rotate: true }), rng = makeRng(seed + 1);
      g.arcade = [0, 0];
      expect(g.outThere).toBe(null);
      for (let b = g.next(); b; b = g.next()) {
        const d = b.down;
        for (let i = 0; i < 2400 && !d.sim.result; i++) {
          if (d.sim.phase === "pre") d.sim.snap();
          else autoStep(d, 0.7, rng);
          d.step();
        }
        g.done(d.report());
      }
      const how = g.outThere, was = JSON.stringify(g.result());
      seen[how ?? "not"]++;
      if (how !== "later") continue;
      const s = g.lastDown()!;
      expect(s.byId.has(g.me.id)).toBe(true);
      expect([s.phase, !!s.result, s.ents.length]).toEqual(["done", true, 22]);
      expect(JSON.stringify(g.result())).toBe(was);
    }
  expect(seen.later).toBeGreaterThan(3);
  expect(seen.not).toBeGreaterThan(3);
});
