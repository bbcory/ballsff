/**
 * Scouting (pure): the BB monthly mock draft, the class rating and the tank read.
 *
 * - buildMock: one mock per sport per month. Order = today's standings, worst
 *   first. Each team takes the best player left, leaning toward what its roster
 *   lacks (the same dynasty value ranks the rest of the app uses). No random
 *   numbers: an edition changes only when the board, the standings or the
 *   rosters change.
 * - rateClass: how this class compares with the last few, on one of two bases:
 *   scouting grades when the feed has them, otherwise fantasy draft capital
 *   (how early the quarterbacks, backs, receivers and tight ends go).
 * - tankRead: what the class means for one dynasty team, from where it stands
 *   now, where it's headed and whether it still owns its first.
 */
import { FANTASY_POS, landingRead, rookieScore, type Incumbent, type LandingGrade, type LandingRead } from "./pro-draft";

export type ScoutSport = "nfl" | "nba" | "nhl" | "mlb";
export const SCOUT_SPORTS: ScoutSport[] = ["nfl", "nba", "nhl", "mlb"];
export const isScoutSport = (s: unknown): s is ScoutSport => typeof s === "string" && (SCOUT_SPORTS as string[]).includes(s);
export const MOCK_ROUNDS: Record<ScoutSport, number> = { nfl: 3, nba: 2, nhl: 1, mlb: 1 };
/** College feed that carries a prospect's stats, where there is one. */
export const COLLEGE_SPORT: Record<ScoutSport, string | null> = { nfl: "ncaaf", nba: "ncaam", nhl: null, mlb: null };

export interface ScoutProspect {
  id: string;
  rank: number;
  name: string;
  pos: string;
  school: string;
  /** College athlete id (opens his stats), when the board has it. */
  athleteId: string | null;
  grade: number | null;
  size: string;
  headshot: string | null;
}

export interface MockTeam { code: string; name: string; logo: string; winPct: number; diff: number }

export interface MockEditionPick {
  overall: number;
  round: number;
  pick: number;
  team: { code: string; name: string; logo: string };
  prospect: ScoutProspect;
  reason: string;
  read: LandingRead;
  /** The pick fills a listed or roster need (absent on editions built before this was tracked). */
  need?: boolean;
}

export type ProspectGrade = "A+" | "A" | "A-" | "B+" | "B" | "B-" | "C+" | "C" | "D";

/**
 * A rookie's grade as a dynasty asset: his rookie score (board rank, draft capital,
 * position) against the best score in the class. Talent leads; the landing spot is
 * only a small part of the score, so the top of the class is an A+ wherever he goes.
 */
export function prospectGrade(score: number, best: number): ProspectGrade | null {
  if (!(score > 0) || !(best > 0)) return null;
  const r = score / best;
  return r >= 0.85 ? "A+" : r >= 0.65 ? "A" : r >= 0.5 ? "A-" : r >= 0.4 ? "B+" : r >= 0.3 ? "B" : r >= 0.22 ? "B-" : r >= 0.15 ? "C+" : r >= 0.1 ? "C" : "D";
}

export interface MockRookie { id: string; name: string; pos: string; school: string; overall: number; team: string; score: number; scoreSf: number; grade: LandingGrade | null; label: string }
export interface MockMove { id: string; name: string; pos: string; from: number; to: number }

export interface MockEdition {
  sport: ScoutSport;
  year: number;
  /** "2026-11" */
  month: string;
  builtAt: string;
  picks: MockEditionPick[];
  /** Fantasy-relevant picks in rookie-draft order (1QB order; scoreSf re-sorts for superflex). */
  rookies: MockRookie[];
  /** Biggest changes from last month's edition. */
  risers: MockMove[];
  fallers: MockMove[];
  rating: ClassRating | null;
}

const SPECIALISTS = new Set(["K", "PK", "P", "LS"]);

/** An early pick a team made in one of the last two drafts. `back` 1 = the most recent draft. */
export interface RecentPick { pos: string; round: number; overall: number; back: number; name: string }

const GROUPS: Record<string, string> = {
  HB: "RB", FB: "RB", T: "OT", G: "IOL", OG: "IOL", C: "IOL", OL: "IOL", DE: "EDGE", OLB: "EDGE",
  NT: "DT", DL: "DT", ILB: "LB", MLB: "LB", FS: "S", SS: "S", DB: "S",
};
/** Position family a team thinks in: a guard and a center are the same need, an end and an edge are too. */
export const posGroup = (pos: string) => GROUPS[pos] ?? pos;

