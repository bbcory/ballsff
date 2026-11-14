/**
 * Rookie draft order (pure, tested in tests/rookie-order.test.ts).
 *
 * Non-playoff teams pick first, ordered by the league's rule:
 *  - max_pf: reverse max potential points (best possible lineup each week from
 *    the players on the roster that week), so benching good players can't tank it;
 *  - points: reverse total points, but any week a team didn't start a full,
 *    healthy lineup (an empty slot, or a starter on bye / who didn't play)
 *    counts as its max potential points that week;
 *  - toilet_bowl: non-playoff teams play a consolation bracket in the playoff
 *    weeks and the winner gets the 1.01, runner-up the 1.02, then by how far
 *    each team got;
 *  - reverse / lottery / manual: worst record first (the lottery and manual
 *    rules reorder that later).
 * Playoff teams follow by playoff finish (first-round exits first, worse record
 * first inside a round), with the runner-up second to last and the champion last.
 * Only weeks from `fromWeek` on count, so a startup draft held mid-season only
 * counts points scored with the drafted rosters.
 */
import { seedOrder } from "./playoff-mode";
import { optimalPoints } from "./superlatives";
import type { SlotDef } from "./league-settings";

export type RookieOrderMode = "max_pf" | "points" | "toilet_bowl" | "reverse" | "lottery" | "manual";

export const ROOKIE_ORDER_OPTIONS: { value: RookieOrderMode; label: string; hint: string }[] = [
  { value: "max_pf", label: "Reverse max potential points", hint: "Lowest best-possible lineup total picks first. Benching players can't help, so it can't be tanked." },
  { value: "points", label: "Reverse total points", hint: "Lowest points scored picks first. Any week a team doesn't start a full, healthy lineup counts as its best possible score." },
  { value: "toilet_bowl", label: "Toilet bowl", hint: "Non-playoff teams play a consolation bracket in the playoff weeks. The winner gets the 1.01." },
  { value: "lottery", label: "Lottery", hint: "Non-playoff teams are drawn, with the worst record getting the best odds." },
  { value: "reverse", label: "Reverse standings", hint: "Worst record picks first." },
  { value: "manual", label: "Commissioner sets it", hint: "You set the order yourself in the offseason." },
];

export interface WeekLineup { starters: (string | null)[]; bench: string[] }
export interface PlayerWeekFacts { position: string; pts: Record<number, number>; bye?: number | null }

export interface SeasonTotalsInput {
  teams: string[];
  /** Regular-season weeks that are final. */
  weeks: number[];
  fromWeek: number;
  slots: SlotDef[];
  actual: (teamId: string, week: number) => number | null;
  lineup: (teamId: string, week: number) => WeekLineup | null;
  facts: (playerId: string) => PlayerWeekFacts | undefined;
}

export interface TeamTotals { pf: number; maxPf: number; adjustedPf: number; shortWeeks: number[] }

const r1 = (n: number) => Math.round(n * 10) / 10;

/** Didn't play that week: on bye, or no game logged while he has games before and after it. */
function sat(p: PlayerWeekFacts | undefined, w: number) {
  if (!p) return true;
  if (p.pts[w] !== undefined) return false;
  if (p.bye === w) return true;
  const played = Object.keys(p.pts).map(Number);
  return played.some((x) => x < w) && played.some((x) => x > w);
}

export function seasonTotals(input: SeasonTotalsInput): Map<string, TeamTotals> {
  const starterSlots = input.slots.filter((s) => s.slot !== "BN" && s.slot !== "IR").reduce((n, s) => n + s.count, 0);
  const out = new Map<string, TeamTotals>();
  for (const t of input.teams) {
    const tot: TeamTotals = { pf: 0, maxPf: 0, adjustedPf: 0, shortWeeks: [] };
    for (const w of input.weeks) {
      if (w < input.fromWeek) continue;
      const actual = input.actual(t, w);
      const lu = input.lineup(t, w);
      if (actual === null && !lu) continue;
      const pts = (id: string) => input.facts(id)?.pts[w] ?? 0;
      let best = actual ?? 0;
      let full = true;
      if (lu) {
        const roster = [...lu.starters.filter((x): x is string => Boolean(x)), ...lu.bench];
        best = Math.max(best, optimalPoints(roster.map((id) => ({ position: input.facts(id)?.position ?? "", pts: pts(id) })), input.slots));
        const filled = lu.starters.filter((x): x is string => Boolean(x));
        full = filled.length >= starterSlots && !filled.some((id) => input.facts(id)?.position !== "DEF" && sat(input.facts(id), w));
      }
      const a = actual ?? 0;
      tot.pf += a;
      tot.maxPf += best;
      tot.adjustedPf += full ? a : best;
      if (!full) tot.shortWeeks.push(w);
    }
    out.set(t, { pf: r1(tot.pf), maxPf: r1(tot.maxPf), adjustedPf: r1(tot.adjustedPf), shortWeeks: tot.shortWeeks });
  }
  return out;
}

