/**
 * Spin Draft (NFL): every round spins a random team-season, and each drafter takes one
 * player from that roster without seeing a stat. After the draft the real seasons are
 * revealed: each pick scores his PPR points from that team-season (season total, so a
 * hurt year costs you). Roster: QB, 2 RB, 2 WR, TE, FLEX. Two re-spins per drafter.
 *
 * One engine for solo, 1v1 and rooms up to 8: everyone shares the round's spin, the
 * pick order snakes (1v1: first pick switches each round), a re-spin changes only your
 * own spin, and a player-season someone took is gone for everyone after.
 * Pure and replayable from the seed and the move list; the server replays every move.
 */
import { makeRng, mixSeed } from "./rng";
import { player, row, rowStat, teamSeason, type PackIndex } from "./pack";

export const SPIN_SLOTS = [
  { key: "QB", label: "QB", fits: ["QB"] },
  { key: "RB1", label: "RB", fits: ["RB"] },
  { key: "RB2", label: "RB", fits: ["RB"] },
  { key: "WR1", label: "WR", fits: ["WR"] },
  { key: "WR2", label: "WR", fits: ["WR"] },
  { key: "TE", label: "TE", fits: ["TE"] },
  { key: "FLEX", label: "FLEX", fits: ["RB", "WR", "TE"] },
] as const;
export type SpinSlot = (typeof SPIN_SLOTS)[number]["key"];
export const SPIN_ROUNDS = SPIN_SLOTS.length;
export const SPIN_RESPINS = 2;
export const SPIN_MAX_SEATS = 8;
const DRAFTABLE = new Set(["QB", "RB", "WR", "TE", "FB"]);
/** Fullbacks play RB here. */
export const spinPos = (p: string) => (p === "FB" ? "RB" : p);

export type SpinAction =
  | { by: number; t: "pick"; row: number; slot?: SpinSlot | undefined }
  | { by: number; t: "respin" };

export interface SpinPick { round: number; row: number; slot: SpinSlot; ts: number }

export interface SpinSeat {
  picks: SpinPick[];
  respins: number;
  /** Re-spins used in the current round (personal spin offset). */
  roundRespins: Record<number, number>;
}

export interface SpinState {
  seed: number;
  seats: number;
  seatsState: SpinSeat[];
  round: number;
  /** Seat whose turn it is, null when the draft is over. */
  turn: number | null;
  /** Pick order of the current round. */
  order: number[];
  taken: Set<number>;
  done: boolean;
}

export class SpinError extends Error {}

/** Finished seasons with real rosters (the season being played is left out). */
function seasonPool(index: PackIndex): number[] {
  const out: number[] = [];
  for (const s of index.fullSeasons) for (const ts of index.tsBySeason.get(s) ?? []) if ((index.byTeamSeason[ts]?.length ?? 0) >= 8) out.push(ts);
  return out;
}
const poolCache = new WeakMap<PackIndex, number[]>();
function pool(index: PackIndex) {
  let p = poolCache.get(index);
  if (!p) { p = seasonPool(index); poolCache.set(index, p); }
  return p;
}

/** The team-season a seat sees: the round's shared spin, or its own after re-spinning. */
export function spinFor(index: PackIndex, seed: number, round: number, seat: number, respins: number): number {
  const p = pool(index);
  const key = respins === 0 ? mixSeed(seed, `round:${round}`) : mixSeed(seed, `round:${round}:seat:${seat}:re:${respins}`);
  return p[makeRng(key).int(p.length)]!;
}

/** Draftable players on a team-season, alphabetical by position then name (never by stats). */
export function spinRoster(index: PackIndex, ts: number): number[] {
  const order = ["QB", "RB", "WR", "TE"];
  return (index.byTeamSeason[ts] ?? [])
    .filter((i) => { const r = row(index, i); return DRAFTABLE.has(player(index, r.p).p) && rowStat(r, "gp") >= 1; })
    .sort((a, b) => {
      const pa = player(index, row(index, a).p), pb = player(index, row(index, b).p);
      return order.indexOf(spinPos(pa.p)) - order.indexOf(spinPos(pb.p)) || pa.n.localeCompare(pb.n);
    });
}