/**
 * How much a team wants each position family (1 = neutral, missing = neutral). Football only.
 * Two things decide it: who is already there (dynasty value rank and age), and what the team
 * just spent early picks on. A team that took a quarterback first overall last spring is not
 * taking another one, whatever his rank says after one season.
 */
export function teamNeeds(sport: ScoutSport, roster: Incumbent[], recent: RecentPick[] = []): Record<string, number> {
  if (sport !== "nfl") return {};
  const at = (pos: string) => roster.filter((r) => r.pos === pos && r.posRank != null).sort((a, b) => a.posRank! - b.posRank!);
  const qb1 = at("QB")[0], rb1 = at("RB")[0], te1 = at("TE")[0];
  const qb = qb1?.posRank ?? 999, te = te1?.posRank ?? 999;
  // A back near 30 is one bad season from needing a replacement: read him a tier lower.
  const rb = (rb1?.posRank ?? 999) + ((rb1?.age ?? 0) >= 29 ? 10 : 0);
  // Receivers are judged as a room, not by the best one: four solid ones is a full room
  // even with no star, and one star alone still leaves a job open next to him.
  const wrs = at("WR").map((r) => r.posRank!).filter((r) => r <= 60);
  const wrPts = wrs.reduce((n, r) => n + (r <= 12 ? 3 : r <= 24 ? 2 : r <= 40 ? 1.5 : 1), 0);
  const oldQb = (qb1?.age ?? 0) >= 36;
  const needs: Record<string, number> = {
    QB: qb <= 10 ? (oldQb ? 0.6 : 0.15) : qb <= 20 ? (oldQb ? 1.2 : 0.7) : 1.6,
    RB: rb <= 8 ? 0.4 : rb <= 16 ? 0.7 : rb <= 30 ? 1 : 1.5,
    WR: wrPts >= 4 && wrs.length >= 3 ? 0.35 : wrPts >= 3 && wrs.length >= 2 ? 0.7 : wrPts >= 2 ? 1 : 1.4,
    TE: te <= 8 ? 0.35 : te <= 20 ? 1 : 1.3,
  };
  for (const p of recent) {
    if (p.round > 2 || p.back > 2) continue;
    const g = posGroup(p.pos);
    const first = p.round === 1;
    const cut = g === "QB"
      ? (first ? (p.back === 1 ? 0.05 : 0.15) : 0.6)
      : p.back === 1 ? (first ? 0.3 : 0.6) : first ? 0.5 : 0.85;
    needs[g] = (needs[g] ?? 1) * cut;
  }
  return needs;
}

/** Worst record first (ties: point differential), same order every round. */
export function mockOrder(teams: MockTeam[], rounds: number) {
  const order = [...teams].sort((a, b) => a.winPct - b.winPct || a.diff - b.diff || a.name.localeCompare(b.name));
  const out: { overall: number; round: number; pick: number; team: MockTeam }[] = [];
  for (let r = 1; r <= rounds; r++) order.forEach((team, i) => out.push({ overall: (r - 1) * order.length + i + 1, round: r, pick: i + 1, team }));
  return out;
}

const LOOK = 8;

