/**
 * Basketball fantasy model: pure rules shared by the league engine and the Lab.
 *
 *  - projectLine: one per-game stat line from ESPN's season projection (the
 *    prior), this season's averages, and recent form, weighted by sample size.
 *  - availability: how much of a player's value counts right now (injury).
 *  - positionRanks: rank at every position he is eligible for, never one room.
 *  - bestLineup: fill a league's slots with the roster's best eligible players
 *    (restrictive slots first) — used for optimal lineups, roster strength and
 *    rest-of-week projections.
 *  - rosterStrength: lineup-first team value (starters by games per week, bench
 *    depth, injuries) comparable across a league.
 *  - hoopsWinSd: per-game swing sizes for basketball win odds.
 * No I/O here; everything is tested in tests/hoops-model.test.ts.
 */
import type { StatLine } from "./fantasy-sports";

export const RATE_KEYS = ["pts", "reb", "ast", "stl", "blk", "tpm", "to", "fgm", "fga", "ftm", "fta", "min"] as const;
export const NBA_POSITIONS = ["PG", "SG", "SF", "PF", "C"] as const;

/* ------------------------------ Projection ------------------------------ */

export interface ProjectionInputs {
  /** ESPN season projection per game (prior), when known. */
  prior: StatLine | null;
  /** This season's per-game averages and games played. */
  season: { avg: StatLine; gp: number } | null;
  /** Recent box scores, newest first (minutes > 0). */
  recent: StatLine[];
  /** Last season's per-game averages (fallback prior when ESPN has none). */
  lastSeason?: StatLine | null;
}

export interface Projection {
  line: StatLine;
  /** Games of evidence behind the line (prior counts as PRIOR_GAMES). */
  evidence: number;
  /** Where the number mostly comes from. */
  basis: "projection" | "season" | "recent" | "last-season" | "none";
}

/** How many games of evidence an ESPN season projection is worth. */
export const PRIOR_GAMES = 15;
/** Recent-form window and its weight once full. */
export const RECENT_GAMES = 10;
export const RECENT_MAX_WEIGHT = 0.35;

const r2 = (x: number) => Math.round(x * 100) / 100;

function avgLines(lines: StatLine[], decay = 0.88): StatLine {
  const out: StatLine = {};
  let wsum = 0;
  lines.forEach((l, i) => {
    const w = Math.pow(decay, i);
    wsum += w;
    for (const k of RATE_KEYS) out[k] = (out[k] ?? 0) + w * (l[k] ?? 0);
  });
  if (wsum > 0) for (const k of RATE_KEYS) out[k] = (out[k] ?? 0) / wsum;
  return out;
}

/**
 * Per-game line = prior and season blended by games (prior worth PRIOR_GAMES),
 * then recent form layered on top with a weight that grows to RECENT_MAX_WEIGHT
 * by RECENT_GAMES games. A rotation change shows up within a week; one hot
 * night barely moves a full season.
 */
export function projectLine(x: ProjectionInputs): Projection {
  const prior = x.prior && (x.prior["min"] ?? 0) > 0 ? x.prior : x.lastSeason && (x.lastSeason["min"] ?? 0) > 0 ? x.lastSeason : null;
  const priorBasis: Projection["basis"] = x.prior && (x.prior["min"] ?? 0) > 0 ? "projection" : "last-season";
  const season = x.season && x.season.gp > 0 && (x.season.avg["min"] ?? 0) > 0 ? x.season : null;
  const recent = x.recent.filter((l) => (l["min"] ?? 0) > 0).slice(0, RECENT_GAMES);
  if (!prior && !season && !recent.length) return { line: {}, evidence: 0, basis: "none" };
  const gp = season?.gp ?? 0;
  const pw = prior ? PRIOR_GAMES : 0;
  const line: StatLine = {};
  for (const k of RATE_KEYS) {
    const a = prior?.[k] ?? 0, b = season?.avg[k] ?? 0;
    line[k] = pw + gp > 0 ? (a * pw + b * gp) / (pw + gp) : 0;
  }
  let basis: Projection["basis"] = prior && pw >= gp ? priorBasis : season ? "season" : "recent";
  let evidence = pw + gp;
  if (recent.length) {
    // With nothing else to go on, recent games are the whole projection.
    const w = evidence > 0 ? RECENT_MAX_WEIGHT * Math.min(1, recent.length / RECENT_GAMES) : 1;
    const r = avgLines(recent);
    for (const k of RATE_KEYS) line[k] = (line[k] ?? 0) * (1 - w) + (r[k] ?? 0) * w;
    if (w >= 1) basis = "recent";
    evidence += recent.length * w;
  }
  for (const k of RATE_KEYS) line[k] = r2(line[k] ?? 0);
  return { line, evidence: Math.round(evidence * 10) / 10, basis };
}

