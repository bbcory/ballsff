/** Pure helpers for the field sports (points impact, golf cut, session pick). Browser-safe, tested. */

/** NASCAR finishing points (Cup/Xfinity/Truck since 2017): 40 for the win, 35 for 2nd, down one per spot, 1 from 36th back. */
export function nascarFinishPoints(pos: number) {
  if (!Number.isFinite(pos) || pos < 1) return 0;
  if (pos === 1) return 40;
  return Math.max(1, 37 - pos);
}

const F1_RACE = [25, 18, 15, 12, 10, 8, 6, 4, 2, 1];
const F1_SPRINT = [8, 7, 6, 5, 4, 3, 2, 1];
export function f1Points(pos: number, sprint = false) {
  const table = sprint ? F1_SPRINT : F1_RACE;
  return pos >= 1 && pos <= table.length ? table[pos - 1]! : 0;
}

export interface StandingIn {
  id: string;
  points: number;
}
/**
 * "If it ended now": add each runner's finishing points to their season
 * points and re-rank. Returns id -> { earned, total, rank, change } where
 * change is positions gained in the standings (+ = up).
 */
export function projectStandings(standings: StandingIn[], running: Array<{ id: string; pos: number }>, pointsFor: (pos: number) => number) {
  const before = [...standings].sort((a, b) => b.points - a.points);
  const beforeRank = new Map(before.map((s, i) => [s.id, i + 1]));
  const earned = new Map(running.map((r) => [r.id, pointsFor(r.pos)]));
  const after = standings.map((s) => ({ id: s.id, total: s.points + (earned.get(s.id) ?? 0) })).sort((a, b) => b.total - a.total);
  const out = new Map<string, { earned: number; total: number; rank: number; change: number }>();
  after.forEach((s, i) => out.set(s.id, { earned: earned.get(s.id) ?? 0, total: s.total, rank: i + 1, change: (beforeRank.get(s.id) ?? i + 1) - (i + 1) }));
  return out;
}

/** Golf to-par text ("-7", "E", "+2") to a number; null when not a score. */
export function toPar(v: string): number | null {
  const s = v.trim();
  if (s === "E") return 0;
  if (!/^[+-]?\d+$/.test(s)) return null;
  return Number(s);
}

/**
 * Projected cut: the score of the Nth-best player among those still in it
 * (ties make it). PGA uses top 65 and ties, LPGA top 65 too (most events).
 */
export function projectedCut(scores: Array<number | null>, cutSpots = 65): number | null {
  const valid = scores.filter((s): s is number => s != null).sort((a, b) => a - b);
  if (valid.length <= cutSpots) return null;
  return valid[cutSpots - 1]!;
}

/** Bubble = within one shot either side of the cut. */
export function cutStatus(score: number | null, cut: number | null): "safe" | "bubble-in" | "bubble-out" | "out" | null {
  if (score == null || cut == null) return null;
  if (score <= cut - 2) return "safe";
  if (score <= cut) return "bubble-in";
  if (score === cut + 1) return "bubble-out";
  return "out";
}

/** Pick a draw/session: the requested one when it exists, else the first. */
export function pickSession(ids: string[], requested: string) {
  return ids.includes(requested) ? requested : (ids[0] ?? "");
}

/* ------------------------------------------------------------ NASCAR live */

/** Gap to the leader from the live feed's delta: seconds, or negative whole laps down. */
export function nascarGap(delta: unknown): string {
  const d = Number(delta);
  if (!Number.isFinite(d) || d === 0) return "—";
  if (d < 0) {
    const laps = Math.round(-d);
    return `${laps} lap${laps === 1 ? "" : "s"} down`;
  }
  return `+${d.toFixed(3)}`;
}

/** Gap to the car directly ahead. Lapped cars compare laps; same-lap cars compare seconds. */
export function nascarBehind(delta: unknown, aheadDelta: unknown): string {
  const d = Number(delta);
  const a = Number(aheadDelta ?? 0);
  if (!Number.isFinite(d)) return "—";
  if (d < 0 || a < 0) {
    const laps = Math.round((d < 0 ? -d : 0) - (a < 0 ? -a : 0));
    return laps > 0 ? `${laps}L` : "—";
  }
  const gap = d - (Number.isFinite(a) ? a : 0);
  return gap > 0 ? `+${gap.toFixed(3)}` : "—";
}

/** Stage lengths (e.g. 60 / 125 / 127) → cumulative end laps (60, 185, 312). */
export function nascarStageEnds(lengths: Array<number | null | undefined>): number[] {
  const out: number[] = [];
  let sum = 0;
  for (const l of lengths) {
    const n = Number(l);
    if (!Number.isFinite(n) || n <= 0) continue;
    sum += n;
    out.push(sum);
  }
  return out;
}

/** "Stage 2 ends in 14 laps" while a non-final stage runs; "" after the last stage break. */
export function nascarStageCountdown(ends: number[], lap: number): string {
  for (let i = 0; i < ends.length - 1; i += 1) {
    const end = ends[i]!;
    if (lap < end) {
      const left = end - lap;
      return left === 1 ? `Stage ${i + 1} ends next lap` : `Stage ${i + 1} ends in ${left} laps`;
    }
  }
  return ends.length > 1 ? "Final stage" : "";
}

