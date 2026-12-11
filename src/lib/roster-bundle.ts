/**
 * Bundled roster moves (football): add a player and make room in one go —
 * drop players, put injured players on IR, stash young players on the taxi
 * squad, and send the new player to the roster or straight to the taxi squad.
 *
 * Only the roster as it ends up is judged, never the steps in between, so a
 * move that would be illegal on its own (adding before the IR move frees a
 * bench seat) is fine inside a bundle. The phone and the server run this same
 * check; the server re-runs it with fresh data before anything is written.
 */

import { irEligible } from "./ir-rules";

export type BundleSpot = "start" | "bench" | "ir" | "taxi";

export interface BundlePlayer {
  id: string;
  name: string;
  spot: BundleSpot;
  /** Listed Out / IR / PUP / suspended — the statuses the lineup screen lets onto IR. */
  irEligible: boolean;
  yearsExp: number | null;
  /** His game has kicked off this week: he can't change spots (drops are still allowed). */
  locked: boolean;
}

export interface BundleRules {
  /** Every roster slot added up, IR included (the app's roster limit). */
  limit: number;
  irSlots: number;
  taxi: {
    enabled: boolean;
    size: number;
    maxYears: number;
    /** Why new stashes aren't allowed right now (season lock, deadline), or null. */
    closedReason: string | null;
  };
  /** The league's IR rule in words (ir-rules.ts irRuleWords), for the error message. */
  irWords?: string | undefined;
}

export interface BundleMoves {
  add?: { playerId: string; name: string; to: "roster" | "taxi"; yearsExp: number | null } | null;
  drop: string[];
  toIr: string[];
  toTaxi: string[];
}

export interface BundleCounts {
  active: number;
  benchAndStarters: number;
  ir: number;
  taxi: number;
}

export type BundlePlan =
  | { ok: true; before: BundleCounts; after: BundleCounts; steps: string[]; simple: boolean }
  | { ok: false; error: string; before: BundleCounts; after: BundleCounts };

/** The same IR rule the lineup screen uses: the league's choice, read through ir-rules.ts (default Out or worse). */
export const irEligibleStatus = (status: string | null | undefined, rule?: unknown) => irEligible(status, rule);

/** Mirrors setTaxi: years_exp up to the league's max (unknown = not eligible). */
export const taxiEligibleYears = (yearsExp: number | null | undefined, maxYears: number) => (yearsExp ?? 99) <= maxYears;

function counts(roster: { spot: BundleSpot }[]): BundleCounts {
  const ir = roster.filter((p) => p.spot === "ir").length;
  const taxi = roster.filter((p) => p.spot === "taxi").length;
  const active = roster.length - taxi;
  return { active, benchAndStarters: active - ir, ir, taxi };
}

const last = (name: string) => name.split(" ").slice(-1)[0] ?? name;

export function emptyMoves(): BundleMoves {
  return { add: null, drop: [], toIr: [], toTaxi: [] };
}

export function moveCount(m: BundleMoves) {
  return (m.add ? 1 : 0) + m.drop.length + m.toIr.length + m.toTaxi.length;
}

/** What one player is set to do in this bundle. */
export function actionOf(m: BundleMoves, id: string): "keep" | "drop" | "ir" | "taxi" {
  if (m.drop.includes(id)) return "drop";
  if (m.toIr.includes(id)) return "ir";
  if (m.toTaxi.includes(id)) return "taxi";
  return "keep";
}

/** Set one player's action (tapping the chosen action again sets him back to keep). */
export function setAction(m: BundleMoves, id: string, action: "keep" | "drop" | "ir" | "taxi"): BundleMoves {
  const next = action === actionOf(m, id) ? "keep" : action;
  const without = { ...m, drop: m.drop.filter((x) => x !== id), toIr: m.toIr.filter((x) => x !== id), toTaxi: m.toTaxi.filter((x) => x !== id) };
  if (next === "drop") without.drop = [...without.drop, id];
  if (next === "ir") without.toIr = [...without.toIr, id];
  if (next === "taxi") without.toTaxi = [...without.toTaxi, id];
  return without;
}

