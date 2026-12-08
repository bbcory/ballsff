/**
 * Scouting (pure): the BB weekly mock draft, the class rating and the tank read.
 *
 * - buildMock: one mock per sport per week (new every Tuesday, Eastern; editions
 *   before Dec 2026 were monthly). Order = today's standings, worst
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
import { byRole } from "./job-holder";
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
export interface MockMove {
  id: string; name: string; pos: string; from: number; to: number;
  /** Team taking him now and in the edition before (names). Absent on editions built before Dec 2026. */
  team?: string; fromTeam?: string;
  /** His board rank then and now. */
  boardFrom?: number; boardTo?: number;
  /** Why he moved, most important first. Every line comes from the two editions. */
  why?: string[];
}
/** A rookie's place in rookie-draft order (1 = first), last edition and this one, in both formats. */
export interface RookieMove { id: string; name: string; pos: string; from: number; to: number; fromSf: number; toSf: number; why: string[] }
export interface EditionSummary { headline: string; lines: string[] }

export interface MockEdition {
  sport: ScoutSport;
  year: number;
  /** The edition's key: the Tuesday its week starts ("2026-12-01"). Editions before Dec 2026 were monthly ("2026-11"). */
  month: string;
  builtAt: string;
  picks: MockEditionPick[];
  /** Fantasy-relevant picks in rookie-draft order (1QB order; scoreSf re-sorts for superflex). */
  rookies: MockRookie[];
  /** Biggest changes from the edition before. */
  risers: MockMove[];
  fallers: MockMove[];
  rating: ClassRating | null;
  /** Key of the edition this one is compared with (absent on editions built before Dec 2026). */
  prev?: string | null;
  /** Which version of the mock's rules built it (MOCK_RULES); absent = 1. */
  rules?: number;
  /** In the mock now and not before / in it before and not now. */
  entered?: { id: string; name: string; pos: string; to: number; team: string }[];
  dropped?: { id: string; name: string; pos: string; from: number }[];
  /** Rookie-draft order changes, biggest first. */
  rookieMoves?: RookieMove[];
  /** What changed, in a few lines. */
  summary?: EditionSummary;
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
    // One tight end starts. A top-12 one, or a young one already in the top 20, means the job is
    // taken: the mock had Cleveland spending a second-round pick on a tight end while its best
    // offensive player was one (Dec 8, 2026). An older starter in the teens leaves the door ajar.
    TE: te <= 12 || (te <= 20 && (te1?.age ?? 99) <= 25) ? 0.2 : te <= 20 ? 0.7 : 1.3,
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

/** How much a position counts when the draft feed lists a team's needs and leaves it off. */
export const OFF_LIST = 0.7;
/** Bumped whenever the mock's rules change, so the saved edition for the week is rebuilt once. */
export const MOCK_RULES = 3;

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
    // Who holds each job: an injured star keeps his, a healthy name with no role counts for less,
    // and a plain starter carrying the work fills the spot (job-holder.ts).
    const roster = sport === "nfl" ? byRole(input.rosters.get(slot.team.code) ?? []).roster : input.rosters.get(slot.team.code) ?? [];
    const spent = input.recent?.get(slot.team.code) ?? [];
    const needs = teamNeeds(sport, roster, spent);
    // Listed needs cover every position; a roster that is already strong there still wins the argument.
    for (const raw of input.feedNeeds?.get(slot.team.code) ?? []) { const pos = posGroup(raw); if ((needs[pos] ?? 1) >= 0.8) needs[pos] = Math.max(needs[pos] ?? 1, 1.6); }
    // The outside check: when the draft feed lists this team's open needs and a position is not
    // among them, the feed is saying the job is filled. Our own read of the roster can be wrong
    // (a missing player, a stale value), so the feed gets a vote: that position counts for less.
    const listed = new Set((input.feedNeeds?.get(slot.team.code) ?? []).map(posGroup));
    if (listed.size >= 2) for (const pos of Object.keys(needs)) if (!listed.has(pos)) needs[pos] = (needs[pos] ?? 1) * OFF_LIST;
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
  const base: MockEdition = { sport, year: input.year, month: input.month, builtAt: input.builtAt, picks, rookies, risers: [], fallers: [], rating: input.rating ?? null };
  return { ...base, ...compareEditions(base, input.previous ?? null) };
}

