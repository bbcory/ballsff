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
 *
 * Anti-tank safeguards (Nov 23, 2026, Cory: a manager started Brock Bowers while
 * he was out and had no other TE):
 *  - a starting spot the roster can't fill with a player who played (no TE at
 *    all, or the only TE was out) counts as a waiver-level player at that spot
 *    in the best-possible lineup (`replacement`), so leaving a hole gains nothing;
 *  - "didn't play" uses the schedule when it's known (`teamPlayed`): his NFL
 *    team played and he logged nothing → he sat, even if he never plays again;
 *  - every week records what was off (`flags`) so the commissioner can see who
 *    started players who didn't play or left spots empty.
 */
import { seedOrder } from "./playoff-mode";
import { optimalPoints } from "./superlatives";
import type { SlotDef } from "./league-settings";

/**
 * Did he play? (Dec 13, 2026, Cory: "if a player records a single stat he doesn't get replaced...
 * if someone starts a QB and he just comes in and does 1 sneak that counts, or if a WR gets 1 target
 * that counts".) A player counts as having played a week when his stat line has at least one real
 * stat: a pass, carry, target, catch, kick, fumble, sack taken, anything. Games played,
 * snaps, ranks and point totals are not stats he recorded. A player who played counts at what he
 * scored (0 included) and is never swapped for a waiver-level player.
 * Kick and punt returns and other special-teams plays do NOT count (Dec 14, 2026, Cory, after
 * Trevor Etienne's 5 kick returns and 2 punt returns kept him from counting as "didn't play":
 * "we're not counting the returned kicks thing"). Same weeks as the rule itself, Week 14 on.
 * Applies from STAT_RULE_FROM on; earlier weeks keep the rule they were counted under (any stat row).
 */
export const STAT_RULE_FROM = { season: 2026, week: 14 } as const;
const NOT_A_STAT = /^(gp|gs|gms_active|.*snp.*|.*rank.*|pts_.*|tm_.*|.*_pct|cmp_pct|kr|kr_.*|pr|pr_.*|st_.*)$/i;
export function recordedStat(line: Record<string, unknown> | null | undefined): boolean {
  if (!line || typeof line !== "object") return false;
  return Object.entries(line).some(([k, v]) => typeof v === "number" && v !== 0 && Number.isFinite(v) && !NOT_A_STAT.test(k));
}
export function statRuleApplies(season: number, week: number): boolean {
  return season > STAT_RULE_FROM.season || (season === STAT_RULE_FROM.season && week >= STAT_RULE_FROM.week);
}

export type RookieOrderMode = "max_pf" | "points" | "toilet_bowl" | "reverse" | "lottery" | "manual";

export const ROOKIE_ORDER_OPTIONS: { value: RookieOrderMode; label: string; hint: string }[] = [
  { value: "max_pf", label: "Reverse max potential points", hint: "Lowest best-possible lineup total picks first. Benching players can't help, and a position with nobody who played counts as a waiver-level player, so it can't be tanked." },
  { value: "points", label: "Reverse total points", hint: "Lowest points scored picks first. Any week a team starts a player who didn't play or leaves a spot empty counts as its best possible score." },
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
  /**
   * Waiver-level weekly points per position (QB, RB, WR, TE, K, DEF) for filling spots nobody could play.
   * A function gives each week its own locked set (rookie-order.server lockedReplacement).
   */
  replacement?: Record<string, number> | ((week: number) => Record<string, number> | undefined) | undefined;
  /** Did this player's NFL team play that week? null = unknown (falls back to the before/after rule). */
  teamPlayed?: ((playerId: string, week: number) => boolean | null) | undefined;
}

export type LineupFlag =
  /** Started a player who didn't play (injured, inactive) while his team played. */
  | { week: number; kind: "sat"; playerId: string }
  /** Started a player whose team was on bye. */
  | { week: number; kind: "bye"; playerId: string }
  /** Left a starting spot empty. */
  | { week: number; kind: "empty"; count: number }
  /** The roster had nobody who played at this starting spot (counted as a waiver-level player). */
  | { week: number; kind: "no_player"; slot: string };

export interface TeamTotals { pf: number; maxPf: number; adjustedPf: number; shortWeeks: number[]; flags: LineupFlag[]; weeks?: WeekBreakdown[] }

const ELIGIBLE: Record<string, string[]> = {
  QB: ["QB"], RB: ["RB"], WR: ["WR"], TE: ["TE"], K: ["K"], DEF: ["DEF"],
  FLEX: ["RB", "WR", "TE"], WRRB: ["WR", "RB"], WRTE: ["WR", "TE"], SUPERFLEX: ["QB", "RB", "WR", "TE"], OP: ["QB", "RB", "WR", "TE"],
};
/** Positions a league's starting spots can hold (Dec 13, 2026: the race's waiver-level list shows only these). */
export function startingPositions(slots: { slot: string; count: number }[]): string[] {
  const out = new Set<string>();
  for (const s of slots) if (s.count > 0) for (const p of ELIGIBLE[s.slot] ?? []) out.add(p);
  return [...out];
}
const FILL_ORDER = ["QB", "RB", "WR", "TE", "K", "DEF", "WRRB", "WRTE", "FLEX", "SUPERFLEX", "OP"];

