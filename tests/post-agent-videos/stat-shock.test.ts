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
      const bars = (r.data as { bars: Array<{ value: number; hero?: boolean }> }).bars;
      expect(bars.filter((b) => b.hero)).toHaveLength(1);
      expect(bars.find((b) => b.hero)!.value).toBe(Math.max(...bars.map((b) => b.value)));
    }
  });
  it("counts a team's whole WR room whichever code the rows use (Dec 21, 2026: the Lab pool says LAR, the usage rows say LA; 'Higbee outscored the Rams' entire WR room' compared his 85.2 with 26.9 when the room had over 400)", () => {
    const base = input(1);
    const la = base.pool.players.filter((p) => p.team === "LA");
    for (const p of la) p.team = "LAR";
    const te = la.find((p) => p.pos === "TE")!;
    const wrs = la.filter((p) => p.pos === "WR");
    // The usage rows of the three smallest receivers came in under the pool's code; the rest say LA.
    const total = (id: string) => base.intel.usage![id]!.filter((w) => w.w <= 14).reduce((s, w) => s + w.ppr, 0);
    const small = [...wrs].sort((a, b) => total(a.id) - total(b.id)).slice(0, 3);
    for (const p of small) for (const w of base.intel.usage![p.id]!) w.team = "LAR";
    const fullRoom = Math.round(wrs.reduce((s, p) => s + total(p.id), 0) * 10) / 10;
    const smallRoom = small.reduce((s, p) => s + total(p.id), 0);
    // He beats the three small receivers but not the whole room.
    for (const w of base.intel.usage![te.id]!) w.ppr = Math.round(((smallRoom * 1.5) / 14) * 10) / 10;
    expect(total(te.id)).toBeLessThan(fullRoom);
    const recent = base.pool.players.filter((p) => p.id !== te.id).map((p) => p.id);
    for (let s = 1; s <= 60; s++) {
      const r = mod.build({ ...base, seed: s, recent: new Set(recent) });
      if ("fail" in r || r.facts["kind"] !== "te-vs-room") continue;
      expect(r.facts["wrRoomPoints"]).toBe(fullRoom);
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