/* ---------------- What changed since the edition before ---------------- */

const MOVERS = 6;
const names = (list: string[]) => (list.length <= 1 ? list.join("") : `${list.slice(0, -1).join(", ")} and ${list[list.length - 1]}`);
/** A move counts once it is bigger than noise at that depth: two spots at the top, more further down. */
const movedEnough = (from: number, to: number) => Math.abs(from - to) >= Math.max(2, Math.round(Math.min(from, to) * 0.12));

/** Why one player sits where he does now and not where he did. Facts from the two editions only. */
function moveWhy(was: MockEditionPick, now: MockEditionPick, prev: MockEdition, cur: MockEdition): string[] {
  const lines: string[] = [];
  const bf = Math.round(was.prospect.rank), bt = Math.round(now.prospect.rank);
  if (bf !== bt) lines.push(`The board moved him from No. ${bf} to No. ${bt}.`);
  const up = now.overall < was.overall;
  if (was.team.code === now.team.code) {
    lines.push(`${now.team.name} still take him, but they pick ${now.overall} now, not ${was.overall}: the standings moved the order.`);
  } else {
    const theirs = cur.picks.find((p) => p.team.code === was.team.code && p.round === was.round);
    const instead = theirs ? (theirs.overall < now.overall ? ` ${was.team.name} had him at ${was.overall}; they pick ${theirs.overall} now and take ${theirs.prospect.name} (${theirs.prospect.pos}).` : ` ${was.team.name} had him at ${was.overall}; he is gone before they pick at ${theirs.overall}.`) : "";
    lines.push(`${now.team.name} take him at ${now.overall}${now.need ? `, a need at ${now.prospect.pos}` : ""}.${instead}`);
    const slotBefore = prev.picks.find((p) => p.team.code === now.team.code && p.round === now.round)?.overall;
    if (slotBefore != null && Math.abs(slotBefore - now.overall) >= 2) lines.push(`${now.team.name} moved from pick ${slotBefore} to pick ${now.overall} in the order.`);
  }
  const then = new Map(prev.picks.map((p) => [p.prospect.id, p.overall]));
  const passed = cur.picks
    .filter((p) => { const o = then.get(p.prospect.id); return o != null && (up ? o < was.overall && p.overall > now.overall : o > was.overall && p.overall < now.overall); })
    .sort((a, b) => a.overall - b.overall).slice(0, 2).map((p) => p.prospect.name);
  if (passed.length) lines.push(up ? `Jumps ${names(passed)}, who went ahead of him before.` : `${names(passed)} now go ahead of him.`);
  return lines.slice(0, 3);
}

function rookieWhy(was: MockRookie, now: MockRookie, prev: MockEdition, cur: MockEdition): string[] {
  const lines: string[] = [];
  const bf = prev.picks.find((p) => p.prospect.id === now.id)?.prospect.rank, bt = cur.picks.find((p) => p.prospect.id === now.id)?.prospect.rank;
  if (bf != null && bt != null && Math.round(bf) !== Math.round(bt)) lines.push(`Board rank ${Math.round(bf)} to ${Math.round(bt)}.`);
  if (was.team !== now.team) lines.push(`Mocked to ${now.team} at ${now.overall} now (${was.team} at ${was.overall} before)${now.grade && now.label ? `: ${now.label.toLowerCase()}` : ""}.`);
  else if (Math.abs(was.overall - now.overall) >= 3) lines.push(`Still mocked to ${now.team}, at pick ${now.overall} now (${was.overall} before).`);
  if (was.grade && now.grade && was.grade !== now.grade) lines.push(`Landing grade ${was.grade} to ${now.grade}.`);
  if (!lines.length) lines.push("His own mock didn't change. Players around him moved.");
  return lines;
}

/**
 * Everything an edition says about the one before it: movers with reasons, who entered
 * and left the mock, rookie-order changes and the short summary. With no earlier edition
 * of the same class there is nothing to compare, and the summary says so.
 */