export function openSlots(seat: SpinSeat): SpinSlot[] {
  const used = new Set(seat.picks.map((p) => p.slot));
  return SPIN_SLOTS.filter((s) => !used.has(s.key)).map((s) => s.key);
}

/** Where a position would go: its own open slot first, else FLEX. */
export function slotFor(seat: SpinSeat, pos: string, wanted?: SpinSlot): SpinSlot | null {
  const open = openSlots(seat);
  const fits = (k: SpinSlot) => (SPIN_SLOTS.find((s) => s.key === k)!.fits as readonly string[]).includes(spinPos(pos));
  if (wanted) return open.includes(wanted) && fits(wanted) ? wanted : null;
  return open.find((k) => k !== "FLEX" && fits(k)) ?? (open.includes("FLEX") && fits("FLEX") ? "FLEX" : null);
}

/** Pick order for a round: snake (round 0 forward, round 1 back…). */
export function roundOrder(seats: number, round: number): number[] {
  const base = Array.from({ length: seats }, (_, i) => i);
  return round % 2 === 0 ? base : base.reverse();
}

export function newSpin(seed: number, seats: number): SpinState {
  if (seats < 1 || seats > SPIN_MAX_SEATS) throw new SpinError("2 to 8 drafters.");
  return {
    seed, seats,
    seatsState: Array.from({ length: seats }, () => ({ picks: [], respins: 0, roundRespins: {} })),
    round: 0, order: roundOrder(seats, 0), turn: 0, taken: new Set(), done: false,
  };
}

/** The team-season the seat on the clock is looking at. */
export function currentSpin(index: PackIndex, s: SpinState, seat: number): number {
  return spinFor(index, s.seed, s.round, seat, s.seatsState[seat]!.roundRespins[s.round] ?? 0);
}

/** Players this seat can take on its current spin. */
export function pickable(index: PackIndex, s: SpinState, seat: number): number[] {
  const st = s.seatsState[seat]!;
  return spinRoster(index, currentSpin(index, s, seat)).filter((i) => !s.taken.has(i) && slotFor(st, player(index, row(index, i).p).p) !== null);
}

/** A free re-spin when nothing on the spin fits (doesn't use one of the two). */
export function stuck(index: PackIndex, s: SpinState, seat: number) {
  return pickable(index, s, seat).length === 0;
}

export function applySpin(index: PackIndex, s: SpinState, a: SpinAction): SpinState {
  if (s.done || s.turn === null) throw new SpinError("The draft is over.");
  if (a.by !== s.turn) throw new SpinError("Not your pick.");
  const seat = s.seatsState[a.by]!;
  if (a.t === "respin") {
    const free = stuck(index, s, a.by);
    if (!free && seat.respins >= SPIN_RESPINS) throw new SpinError("No re-spins left.");
    const seatsState = s.seatsState.map((x, i) => i !== a.by ? x : {
      ...x,
      respins: x.respins + (free ? 0 : 1),
      roundRespins: { ...x.roundRespins, [s.round]: (x.roundRespins[s.round] ?? 0) + 1 },
    });
    return { ...s, seatsState };
  }
  const ts = currentSpin(index, s, a.by);
  if (!spinRoster(index, ts).includes(a.row)) throw new SpinError("He isn't on this spin.");
  if (s.taken.has(a.row)) throw new SpinError("Already taken.");
  const slot = slotFor(seat, player(index, row(index, a.row).p).p, a.slot);
  if (!slot) throw new SpinError("No open spot for him.");
  const taken = new Set(s.taken); taken.add(a.row);
  const seatsState = s.seatsState.map((x, i) => i !== a.by ? x : { ...x, picks: [...x.picks, { round: s.round, row: a.row, slot, ts }] });
  // Next drafter in this round, or the next round.
  const pos = s.order.indexOf(a.by);
  let round = s.round, order = s.order, turn: number | null = s.order[pos + 1] ?? null;
  if (turn === null) {
    round = s.round + 1;
    if (round >= SPIN_ROUNDS) return { ...s, seatsState, taken, turn: null, done: true };
    order = roundOrder(s.seats, round);
    turn = order[0]!;
  }
  return { ...s, seatsState, taken, round, order, turn };
}

