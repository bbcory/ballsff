import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { RebuildPack } from "@/lib/rebuild/pack";
import { footAsk } from "../../../../../scripts/film/ask";
import { CareerSession } from "./session";

const pack = JSON.parse(readFileSync("public/rebuild-data/nfl.v7.json", "utf8")) as RebuildPack;
const at = (kick: { t: number }, after: object[]) => {
  const s = new CareerSession(footAsk(pack, "WR", 1, "full"), { kicks: true }) as unknown as { game: { plays: object[]; over: boolean }; from: number; reports: object[]; afterKick: unknown };
  const run = { q: 4, t: 200, o: 0, dn: 1, tg: 10, yl: 30, k: "run", y: 3, txt: "" };
  [s.game.over, s.from, s.reports] = [true, 1, [{}]];
  s.game.plays = [run, { ...run, ...kick, dn: 4, k: "fg", yl: 80, txt: "K. Bell 37-yard field goal is GOOD", s: [20, 17] }, ...after.map((x) => ({ ...run, ...x }))];
  return s.afterKick;
};
describe("after his last kick", () => {
  it("says what was left, and whether anybody scored again", () => {
    expect(at({ t: 64 }, [{ t: 50 }, { t: 9 }])).toEqual({ left: 64, more: false });
    expect(at({ t: 340 }, [{ t: 100, k: "pass", td: true, s: [20, 24] }])).toEqual({ left: 340, more: true });
    expect(at({ t: 3 }, [])).toBeNull();
  });
  it("the line-up for the field ahead has him in it and moves nothing in the game", () => {
    for (const pos of ["WR", "QB", "LB"]) {
      const [a, b] = [0, 1].map(() => new CareerSession(footAsk(pack, pos, 2, "full"), { kicks: true })) as [CareerSession, CareerSession];
      expect(a.lineUp().ents.some((e) => e.id === "me-1"), pos).toBe(true);
      expect(JSON.stringify(a.next()!.q)).toBe(JSON.stringify(b.next()!.q));
      expect(a.next()!.down.sim.o.play.id).toBe(b.next()!.down.sim.o.play.id);
    }
  });
});