/* ------------------------------ Availability ------------------------------ */

export type Availability = "healthy" | "probable" | "questionable" | "doubtful" | "out";

export function availabilityOf(injury: string | null | undefined): Availability {
  const t = (injury ?? "").trim().toLowerCase();
  if (!t || /^(active|healthy|probable)/.test(t)) return t.startsWith("probable") ? "probable" : "healthy";
  // Baseball IL stints (7/10/15/60-day) and hockey IR / long-term IR are all "out".
  if (/^(out|o$|ir\b|ltir\b|long.?term|injured|suspen|il\b|7-day|10-day|15-day|60-day)/.test(t)) return "out";
  if (/^(doubt|d$)/.test(t)) return "doubtful";
  if (/^(quest|q$|gtd|game.?time|day)/.test(t)) return "questionable";
  return "questionable";
}

/**
 * Share of a game's projection to count for today's lineup. Doubtful counts as Out (Dec 11, 2026,
 * Cory: "a doubtful tag should act like an out tag"), same as football; if the tag lifts, so does this.
 */
export function todayFactor(a: Availability): number {
  return a === "out" || a === "doubtful" ? 0 : a === "questionable" ? 0.75 : 1;
}

/**
 * Share of per-game value that counts toward season value and rankings. A
 * day-to-day tag barely matters over a season; "Out" is an unknown length, so
 * he keeps half his value for ranking and trades but none for this week.
 */
export function seasonFactor(a: Availability): number {
  return a === "out" ? 0.5 : a === "doubtful" ? 0.85 : a === "questionable" ? 0.95 : 1;
}

/* ------------------------------ Positions ------------------------------ */

export interface Ranked { id: string; positions: string[]; value: number }

/** Overall rank and a rank at every eligible position (1 = best), for players with value > 0. */
export function positionRanks(players: Ranked[]): Map<string, { overall: number; byPos: Record<string, number> }> {
  const out = new Map<string, { overall: number; byPos: Record<string, number> }>();
  const sorted = [...players].filter((p) => p.value > 0).sort((a, b) => b.value - a.value);
  const counters: Record<string, number> = {};
  sorted.forEach((p, i) => {
    const byPos: Record<string, number> = {};
    for (const pos of p.positions) {
      counters[pos] = (counters[pos] ?? 0) + 1;
      byPos[pos] = counters[pos]!;
    }
    out.set(p.id, { overall: i + 1, byPos });
  });
  return out;
}

/** "PG/SG" style label in a fixed order. */
export function positionLabel(positions: string[]): string {
  const order = [...NBA_POSITIONS] as string[];
  return [...new Set(positions)].sort((a, b) => order.indexOf(a) - order.indexOf(b)).join("/") || "UTIL";
}

/* ------------------------------ Lineups ------------------------------ */

export interface SlotDef { slot: string; count: number }
export interface LineupPlayer { id: string; positions: string[]; value: number }

/**
 * Best lineup for a slot set: starting slots filled from the most restrictive
 * (fewest eligible positions) to the most open, each with the best remaining
 * eligible player — then a second pass swaps any better bench player into the
 * first starting slot he fits where the starter is worse. Returns starter ids
 * in slot order (null for an empty slot) and the bench.
 */
