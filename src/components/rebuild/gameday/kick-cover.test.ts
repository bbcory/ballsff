import { describe, expect, it } from "vitest";
import { breaksDown, coverStep, covers, FASTEST, HANDS_ON, NEAR, RING, SNAP, type CoverKick, type CoverPlan } from "./kick-cover";
import { kickUnit } from "./kick-unit";

const DT = 1 / 60;
/** A whole kick: he waits under it, catches it, cuts to `cut` and runs back. */
function play(kind: "punt" | "ko", o: { far: number; runs: number; pace?: number | undefined; cut?: number; kick?: Partial<CoverKick>; fps?: number }) {
  const { fake } = kickUnit(kind, 40), men = (fake as unknown as { ents: { id: string; side: string; x: number; y: number }[] }).ents, back = men.find((m) => m.id === "R")!, dt = o.fps ? 1 / o.fps : DT;
  const plan: CoverPlan = { lane: Object.fromEntries(men.map((m) => [m.id, m.x])), cut: 0, last: [], his: {} }, kick: CoverKick = { kind, fair: false, touchback: false, td: false, ...o.kick }, end = { x: 22, y: o.far }, air = 2.4, told = new Set<string>();
  const seen = { atCatch: [] as number[], fastest: 0, early: [] as string[], low: [] as string[], men, plan, end: [] as number[] };
  for (let gone = -SNAP - 0.1; gone <= air + o.runs + 1e-6; gone += dt) {
    const late = Math.max(0, gone - air), was = men.map((m) => [m.x, m.y] as const);
    if (late <= 0) (back.x = end.x), (back.y = end.y);
    else if (!kick.fair && !kick.touchback) { if (late > 0.25) plan.cut = o.cut ?? 1; const u = Math.max(0, Math.min(1, (late - 0.25) / 0.5)); (back.x = end.x + plan.cut * 5 * u * u * (3 - 2 * u)), (back.y = end.y - Math.min(late, o.runs) * (o.pace ?? 7)); }
    coverStep(men, plan, kick, end, { gone, air, late, dt, runs: o.runs, pace: o.pace ?? 7 });
    men.forEach((m, i) => { const v = Math.hypot(m.x - was[i]![0], m.y - was[i]![1]) / dt; if (covers(m)) (seen.fastest = Math.max(seen.fastest, v)), v > 0 && gone < 0 && !seen.early.includes(m.id) && seen.early.push(m.id); });
    seen.low.push(...breaksDown(men, told, late > 0 && !kick.fair && !kick.touchback));
    if (!seen.atCatch.length && gone >= air - dt / 2) seen.atCatch = men.filter(covers).map((m) => Math.hypot(m.x - back.x, m.y - back.y)).sort((a, b) => a - b);
  }
  seen.end = men.filter(covers).map((m) => Math.hypot(m.x - back.x, m.y - back.y)).sort((a, b) => a - b);
  return seen;
}
describe("the men who run down under a kick", () => {
  it("on a punt the two outside men leave with the snap, nobody else, and are at him as he catches it", () => {
    for (const far of [32, 38, 41]) { const p = play("punt", { far, runs: 1.5 }); expect(p.early.sort()).toEqual(["KC0", "KC1"]); for (const d of p.atCatch.slice(0, 2)) expect(d).toBeLessThan(NEAR + 3.5); expect(p.atCatch[2]).toBeGreaterThan(NEAR + 3); }
  });
  it("on a kickoff nobody moves until it comes down", () => {
    const p = play("ko", { far: 60, runs: 2.6 });
    expect(p.early).toEqual([]);
    expect(p.atCatch[0]).toBeGreaterThan(30);
  });
  it("one of them has his hands on him just when the run back ends, at any pace of the phone, whichever way he cuts", () => {
    for (const [kind, far, runs, pace] of [["punt", 40, 1.2], ["punt", 40, 1.5], ["punt", 36, 2.4], ["ko", 60, 2.6], ["ko", 62, 2.6, 10.4], ["ko", 62, 3.3, 10.4], ["ko", 62, 4.5, 10.4], ["punt", 45, 2.6, 9]] as const) for (const cut of [1, -1]) for (const fps of [30, 60, 120]) {
      const p = play(kind, { far, runs, pace, cut, fps });
      expect(p.plan.last.length, `${kind} ${runs} ${pace}`).toBeGreaterThan(0);
      expect(p.end[0]).toBeLessThan(HANDS_ON + 0.35);
      expect(p.fastest).toBeLessThan(FASTEST + 0.01);
    }
  });
  it("stays off him on a fair catch, a touchback and a run all the way", () => {
    for (const kick of [{ fair: true }, { touchback: true }, { td: true }]) { const p = play("punt", { far: 38, runs: 1.5, kick }); expect(p.plan.last).toEqual([]); expect(p.end[0]).toBeGreaterThan("td" in kick ? 1.3 : 2); }
  });
  it("breaks down once each, near him, and only for one who runs", () => {
    const p = play("punt", { far: 38, runs: 2.4 });
    expect(p.low.length).toBeGreaterThan(1);
    expect(new Set(p.low).size).toBe(p.low.length);
    expect(play("punt", { far: 38, runs: 1.5, kick: { fair: true } }).low).toEqual([]);
    expect(RING).toBeGreaterThan(HANDS_ON);
  });
});