export function planBundle(roster: BundlePlayer[], rules: BundleRules, moves: BundleMoves): BundlePlan {
  const before = counts(roster);
  const byId = new Map(roster.map((p) => [p.id, p]));
  const fail = (error: string, after: BundleCounts = before): BundlePlan => ({ ok: false, error, before, after });

  if (moveCount(moves) === 0) return fail("Pick at least one move.");
  const touched = [...moves.drop, ...moves.toIr, ...moves.toTaxi];
  if (new Set(touched).size !== touched.length) return fail("A player can only have one move.");
  for (const id of touched) if (!byId.has(id)) return fail("One of those players isn't on your roster anymore.");
  if (moves.add && byId.has(moves.add.playerId)) return fail("He's already on your roster.");

  const steps: string[] = [];
  const taxiOpen = rules.taxi.enabled && !rules.taxi.closedReason;

  for (const id of moves.toIr) {
    const p = byId.get(id)!;
    if (p.spot === "ir") return fail(`${p.name} is already on IR.`);
    if (p.spot === "taxi") return fail(`${p.name} is on your taxi squad — promote him before moving him to IR.`);
    if (!p.irEligible) return fail(`${p.name} isn't eligible for IR (he has to be listed ${rules.irWords ?? "Out, IR, PUP or suspended"}).`);
    if (p.locked) return fail(`${p.name}'s game has started — he can't move until next week.`);
    if (rules.irSlots <= 0) return fail("This league has no IR spots.");
  }
  for (const id of moves.toTaxi) {
    const p = byId.get(id)!;
    if (p.spot === "taxi") return fail(`${p.name} is already on your taxi squad.`);
    if (!rules.taxi.enabled) return fail("Taxi squads are off in this league.");
    if (rules.taxi.closedReason) return fail(rules.taxi.closedReason);
    if (!taxiEligibleYears(p.yearsExp, rules.taxi.maxYears)) return fail(`${p.name} is too experienced for the taxi squad.`);
    if (p.locked && p.spot === "start") return fail(`${p.name} already played in your lineup this week — stash him after the week ends.`);
  }
  if (moves.add?.to === "taxi") {
    if (!taxiOpen) return fail(rules.taxi.closedReason ?? "Taxi squads are off in this league.");
    if (!taxiEligibleYears(moves.add.yearsExp, rules.taxi.maxYears)) return fail(`${moves.add.name} is too experienced for the taxi squad.`);
  }

  // The roster as it ends up.
  const final: { spot: BundleSpot }[] = [];
  for (const p of roster) {
    if (moves.drop.includes(p.id)) continue;
    if (moves.toIr.includes(p.id)) final.push({ spot: "ir" });
    else if (moves.toTaxi.includes(p.id)) final.push({ spot: "taxi" });
    else final.push({ spot: p.spot });
  }
  if (moves.add) final.push({ spot: moves.add.to === "taxi" ? "taxi" : "bench" });
  const after = counts(final);

  // Judge the end state. A count that was already over (an older roster) only fails if the bundle makes it worse.
  const benchCap = Math.max(0, rules.limit - rules.irSlots);
  if (after.ir > rules.irSlots) return fail(`Not enough IR spots — you'd have ${after.ir} players on IR and the league allows ${rules.irSlots}.`, after);
  if (after.taxi > rules.taxi.size && after.taxi > before.taxi) return fail(`Your taxi squad would have ${after.taxi} players — the limit is ${rules.taxi.size}.`, after);
  if (after.active > rules.limit && after.active > before.active) return fail(`You'd have ${after.active} players and the roster limit is ${rules.limit}. Drop one more or use IR / taxi.`, after);
  if (after.benchAndStarters > benchCap && after.benchAndStarters > before.benchAndStarters) {
    return fail(`No open bench spot — you'd have ${after.benchAndStarters} players for ${benchCap} lineup and bench spots. Drop someone or move an injured player to IR.`, after);
  }

  if (moves.add) steps.push(`Add ${moves.add.name}${moves.add.to === "taxi" ? " to taxi" : ""}`);
  for (const id of moves.toIr) steps.push(`${last(byId.get(id)!.name)} to IR`);
  for (const id of moves.toTaxi) steps.push(`${last(byId.get(id)!.name)} to taxi`);
  for (const id of moves.drop) steps.push(`Drop ${last(byId.get(id)!.name)}`);

  // A plain add/drop goes through the long-standing add/drop path.
  const simple = moves.toIr.length === 0 && moves.toTaxi.length === 0 && moves.drop.length <= 1 && (!moves.add || moves.add.to === "roster");
  return { ok: true, before, after, steps, simple };
}