export function buildMock(input: {
  sport: ScoutSport;
  year: number;
  month: string;
  builtAt: string;
  teams: MockTeam[];
  prospects: ScoutProspect[];
  /** Pro team code → current players with dynasty value ranks. */
  rosters: Map<string, Incumbent[]>;
  previous?: MockEdition | null;
  rating?: ClassRating | null;
  /** Team code → positions the draft feed lists as unfilled needs (every position, not just fantasy ones). */
  feedNeeds?: Map<string, string[]>;
  /** Team code → what it spent its first two rounds on in the last two drafts. */
  recent?: Map<string, RecentPick[]>;
}): MockEdition | null {
  const { sport, teams } = input;
  const left = [...input.prospects].sort((a, b) => a.rank - b.rank);
  if (teams.length < 4 || left.length < teams.length) return null;
  const tookQb = new Set<string>();
  const filled = new Map<string, Set<string>>();
  const picks: MockEditionPick[] = [];
  for (const slot of mockOrder(teams, MOCK_ROUNDS[sport])) {
    if (!left.length) break;
    const roster = input.rosters.get(slot.team.code) ?? [];
    const spent = input.recent?.get(slot.team.code) ?? [];
    const needs = teamNeeds(sport, roster, spent);
    // Listed needs cover every position; a roster that is already strong there still wins the argument.
    for (const raw of input.feedNeeds?.get(slot.team.code) ?? []) { const pos = posGroup(raw); if ((needs[pos] ?? 1) >= 0.8) needs[pos] = Math.max(needs[pos] ?? 1, 1.6); }
    // A need this team already drafted for in this mock is no longer one.
    for (const pos of filled.get(slot.team.code) ?? []) needs[pos] = Math.min(needs[pos] ?? 1, 0.8);
    const tau = 1.6 + slot.overall * 0.04;
    let best = 0, bestW = -1;
    left.slice(0, LOOK).forEach((p, i) => {
      // Nobody passes on a top-three player over a depth chart: need can only help him.
      // Quarterbacks are the exception (a team with its starter takes someone else).
      let w = Math.exp(-i / tau) * (p.rank <= 3 && p.pos !== "QB" ? Math.max(1, needs[posGroup(p.pos)] ?? 1) : needs[posGroup(p.pos)] ?? 1);
      if (sport === "nfl" && SPECIALISTS.has(p.pos)) w *= 0.02;
      if (p.pos === "QB" && tookQb.has(slot.team.code)) w *= 0.1;
      if (w > bestW) { bestW = w; best = i; }
    });
    const top = left[0]!;
    const prospect = left.splice(best, 1)[0]!;
    if (prospect.pos === "QB") tookQb.add(slot.team.code);
    const need = (needs[posGroup(prospect.pos)] ?? 1) > 1.2;
    (filled.get(slot.team.code) ?? (filled.set(slot.team.code, new Set()), filled.get(slot.team.code)!)).add(posGroup(prospect.pos));
    // Say why the best player left was passed over when the reason is a pick the team already made.
    const blocker = best > 0 ? spent.filter((r) => r.round <= 2 && posGroup(r.pos) === posGroup(top.pos)).sort((a, b) => a.back - b.back || a.overall - b.overall)[0] : undefined;
    const reason = blocker ? `Passes on ${top.name}: ${blocker.name} went in round ${blocker.round} ${blocker.back === 1 ? "last year" : "two years ago"}. Takes the best fit instead.`
      : best > 0 ? (need ? `Passes on ${top.name} to fill a need at ${prospect.pos}.` : `Passes on ${top.name}: already set at ${top.pos}. Takes the best fit instead.`) : need ? `Best player left and a need at ${prospect.pos}.` : "Best player left on the board.";
    picks.push({
      overall: slot.overall, round: slot.round, pick: slot.pick,
      team: { code: slot.team.code, name: slot.team.name, logo: slot.team.logo },
      prospect, reason, need,
      read: landingRead(sport, { pos: prospect.pos, overall: slot.overall, round: slot.round }, slot.team.name, roster),
    });
  }
  const rookies: MockRookie[] = picks.flatMap((p) => {
    const score = rookieScore(sport, p.prospect.pos, p.overall, p.read.grade, false, p.prospect.rank);
    if (score <= 0) return [];
    return [{ id: p.prospect.id, name: p.prospect.name, pos: p.prospect.pos, school: p.prospect.school, overall: p.overall, team: p.team.code, score, scoreSf: rookieScore(sport, p.prospect.pos, p.overall, p.read.grade, true, p.prospect.rank), grade: p.read.grade, label: p.read.label }];
  }).sort((a, b) => b.score - a.score);
  const before = new Map((input.previous?.picks ?? []).map((p) => [p.prospect.id, p.overall]));
  const moves: MockMove[] = picks.flatMap((p) => {
    const from = before.get(p.prospect.id);
    return from != null && Math.abs(from - p.overall) >= 3 ? [{ id: p.prospect.id, name: p.prospect.name, pos: p.prospect.pos, from, to: p.overall }] : [];
  });
  return {
    sport, year: input.year, month: input.month, builtAt: input.builtAt, picks, rookies,
    risers: moves.filter((m) => m.to < m.from).sort((a, b) => (b.from - b.to) - (a.from - a.to)).slice(0, 5),
    fallers: moves.filter((m) => m.to > m.from).sort((a, b) => (b.to - b.from) - (a.to - a.from)).slice(0, 5),
    rating: input.rating ?? null,
  };
}

/* ---------------- Grading the mock itself ---------------- */

export type ValueTag = "Steal" | "Value" | "Fair" | "Reach";

/**
 * Where a player went against where the board has him. The band widens with
 * the pick: three spots matter at pick 5, not at pick 80.
 */
export function pickValue(overall: number, rank: number): { tag: ValueTag; diff: number; units: number } {
  const diff = Math.round(overall - rank);
  const band = Math.max(3, overall * 0.2);
  const units = Math.max(-2, Math.min(2, diff / band));
  return { tag: units >= 1.6 ? "Steal" : units >= 0.8 ? "Value" : units <= -1.2 ? "Reach" : "Fair", diff, units };
}

export interface TeamHaul {
  code: string;
  name: string;
  logo: string;
  picks: MockEditionPick[];
  grade: LandingGrade;
  needsFilled: number;
  line: string;
}