const SLOT_WORD: Record<string, string> = { QB: "QB", RB: "RB", WR: "WR", TE: "TE", K: "kicker", DEF: "defense", FLEX: "flex", WRRB: "WR/RB", WRTE: "WR/TE", SUPERFLEX: "superflex", OP: "superflex" };

/** One plain line for the commissioner's Lineup watch. */
export function lineupFlagText(f: LineupFlag, names: Record<string, string>): string {
  switch (f.kind) {
    case "sat": return `Started ${names[f.playerId] ?? "a player"}, who didn't play`;
    case "bye": return `Started ${names[f.playerId] ?? "a player"} on his bye`;
    case "empty": return f.count === 1 ? "Left a starting spot empty" : `Left ${f.count} starting spots empty`;
    case "no_player": return `No ${SLOT_WORD[f.slot] ?? f.slot} on the roster who played (counted as a waiver-level player)`;
  }
}

/**
 * Hindsight-best lineup from the players who played that week; a spot nobody
 * on the roster could fill gets the waiver-level score for that spot (best
 * eligible position) when `replacement` is given. Returns the total and the
 * spots that had to be filled that way.
 */
/** One spot of a best possible lineup: who fills it, or waiver level when nobody on the roster who played can. */
export interface BestPick { slot: string; playerId: string | null; pts: number; waiver: boolean }

/**
 * The best lineup a roster could have set that week, spot by spot (strictest spots first, best
 * scorer that fits). Players with no stat line that week (`pts` undefined) can't fill a spot;
 * a spot nobody can fill gets waiver level when `replacement` is given.
 */
export function bestLineupDetail(
  players: { id?: string; position: string; pts: number | undefined }[],
  slots: SlotDef[],
  replacement?: Record<string, number>,
): { total: number; filled: string[]; picks: BestPick[] } {
  const pool = players.filter((p) => p.pts !== undefined).sort((a, b) => b.pts! - a.pts!);
  const used = new Set<number>();
  let total = 0;
  const filled: string[] = [];
  const picks: BestPick[] = [];
  for (const slot of FILL_ORDER) {
    const count = slots.find((s) => s.slot === slot)?.count ?? 0;
    const elig = ELIGIBLE[slot] ?? [];
    for (let i = 0; i < count; i++) {
      const idx = pool.findIndex((p, j) => !used.has(j) && elig.includes(p.position));
      if (idx >= 0) {
        used.add(idx);
        total += pool[idx]!.pts!;
        picks.push({ slot, playerId: pool[idx]!.id ?? null, pts: r1(pool[idx]!.pts!), waiver: false });
        continue;
      }
      const fill = replacement ? Math.max(0, ...elig.map((pos) => replacement[pos] ?? 0)) : 0;
      if (fill > 0) { total += fill; filled.push(slot); }
      picks.push({ slot, playerId: null, pts: r1(fill), waiver: fill > 0 });
    }
  }
  return { total: r1(total), filled, picks };
}

export function bestWithReplacement(
  players: { position: string; pts: number | undefined }[],
  slots: SlotDef[],
  replacement?: Record<string, number>,
): { total: number; filled: string[] } {
  const r = bestLineupDetail(players, slots, replacement);
  return { total: r.total, filled: r.filled };
}

/** One finished week in a team's max potential points: the best lineup and what was really scored. */
export interface WeekBreakdown { week: number; actual: number; best: number; picks: BestPick[]; started: string[] }

const r1 = (n: number) => Math.round(n * 10) / 10;

/**
 * Didn't play that week: on bye, his team played and he logged nothing (when the
 * schedule is known), or no game logged while he has games before and after it.
 */
function sat(p: PlayerWeekFacts | undefined, w: number, teamPlayed: boolean | null = null) {
  if (!p) return true;
  if (p.pts[w] !== undefined) return false;
  if (p.bye === w) return true;
  if (teamPlayed !== null) return true; // team played (he sat) or had no game (bye)
  const played = Object.keys(p.pts).map(Number);
  return played.some((x) => x < w) && played.some((x) => x > w);
}

