import { describe, expect, it } from "vitest";
import { workBudget, backfieldSafetyNet, backfieldPlan, leadsGone, vacatedHandoff, ROOM_KEEP, REAL_WORK_CARRIES, type UnitMember } from "@/lib/projection-context";
import { dropFlags, newFlags, roomFlags, seenFrom, type WatchPlayer } from "@/lib/projection-guard";

const m = (id: string, carries: number, lost = 0, activeRecently = true, idle = false): UnitMember => ({ playerId: id, carries, targets: 0, lost, activeRecently, position: "RB", idle });
const sum = (map: Map<string, number>) => [...map.values()].reduce((n, v) => n + v, 0);

describe("backfield safety net", () => {
  // Miami, Dec 13, 2026, straight off Jaylen Wright's card.
  const miami = [m("gordon", 11, 1), m("wright", 6), m("allen", 5), m("washington", 3)];
  it("catches the exact failure: every step upstream did nothing, and the room still adds up", () => {
    const untouched = new Map([["wright", 6], ["allen", 5], ["washington", 3]]);
    const net = backfieldSafetyNet(miami, untouched, 0.62)!;
    expect(net.get("wright")!).toBeGreaterThanOrEqual(11);
    const after = new Map([...untouched, ...net]);
    expect(sum(after)).toBeGreaterThanOrEqual(25 * ROOM_KEEP - 0.2);
  });
  it("stays out of the way when the steps above did their job", () => {
    expect(backfieldSafetyNet(miami, new Map([["wright", 13.2], ["allen", 5.8], ["washington", 3.5]]), 0.62)).toBeNull();
  });
  it("does nothing when nobody with real work is newly out", () => {
    expect(backfieldSafetyNet([m("a", 15), m("b", 5)], new Map([["a", 9], ["b", 3]]), 0.62)).toBeNull();
    expect(backfieldSafetyNet([m("old", 16, 1, false), m("a", 12), m("b", 4)], new Map([["a", 8], ["b", 2]]), 0.62)).toBeNull();
    expect(backfieldSafetyNet([m("scrub", 2, 1), m("a", 15)], new Map([["a", 10]]), 0.62)).toBeNull();
  });
  it("never lowers anyone and never hands out more than a full workload", () => {
    const net = backfieldSafetyNet([m("lead", 24, 1), m("b", 2)], new Map([["b", 2]]), 0.8)!;
    expect(net.get("b")!).toBeLessThanOrEqual(20);
    expect(net.get("b")!).toBeGreaterThan(2);
  });
  it("holds for any backfield: with a real-work back newly out, the playing backs keep the room's work", () => {
    // 400 made-up rooms, worst case for each (no upstream step fired). Seeded so a failure repeats.
    let seed = 7;
    const rand = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let i = 0; i < 400; i += 1) {
      const size = 2 + Math.floor(rand() * 4);
      const unit = Array.from({ length: size }, (_, k) => m(`p${k}`, Math.round((1 + rand() * 17) * 10) / 10));
      const outIdx = Math.floor(rand() * size);
      unit[outIdx] = { ...unit[outIdx]!, lost: 1, carries: Math.max(REAL_WORK_CARRIES, unit[outIdx]!.carries) };
      if (size > 3 && rand() < 0.3) unit[size - 1] = { ...unit[size - 1]!, activeRecently: false, idle: true, carries: 0 };
      const playing = unit.filter((u) => u.lost < 0.5 && !u.idle);
      if (!playing.length) continue;
      const projected = new Map(playing.map((u) => [u.playerId, u.carries]));
      const share = 0.4 + rand() * 0.4;
      const net = backfieldSafetyNet(unit, projected, share);
      const after = new Map([...projected, ...(net ?? new Map())]);
      const usual = unit.filter((u) => !u.idle).reduce((n, u) => n + u.carries, 0);
      const cap = playing.length * 20;
      expect(sum(after)).toBeGreaterThanOrEqual(Math.min(cap, usual * ROOM_KEEP) - 0.3);
      for (const [id, v] of after) expect(v).toBeGreaterThanOrEqual((projected.get(id) ?? 0) - 1e-9);
      // And the watchdog agrees the room is whole.
      const room = { team: "T", backs: unit.map((u) => ({ name: u.playerId, usual: u.carries, lost: u.lost, activeRecently: u.activeRecently, idle: Boolean(u.idle), projected: after.get(u.playerId) ?? 0 })) };
      if (sum(after) < cap - 0.5) expect(roomFlags([room]).filter((f) => f.kind === "work-lost")).toEqual([]);
    }
  });
  it("the busiest back out is always seen by the rules above it too", () => {
    expect([...leadsGone(miami)]).toEqual(["gordon"]);
    expect(backfieldPlan(miami, [], [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12])!.successorId).toBe("wright");
    expect(vacatedHandoff(miami, [], [11, 12, 13]).get("wright")!.carries).toBeGreaterThan(3);
  });
});

