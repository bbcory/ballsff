/**
 * Rookie Board for a dynasty league (Scouting hub Phase 2; plan: Claude doc "BB Sports —
 * Dynasty Scouting Hub Plan"). Pure, tested in tests/rookie-fit.test.ts.
 *
 * Three orders of the same class:
 *   overall  the class on its own: pro-draft rookieScore in a standard one-quarterback league,
 *            nudged by how the BB Prospect Grade differs from the outside board.
 *   league   the same score for THIS league's rules: superflex, TE premium, points per catch
 *            and how many of each position start.
 *   mine     the league score moved for the manager's own roster: thin spots up, crowded ones down.
 *
 * Every move is kept as a `why` line with its size, so the screen can show what pushed a player
 * up or down. The base is the same rookieScore that prices rookie picks (dynasty.server
 * classScores) and orders the league rookie mock, so the hub does not disagree with them.
 */
import { rookieScore, type Incumbent, type LandingGrade } from "./pro-draft";

export const FIT_POS = ["QB", "RB", "WR", "TE"] as const;
export type FitPos = (typeof FIT_POS)[number];
const isFitPos = (p: string): p is FitPos => (FIT_POS as readonly string[]).includes(p);

export interface FitProspect {
  id: string; name: string; pos: string; school: string;
  /** Outside board rank (1 = best), when he is on it. */
  boardRank: number | null;
  /** Where the newest mock sends him, when it reaches him. */
  mockPick: number | null;
  /** Landing-spot grade from that mock, when there is one. */
  landing: LandingGrade | null;
  /** The BB Prospect Grade's rank in the class, when graded. */
  gradeRank: number | null;
}
export interface LeagueRules {
  superflex: boolean;
  /** Points per catch (0, 0.5, 1). */
  ppr: number;
  /** Extra points per catch for tight ends. */
  tePremium: number;
  /** Dedicated starting spots per position (flex spots not counted). */
  starters: Record<FitPos, number>;
  teams: number;
}
export interface Why { text: string; pct: number }
export type FitTag = "Need" | "Fit" | "Luxury";
export interface FitRow {
  id: string; name: string; pos: FitPos; school: string;
  overall: number; league: number; mine: number;
  rank: { overall: number; league: number; mine: number };
  tier: { overall: number; league: number; mine: number };
  tag: FitTag;
  why: { overall: Why[]; league: Why[]; mine: Why[] };
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const pct = (mult: number) => Math.round((mult - 1) * 100);

/** Standard lineup the base score assumes. */
const STANDARD: Record<FitPos, number> = { QB: 1, RB: 2, WR: 2, TE: 1 };

/** Where he is expected to be picked: the mock's slot, else the board rank, else far down. */
const slotOf = (p: FitProspect) => p.mockPick ?? (p.boardRank != null ? Math.round(p.boardRank * 1.15) : 260);

/** The class on its own, in a standard one-quarterback league. 0 = not a rookie-draft player. */
export function overallScore(p: FitProspect): { score: number; why: Why[] } {
  if (!isFitPos(p.pos)) return { score: 0, why: [] };
  const base = rookieScore("nfl", p.pos, slotOf(p), p.landing, false, p.boardRank);
  const why: Why[] = [];
  if (p.boardRank != null) why.push({ text: `Outside board: #${p.boardRank}`, pct: 0 });
  if (p.mockPick != null) why.push({ text: `Mock draft: pick ${p.mockPick}`, pct: 0 });
  let mult = 1;
  // Our grade against the outside board: a much better grade rank lifts him a little, a much
  // worse one drops him a little. Capped at 10% either way; the outside board still leads.
  if (p.gradeRank != null && p.boardRank != null && p.gradeRank > 0 && p.boardRank > 0) {
    const g = clamp(1 + 0.06 * Math.log2(p.boardRank / p.gradeRank), 0.9, 1.1);
    if (Math.abs(g - 1) >= 0.02) { mult *= g; why.push({ text: `BB grade ranks him #${p.gradeRank}`, pct: pct(g) }); }
  }
  if (p.landing && (p.landing === "A" || p.landing === "D")) why.push({ text: p.landing === "A" ? "Mocked to a team with an open job" : "Mocked to a crowded depth chart", pct: 0 });
  return { score: Math.round(base * mult * 10) / 10, why };
}

/** How this league's rules move a position, as multipliers on the standard score. */
export function leagueMults(rules: LeagueRules): Record<FitPos, { mult: number; why: Why[] }> {
  const out = { QB: { mult: 1, why: [] as Why[] }, RB: { mult: 1, why: [] as Why[] }, WR: { mult: 1, why: [] as Why[] }, TE: { mult: 1, why: [] as Why[] } };
  const add = (pos: FitPos, m: number, text: string) => { if (Math.abs(m - 1) < 0.005) return; out[pos].mult *= m; out[pos].why.push({ text, pct: pct(m) }); };
  // Superflex: the same step rookieScore itself takes for quarterbacks (0.6 to 1.05).
  if (rules.superflex) add("QB", 1.05 / 0.6, "Superflex: a second quarterback starts");
  else if (rules.starters.QB >= 2) add("QB", 1.05 / 0.6, "Two quarterbacks start");
  else if (rules.teams >= 14) add("QB", 1.08, `${rules.teams} teams: starting quarterbacks run out`);
  if (rules.tePremium > 0) add("TE", 1 + 0.36 * Math.min(1.5, rules.tePremium), `TE premium: +${rules.tePremium} per catch`);
  // Points per catch. Half a point is the middle; a full point leans to receivers, none to backs.
  if (rules.ppr >= 0.9) { add("WR", 1.04, "Full point per catch"); add("RB", 0.98, "Full point per catch"); }
  else if (rules.ppr <= 0.1) { add("RB", 1.06, "No points for catches"); add("WR", 0.94, "No points for catches"); add("TE", 0.95, "No points for catches"); }
  // More dedicated starters at a position than a standard lineup: 5% per extra spot, up to three.
  for (const pos of FIT_POS) {
    if (pos === "QB") continue;
    const extra = clamp(rules.starters[pos] - STANDARD[pos], -1, 3);
    if (extra !== 0) add(pos, 1 + 0.05 * extra, `${rules.starters[pos]} ${pos} start${rules.starters[pos] === 1 ? "s" : ""} each week`);
  }
  return out;
}

/** Starter-level cutoffs by dynasty position rank, and how many of them make a room "full". */
const CALIBER: Record<FitPos, number> = { QB: 16, RB: 28, WR: 40, TE: 14 };
export interface RoomRead { pos: FitPos; count: number; best: number | null; age: number | null; state: "thin" | "set" | "full" }

/** One read per position of a manager's roster: how many starter-level players, and how old. */
export function rosterRooms(roster: Incumbent[], rules: LeagueRules): Record<FitPos, RoomRead> {
  const out = {} as Record<FitPos, RoomRead>;
  for (const pos of FIT_POS) {
    const room = roster.filter((r) => r.pos === pos && r.posRank != null).sort((a, b) => a.posRank! - b.posRank!);
    const cut = pos === "QB" && rules.superflex ? 26 : CALIBER[pos];
    const good = room.filter((r) => r.posRank! <= cut);
    const need = pos === "QB" ? (rules.superflex || rules.starters.QB >= 2 ? 2 : 1) : Math.max(1, rules.starters[pos]);
    const ages = good.slice(0, need).map((r) => r.age).filter((a): a is number => typeof a === "number" && a > 0);
    const age = ages.length ? Math.round((ages.reduce((s, a) => s + a, 0) / ages.length) * 10) / 10 : null;
    const state = good.length < need ? "thin" : good.length >= need + 2 ? "full" : "set";
    out[pos] = { pos, count: good.length, best: room[0]?.posRank ?? null, age, state };
  }
  return out;
}

/** Age at which a position's starters are near the end of their best years. */
const OLD: Record<FitPos, number> = { QB: 33, RB: 27, WR: 29, TE: 30 };

export function teamMults(rooms: Record<FitPos, RoomRead>): Record<FitPos, { mult: number; why: Why[]; tag: FitTag }> {
  const out = {} as Record<FitPos, { mult: number; why: Why[]; tag: FitTag }>;
  for (const pos of FIT_POS) {
    const r = rooms[pos];
    let mult = 1; const why: Why[] = []; let tag: FitTag = "Fit";
    if (r.state === "thin") { mult *= 1.14; tag = "Need"; why.push({ text: r.count === 0 ? `You have no starting-level ${pos}` : `You are short at ${pos} (${r.count} starting-level)`, pct: 14 }); }
    else if (r.state === "full") { mult *= 0.93; tag = "Luxury"; why.push({ text: `Your ${pos} room is full (${r.count} starting-level)`, pct: -7 }); }
    if (r.age != null && r.age >= OLD[pos] && r.state !== "thin") { mult *= 1.06; if (tag === "Luxury") tag = "Fit"; why.push({ text: `Your ${pos} starters average ${r.age} years old`, pct: 6 }); }
    out[pos] = { mult: Math.round(mult * 1000) / 1000, why, tag };
  }
  return out;
}

/** Tier numbers (1 = top) for a list already sorted best first: a new tier at each real drop. */
export function tiers(scores: number[]): number[] {
  const out: number[] = []; let tier = 1; let size = 0;
  scores.forEach((s, i) => {
    const prev = scores[i - 1];
    // A drop of 11% or more starts a tier, once the current one has two players (the first can stand alone if the drop is 20%+).
    if (i > 0 && prev != null && prev > 0) { const drop = (prev - s) / prev; if ((drop >= 0.11 && size >= 2) || drop >= 0.2) { tier += 1; size = 0; } }
    out.push(tier); size += 1;
  });
  return out;
}

export function fitBoard(prospects: FitProspect[], rules: LeagueRules, roster: Incumbent[] | null): { rows: FitRow[]; rooms: Record<FitPos, RoomRead> | null } {
  const lm = leagueMults(rules);
  const rooms = roster ? rosterRooms(roster, rules) : null;
  const tm = rooms ? teamMults(rooms) : null;
  const rows: FitRow[] = [];
  for (const p of prospects) {
    if (!isFitPos(p.pos)) continue;
    const o = overallScore(p);
    if (!(o.score > 0)) continue;
    const league = Math.round(o.score * lm[p.pos].mult * 10) / 10;
    const mine = Math.round(league * (tm?.[p.pos].mult ?? 1) * 10) / 10;
    rows.push({
      id: p.id, name: p.name, pos: p.pos, school: p.school, overall: o.score, league, mine,
      rank: { overall: 0, league: 0, mine: 0 }, tier: { overall: 0, league: 0, mine: 0 }, tag: tm?.[p.pos].tag ?? "Fit",
      why: { overall: o.why, league: lm[p.pos].why, mine: tm?.[p.pos].why ?? [] },
    });
  }
  for (const view of ["overall", "league", "mine"] as const) {
    const sorted = [...rows].sort((a, b) => b[view] - a[view] || a.name.localeCompare(b.name));
    const t = tiers(sorted.map((r) => r[view]));
    sorted.forEach((r, i) => { r.rank[view] = i + 1; r.tier[view] = t[i]!; });
  }
  rows.sort((a, b) => a.rank.league - b.rank.league);
  return { rows, rooms };
}

/** Lineup slots to rules: dedicated starters per position and whether a quarterback can go in a flex. */
export function rulesFromSettings(o: { slots: { slot: string; count: number }[]; rec: number; teBonus: number; teams: number }): LeagueRules {
  const starters: Record<FitPos, number> = { QB: 0, RB: 0, WR: 0, TE: 0 };
  let superflex = false;
  for (const s of o.slots) {
    const k = String(s.slot).toUpperCase(); const n = Math.max(0, Math.floor(Number(s.count) || 0));
    if (isFitPos(k)) starters[k] += n;
    else if (n > 0 && (k === "SUPERFLEX" || k === "SFLEX" || k === "OP" || k === "QB/RB/WR/TE" || k === "SUPER_FLEX")) superflex = true;
  }
  if (starters.QB > 1) superflex = true;
  return { superflex, ppr: Number.isFinite(o.rec) ? o.rec : 1, tePremium: Number.isFinite(o.teBonus) && o.teBonus > 0 ? o.teBonus : 0, starters, teams: Math.max(2, o.teams) };
}