/** Each team's mock haul: value against the board plus needs filled. Best haul first. */
export function teamHauls(e: MockEdition): TeamHaul[] {
  const by = new Map<string, MockEditionPick[]>();
  for (const p of e.picks) (by.get(p.team.code) ?? (by.set(p.team.code, []), by.get(p.team.code)!)).push(p);
  return [...by.values()].map((picks) => {
    const vals = picks.map((p) => pickValue(p.overall, p.prospect.rank));
    const needsFilled = picks.filter((p) => p.need).length;
    const score = vals.reduce((a, v) => a + v.units, 0) / picks.length + 0.45 * (needsFilled / picks.length);
    const best = picks.map((p, i) => ({ p, v: vals[i]! })).sort((a, b) => b.v.units - a.v.units)[0]!;
    const worst = picks.map((p, i) => ({ p, v: vals[i]! })).sort((a, b) => a.v.units - b.v.units)[0]!;
    const bits = [
      needsFilled ? `${needsFilled} ${needsFilled === 1 ? "need" : "needs"} filled` : "No listed need filled",
      best.v.units >= 0.8 ? `best value: ${best.p.prospect.name} at ${best.p.overall} (board ${best.p.prospect.rank})` : "",
      worst.v.units <= -1.2 ? `reach: ${worst.p.prospect.name} at ${worst.p.overall} (board ${worst.p.prospect.rank})` : "",
    ].filter(Boolean);
    const t = picks[0]!.team;
    const grade: LandingGrade = score >= 0.7 ? "A" : score >= 0.2 ? "B" : score >= -0.4 ? "C" : "D";
    return { code: t.code, name: t.name, logo: t.logo, picks, grade, needsFilled, line: `${bits.join("; ")}.`, score };
  }).sort((a, b) => b.score - a.score).map(({ score: _score, ...rest }) => rest);
}

/* ---------------- Class rating ---------------- */

export type ClassTier = "Elite" | "Strong" | "Average" | "Thin" | "Weak";
export interface ClassPick { pos: string; overall: number; grade: number | null }
export interface ClassRating {
  tier: ClassTier;
  /** 100 = the average of the past classes it's compared with. */
  index: number;
  basis: "grades" | "capital";
  past: { year: number; index: number }[];
  /** Football: fantasy positions in the first two rounds, this class vs the usual. */
  positions: { pos: string; count: number; usual: number }[];
  summary: string;
}

/** Fantasy draft capital of a class: the twelve most valuable rookie-draft players by where they went. */
export function fantasyCapital(sport: ScoutSport, picks: ClassPick[]) {
  return picks.map((p) => rookieScore(sport, p.pos, p.overall, null, false)).filter((s) => s > 0).sort((a, b) => b - a).slice(0, 12).reduce((a, b) => a + b, 0);
}
function topGrades(sport: ScoutSport, picks: ClassPick[]) {
  const fantasy = FANTASY_POS[sport];
  const g = picks.filter((p) => p.grade != null && (!fantasy || fantasy.includes(p.pos))).map((p) => p.grade!).sort((a, b) => b - a).slice(0, 10);
  return g.length >= 8 ? g.reduce((a, b) => a + b, 0) / g.length : null;
}
export const tierOf = (index: number): ClassTier => (index >= 112 ? "Elite" : index >= 104 ? "Strong" : index >= 96 ? "Average" : index >= 88 ? "Thin" : "Weak");

const TIER_LINE: Record<ClassTier, string> = {
  Elite: "One of the best classes in years. Early rookie picks are worth more than usual.",
  Strong: "Better than a normal class. First-round rookie picks carry extra value.",
  Average: "A normal class. Rookie picks are worth what they usually are.",
  Thin: "Lighter than usual. Rookie picks past the first few lose value fast.",
  Weak: "A down class. This is a year to trade rookie picks for proven players.",
};

/**
 * Rate a class against past ones. Grades are compared on a tight scale (a point
 * of average grade is a lot), capital on its own scale. Null when there is
 * nothing fair to compare: no past classes, or a sport where capital says
 * nothing (every class has the same picks) and grades are missing.
 */
