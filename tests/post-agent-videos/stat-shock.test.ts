import { describe, expect, it } from "vitest";

import * as mod from "../../src/lib/post-agent-videos/stat-shock";
import { built, contract } from "./check";
import { input } from "./fixture";

describe("stat-shock", () => {
  contract(mod);
  it("has exactly one hero bar and it is the biggest", () => {
    for (const s of [1, 2, 3, 4]) {
      const r = mod.build(input(s));
      if ("fail" in r) continue;
      const { shocks } = r.data as { shocks: Array<{ kind: string; bars: Array<{ value: number; hero?: boolean; name?: string }> }> };
      for (const { bars } of shocks) {
        expect(bars.filter((b) => b.hero)).toHaveLength(1);
        expect(bars.find((b) => b.hero)!.value).toBe(Math.max(...bars.map((b) => b.value)));
      }
      // Two different men.
      expect(new Set(r.facts.ids).size).toBe(r.facts.ids.length);
    }
  });
  it("counts everybody in a room, hurt now or not (Jan 2, 2027: a tight end \"beat\" a receiver room that was missing three men)", () => {
    for (let s = 1; s <= 30; s++) {
      const i = input(s), league = i.league ?? i.pool.players;
      // Half the receivers are hurt now: still in the league, no longer in the pool.
      const hurt = new Set(league.filter((p) => p.pos === "WR").filter((_, n) => n % 2).map((p) => p.id));
      const r = mod.build({ ...i, league, pool: { ...i.pool, players: i.pool.players.filter((p) => !hurt.has(p.id)) } });
      if ("fail" in r) continue;
      for (const f of [r.facts, r.facts["second"] as Record<string, unknown> | undefined]) {
        if (f?.["kind"] !== "te-vs-room") continue;
        const all = league.filter((p) => p.pos === "WR").flatMap((p) => (i.intel.usage?.[p.id] ?? []).filter((u) => (u.team ?? p.team) === f["team"] && u.w <= Number(r.facts["through"]))).reduce((a, u) => a + u.ppr, 0);
        expect(Number(f["wrRoomPoints"])).toBeCloseTo(all, 0);
      }
    }
  });
  it("puts the footnote's week in the facts for every kind (Dec 16: a late-vs-early episode printed Week 14 without it)", () => {
    for (let s = 1; s <= 40; s++) {
      const r = mod.build(input(s));
      if ("fail" in r) continue;
      const lw = (r.data as { footnote: string }).footnote.match(/Week (\d+)/)![1];
      expect(String(r.facts["through"]), `${r.facts["kind"]}`).toBe(lw);
    }
  });
});
