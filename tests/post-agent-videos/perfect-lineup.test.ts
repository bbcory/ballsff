import { describe, expect, it } from "vitest";

import * as mod from "../../src/lib/post-agent-videos/perfect-lineup";
import { built, contract } from "./check";
import { input } from "./fixture";

describe("perfect-lineup", () => {
  contract(mod);
  it("the beater outscores the worst lineup and best beats worst", () => {
    const d = built(mod, 1).data as { best: { total: number }; worst: { total: number }; beater: { total: number } };
    expect(d.beater.total).toBeGreaterThan(d.worst.total);
    expect(d.best.total).toBeGreaterThan(d.worst.total);
  });
  it("says what the one man did that week, from his recorded line", () => {
    const i = input(1), first = mod.build(i) as { data: { week: number; beater: { players: Array<{ name: string; pos: string; stats?: string[] }> } } };
    const { week, beater } = first.data;
    const who = [...(i.league ?? []), ...i.pool.players].find((p) => p.name === beater.players[0]!.name)!;
    // Put up alone, with a big enough day, whoever it was in the fixture.
    const row = i.intel.usage![who.id]!.find((u) => u.w === week)!;
    Object.assign(row, { ppr: 400, rec: 7, recYd: 171, rushYd: 0, tds: 3 });
    const p = (mod.build(i) as typeof first).data.beater.players;
    expect(p).toHaveLength(1);
    const want = who.pos === "QB" ? undefined : who.pos === "RB" ? ["171 yards", "7 catches, 3 TDs"] : ["7 catches", "171 yards, 3 TDs"];
    expect(p[0]!.stats).toEqual(want);
  });
});