export function compareEditions(cur: MockEdition, previous: MockEdition | null): Pick<MockEdition, "risers" | "fallers" | "prev" | "entered" | "dropped" | "rookieMoves" | "summary"> {
  const prev = previous && previous.year === cur.year && previous.sport === cur.sport ? previous : null;
  const top = cur.picks[0]!;
  const lines: string[] = [];
  const value = cur.picks.map((p) => ({ p, v: pickValue(p.overall, p.prospect.rank) })).filter((x) => x.v.units >= 0.8).sort((a, b) => b.v.units - a.v.units || a.p.overall - b.p.overall)[0];
  const round1 = (e: MockEdition, pos: string) => e.picks.filter((p) => p.round === 1 && p.prospect.pos === pos).length;
  const fantasy = FANTASY_POS[cur.sport] ?? [];
  const many = (n: number, one: string, more: string) => `${n} ${n === 1 ? one : more}`;
  const WORDS: Record<string, [string, string]> = { QB: ["quarterback", "quarterbacks"], RB: ["running back", "running backs"], WR: ["receiver", "receivers"], TE: ["tight end", "tight ends"] };
  const roundLine = fantasy.length ? `Round 1 has ${names(fantasy.map((pos) => many(round1(cur, pos), WORDS[pos]?.[0] ?? pos, WORDS[pos]?.[1] ?? pos)))}.` : "";
  if (!prev) {
    lines.push(`${top.team.name} pick first and take ${top.prospect.name} (${top.prospect.pos}, ${top.prospect.school}).`);
    if (roundLine) lines.push(roundLine);
    if (value) lines.push(`Best value: ${value.p.prospect.name} at ${value.p.overall} (No. ${Math.round(value.p.prospect.rank)} on the board).`);
    lines.push("First edition for this class, so there is nothing to compare yet. Movement shows from the next one.");
    return { risers: [], fallers: [], prev: null, entered: [], dropped: [], rookieMoves: [], summary: { headline: `${top.prospect.name} goes first`, lines } };
  }
  const was = new Map(prev.picks.map((p) => [p.prospect.id, p]));
  const here = new Set(cur.picks.map((p) => p.prospect.id));
  const moves: MockMove[] = cur.picks.flatMap((p) => {
    const b = was.get(p.prospect.id);
    if (!b || !movedEnough(b.overall, p.overall)) return [];
    return [{ id: p.prospect.id, name: p.prospect.name, pos: p.prospect.pos, from: b.overall, to: p.overall, team: p.team.name, fromTeam: b.team.name, boardFrom: Math.round(b.prospect.rank), boardTo: Math.round(p.prospect.rank), why: moveWhy(b, p, prev, cur) }];
  });
  const risers = moves.filter((m) => m.to < m.from).sort((a, b) => (b.from - b.to) - (a.from - a.to) || a.to - b.to).slice(0, MOVERS);
  const fallers = moves.filter((m) => m.to > m.from).sort((a, b) => (b.to - b.from) - (a.to - a.from) || a.to - b.to).slice(0, MOVERS);
  const entered = cur.picks.filter((p) => !was.has(p.prospect.id)).map((p) => ({ id: p.prospect.id, name: p.prospect.name, pos: p.prospect.pos, to: p.overall, team: p.team.name }));
  const dropped = prev.picks.filter((p) => !here.has(p.prospect.id)).map((p) => ({ id: p.prospect.id, name: p.prospect.name, pos: p.prospect.pos, from: p.overall }));

  // Rookie-draft order, both formats.
  const rank = (e: MockEdition, sf: boolean) => new Map([...e.rookies].sort((a, b) => (sf ? b.scoreSf - a.scoreSf : b.score - a.score)).map((r, i) => [r.id, i + 1]));
  const r0 = rank(prev, false), r1 = rank(cur, false), s0 = rank(prev, true), s1 = rank(cur, true);
  const prevRookie = new Map(prev.rookies.map((r) => [r.id, r]));
  const rookieMoves: RookieMove[] = cur.rookies.flatMap((r) => {
    const b = prevRookie.get(r.id);
    const from = r0.get(r.id), to = r1.get(r.id)!, fromSf = s0.get(r.id), toSf = s1.get(r.id)!;
    if (!b || from == null || fromSf == null) return [];
    if (Math.min(from, to, fromSf, toSf) > 36 || (Math.abs(from - to) < 2 && Math.abs(fromSf - toSf) < 2)) return [];
    return [{ id: r.id, name: r.name, pos: r.pos, from, to, fromSf, toSf, why: rookieWhy(b, r, prev, cur) }];
  }).sort((a, b) => Math.max(Math.abs(b.from - b.to), Math.abs(b.fromSf - b.toSf)) - Math.max(Math.abs(a.from - a.to), Math.abs(a.fromSf - a.toSf)) || a.to - b.to).slice(0, 16);

  const before = prev.picks[0]!;
  const sameTop = before.prospect.id === top.prospect.id;
  lines.push(sameTop
    ? `${top.prospect.name} (${top.prospect.pos}, ${top.prospect.school}) is still the first pick${before.team.code === top.team.code ? `, to ${top.team.name}` : `, now to ${top.team.name}`}.`
    : `New first pick: ${top.team.name} take ${top.prospect.name} (${top.prospect.pos}). Before it was ${before.prospect.name} to ${before.team.name}.`);
  if (before.team.code !== top.team.code) lines.push(`${top.team.name} hold the first pick now. ${before.team.name} had it and pick ${cur.picks.find((p) => p.team.code === before.team.code)?.overall ?? "later"} now.`);
  else {
    const five = (e: MockEdition) => e.picks.slice(0, 5).map((p) => p.team);
    const fresh = five(cur).filter((t) => !five(prev).some((o) => o.code === t.code)).map((t) => t.name);
    if (fresh.length) lines.push(`New in the top five of the order: ${names(fresh)}.`);
  }
  if (risers[0]) lines.push(`Biggest riser: ${risers[0].name} (${risers[0].pos}), ${risers[0].from} to ${risers[0].to}. ${risers[0].why?.[0] ?? ""}`.trim());
  if (fallers[0]) lines.push(`Biggest faller: ${fallers[0].name} (${fallers[0].pos}), ${fallers[0].from} to ${fallers[0].to}. ${fallers[0].why?.[0] ?? ""}`.trim());
  if (!risers.length && !fallers.length) lines.push("Nobody moved more than a spot or two: the order and the board held.");
  if (roundLine) {
    const swing = fantasy.map((pos) => ({ pos, d: round1(cur, pos) - round1(prev, pos) })).sort((a, b) => Math.abs(b.d) - Math.abs(a.d))[0];
    lines.push(swing && swing.d !== 0 ? `${roundLine} That is ${many(Math.abs(swing.d), WORDS[swing.pos]?.[0] ?? swing.pos, WORDS[swing.pos]?.[1] ?? swing.pos)} ${swing.d > 0 ? "more" : "fewer"} than before.` : roundLine);
  }
  if (value) lines.push(`Best value: ${value.p.prospect.name} at ${value.p.overall} (No. ${Math.round(value.p.prospect.rank)} on the board).`);
  if (entered.length || dropped.length) lines.push([entered.length ? `New to the mock: ${names(entered.slice(0, 3).map((x) => x.name))}${entered.length > 3 ? ` and ${entered.length - 3} more` : ""}.` : "", dropped.length ? `Out: ${names(dropped.slice(0, 3).map((x) => x.name))}${dropped.length > 3 ? ` and ${dropped.length - 3} more` : ""}.` : ""].filter(Boolean).join(" "));
  const headline = !sameTop ? `New No. 1: ${top.prospect.name}` : risers[0] ? `${risers[0].name} climbs ${risers[0].from - risers[0].to} spots` : fallers[0] ? `${fallers[0].name} slides ${fallers[0].to - fallers[0].from} spots` : `${top.prospect.name} holds at No. 1`;
  return { risers, fallers, prev: prev.month, entered, dropped, rookieMoves, summary: { headline, lines } };
}