export function bestLineup(slots: SlotDef[], roster: LineupPlayer[], eligibility: Record<string, string[]>, reserveSlots = ["BN", "IR"]): { starters: { slot: string; index: number; id: string | null }[]; bench: LineupPlayer[]; total: number } {
  const starting: { slot: string; index: number }[] = [];
  for (const s of slots) if (!reserveSlots.includes(s.slot)) for (let i = 0; i < s.count; i += 1) starting.push({ slot: s.slot, index: i });
  const fits = (slot: string, p: LineupPlayer) => (eligibility[slot] ?? []).some((pos) => p.positions.includes(pos));
  const order = [...starting].sort((a, b) => (eligibility[a.slot]?.length ?? 9) - (eligibility[b.slot]?.length ?? 9));
  const pool = [...roster].filter((p) => p.value > 0).sort((a, b) => b.value - a.value);
  const used = new Set<string>();
  const filled = new Map<string, LineupPlayer>();
  for (const s of order) {
    const p = pool.find((x) => !used.has(x.id) && fits(s.slot, x));
    if (p) { used.add(p.id); filled.set(`${s.slot}:${s.index}`, p); }
  }
  // Improvement pass: a bench player who beats a starter he could replace.
  for (let pass = 0; pass < 3; pass += 1) {
    let changed = false;
    for (const b of pool) {
      if (used.has(b.id)) continue;
      let bestKey: string | null = null, bestGain = 0;
      for (const s of starting) {
        const key = `${s.slot}:${s.index}`;
        if (!fits(s.slot, b)) continue;
        const cur = filled.get(key);
        const gain = b.value - (cur?.value ?? 0);
        if (gain > bestGain) { bestGain = gain; bestKey = key; }
      }
      if (bestKey) {
        const cur = filled.get(bestKey);
        if (cur) used.delete(cur.id);
        filled.set(bestKey, b);
        used.add(b.id);
        changed = true;
      }
    }
    if (!changed) break;
  }
  const starters = starting.map((s) => ({ slot: s.slot, index: s.index, id: filled.get(`${s.slot}:${s.index}`)?.id ?? null }));
  const bench = roster.filter((p) => !used.has(p.id)).sort((a, b) => b.value - a.value);
  const total = [...filled.values()].reduce((s, p) => s + p.value, 0);
  return { starters, bench, total };
}

/* ------------------------------ Roster strength ------------------------------ */

export interface StrengthPlayer extends LineupPlayer {
  name: string;
  /** Per-game projection before availability. */
  perGame: number;
  availability: Availability;
  /** Games this week for his NBA team (null = unknown, use the average). */
  gamesThisWeek: number | null;
}

export interface TeamStrength {
  teamId: string;
  /** Points per week from the best healthy lineup, at average games per week. */
  starters: number;
  /** This week's expected points with the real schedule. */
  thisWeek: number;
  /** Bench value beyond the lineup (discounted). */
  bench: number;
  /** Value sidelined by injuries right now. */
  hurt: number;
  score: number;
  lineup: { slot: string; index: number; id: string | null; name: string | null; value: number }[];
}

export const AVG_GAMES_PER_WEEK = 3.5;
/** Team games per fantasy week by sport (NBA/NHL ~3.5, MLB ~6.2, college 1). */
export const GAMES_PER_WEEK: Record<string, number> = { nba: 3.5, nhl: 3.5, mlb: 6.2, ncaaf: 1 };

/**
 * Lineup-first roster strength: the best lineup from healthy players at
 * average games per week, plus 30% of the next-best bench players (depth
 * covers rest days and injuries), with sidelined value shown separately.
 */