export function rateClass(sport: ScoutSport, current: ClassPick[], past: { year: number; picks: ClassPick[] }[]): ClassRating | null {
  if (!past.length || !current.length) return null;
  const nowG = topGrades(sport, current);
  const pastG = past.map((p) => ({ year: p.year, v: topGrades(sport, p.picks) })).filter((p): p is { year: number; v: number } => p.v != null);
  let basis: ClassRating["basis"];
  let index: number;
  let pastIdx: { year: number; index: number }[];
  if (nowG != null && pastG.length >= 2) {
    basis = "grades";
    const avg = pastG.reduce((a, p) => a + p.v, 0) / pastG.length;
    // Grades move in a narrow band, so each point of average grade counts as four index points.
    const toIdx = (v: number) => Math.round(100 + (v - avg) * 4);
    index = toIdx(nowG);
    pastIdx = pastG.map((p) => ({ year: p.year, index: toIdx(p.v) }));
  } else if (sport === "nfl") {
    basis = "capital";
    const rows = past.map((p) => ({ year: p.year, v: fantasyCapital(sport, p.picks) })).filter((p) => p.v > 0);
    if (!rows.length) return null;
    const avg = rows.reduce((a, p) => a + p.v, 0) / rows.length;
    index = Math.round((fantasyCapital(sport, current) / avg) * 100);
    pastIdx = rows.map((p) => ({ year: p.year, index: Math.round((p.v / avg) * 100) }));
  } else return null;
  const fantasy = FANTASY_POS[sport] ?? [];
  const early = (picks: ClassPick[], pos: string) => picks.filter((p) => p.pos === pos && p.overall <= 64).length;
  const positions = fantasy.map((pos) => ({ pos, count: early(current, pos), usual: Math.round((past.reduce((a, p) => a + early(p.picks, pos), 0) / past.length) * 10) / 10 }));
  const tier = tierOf(index);
  return { tier, index, basis, past: pastIdx.sort((a, b) => b.year - a.year), positions, summary: TIER_LINE[tier] };
}

/* ---------------- What it means for one dynasty team ---------------- */

export type TankVerdict = "Push to win" | "Hold course" | "Lean into the rebuild" | "Tanking makes sense" | "Nothing to gain";
export interface TankInput {
  tier: ClassTier | null;
  teams: number;
  nowRank: number;
  futureRank: number;
  /** Still holds its own first-round rookie pick for this class. */
  ownsFirst: boolean;
  /** Projected slot of that pick (1 = first), when known. */
  slot: number | null;
  /** Who would be there at that slot in this month's mock. */
  target: string | null;
}
export interface TankRead { verdict: TankVerdict; /** 0–100: how much losing helps this team this year. */ heat: number; lines: string[] }

const TIER_HEAT: Record<ClassTier, number> = { Elite: 90, Strong: 72, Average: 50, Thin: 32, Weak: 18 };

export function tankRead(i: TankInput): TankRead {
  const third = Math.max(1, Math.ceil(i.teams / 3));
  const top = i.nowRank <= third, bottom = i.nowRank > i.teams - third;
  const tier = i.tier ?? "Average";
  const classLine = i.tier ? `This class rates ${i.tier.toLowerCase()}.` : "No class rating yet, so this assumes a normal class.";
  const pickLine = i.ownsFirst ? (i.slot ? `Your first projects at ${i.slot} of ${i.teams}${i.target ? `, where ${i.target} is the pick this month` : ""}.` : "You hold your own first.") : "You don't hold your own first, so a worse finish helps another team.";
  const heat = Math.round(TIER_HEAT[tier] * (bottom ? 1 : top ? 0.15 : 0.6) * (i.ownsFirst ? 1 : 0.1));
  if (!i.ownsFirst && !top) return { verdict: "Nothing to gain", heat, lines: [pickLine, "Play to win every week. If the roster can't, sell veterans for picks instead of losing on purpose."] };
  if (top) return { verdict: "Push to win", heat, lines: [`You're ${ord(i.nowRank)} of ${i.teams} right now.`, classLine, "Contenders pick late whatever the class. Use your picks as trade chips for help now."] };
  if (bottom) {
    if (tier === "Elite" || tier === "Strong") return { verdict: "Tanking makes sense", heat, lines: [`You're ${ord(i.nowRank)} of ${i.teams} right now.`, classLine, pickLine, "A top pick in this class is worth more than a few extra wins. Move aging starters now."] };
    if (tier === "Average") return { verdict: "Lean into the rebuild", heat, lines: [`You're ${ord(i.nowRank)} of ${i.teams} right now.`, classLine, pickLine, "A high pick helps, but it won't fix the roster alone. Sell veterans for more picks."] };
    return { verdict: "Hold course", heat, lines: [`You're ${ord(i.nowRank)} of ${i.teams} right now.`, classLine, pickLine, "A top pick is worth less than usual this year. Trading it for a proven young player is the better play."] };
  }
  if ((tier === "Elite" || tier === "Strong") && i.futureRank > i.teams / 2) return { verdict: "Lean into the rebuild", heat, lines: [`You're ${ord(i.nowRank)} now and ${ord(i.futureRank)} in future value.`, classLine, pickLine, "Stuck in the middle with a thin future: this is the class to get younger for."] };
  return { verdict: "Hold course", heat, lines: [`You're ${ord(i.nowRank)} of ${i.teams} right now.`, classLine, pickLine, "Not bad enough for a top pick, not out of the race. Play it out and decide at the deadline."] };
}