/* ---------------- The class for fantasy, from one edition ---------------- */

export interface RookieDigest {
  /** Rookie-draft order for the format, with the slot label in a league of this size. */
  top: (MockRookie & { slot: string })[];
  up: (RookieMove & { spots: number })[];
  down: (RookieMove & { spots: number })[];
  best: MockRookie[];
  tough: MockRookie[];
  lines: string[];
}

/** What a dynasty manager needs from an edition, in the league's format and size. */
export function rookieDigest(e: MockEdition, superflex: boolean, teams: number): RookieDigest {
  const n = Math.max(2, teams);
  const order = [...e.rookies].sort((a, b) => (superflex ? b.scoreSf - a.scoreSf : b.score - a.score));
  const slot = (i: number) => `${Math.floor(i / n) + 1}.${String((i % n) + 1).padStart(2, "0")}`;
  const top = order.slice(0, 6).map((r, i) => ({ ...r, slot: slot(i) }));
  const moved = (e.rookieMoves ?? []).map((m) => ({ ...m, spots: superflex ? m.fromSf - m.toSf : m.from - m.to })).filter((m) => Math.abs(m.spots) >= 2);
  const up = moved.filter((m) => m.spots > 0).sort((a, b) => b.spots - a.spots).slice(0, 5);
  const down = moved.filter((m) => m.spots < 0).sort((a, b) => a.spots - b.spots).slice(0, 5);
  const early = order.slice(0, n * 2);
  const best = early.filter((r) => r.grade === "A").slice(0, 4);
  const tough = early.filter((r) => r.grade === "D").slice(0, 4);
  const lines: string[] = [];
  const first = order[0];
  if (first) lines.push(`${first.name} (${first.pos}) is the 1.01 ${superflex ? "in superflex" : "in one-quarterback leagues"}. The mock sends him to ${first.team} at pick ${first.overall}.`);
  const count = new Map<string, number>();
  for (const r of order.slice(0, n)) count.set(r.pos, (count.get(r.pos) ?? 0) + 1);
  if (order.length >= n) lines.push(`Round 1 of a ${n}-team rookie draft: ${[...count.entries()].sort((a, b) => b[1] - a[1]).map(([pos, c]) => `${c} ${pos}`).join(", ")}.`);
  if (best.length) lines.push(`Best landing spots in the first two rounds: ${names(best.map((r) => `${r.name} (${r.team})`))}.`);
  if (tough.length) lines.push(`Toughest landing spots: ${names(tough.map((r) => `${r.name} (${r.team})`))}.`);
  if (up[0]) lines.push(`Biggest rookie riser: ${up[0].name} (${up[0].pos}), up ${up[0].spots} to ${slot((superflex ? up[0].toSf : up[0].to) - 1)}. ${up[0].why[0] ?? ""}`.trim());
  if (down[0]) lines.push(`Biggest rookie faller: ${down[0].name} (${down[0].pos}), down ${-down[0].spots} to ${slot((superflex ? down[0].toSf : down[0].to) - 1)}. ${down[0].why[0] ?? ""}`.trim());
  return { top, up, down, best, tough, lines };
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

/** Each team's mock haul: value against the board plus needs filled. In draft order (each team's first pick). */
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
  }).sort((a, b) => Math.min(...a.picks.map((p) => p.overall)) - Math.min(...b.picks.map((p) => p.overall))).map(({ score: _score, ...rest }) => rest);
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
  /** Who would be there at that slot in this week's mock. */
  target: string | null;
}
export interface TankRead { verdict: TankVerdict; /** 0–100: how much losing helps this team this year. */ heat: number; lines: string[] }