export function rosterStrength(teamId: string, roster: StrengthPlayer[], slots: SlotDef[], eligibility: Record<string, string[]>): TeamStrength {
  const healthy = roster.map((p) => ({ ...p, value: p.perGame * (p.availability === "out" ? 0 : p.availability === "doubtful" ? 0.7 : todayFactor(p.availability) * 0.4 + 0.6) }));
  const best = bestLineup(slots, healthy, eligibility);
  const byId = new Map(healthy.map((p) => [p.id, p]));
  const starters = best.total * AVG_GAMES_PER_WEEK;
  const starterIds = new Set(best.starters.map((s) => s.id).filter(Boolean) as string[]);
  const thisWeek = [...starterIds].reduce((s, id) => { const p = byId.get(id)!; return s + p.value * (p.gamesThisWeek ?? AVG_GAMES_PER_WEEK); }, 0);
  const benchTop = best.bench.filter((p) => p.value > 0).slice(0, 4);
  const bench = benchTop.reduce((s, p) => s + p.value, 0) * AVG_GAMES_PER_WEEK * 0.3;
  const hurt = roster.filter((p) => p.availability === "out").reduce((s, p) => s + p.perGame, 0) * AVG_GAMES_PER_WEEK;
  return {
    teamId,
    starters: Math.round(starters * 10) / 10,
    thisWeek: Math.round(thisWeek * 10) / 10,
    bench: Math.round(bench * 10) / 10,
    hurt: Math.round(hurt * 10) / 10,
    score: Math.round((starters + bench) * 10) / 10,
    lineup: best.starters.map((s) => ({ ...s, name: s.id ? byId.get(s.id)?.name ?? null : null, value: s.id ? Math.round((byId.get(s.id)?.value ?? 0) * 10) / 10 : 0 })),
  };
}

/** 55–100 score band shared with the football roster rankings. */
export function strengthScores(rows: TeamStrength[]): { teamId: string; rank: number; score: number }[] {
  const vals = rows.map((r) => r.score);
  const min = Math.min(...vals), span = Math.max(Math.max(...vals) - min, 1);
  return [...rows].sort((a, b) => b.score - a.score).map((r, i) => ({ teamId: r.teamId, rank: i + 1, score: Math.round(55 + ((r.score - min) / span) * 45) }));
}

/* ------------------------------ Win odds ------------------------------ */

/**
 * Basketball swing sizes for win odds. One player-game varies about 40% of its
 * projection (a 35-point projection swings ±14), and a week-long projection
 * carries shared error (rest days, blowouts, lineup changes) of about 12% of
 * the points still to come — far more than football's few starters.
 */
export const HOOPS_WIN = { sdShare: 0.4, sdFloor: 9, systematic: 0.12 } as const;

/* ------------------------------ Trade values ------------------------------ */

export interface TradeValueInput { id: string; positions: string[]; proj: number; availability: Availability }

/**
 * League-wide waiver lines: fill every team's starting slots at once from the
 * best healthy players (one big lineup), and what's left over is the best free
 * player at each position — the line a starter is measured against.
 */
export function waiverLines(pool: TradeValueInput[], teams: number, slots: SlotDef[], eligibility: Record<string, string[]>, positions: readonly string[] = NBA_POSITIONS): Record<string, number> {
  const healthy = pool.filter((p) => p.availability !== "out" && p.proj > 0).sort((a, b) => b.proj - a.proj).slice(0, teams * 14);
  const leagueSlots = slots.filter((s) => s.slot !== "BN" && s.slot !== "IR").map((s) => ({ slot: s.slot, count: s.count * teams }));
  const best = bestLineup(leagueSlots, healthy.map((p) => ({ id: p.id, positions: p.positions, value: p.proj })), eligibility);
  const out: Record<string, number> = {};
  for (const pos of positions) out[pos] = best.bench.find((p) => p.positions.includes(pos))?.value ?? 0;
  return out;
}

/**
 * Trade value per week: per-game projection above the waiver line at his best
 * position, times games per week, plus a small depth credit (a 20-point player
 * on the wire is not worth zero). Out players keep half; same scale across
 * positions so the package math (trade-engine.readDeal) works unchanged.
 */
export function tradeValue(p: TradeValueInput, lines: Record<string, number>, gamesPerWeek = AVG_GAMES_PER_WEEK): number {
  if (p.proj <= 0) return 0;
  const line = Math.min(...p.positions.map((x) => lines[x] ?? 0).filter((x) => x > 0), p.proj);
  const above = Math.max(0, p.proj - line) * gamesPerWeek;
  const depth = Math.min(p.proj, line) * gamesPerWeek * 0.15;
  return Math.round((above + depth) * seasonFactor(p.availability) * 10) / 10;
}

/* ------------------------------ Games cap ------------------------------ */

/**
 * Weekly games-played cap: starters' games count in the order they're played
 * (by tip time, then projection) until the cap is reached; later games don't
 * score. `null` = no cap. Returns the keys of games that count.
 */