function ord(n: number) {
  const s = ["th", "st", "nd", "rd"], v = n % 100;
  return `${n}${s[(v - 20) % 10] ?? s[v] ?? s[0]}`;
}

/** Positions a fantasy roster is short at (football): thin rooms by dynasty value rank. */
export function rosterNeeds(roster: Incumbent[], superflex: boolean): string[] {
  const at = (pos: string) => roster.filter((r) => r.pos === pos && r.posRank != null).map((r) => r.posRank!).sort((a, b) => a - b);
  const out: string[] = [];
  const qb = at("QB");
  if ((qb[0] ?? 999) > 12 || (superflex && (qb[1] ?? 999) > 24)) out.push("QB");
  if (at("RB").filter((r) => r <= 24).length < 2) out.push("RB");
  if (at("WR").filter((r) => r <= 36).length < 3) out.push("WR");
  if ((at("TE")[0] ?? 999) > 12) out.push("TE");
  return out;
}

/* ---------------- What the screens get ---------------- */

export interface ScoutingHub {
  sport: ScoutSport;
  year: number;
  edition: MockEdition | null;
  editions: string[];
  board: ScoutProspect[];
  /** When there's no edition: what stopped it (shown to the site admin). */
  why?: string | undefined;
}

export interface ScoutingLeague {
  leagueId: string;
  leagueName: string;
  sport: string;
  superflex: boolean;
  teams: number;
  myTeamId: string | null;
  nextClass: number | null;
  nowRank: number | null;
  futureRank: number | null;
  window: string | null;
  /** My rookie picks for the next class: round, slot (when known) and whether it started as mine. */
  picks: { id: string; round: number; slot: number | null; own: boolean }[];
  /** Positions my roster is short at (football). */
  needs: string[];
  /** App player ids on my roster. */
  mine: string[];
  tank: TankRead | null;
}

export interface ProspectProfile {
  headshot: string;
  height: string;
  weight: string;
  age: string;
  classYear: string;
  birthPlace: string;
  season: { title: string; labels: string[]; values: string[] } | null;
  career: { title: string; labels: string[]; rows: { season: string; team: string; values: string[] }[] } | null;
}

/** The league's own rookie draft, projected: every next-class pick, who holds it, who goes there. */
export interface LeagueMockPick {
  pickId: string;
  round: number;
  slot: number | null;
  /** "1.04", or "R1" when the slot isn't known yet. */
  label: string;
  /** False while the slot is projected from the standings. */
  final: boolean;
  teamId: string;
  teamName: string;
  originalTeamName: string;
  traded: boolean;
  mine: boolean;
  rookie: {
    name: string; pos: string; team: string;
    /** How good his NFL landing spot is for fantasy (A–D). NOT a grade of the player. */
    grade: LandingGrade | null; label: string;
    /** The player himself as a rookie-draft asset, A+ to D, from talent and draft capital. Null when he is outside the mock. */
    prospectGrade: ProspectGrade | null;
    school: string; headshot: string | null; size: string;
    /** Overall board rank and rank at his position among mocked players; null when unknown. */
    boardRank: number | null; posRank: number | null;
    /** Where this month's mock sends him in the real draft. */
    nflPick: number | null; nflTeam: string | null;
    /** One line on the landing spot from the mock. */
    landing: string;
  } | null;
  /** Positions this fantasy team is thin at, and whether the player fills one. */
  needs: string[];
  fillsNeed: boolean;
  /** The pick's original team this season, e.g. "3-8, 11 of 12 in the standings". */
  record: string | null;
  /** Plain-language reasons for the slot and the player. */
  why: string[];
}
export interface LeagueRookieMock {
  leagueId: string;
  nextClass: number | null;
  /** Month of the mock the players come from, null when this class has no mock yet. */
  month: string | null;
  rule: string;
  picks: LeagueMockPick[];
  /** When no players are attached: the reason (shown to the site admin). */
  why?: string | undefined;
}

/* ---------------- Notes on each pick of a league's rookie mock ---------------- */

