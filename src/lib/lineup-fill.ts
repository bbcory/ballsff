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

export interface DraftedPlayer {
  id: string;
  projected: number;
  points?: number | null;
  liveProjected?: number | null;
  rank: number;
  injury?: string | null;
  gameStatus: "pre" | "in" | "post" | "bye";
  kickoff?: string | null;
}

const SITS = /^(O|OUT|IR|D|DOUBTFUL|PUP|SUS|SUSPENDED|NA)$/i;

/**
 * The best lineup right after a draft (tested). Rebuilds the whole lineup: highest value starts
 * (actual points for finished games, live projection for games under way, else the projection,
 * else draft rank), out / doubtful / bye players sit, and a player drafted after his game kicked
 * off can't start that week. Nothing is locked: the lineup was only just created.
 */
export function postDraftLineup(
  slots: FillSlot[],
  roster: DraftedPlayer[],
  pickedAt: Map<string, string>,
  accepts: (slot: string, playerId: string) => boolean,
  eligibleCount: (slot: string) => number,
): FillSlot[] {
  const joinedBeforeKickoff = (p: DraftedPlayer) => {
    if (p.gameStatus === "pre") return true;
    if (p.gameStatus === "bye") return false;
    const at = pickedAt.get(p.id);
    return !!(at && p.kickoff && Date.parse(at) < Date.parse(p.kickoff));
  };
  const value = (p: DraftedPlayer) =>
    p.gameStatus === "post" ? p.points ?? 0
      : p.gameStatus === "in" ? p.liveProjected ?? p.projected ?? 0
        : p.projected || Math.max(0, 500 - p.rank) / 100;
  const players = new Map(roster.map((p) => [p.id, {
    id: p.id,
    projected: value(p),
    available: joinedBeforeKickoff(p) && p.gameStatus !== "bye" && !SITS.test(p.injury ?? ""),
    locked: false,
  }]));
  // Everyone on the roster is in play, even players not seated anywhere yet.
  const seated = new Set(slots.map((x) => x.playerId).filter(Boolean));
  const waiting = roster.map((p) => p.id).filter((id) => !seated.has(id));
  const start = slots.map((x) => (x.playerId || !waiting.length || x.slot === "IR" ? { ...x } : { ...x, playerId: waiting.shift()! }));
  return bestLineup(start, players, accepts, eligibleCount);
}