export function cappedGames<T extends { key: string; starts: string; proj: number }>(games: T[], cap: number | null): Set<string> {
  const ordered = [...games].sort((a, b) => a.starts.localeCompare(b.starts) || b.proj - a.proj);
  const take = cap == null ? ordered : ordered.slice(0, Math.max(0, cap));
  return new Set(take.map((g) => g.key));
}

/* ------------------------------ Live game risk ------------------------------ */

/* ------------------------------ Starts limits ------------------------------ */

/**
 * Whether one lineup game is a "start" for the weekly starts limit: a baseball
 * pitcher's start (pitcher-only players; relief outings don't count) or a
 * hockey goalie's game. Played games read the box score; upcoming ones read
 * the listed starters (a goalie counts while the starters aren't announced).
 */
export function countsAsStart(sport: string, positions: string[], line: Record<string, number> | null, listed: boolean, startersKnown: boolean): boolean {
  if (sport === "mlb") {
    const pitcherOnly = positions.length > 0 && positions.every((x) => x === "SP" || x === "RP");
    if (!pitcherOnly) return false;
    return line ? (line["gs"] ?? 0) > 0 : listed;
  }
  if (sport === "nhl") {
    if (!positions.includes("G")) return false;
    return line ? (line["gmin"] ?? line["min"] ?? 0) > 0 : listed || !startersKnown;
  }
  return false;
}

/** Starts past the weekly limit, in start-time order (earliest count first). Returns the keys that don't score. */
export function startsOverCap(entries: { key: string; starts: string; start: boolean }[], cap: number | null): Set<string> {
  if (cap == null) return new Set();
  const list = entries.filter((e) => e.start).sort((a, b) => Date.parse(a.starts) - Date.parse(b.starts) || a.key.localeCompare(b.key));
  return new Set(list.slice(Math.max(0, cap)).map((e) => e.key));
}

/**
 * Blowout risk for a live NBA game: starters lose fourth-quarter minutes when
 * the margin is big late. "high" = 20+ in the 4th or 25+ in the 3rd.
 */
export function blowoutRisk(period: number, margin: number): "high" | "watch" | null {
  const m = Math.abs(margin);
  if (period >= 4 && m >= 20) return "high";
  if (period === 3 && m >= 25) return "high";
  if ((period === 3 && m >= 18) || (period >= 4 && m >= 15)) return "watch";
  return null;
}

/* ------------------------------ Role changes ------------------------------ */

/**
 * Minutes shift: average of the last 3 games vs the 7 before (newest first).
 * Needs 3 recent and 4 earlier games; null otherwise.
 */
export function minutesShift(minutesNewestFirst: number[]): { recent: number; before: number; delta: number } | null {
  const m = minutesNewestFirst.filter((x) => x > 0);
  if (m.length < 7) return null;
  const recent = m.slice(0, 3), before = m.slice(3, 10);
  const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
  const r = avg(recent), b = avg(before);
  return { recent: Math.round(r * 10) / 10, before: Math.round(b * 10) / 10, delta: Math.round((r - b) * 10) / 10 };
}

/* ------------------------------ Streaming ------------------------------ */

export interface StreamDay {
  day: string;
  /** Players with a game that day: id, positions, that day's projection. */
  playing: LineupPlayer[];
}

/**
 * What a free agent adds over the rest of the week if he replaces `dropId`
 * on the roster: sum over days of (best lineup with him) − (best lineup now).
 * Only days he plays can change, so other days are skipped.
 */
export function streamGain(days: StreamDay[], add: { id: string; positions: string[]; byDay: Record<string, number> }, dropId: string | null, slots: SlotDef[], eligibility: Record<string, string[]>): { gain: number; days: string[] } {
  let gain = 0;
  const used: string[] = [];
  for (const d of days) {
    const v = add.byDay[d.day];
    if (v == null) continue;
    const now = bestLineup(slots, d.playing, eligibility).total;
    const next = bestLineup(slots, [...d.playing.filter((p) => p.id !== dropId), { id: add.id, positions: add.positions, value: v }], eligibility).total;
    const g = next - now;
    if (g > 0.05) { gain += g; used.push(d.day); }
  }
  return { gain: Math.round(gain * 10) / 10, days: used };
}