/** Stage points: 10 for a stage win down to 1 for 10th, summed across stages. */
export function nascarStagePoints(stages: Array<Array<{ id: string; pos: number }>>): Map<string, number> {
  const out = new Map<string, number>();
  for (const stage of stages) {
    for (const r of stage) {
      if (!r.id || r.pos < 1 || r.pos > 10) continue;
      out.set(r.id, (out.get(r.id) ?? 0) + (11 - r.pos));
    }
  }
  return out;
}

/* ------------------------------------------------------------------ golf */

export interface GolfCutRule {
  /** False for no-cut events (small invitational fields). */
  hasCut: boolean;
  /** Top N and ties make the cut. */
  spots: number;
  /** Cut is made after this round. */
  afterRound: number;
}

/**
 * The event's cut: the feed's own cut count when it publishes one, the
 * majors' rules by name, otherwise top 65 and ties after round 2. Fields of
 * 80 or fewer without a published cut are treated as no-cut events.
 */
export function golfCutRule(name: string, fieldSize: number, feed?: { cutCount?: unknown; cutRound?: unknown } | null): GolfCutRule {
  const count = Number(feed?.cutCount);
  const round = Number(feed?.cutRound);
  const afterRound = Number.isFinite(round) && round > 0 ? round : 2;
  if (Number.isFinite(count) && count > 0) return { hasCut: fieldSize > count, spots: count, afterRound };
  const n = name.toLowerCase();
  const spots = /masters/.test(n) ? 50 : /u\.?s\.? open/.test(n) ? 60 : /(the )?open championship|^the open/.test(n) || /pga championship/.test(n) ? 70 : 65;
  const major = spots !== 65;
  return { hasCut: major ? fieldSize > spots : fieldSize > 80, spots, afterRound };
}

/** "Scheffler −12 thru 14" / "Scheffler, McIlroy −12" for the header. */
export function golfLeaderLine(rows: Array<{ pos: string; name: string; main: string; thru?: string }>): string {
  const first = rows[0];
  if (!first || !first.main) return "";
  const tied = rows.filter((r) => r.pos === first.pos && r.main === first.main);
  const last = (s: string) => s.split(" ").slice(-1)[0] ?? s;
  const score = first.main.replace(/^-/, "−");
  if (tied.length > 1) return `${tied.slice(0, 2).map((r) => last(r.name)).join(", ")}${tied.length > 2 ? ` +${tied.length - 2}` : ""} ${score}`;
  const thru = first.thru && first.thru !== "F" && first.thru !== "—" ? ` thru ${first.thru}` : "";
  return `${last(first.name)} ${score}${thru}`;
}

/* ---------------------------------------------------------------- tennis */

type TennisSideLite = { name: string; winner?: boolean; sets: Array<{ games: number | null; tiebreak?: number | null }> };

/** "6-4 7-6(5)" from the winner's view; the loser's tiebreak points go in brackets. */
export function tennisScoreLine(winner: TennisSideLite, loser: TennisSideLite): string {
  return winner.sets
    .map((s, i) => {
      const l = loser.sets[i];
      if (s.games == null || l?.games == null) return "";
      const tb = s.games === 7 && l.games === 6 && l.tiebreak != null ? `(${l.tiebreak})` : s.games === 6 && l.games === 7 && s.tiebreak != null ? `(${s.tiebreak})` : "";
      return `${s.games}-${l.games}${tb}`;
    })
    .filter(Boolean)
    .join(" ");
}

/** "Champion: Sinner def. Alcaraz 6-4 7-6(5)" once a draw's final is over, else "". */
export function tennisChampionLine(matches: Array<{ round: string; state: string; sides: [TennisSideLite, TennisSideLite] }>): string {
  const final = matches.find((m) => /^final$/i.test(m.round.trim()) && m.state === "post");
  if (!final) return "";
  const w = final.sides.find((s) => s.winner);
  const l = final.sides.find((s) => !s.winner);
  if (!w || !l) return "";
  const last = (n: string) => (n.includes(" / ") ? n : n.split(" ").slice(-1)[0] ?? n);
  const score = tennisScoreLine(w, l);
  return `Champion: ${last(w.name)} def. ${last(l.name)}${score ? ` ${score}` : ""}`;
}

/**
 * Bracket order for a draw: rounds earliest → final, each round's matches
 * ordered so the two matches feeding a later match sit next to each other.
 * Works backwards from the latest round, following each player (by id, else
 * name). Matches that can't be linked keep their feed order at the end.
 */
export function bracketOrder<M extends { id: string; sides: [{ name: string; athleteId?: string }, { name: string; athleteId?: string }] }>(rounds: M[][]): M[][] {
  if (rounds.length === 0) return [];
  const key = (s: { name: string; athleteId?: string }) => s.athleteId || s.name;
  const out: M[][] = new Array(rounds.length);
  out[rounds.length - 1] = [...rounds[rounds.length - 1]!];
  for (let r = rounds.length - 2; r >= 0; r -= 1) {
    const later = out[r + 1]!;
    const pool = [...rounds[r]!];
    const ordered: M[] = [];
    for (const m of later) {
      for (const side of m.sides) {
        const k = key(side);
        const i = pool.findIndex((x) => x.sides.some((s) => key(s) === k && k !== "TBD" && k !== ""));
        if (i >= 0) ordered.push(pool.splice(i, 1)[0]!);
      }
    }
    out[r] = [...ordered, ...pool];
  }
  return out;
}
