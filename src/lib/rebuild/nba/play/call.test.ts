import { describe, expect, it } from "vitest";
import { makeRng } from "@/lib/games/rng";
import { ParkGame } from "@/lib/park/game/game";
import { testSquad } from "@/lib/park/game/teams";
import { ParkThumb } from "@/lib/park/game/thumbs";
import { CALL, isPerfect } from "./call";
import type { HoopSim } from "./sim";

type Ev = HoopSim["events"][number];
/** Games in the Park: every basket and every jump shot a thumb let go. */
function games(kind: "average" | "good", n = 12) {
  const makes: Extract<Ev, { k: "make" }>[] = [];
  const jumpers: { rel: Extract<Ev, { k: "release" }>; then: string }[] = [];
  for (let seed = 1; seed <= n; seed++) {
    const g = new ParkGame({ seed: seed * 7, squad: testSquad(), seats: [seed % 3], foe: ["deep", "regulars", "sunday"][seed % 3]! });
    const t = new ParkThumb(g, makeRng(seed + 1), kind);
    let at = 0;
    for (let i = 0; i < 60000 && !g.over; i++) {
      t.press();
      g.step();
      for (; at < g.sim.events.length; at++) {
        const e = g.sim.events[at]!;
        if (e.k === "make") makes.push(e);
        if (e.k === "release" && e.kind === "jumper" && !e.auto) jumpers.push({ rel: e, then: "" });
        const last = jumpers.at(-1);
        if (last && !last.then && (e.k === "make" || e.k === "miss" || e.k === "block") && e.e === last.rel.e) last.then = e.k;
      }
    }
  }
  return { makes, jumpers };
}

describe("what a basket is called", () => {
  // (Twice the games since the check up top: a dozen gave about 40 dunks, right on the number below, so it was a coin flip.)
  const { makes, jumpers } = games("good", 24);
  it("every basket has one kind, and it fits what was shot", () => {
    for (const m of makes) {
      expect(m.call).toBeTruthy();
      expect(m.kind === "dunk").toBe(m.call === "dunk" || m.call === "over");
      expect(m.kind === "layup").toBe(m.call === "layup");
      expect(m.call === "over").toBe(m.under !== undefined);
    }
  });
  it("over somebody is rare: not every dunk with a man somewhere near", () => {
    const d = makes.filter((m) => m.kind === "dunk");
    const over = d.filter((m) => m.call === "over").length / d.length;
    // (New rules: fewer dunks in the same games, because a jump shot is worth more.)
    expect(d.length).toBeGreaterThan(40);
    expect(over).toBeGreaterThan(0.06);
    expect(over).toBeLessThan(0.3);
  });
  it("perfect is the very step (or one off, right after a perfect one), and in the Park it goes in unless somebody gets a hand on it", () => {
    expect([isPerfect("jumper", false, 0, 20), isPerfect("jumper", false, 1, 20), isPerfect("jumper", true, 0, 20), isPerfect("layup", false, 0, 3), isPerfect("jumper", false, 0, CALL.range + 1), isPerfect("jumper", false, -1, 20, true), isPerfect("jumper", false, 2, 20, true)]).toEqual([true, false, false, false, false, true, false]);
    const p = jumpers.filter((j) => j.rel.perfect);
    expect(p.length).toBeGreaterThan(0);
    for (const j of p) expect(["make", "block"]).toContain(j.then);
    expect(p.length / jumpers.length).toBeLessThan(0.45);
  });
});