export function seasonTotals(input: SeasonTotalsInput): Map<string, TeamTotals> {
  const starterSlots = input.slots.filter((s) => s.slot !== "BN" && s.slot !== "IR").reduce((n, s) => n + s.count, 0);
  const out = new Map<string, TeamTotals>();
  for (const t of input.teams) {
    const tot: TeamTotals = { pf: 0, maxPf: 0, adjustedPf: 0, shortWeeks: [], flags: [], weeks: [] };
    for (const w of input.weeks) {
      if (w < input.fromWeek) continue;
      const actual = input.actual(t, w);
      const lu = input.lineup(t, w);
      if (actual === null && !lu) continue;
      const pts = (id: string) => input.facts(id)?.pts[w] ?? 0;
      const replacement = typeof input.replacement === "function" ? input.replacement(w) : input.replacement;
      let best = actual ?? 0;
      let full = true;
      let picks: BestPick[] = [];
      if (lu) {
        const roster = [...lu.starters.filter((x): x is string => Boolean(x)), ...lu.bench];
        if (replacement) {
          const r = bestLineupDetail(roster.map((id) => ({ id, position: input.facts(id)?.position ?? "", pts: input.facts(id)?.pts[w] })), input.slots, replacement);
          best = Math.max(best, r.total);
          picks = r.picks;
          for (const slot of r.filled) tot.flags.push({ week: w, kind: "no_player", slot });
        } else {
          const r = bestLineupDetail(roster.map((id) => ({ id, position: input.facts(id)?.position ?? "", pts: pts(id) })), input.slots);
          best = Math.max(best, optimalPoints(roster.map((id) => ({ position: input.facts(id)?.position ?? "", pts: pts(id) })), input.slots));
          picks = r.picks;
        }
        const filled = lu.starters.filter((x): x is string => Boolean(x));
        if (filled.length < starterSlots) tot.flags.push({ week: w, kind: "empty", count: starterSlots - filled.length });
        for (const id of filled) {
          const f = input.facts(id);
          if (f?.position === "DEF") continue;
          const played = input.teamPlayed?.(id, w) ?? null;
          if (sat(f, w, played)) tot.flags.push({ week: w, kind: f?.bye === w || played === false ? "bye" : "sat", playerId: id });
        }
        full = filled.length >= starterSlots && !tot.flags.some((f) => f.week === w && (f.kind === "sat" || f.kind === "bye"));
      }
      const a = actual ?? 0;
      tot.weeks!.push({ week: w, actual: r1(a), best: r1(best), picks, started: lu ? lu.starters.filter((x): x is string => Boolean(x)) : [] });
      tot.pf += a;
      tot.maxPf += best;
      tot.adjustedPf += full ? a : best;
      if (!full) tot.shortWeeks.push(w);
    }
    out.set(t, { pf: r1(tot.pf), maxPf: r1(tot.maxPf), adjustedPf: r1(tot.adjustedPf), shortWeeks: tot.shortWeeks, flags: tot.flags, weeks: tot.weeks ?? [] });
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

/* ---------------- Live week estimate for the "Race for the 1.01" card ---------------- */

export interface LiveSeat {
  id: string; position: string; points: number; projected: number; gameStatus: string; injury: string;
  /** He has recorded at least one stat this week (recordedStat). Unknown = old rule (points). */
  recorded?: boolean | undefined;
}
export interface LiveWeekEstimate {
  /** Best possible lineup from points already scored. */
  now: number;
  /** Where the week should finish: scored points, projections for players still to play, and waiver level for spots nobody can fill. */
  final: number;
  /** The part of `final` that is waiver-level points, added when the week is final. */
  fill: number;
  fillSpots: string[];
}

const CANT_PLAY = /^(out|o|ir|injured reserve|pup|nfi|sus|suspended|inactive|doubtful|d)$/i;

/**
 * A team's max-potential week while it is still being played. The season total only gets the
 * waiver-level points for unfillable spots once the week is final (seasonTotals), so a roster
 * full of players who won't play looks lower all week than it will end up. This shows the
 * landing spot now (Dec 9, 2026, Cory: one team in the race had starters who wouldn't play and
 * no real bench). A player can't fill a spot when he is on bye, ruled out or on IR before
 * his game, or finished his game with nothing while carrying one of those tags.
 */
/**
 * Can't fill a spot this week: on bye; ruled out (IR, Out…) before his game; or his game is over and he
 * recorded no stat. A single stat (one sneak, one target) means he played, even for 0 points. The race
 * and the team sheet both use this, so they always agree on who counts.
 */
export function cantFill(s: LiveSeat): boolean {
  if (s.gameStatus === "bye") return true;
  const out = CANT_PLAY.test(s.injury.trim());
  if (s.recorded === true) return false;
  if (s.gameStatus === "pre") return out;
  if (s.gameStatus === "post") return s.recorded === false || (out && s.points === 0);
  return out && s.recorded === false;
}

export function liveWeekEstimate(seats: LiveSeat[], slots: SlotDef[], replacement?: Record<string, number>): LiveWeekEstimate {
  const cant = cantFill;
  const scored = seats.map((s) => ({ id: s.id, position: s.position, pts: (s.gameStatus === "in" || s.gameStatus === "post") && !cant(s) ? s.points : undefined }));
  const landing = seats.map((s) => ({ id: s.id, position: s.position, pts: cant(s) ? undefined : s.gameStatus === "post" ? s.points : Math.max(s.points, s.projected) }));
  const now = bestLineupDetail(scored, slots).total;
  const bare = bestLineupDetail(landing, slots).total;
  const full = bestLineupDetail(landing, slots, replacement);
  return { now, final: full.total, fill: r1(full.total - bare), fillSpots: full.filled };
}