const TIER_HEAT: Record<ClassTier, number> = { Elite: 90, Strong: 72, Average: 50, Thin: 32, Weak: 18 };

export function tankRead(i: TankInput): TankRead {
  const third = Math.max(1, Math.ceil(i.teams / 3));
  const top = i.nowRank <= third, bottom = i.nowRank > i.teams - third;
  const tier = i.tier ?? "Average";
  const classLine = i.tier ? `This class rates ${i.tier.toLowerCase()}.` : "No class rating yet, so this assumes a normal class.";
  const pickLine = i.ownsFirst ? (i.slot ? `Your first projects at ${i.slot} of ${i.teams}${i.target ? `, where ${i.target} is the pick this week` : ""}.` : "You hold your own first.") : "You don't hold your own first, so a worse finish helps another team.";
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
    /** The draft feed's id for him (the same id Prospects stores), for matching without names. Absent on copies saved before Dec 4, 2026. */
    id?: string | undefined;
    name: string; pos: string; team: string;
    /** How good his NFL landing spot is for fantasy (A–D). NOT a grade of the player. */
    grade: LandingGrade | null; label: string;
    /** The player himself as a rookie-draft asset, A+ to D, from talent and draft capital. Null when he is outside the mock. */
    prospectGrade: ProspectGrade | null;
    school: string; headshot: string | null; size: string;
    /** Overall board rank and rank at his position among mocked players; null when unknown. */
    boardRank: number | null; posRank: number | null;
    /** Where this week's mock sends him in the real draft. */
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
  /** Key of the edition the changes are measured against, when there is one. */
  since?: string | null;
  /** Picks whose player changed since that edition (same pick order, last edition's players). */
  changes?: LeagueMockChange[];
  /** The league's mock in a few lines. */
  digest?: string[];
}
export interface LeagueMockChange {
  label: string; teamName: string; mine: boolean;
  now: { name: string; pos: string };
  was: { name: string; pos: string };
  /** Where the player who was here goes now ("1.07"), or null when he is out of the league's draft. */
  wasNow: string | null;
}

