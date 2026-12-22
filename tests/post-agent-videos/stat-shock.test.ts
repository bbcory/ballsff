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
  it("puts the footnote's week in the facts for every kind (Dec 16: a late-vs-early episode printed Week 14 without it)", () => {
    for (let s = 1; s <= 40; s++) {
      const r = mod.build(input(s));
      if ("fail" in r) continue;
      const lw = (r.data as { footnote: string }).footnote.match(/Week (\d+)/)![1];
      expect(String(r.facts["through"]), `${r.facts["kind"]}`).toBe(lw);
    }
  });
});

describe("stat-shock team codes", () => {
  // Dec 21, 2026: "Tyler Higbee outscored his own team's entire WR room" went out on TikTok. His 85.2 season points
  // were set against 26.9 from four Rams WRs: only Week 15, whose fresh usage rows said "LAR" while Weeks 1-14 said
  // "LA". The real Rams WR room had several hundred points (Konata Mumpfield alone had 88.1).
  const ramsSplit = (seed: number) => {
    const inp = input(seed);
    for (const p of inp.pool.players) if (p.team === "LA") p.team = "LAR";
    for (const p of inp.pool.players) {
      if (p.team !== "LAR") continue;
      const rows = inp.intel.usage?.[p.id] ?? [];
      const last = Math.max(...rows.map((w) => w.w));
      for (const w of rows) w.team = w.w === last ? "LAR" : "LA";
    }
    return inp;
  };
  it("counts a team's whole WR room whatever code each week's rows use (LA and LAR are the Rams)", () => {
    for (let s = 1; s <= 80; s++) {
      const inp = ramsSplit(s);
      const r = mod.build(inp);
      if ("fail" in r || r.facts["kind"] !== "te-vs-room") continue;
      const te = inp.pool.players.find((p) => p.id === (r.facts["ids"] as string[])[0])!;
      if (te.team !== "LAR") continue;
      const through = Number(r.facts["through"]);
      const room = inp.pool.players.filter((p) => p.team === "LAR" && p.pos === "WR")
        .reduce((s2, p) => s2 + (inp.intel.usage?.[p.id] ?? []).filter((w) => w.w <= through).reduce((a, w) => a + w.ppr, 0), 0);
      expect(Number(r.facts["wrRoomPoints"]), `seed ${s}`).toBeCloseTo(room, 0);
    }
  });
  it("never compares a Rams player with the Rams' own room", () => {
    for (let s = 1; s <= 80; s++) {
      const r = mod.build(ramsSplit(s));
      if ("fail" in r || r.facts["kind"] !== "player-vs-room" || r.facts["team"] !== "LAR") continue;
      for (const room of r.facts["rooms"] as Array<{ team: string }>) expect(room.team, `seed ${s}`).not.toBe("Rams");
    }
  });
});
