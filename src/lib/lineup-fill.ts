/**
 * Sport-agnostic lineup helpers.
 *
 * fillEmptyStarters: only fills EMPTY starting spots with the highest-projected
 * benched player who fits — never swaps anyone out. Fixed positions fill before
 * flex-type spots, so flex gets the best leftover.
 *
 * bestLineup: the full "best lineup" button — re-seats every movable player by
 * projection, leaving locked players exactly where they are.
 */
export interface FillSlot {
  id: string;
  slot: string;
  playerId: string | null;
}

export interface FillPlayer {
  id: string;
  projected: number;
  /** Can start right now (game not started, not on bye, not out). */
  available: boolean;
  /** Already playing / done — may not be moved. */
  locked: boolean;
}

const isStarter = (s: string) => s !== "BN" && s !== "IR";

function slotOrder(slots: FillSlot[], eligibleCount: (slot: string) => number) {
  // Most restrictive spots first (QB, K, DEF, C…), flex/util last.
  return slots
    .filter((s) => isStarter(s.slot))
    .sort((a, b) => eligibleCount(a.slot) - eligibleCount(b.slot));
}

export function fillEmptyStarters(
  slots: FillSlot[],
  players: Map<string, FillPlayer>,
  accepts: (slot: string, playerId: string) => boolean,
  eligibleCount: (slot: string) => number,
): FillSlot[] {
  const out = slots.map((s) => ({ ...s }));
  const byId = new Map(out.map((s) => [s.id, s]));
  const starting = new Set(out.filter((s) => isStarter(s.slot) && s.playerId).map((s) => s.playerId!));
  for (const target of slotOrder(out, eligibleCount)) {
    const t = byId.get(target.id)!;
    if (t.playerId) continue;
    const candidates = out
      .filter((s) => (s.slot === "BN") && s.playerId && !starting.has(s.playerId))
      .map((s) => ({ s, p: players.get(s.playerId!) }))
      .filter((x) => x.p && x.p.available && !x.p.locked && accepts(t.slot, x.p.id))
      .sort((a, b) => b.p!.projected - a.p!.projected);
    const best = candidates[0];
    if (!best) continue;
    t.playerId = best.p!.id;
    best.s.playerId = null;
    starting.add(best.p!.id);
  }
  return out;
}

/**
 * Best ball: start whoever scores (or, before their game, is projected to
 * score) the most. Nothing is locked; IR stays put. `value` is points once a
 * player's game has started and the projection before it.
 */
export function bestBallLineup(
  slots: FillSlot[],
  value: Map<string, number>,
  accepts: (slot: string, playerId: string) => boolean,
  eligibleCount: (slot: string) => number,
): FillSlot[] {
  const players = new Map([...value].map(([id, v]) => [id, { id, projected: v, available: true, locked: false }]));
  return bestLineup(slots, players, accepts, eligibleCount);
}

export function bestLineup(
  slots: FillSlot[],
  players: Map<string, FillPlayer>,
  accepts: (slot: string, playerId: string) => boolean,
  eligibleCount: (slot: string) => number,
): FillSlot[] {
  const out = slots.map((s) => ({ ...s }));
  // Locked players and IR stay put; everyone else goes back into the pool.
  const pool: string[] = [];
  for (const s of out) {
    if (!s.playerId || s.slot === "IR") continue;
    const p = players.get(s.playerId);
    if (p?.locked) continue;
    pool.push(s.playerId);
    s.playerId = null;
  }
  pool.sort((a, b) => {
    const pa = players.get(a), pb = players.get(b);
    return Number(pb?.available) - Number(pa?.available) || (pb?.projected ?? 0) - (pa?.projected ?? 0);
  });
  const used = new Set<string>();
  for (const s of slotOrder(out, eligibleCount)) {
    if (s.playerId) continue;
    const pick = pool.find((id) => !used.has(id) && players.get(id)?.available && accepts(s.slot, id));
    if (pick) { s.playerId = pick; used.add(pick); }
  }
  for (const s of out.filter((x) => x.slot === "BN" && !x.playerId)) {
    const pick = pool.find((id) => !used.has(id));
    if (pick) { s.playerId = pick; used.add(pick); }
  }
  return out;
}

/**
 * A player who left a team (dropped, traded, stashed) keeps his spot in that
 * week's lineup only when he was starting and his game had kicked off — the
 * points he scored for the team stay with it. Bench and IR spots, and starters
 * who hadn't played yet, are freed.
 */
export function keepsSeat(slotType: string, gameStarted: boolean) {
  return gameStarted && slotType !== "BN" && slotType !== "IR";
}