describe("projection watchdog", () => {
  const back = (name: string, usual: number, projected: number, lost = 0, activeRecently = true, idle = false) => ({ name, usual, projected, lost, activeRecently, idle });
  it("flags a room whose out back's work went to nobody (the Wright build)", () => {
    const flags = roomFlags([{ team: "MIA", backs: [back("Ollie Gordon II", 11, 0, 1), back("Jaylen Wright", 6, 6), back("Kaytron Allen", 5, 5), back("Carlos Washington Jr.", 3, 3)] }]);
    expect(flags).toHaveLength(1);
    expect(flags[0]!.kind).toBe("work-lost");
    expect(flags[0]!.text).toContain("14 of the room's usual 25");
  });
  it("is quiet for the fixed build and for an ordinary healthy room", () => {
    expect(roomFlags([{ team: "MIA", backs: [back("Gordon", 11, 0, 1), back("Wright", 6, 13.2), back("Allen", 5, 5.8), back("Washington", 3, 3.5)] }])).toEqual([]);
    expect(roomFlags([{ team: "DET", backs: [back("A", 14, 13.5), back("B", 11, 10.8)] }])).toEqual([]);
  });
  it("sizes the room from what backs have really been getting, so a bump the outside feed already made is not asked for twice", () => {
    // The feed already has Wright at 14 carries this week. His line says 14, his recent games say 5.
    const unit = [m("gordon", 11, 1), { ...m("wright", 14), recent: 5 }, { ...m("allen", 6), recent: 5 }, { ...m("washington", 3), recent: 3 }];
    expect(backfieldSafetyNet(unit, new Map([["wright", 14], ["allen", 6], ["washington", 3]]), 0.62)).toBeNull();
  });
  it("flags a passing game whose missing targets went nowhere, and is quiet when they were handed on", () => {
    const pc = (name: string, usual: number, projected: number, lost = 0) => back(name, usual, projected, lost);
    const lost = roomFlags([{ team: "CIN", kind: "targets", backs: [pc("WR1", 10, 0, 1), pc("WR2", 7, 7), pc("TE", 5, 5), pc("RB", 3, 3)] }]);
    expect(lost.map((f) => f.kind)).toEqual(["targets-lost"]);
    expect(roomFlags([{ team: "CIN", kind: "targets", backs: [pc("WR1", 10, 0, 1), pc("WR2", 7, 10.5), pc("TE", 5, 7), pc("RB", 3, 4)] }])).toEqual([]);
    expect(roomFlags([{ team: "CIN", kind: "targets", backs: [pc("WR5", 2, 0, 1), pc("WR2", 7, 5), pc("TE", 5, 4)] }])).toEqual([]);
  });
  it("flags a busy room with no back projected for a starter's load", () => {
    const flags = roomFlags([{ team: "XYZ", backs: [back("A", 12, 5), back("B", 8, 6)] }]);
    expect(flags.map((f) => f.kind)).toEqual(["no-lead"]);
  });
  const p = (id: string, points: number, anchor: number | null, tag = ""): WatchPlayer => ({ id, name: id, position: "RB", team: "MIA", points, anchor, tag });
  it("flags a hard fall only when his tag and the outside number did not move", () => {
    const before = seenFrom([p("wright", 10.6, 3.2), p("hurt", 14, 13), p("feed", 12, 12), p("small", 4.5, 4), p("steady", 9, 9)]);
    const flags = dropFlags([p("wright", 4.7, 3.2), p("hurt", 0, 13, "Out"), p("feed", 6, 5.5), p("small", 1, 4), p("steady", 8.4, 9)], before);
    expect(flags.map((f) => f.key)).toEqual(["drop:wright:5"]);
    expect(flags[0]!.text).toContain("10.6 to 4.7");
  });
  it("pushes a flag once, then again only after the quiet time", () => {
    const flag = { kind: "drop" as const, key: "drop:wright:5", text: "x" };
    const t0 = Date.parse("2026-12-13T09:00:00Z");
    const first = newFlags([flag], {}, t0);
    expect(first.fresh).toHaveLength(1);
    expect(newFlags([flag], first.alerted, t0 + 3600_000).fresh).toHaveLength(0);
    expect(newFlags([flag], first.alerted, t0 + 13 * 3600_000).fresh).toHaveLength(1);
  });
});

describe("the room can't be handed more work than it has (Lions, Dec 13, 2026)", () => {
  // Gibbs out. The outside feed already moved his work: Vaki's line is 13 carries (he had been
  // getting 5), Pacheco, just off IR, has a 12-carry line and no recent games, Saylors 2.
  const lions = [m("gibbs", 20, 1), { ...m("vaki", 13), recent: 5 }, { ...m("pacheco", 12), recent: 0 }, { ...m("saylors", 2), recent: 2 }];
  it("leaves only a little to add when this week's lines already hold the missing back's carries", () => {
    // Room: 20 + 5 + 0 + 2 = 27 carries. With 10% slack 29.7; the lines already hold 27.
    expect(workBudget(lions, "carries")).toBeCloseTo(2.7, 1);
  });
  it("still sees Gibbs as the lead (74% of the real room, not 42% of the inflated lines) and sizes the plan from the real room", () => {
    expect([...leadsGone(lions)]).toEqual(["gibbs"]);
    const plan = backfieldPlan(lions, [], [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13])!;
    expect(plan.successorId).toBe("vaki");
    expect(plan.carries.get("vaki")!).toBeLessThan(16); // was 20 (capped) off a 47-carry room
    expect(plan.carries.get("vaki")!).toBeGreaterThanOrEqual(13);
  });
  it("leaves the whole job to add when the feed has NOT moved it (Dolphins: Wright still on his backup line)", () => {
    const dolphins = [m("gordon", 11, 1), { ...m("wright", 6), recent: 5 }, { ...m("allen", 5), recent: 5 }, { ...m("washington", 3), recent: 3 }];
    expect(workBudget(dolphins, "carries")).toBeGreaterThan(9);
    expect([...leadsGone(dolphins)]).toEqual(["gordon"]);
  });
  it("is zero, never negative, when the lines are already over the room", () => {
    expect(workBudget([m("lead", 18, 1), { ...m("b", 30), recent: 4 }], "carries")).toBe(0);
  });
  it("without recent-usage data it falls back to the lines (first weeks of a season)", () => {
    expect(workBudget([m("lead", 15, 1), m("b", 6)], "carries")).toBeCloseTo((15 + 6) * 1.1 - 6, 5);
  });
});