export interface RookieNoteIn {
  label: string;
  round: number;
  final: boolean;
  slotKnown: boolean;
  holder: string;
  orig: string;
  traded: boolean;
  /** "3-7, 10 of 12 in the standings" for the original team, when the season has results. */
  record: string | null;
  rookie: { name: string; pos: string; boardRank: number; posRank: number; nflTeam: string; nflPick: number; landing: string; landingLine: string } | null;
  /** Next player at his position on the board. */
  nextSamePos: { name: string; boardRank: number } | null;
  /** The next players in rookie order (who is there if he's gone). */
  fallback: string[];
  /** Set when the team's roster tipped a close call: the higher-ranked player it passed on. */
  needOver?: { name: string; pos: string } | null;
}

/**
 * Runs a league's rookie draft pick by pick. Talent decides; roster need only breaks
 * near-ties: a team looks at the best few players left, and a position it is thin at
 * gets a small lift (10%) among those within 12% of the best. So the clear best player
 * always goes (1.01 is never a need pick), and in the middle of a round a team short on
 * backs takes the back over a receiver graded about the same.
 */
export function simulateRookieDraft<T extends { id: string; pos: string }>(
  order: T[],
  picks: { needs: string[] }[],
  scoreOf: (r: T) => number,
): { chosen: T | null; passed: T | null; next: T[] }[] {
  const left = [...order];
  return picks.map((pick) => {
    const best = left[0];
    if (!best) return { chosen: null, passed: null, next: [] };
    const top = scoreOf(best);
    let at = 0, bestW = top * (pick.needs.includes(best.pos) ? 1.1 : 1);
    // Players without a score (past the end of the mock) go strictly in order.
    if (top > 0) {
      left.slice(1, 4).forEach((r, k) => {
        const s = scoreOf(r);
        if (s < top * 0.88) return;
        const w = s * (pick.needs.includes(r.pos) ? 1.1 : 1);
        if (w > bestW) { bestW = w; at = k + 1; }
      });
    }
    const chosen = left.splice(at, 1)[0]!;
    return { chosen, passed: at > 0 ? best : null, next: left.slice(0, 2) };
  });
}

const POS_WORD: Record<string, string> = { QB: "quarterback", RB: "running back", WR: "receiver", TE: "tight end" };
const nth = (n: number) => { const s = ["th", "st", "nd", "rd"], v = n % 100; return `${n}${s[(v - 20) % 10] ?? s[v] ?? s[0]}`; };
function seedOf(s: string) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }

/**
 * Two to four short lines per pick: why this player (from the board: rank, position rank,
 * the gap to the next player at his position), where the mock lands him and what that
 * means, why the pick sits where it does, and who is next if he's gone. Every sentence
 * comes from the facts passed in. No two picks open the same way, and a wording is
 * reused only when the list is longer than the wordings.
 */