/**
 * Consolation bracket for the teams that missed the playoffs, seeded best record
 * first, one round per playoff week. Ties go to the better seed. Returns the
 * finish, winner first; teams knocked out in the same round keep worse record first.
 */
export function toiletBowlFinish(opts: { fieldBestFirst: string[]; weeks: number[]; score: (teamId: string, week: number) => number | null }) {
  const field = opts.fieldBestFirst;
  if (field.length < 2) return [...field];
  const rounds = Math.ceil(Math.log2(field.length));
  const size = 2 ** rounds;
  const seedOf = new Map(field.map((id, i) => [id, i + 1]));
  let alive: (string | null)[] = seedOrder(size).map((s) => field[s - 1] ?? null);
  const outRound = new Map<string, number>();
  for (let r = 0; r < rounds; r++) {
    const week = opts.weeks[r];
    const next: (string | null)[] = [];
    for (let i = 0; i < alive.length; i += 2) {
      const a = alive[i] ?? null, b = alive[i + 1] ?? null;
      if (!a || !b) { next.push(a ?? b); continue; }
      const sa = week === undefined ? null : opts.score(a, week), sb = week === undefined ? null : opts.score(b, week);
      // No score (week not played): the better seed moves on so the order is still complete.
      const aWins = sa === null || sb === null ? seedOf.get(a)! < seedOf.get(b)! : sa > sb || (sa === sb && seedOf.get(a)! < seedOf.get(b)!);
      const [win, lose] = aWins ? [a, b] : [b, a];
      outRound.set(lose, r);
      next.push(win);
    }
    alive = next;
  }
  const winner = alive.find(Boolean) ?? null;
  const rest = field.filter((id) => id !== winner);
  // Lasted longer → earlier pick; same round → worse record (higher seed number) first.
  rest.sort((a, b) => (outRound.get(b) ?? -1) - (outRound.get(a) ?? -1) || seedOf.get(b)! - seedOf.get(a)!);
  return winner ? [winner, ...rest] : rest;
}

export interface PlayoffGame { week: number; home: { id: string; points: number }; away: { id: string; points: number }; final: boolean }

/** Playoff teams by finish, first pick first: earliest exits first, then the runner-up, the champion last. */
export function playoffFinishOrder(opts: { playoffIdsBestFirst: string[]; games: PlayoffGame[]; championId?: string | null | undefined; runnerUpId?: string | null | undefined }) {
  const lostAt = new Map<string, number>();
  for (const g of opts.games) {
    if (!g.final) continue;
    const ids = [g.home.id, g.away.id];
    if (!ids.every((id) => opts.playoffIdsBestFirst.includes(id))) continue;
    const loser = g.home.points >= g.away.points ? g.away.id : g.home.id;
    if (!lostAt.has(loser)) lostAt.set(loser, g.week);
  }
  const rank = new Map(opts.playoffIdsBestFirst.map((id, i) => [id, i]));
  const last = [opts.runnerUpId, opts.championId].filter((id): id is string => Boolean(id) && rank.has(id as string));
  const others = opts.playoffIdsBestFirst.filter((id) => !last.includes(id));
  others.sort((a, b) => (lostAt.get(a) ?? Infinity) - (lostAt.get(b) ?? Infinity) || rank.get(b)! - rank.get(a)!);
  return [...others, ...last];
}

/** The full rookie order, first pick first. */
export function rookieOrder(mode: RookieOrderMode, opts: {
  /** Regular-season standings, best first. */
  standings: string[];
  playoffIds: string[];
  totals?: Map<string, TeamTotals> | null;
  toiletFinish?: string[] | null;
  games?: PlayoffGame[];
  championId?: string | null;
  runnerUpId?: string | null;
}) {
  const inPlayoffs = new Set(opts.playoffIds);
  const worstFirst = [...opts.standings].reverse();
  const recordRank = new Map(worstFirst.map((id, i) => [id, i]));
  let missed = worstFirst.filter((id) => !inPlayoffs.has(id));
  const by = (key: keyof Pick<TeamTotals, "maxPf" | "adjustedPf">) => {
    const t = opts.totals;
    if (!t) return;
    missed = [...missed].sort((a, b) => (t.get(a)?.[key] ?? 0) - (t.get(b)?.[key] ?? 0) || recordRank.get(a)! - recordRank.get(b)!);
  };
  if (mode === "max_pf") by("maxPf");
  else if (mode === "points") by("adjustedPf");
  else if (mode === "toilet_bowl") {
    const f = (opts.toiletFinish ?? []).filter((id) => missed.includes(id));
    if (f.length) missed = [...f, ...missed.filter((id) => !f.includes(id))];
    else by("maxPf");
  }
  const playoffBestFirst = opts.standings.filter((id) => inPlayoffs.has(id));
  const made = playoffFinishOrder({ playoffIdsBestFirst: playoffBestFirst, games: opts.games ?? [], championId: opts.championId, runnerUpId: opts.runnerUpId });
  return [...missed, ...made];
}