/**
 * A league's rookie mock in a few lines: the first pick, the manager's own picks, how many
 * fill a thin spot, and how much changed since the edition before.
 */
export function leagueMockDigest(picks: LeagueMockPick[], changes: LeagueMockChange[], since: string | null): string[] {
  const lines: string[] = [];
  const first = picks.find((p) => p.rookie && p.slot != null);
  if (first?.rookie) lines.push(`${first.label}: ${first.mine ? "you take" : `${first.teamName} take`} ${first.rookie.name} (${first.rookie.pos}${first.rookie.nflTeam ? `, mocked to ${first.rookie.nflTeam}` : ""}).`);
  const mine = picks.filter((p) => p.mine);
  const withPlayer = mine.filter((p) => p.rookie);
  if (!mine.length) lines.push("You hold no pick in this class.");
  else if (withPlayer.length) {
    lines.push(`Your picks: ${withPlayer.slice(0, 4).map((p) => `${p.label} ${p.rookie!.name} (${p.rookie!.pos})`).join(", ")}${withPlayer.length > 4 ? `, plus ${withPlayer.length - 4} more` : ""}.`);
    const fits = withPlayer.filter((p) => p.fillsNeed).length;
    if (fits) lines.push(`${fits} of your ${withPlayer.length} ${withPlayer.length === 1 ? "pick fills" : "picks fill"} a thin spot on your roster.`);
  } else lines.push(`You hold ${mine.length} ${mine.length === 1 ? "pick" : "picks"}. Players attach once the slots are known.`);
  if (since) {
    const yours = changes.filter((c) => c.mine);
    lines.push(changes.length ? `Since ${editionLabel(since)}: ${changes.length} ${changes.length === 1 ? "pick has" : "picks have"} a different player${yours.length ? `, ${yours.length} of them yours` : ", none of them yours"}.` : `Since ${editionLabel(since)}: no pick in the first two rounds changed.`);
  }
  return lines;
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
        `${r.nflTeam} at pick ${r.nflPick} in this week's mock. ${r.landingLine}`,
        `Pick ${r.nflPick} to ${r.nflTeam} this week. ${r.landingLine}`,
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
/** The Tuesday (Eastern) that starts the mock's week: "2026-12-01". A new edition is built for each one. */
export const weekKey = (now = new Date()) => {
  const et = new Date(now.getTime() - 5 * 3600_000);
  const back = (et.getUTCDay() + 5) % 7;
  return new Date(Date.UTC(et.getUTCFullYear(), et.getUTCMonth(), et.getUTCDate() - back)).toISOString().slice(0, 10);
};
export const isEditionKey = (s: unknown): s is string => typeof s === "string" && /^\d{4}-\d{2}(-\d{2})?$/.test(s);
const editionDay = (key: string) => Date.parse(`${key.length === 7 ? `${key}-01` : key}T00:00:00Z`);
/** "Week of Dec 1" for weekly editions, "November 2026" for the older monthly ones. */
export function editionLabel(key: string) {
  if (key.length === 7) return monthLabel(key);
  const d = new Date(editionDay(key));
  return `Week of ${["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][d.getUTCMonth()] ?? ""} ${d.getUTCDate()}`;
}
/**
 * The edition a new one is compared with: the newest one at least six days older, so a
 * weekly edition is never measured against a monthly one published the day before.
 */
export function previousEdition(keys: string[], key: string): string | null {
  const older = keys.filter((k) => k < key).sort().reverse();
  return older.find((k) => editionDay(k) <= editionDay(key) - 6 * 86_400_000) ?? older[0] ?? null;
}
export function monthLabel(key: string) {
  const [y, m] = key.split("-").map(Number);
  return `${["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"][(m ?? 1) - 1] ?? ""} ${y}`;
}
