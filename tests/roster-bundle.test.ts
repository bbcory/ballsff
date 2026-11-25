import { describe, expect, it } from "vitest";
import { actionOf, irEligibleStatus, planBundle, setAction, type BundlePlayer, type BundleRules } from "../src/lib/roster-bundle";

// 9 starters + 6 bench + 1 IR = 16 roster limit.
const rules: BundleRules = { limit: 16, irSlots: 1, taxi: { enabled: true, size: 4, maxYears: 1, closedReason: null } };

function p(id: string, spot: BundlePlayer["spot"], extra: Partial<BundlePlayer> = {}): BundlePlayer {
  return { id, name: `Player ${id}`, spot, irEligible: false, yearsExp: 5, locked: false, ...extra };
}

/** Full lineup + full bench, IR empty, one rookie on taxi (Cory's case). */
function corysRoster(): BundlePlayer[] {
  const out: BundlePlayer[] = [];
  for (let i = 0; i < 9; i++) out.push(p(`s${i}`, "start"));
  for (let i = 0; i < 6; i++) out.push(p(`b${i}`, "bench"));
  out[9] = p("starks", "bench", { name: "Malaki Starks", irEligible: true });
  out.push(p("milroe", "taxi", { name: "Jalen Milroe", yearsExp: 0 }));
  return out;
}

describe("planBundle", () => {
  it("drop the taxi rookie, IR the injured bench player, add a waiver player to the bench", () => {
    const plan = planBundle(corysRoster(), rules, {
      add: { playerId: "new", name: "New Guy", to: "roster", yearsExp: 3 },
      drop: ["milroe"],
      toIr: ["starks"],
      toTaxi: [],
    });
    expect(plan.ok).toBe(true);
    if (!plan.ok) return;
    expect(plan.after).toEqual({ active: 16, benchAndStarters: 15, ir: 1, taxi: 0 });
    expect(plan.simple).toBe(false);
    expect(plan.steps).toEqual(["Add New Guy", "Starks to IR", "Drop Milroe"]);
  });

  it("adds a rookie straight to taxi while dropping the old taxi player", () => {
    const plan = planBundle(corysRoster(), rules, { add: { playerId: "rook", name: "Rook Ie", to: "taxi", yearsExp: 0 }, drop: ["milroe"], toIr: [], toTaxi: [] });
    expect(plan.ok).toBe(true);
    if (plan.ok) expect(plan.after.taxi).toBe(1);
  });

  it("without the IR move there is no bench seat for the new player", () => {
    const plan = planBundle(corysRoster(), rules, { add: { playerId: "new", name: "New Guy", to: "roster", yearsExp: 3 }, drop: ["milroe"], toIr: [], toTaxi: [] });
    expect(plan.ok).toBe(false);
    if (!plan.ok) expect(plan.error).toMatch(/bench spot/);
  });

  it("refuses IR for a healthy player and for a player whose game started", () => {
    const roster = corysRoster();
    expect(planBundle(roster, rules, { drop: [], toIr: ["b1"], toTaxi: [] }).ok).toBe(false);
    roster[9] = { ...roster[9]!, locked: true };
    const plan = planBundle(roster, rules, { drop: [], toIr: ["starks"], toTaxi: [] });
    expect(plan.ok).toBe(false);
    if (!plan.ok) expect(plan.error).toMatch(/game has started/);
  });

  it("refuses a second IR player when there is one IR spot, unless the IR player leaves", () => {
    const roster = corysRoster();
    roster[10] = p("hurt", "ir", { irEligible: true });
    expect(planBundle(roster, rules, { drop: [], toIr: ["starks"], toTaxi: [] }).ok).toBe(false);
    expect(planBundle(roster, rules, { drop: ["hurt"], toIr: ["starks"], toTaxi: [] }).ok).toBe(true);
  });

  it("taxi rules: too experienced, full squad, closed", () => {
    const vet = planBundle(corysRoster(), rules, { add: { playerId: "v", name: "Vet Eran", to: "taxi", yearsExp: 6 }, drop: [], toIr: [], toTaxi: [] });
    expect(vet.ok).toBe(false);
    const small = { ...rules, taxi: { ...rules.taxi, size: 1 } };
    expect(planBundle(corysRoster(), small, { add: { playerId: "r", name: "R R", to: "taxi", yearsExp: 0 }, drop: [], toIr: [], toTaxi: [] }).ok).toBe(false);
    const closed = { ...rules, taxi: { ...rules.taxi, closedReason: "Taxi squads are locked during the season." } };
    const c = planBundle(corysRoster(), closed, { add: { playerId: "r", name: "R R", to: "taxi", yearsExp: 0 }, drop: ["milroe"], toIr: [], toTaxi: [] });
    expect(c.ok).toBe(false);
    if (!c.ok) expect(c.error).toMatch(/locked/);
  });

  it("a plain add + one drop is marked simple", () => {
    const plan = planBundle(corysRoster(), rules, { add: { playerId: "n", name: "N N", to: "roster", yearsExp: 2 }, drop: ["b1"], toIr: [], toTaxi: [] });
    expect(plan.ok && plan.simple).toBe(true);
  });

  it("rejects one player with two moves and players not on the roster", () => {
    expect(planBundle(corysRoster(), rules, { drop: ["b1"], toIr: ["b1"], toTaxi: [] }).ok).toBe(false);
    expect(planBundle(corysRoster(), rules, { drop: ["ghost"], toIr: [], toTaxi: [] }).ok).toBe(false);
    expect(planBundle(corysRoster(), rules, { drop: [], toIr: [], toTaxi: [] }).ok).toBe(false);
  });

  it("an older roster already over the limit isn't blocked by moves that don't make it worse", () => {
    const roster = [...corysRoster(), p("extra", "bench")];
    expect(planBundle(roster, rules, { drop: ["milroe"], toIr: [], toTaxi: [] }).ok).toBe(true);
  });
});

describe("helpers", () => {
  it("setAction toggles and replaces", () => {
    let m = { add: null, drop: [] as string[], toIr: [] as string[], toTaxi: [] as string[] };
    m = setAction(m, "a", "drop");
    expect(actionOf(m, "a")).toBe("drop");
    m = setAction(m, "a", "ir");
    expect(m.drop).toEqual([]);
    expect(actionOf(m, "a")).toBe("ir");
    m = setAction(m, "a", "ir");
    expect(actionOf(m, "a")).toBe("keep");
  });
  it("IR statuses match the lineup screen", () => {
    expect(irEligibleStatus("O")).toBe(true);
    expect(irEligibleStatus("IR")).toBe(true);
    expect(irEligibleStatus("Questionable")).toBe(false);
    expect(irEligibleStatus(null)).toBe(false);
  });
});