export function rookieMockNotes(picks: RookieNoteIn[], ctx: { superflex: boolean; seed: string }): string[][] {
  const opened = new Set<string>();
  const used = new Map<string, number>();
  const choose = (key: string, options: string[], salt: number) => {
    const start = (seedOf(`${ctx.seed}:${key}:${salt}`) + (used.get(key) ?? 0)) % options.length;
    used.set(key, (used.get(key) ?? 0) + 1);
    for (let k = 0; k < options.length; k++) {
      const text = options[(start + k) % options.length]!;
      const open = text.split(" ").slice(0, 3).join(" ");
      if (!opened.has(open)) { opened.add(open); return text; }
    }
    return options[start]!;
  };
  return picks.map((p, i) => {
    const lines: string[] = [];
    const r = p.rookie;
    if (r) {
      const word = POS_WORD[r.pos] ?? r.pos;
      const tag = `${r.pos}${r.posRank}`;
      const gap = p.nextSamePos ? p.nextSamePos.boardRank - r.boardRank : 0;
      let head: string;
      if (r.pos !== "QB" && r.boardRank <= 5) {
        head = choose("blue", [
          `${r.name} is the No. ${r.boardRank} player in the whole class. A ${word} that high on an NFL board is rare, and he goes here whatever the roster looks like.`,
          `No. ${r.boardRank} on the board at ${word}. Whoever holds this pick takes ${r.name} and doesn't look at need.`,
          `A top-five player in the class who plays ${word}: ${r.name}, No. ${r.boardRank} overall. This is a talent pick, not a need pick.`,
        ], i);
      } else if (r.pos === "QB" && ctx.superflex) {
        head = choose("qbsf", [
          `Superflex pushes quarterbacks up: ${r.name} is QB${r.posRank} in the class and No. ${r.boardRank} on the board.`,
          `${r.name}, QB${r.posRank} on the board, goes earlier here than he would in a one-quarterback league.`,
          `With two quarterback spots to fill, QB${r.posRank} matters: ${r.name} is No. ${r.boardRank} overall.`,
        ], i);
      } else if (r.pos === "QB") {
        head = choose("qb1", [
          `One quarterback starts in this league, so ${r.name} waits: QB${r.posRank} in the class, No. ${r.boardRank} on the board.`,
          `${r.name} is No. ${r.boardRank} on the NFL board but only QB${r.posRank} matters so much when each team starts one.`,
        ], i);
      } else if (gap >= 10 && p.nextSamePos) {
        head = choose("gap", [
          `The next ${word} on the board, ${p.nextSamePos.name}, is ${gap} spots behind ${r.name} (No. ${r.boardRank}). Pass here and the position falls off.`,
          `${r.name} (${tag}, No. ${r.boardRank}) is ${gap} board spots clear of ${p.nextSamePos.name}, the next ${word}.`,
          `After ${r.name} there is a ${gap}-spot drop to the next ${word}, ${p.nextSamePos.name}.`,
        ], i);
      } else if (r.posRank === 1) {
        head = choose("first", [
          `First ${word} off the board: ${r.name}, No. ${r.boardRank} in the class.`,
          `${r.name} is the top ${word} in the class at No. ${r.boardRank} overall.`,
        ], i);
      } else {
        head = choose("plain", [
          `${r.name} is ${tag} in the class, No. ${r.boardRank} on the board.`,
          `The board has ${r.name} at No. ${r.boardRank}, the ${nth(r.posRank)} ${word}.`,
          `${tag} in this class and No. ${r.boardRank} overall: ${r.name}.`,
          `At No. ${r.boardRank} on the board, ${r.name} is the ${nth(r.posRank)} ${word} available.`,
        ], i);
      }
      lines.push(head);
      lines.push(choose("land", [
        `The mock sends him to ${r.nflTeam} at pick ${r.nflPick}. ${r.landingLine}`,
        `Mocked to ${r.nflTeam} at ${r.nflPick}: ${r.landing.toLowerCase()}. ${r.landingLine}`,
        `${r.nflTeam} at pick ${r.nflPick} in this month's mock. ${r.landingLine}`,
        `Pick ${r.nflPick} to ${r.nflTeam} this month. ${r.landingLine}`,
      ], i));
    }
    if (r && p.needOver) {
      const word = POS_WORD[r.pos] ?? r.pos;
      lines.push(choose("need", [
        `${p.needOver.name} (${p.needOver.pos}) grades a touch higher, but it's close and ${p.holder} are thin at ${word}. Roster tips it.`,
        `A close call with ${p.needOver.name} (${p.needOver.pos}). ${p.holder} need a ${word} more, so ${r.name} gets the nod.`,
        `On talent alone it's ${p.needOver.name} (${p.needOver.pos}) by a hair. ${p.holder}'s roster is short at ${word}, which swings it.`,
      ], i));
    }
    const whose = p.round === 1 ? "first" : `round-${p.round} pick`;
    if (!p.slotKnown) lines.push(`${p.holder}'s slot in round ${p.round} isn't known yet.`);
    else if (p.final) lines.push(p.traded ? `${p.holder} pick at ${p.label} with ${p.orig}'s ${whose}. The order is set.` : `${p.holder} pick at ${p.label}. The order is set.`);
    else if (p.traded) lines.push(p.record ? `${p.holder} hold ${p.orig}'s ${whose}. ${p.orig} are ${p.record}, which puts it at ${p.label} for now.` : `${p.holder} hold ${p.orig}'s ${whose}, projected at ${p.label}.`);
    else lines.push(p.record ? choose("slot", [`${p.orig} are ${p.record}. That puts their ${whose} at ${p.label} today.`, `At ${p.record}, ${p.orig} would pick ${p.label}.`, `${p.label} for now: ${p.orig} are ${p.record}.`], i) : `Projected at ${p.label} from ${p.orig}'s spot in the rookie order.`);
    if (r && p.fallback.length) lines.push(p.fallback.length > 1 ? choose("next", [`If he's gone: ${p.fallback[0]}, then ${p.fallback[1]}.`, `Next in line here: ${p.fallback[0]} or ${p.fallback[1]}.`, `Without him, it's ${p.fallback[0]} or ${p.fallback[1]}.`], i) : `If he's gone: ${p.fallback[0]}.`);
    return lines;
  });
}

export const monthKey = (now = new Date()) => {
  const et = new Date(now.getTime() - 5 * 3600_000);
  return `${et.getUTCFullYear()}-${String(et.getUTCMonth() + 1).padStart(2, "0")}`;
};
export function monthLabel(key: string) {
  const [y, m] = key.split("-").map(Number);
  return `${["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"][(m ?? 1) - 1] ?? ""} ${y}`;
}