export function replaySpin(index: PackIndex, seed: number, seats: number, actions: SpinAction[]): SpinState {
  let s = newSpin(seed, seats);
  for (const a of actions) s = applySpin(index, s, a);
  return s;
}

export interface SpinReveal {
  slot: SpinSlot;
  row: number;
  ts: number;
  pts: number;
  gp: number;
  /** Best player still available that fit this spot on that spin (what you could have had). */
  best: { row: number; pts: number } | null;
}

export interface SpinResult {
  totals: number[];
  picks: SpinReveal[][];
  /** Seats in finishing order (ties share a place by the earlier seat). */
  standings: number[];
  /** Winning seat (null on a tie at the top). */
  winner: number | null;
}

/** Score a finished draft. `best` uses who was still available at the moment of the pick. */
export function spinResult(index: PackIndex, seed: number, seats: number, actions: SpinAction[]): SpinResult {
  let s = newSpin(seed, seats);
  const picks: SpinReveal[][] = Array.from({ length: seats }, () => []);
  for (const a of actions) {
    if (a.t === "pick") {
      const seat = s.seatsState[a.by]!;
      const ts = currentSpin(index, s, a.by);
      const slot = slotFor(seat, player(index, row(index, a.row).p).p, a.slot);
      const options = spinRoster(index, ts).filter((i) => !s.taken.has(i) && slot !== null && slotFor({ ...seat }, player(index, row(index, i).p).p, slot) === slot);
      const best = options.reduce<{ row: number; pts: number } | null>((b, i) => { const v = rowStat(row(index, i), "ppr"); return !b || v > b.pts ? { row: i, pts: v } : b; }, null);
      const r = row(index, a.row);
      picks[a.by]!.push({ slot: slot!, row: a.row, ts, pts: round1(rowStat(r, "ppr")), gp: rowStat(r, "gp"), best: best ? { row: best.row, pts: round1(best.pts) } : null });
    }
    s = applySpin(index, s, a);
  }
  const totals = picks.map((list) => round1(list.reduce((n, p) => n + p.pts, 0)));
  const standings = totals.map((_, i) => i).sort((a, b) => totals[b]! - totals[a]! || a - b);
  const top = standings[0]!;
  const tie = standings.length > 1 && totals[standings[1]!] === totals[top];
  return { totals, picks, standings, winner: seats > 1 && !tie ? top : seats === 1 ? 0 : null };
}

const round1 = (n: number) => Math.round(n * 10) / 10;

/** "2017 Saints" style label for a spin. */
export function spinLabel(index: PackIndex, ts: number): { season: number; name: string; abbr: string; color: string; color2: string } {
  const t = teamSeason(index, ts);
  const team = index.pack.teams[t.t]!;
  return { season: t.s, name: t.n, abbr: t.a, color: team.c, color2: team.c2 };
}

/** The best team you could have drafted from your own spins (best still available at each pick). */
export function bestPossible(picks: SpinReveal[]): { total: number; picks: Array<{ slot: SpinSlot; row: number; ts: number; pts: number }> } {
  const list = picks.map((p) => ({ slot: p.slot, row: p.best?.row ?? p.row, ts: p.ts, pts: p.best?.pts ?? p.pts }));
  return { total: round1(list.reduce((n, p) => n + p.pts, 0)), picks: list };
}

export const SPIN_GRADES: Array<[number, string]> = [
  [0.97, "A+"], [0.92, "A"], [0.88, "A-"], [0.84, "B+"], [0.79, "B"], [0.74, "B-"], [0.69, "C+"], [0.63, "C"], [0.57, "C-"], [0.48, "D"], [0, "F"],
];

/** Letter grade = how close you got to the best team your spins allowed. */
export function spinGrade(total: number, best: number): { grade: string; pct: number } {
  const r = best > 0 ? Math.min(1, total / best) : 0;
  return { grade: SPIN_GRADES.find(([cut]) => r >= cut)![1], pct: Math.round(r * 100) };
}
