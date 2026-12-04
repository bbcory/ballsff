/**
 * Prospects (pure): the rules under the Rookie Research Center's data layer.
 * Plan: Claude doc "BB Sports — Rookie Research Center Plan". Phase 1 = storage:
 * one row per prospect with his saved college stats and game log, a daily rank
 * history, and (football) a link to his college PFF season, used behind the
 * scenes only: raw PFF numbers never go to a screen.
 *
 * I/O lives in prospects.server.ts. Players are tied together by ids; the one
 * place a name is used is linking a college PFF player to a prospect, where no
 * shared id exists: the name must be unique among candidates at a compatible
 * position, or unique once the school is checked too (linkPff).
 */

export const PROSPECT_SPORTS = ["nfl", "nba", "nhl", "mlb"] as const;
export type ProspectSport = (typeof PROSPECT_SPORTS)[number];

/** The Eastern calendar day ("2026-12-04"): one rank snapshot per prospect per day. */
export function rankDay(now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

/* ---------------- Names, schools, positions ---------------- */

const SUFFIX = /\s+(jr|sr|ii|iii|iv|v)\.?$/i;
/** A name for comparing: lower case, no accents, no punctuation, no Jr./III. */
export function normName(name: string) {
  return String(name ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[.'’`]/g, "").replace(/-/g, " ").replace(/\s+/g, " ").trim().replace(SUFFIX, "").toLowerCase();
}
/** Spellings of one name worth asking a data source for (exact-match lookups). */
export function nameVariants(name: string): string[] {
  const n = String(name ?? "").trim();
  const noSuffix = n.replace(SUFFIX, "");
  const plain = (s: string) => s.replace(/[.'’`]/g, "");
  return [...new Set([n, noSuffix, plain(n), plain(noSuffix)].filter(Boolean))];
}
/** A school for comparing: "Ohio State", "OHIO ST", "Ohio St." and "Ohio State Buckeyes" agree. */
export function schoolKey(school: string) {
  return String(school ?? "").toLowerCase().replace(/[.'’()&-]/g, " ").replace(/\b(university|college|of|the|at)\b/g, " ")
    .replace(/\bstate\b/g, "st").replace(/\s+/g, " ").trim();
}
/**
 * Same school only when the cleaned names are equal. A shared first word is not enough
 * (Texas / Texas A&M / Texas Tech), and a code can't be compared with a full name by
 * spelling (LSU / Louisiana State): both come back false, which only ever costs a link.
 */
export function sameSchool(a: string, b: string) {
  const x = schoolKey(a), y = schoolKey(b);
  return Boolean(x) && x === y;
}

const GROUPS: Record<string, string[]> = {
  QB: ["QB"], RB: ["RB"], HB: ["RB"], FB: ["RB"], WR: ["WR"], TE: ["TE"], ATH: ["WR", "RB", "DB"],
  OT: ["OL"], OG: ["OL"], OL: ["OL"], IOL: ["OL"], T: ["OL"], G: ["OL"], C: ["OL"],
  DE: ["DL", "EDGE"], DT: ["DL"], DI: ["DL"], DL: ["DL"], NT: ["DL"], ED: ["EDGE", "DL", "LB"], EDGE: ["EDGE", "DL", "LB"],
  LB: ["LB"], ILB: ["LB"], MLB: ["LB"], OLB: ["LB", "EDGE"],
  CB: ["DB"], S: ["DB"], FS: ["DB"], SS: ["DB"], DB: ["DB"], K: ["K"], P: ["P"], LS: ["LS"],
};
/** Whether two position labels can be the same football player (board and charting name positions differently). */
export function positionsAgree(a: string, b: string) {
  const x = GROUPS[String(a ?? "").toUpperCase()], y = GROUPS[String(b ?? "").toUpperCase()];
  if (!x || !y) return false;
  return x.some((g) => y.includes(g));
}

/* ---------------- Linking college PFF players to prospects ---------------- */

export interface LinkProspect { id: string; name: string; position: string; school: string }
export interface LinkCandidate { pffId: number; name: string; position: string; team: string }
export interface PffLink { prospectId: string; pffId: number; by: "name" | "name+school" }

/**
 * A prospect links to a charting player when exactly one candidate has his name at a
 * compatible position; with several, exactly one must also be at his school. No link is
 * better than a wrong one: anything ambiguous is left out, and no charting player is
 * linked to two prospects.
 */
export function linkPff(prospects: LinkProspect[], candidates: LinkCandidate[]): PffLink[] {
  const byName = new Map<string, LinkCandidate[]>();
  for (const c of candidates) (byName.get(normName(c.name)) ?? byName.set(normName(c.name), []).get(normName(c.name))!).push(c);
  const links: PffLink[] = [];
  for (const p of prospects) {
    const pool = (byName.get(normName(p.name)) ?? []).filter((c) => positionsAgree(p.position, c.position));
    if (pool.length === 1) links.push({ prospectId: p.id, pffId: pool[0]!.pffId, by: "name" });
    else if (pool.length > 1) {
      const here = pool.filter((c) => sameSchool(p.school, c.team));
      if (here.length === 1) links.push({ prospectId: p.id, pffId: here[0]!.pffId, by: "name+school" });
    }
  }
  // Two prospects claiming one charting player: neither claim is safe.
  const count = new Map<number, number>();
  for (const l of links) count.set(l.pffId, (count.get(l.pffId) ?? 0) + 1);
  return links.filter((l) => count.get(l.pffId) === 1);
}

/* ---------------- The wider pool: who beyond the outside board gets a page ---------------- */

/** One player-week of charting, reduced to what picks the pool: how much he played and how well. */
export interface LightWeek { offGrade?: number | null; routes?: number | null; carries?: number | null; dropbacks?: number | null; pbSnaps?: number | null; pbGrade?: number | null; prSnaps?: number | null; prGrade?: number | null; rdSnaps?: number | null; rdGrade?: number | null; cvSnaps?: number | null; cvGrade?: number | null }

/** The position group a pool quota is counted in. Null = not a position the pool carries (kickers, unknown). */
export function poolGroup(position: string): string | null {
  const g = GROUPS[String(position ?? "").toUpperCase()]?.[0] ?? null;
  return g && !["K", "P", "LS"].includes(g) ? g : null;
}

/**
 * A season's volume and volume-weighted grade from light weeks, and one number to order by:
 * (grade − 50) × log10(1 + volume). Used only to choose and order the pool behind the
 * scenes; neither the grade nor the volume is ever shown.
 */
export function poolScore(weeks: LightWeek[]): { volume: number; grade: number | null; score: number } {
  let vol = 0, top = 0, graded = 0;
  const n = (x: number | null | undefined) => (typeof x === "number" && Number.isFinite(x) && x > 0 ? x : 0);
  for (const w of weeks) {
    const parts: [number, number | null | undefined][] = [
      [n(w.routes) + n(w.carries) + n(w.dropbacks), w.offGrade], [n(w.pbSnaps), w.pbGrade],
      [n(w.prSnaps), w.prGrade], [n(w.rdSnaps), w.rdGrade], [n(w.cvSnaps), w.cvGrade],
    ];
    for (const [v, g] of parts) {
      vol += v;
      if (v > 0 && typeof g === "number" && Number.isFinite(g)) { top += g * v; graded += v; }
    }
  }
  const grade = graded > 0 ? Math.round((top / graded) * 10) / 10 : null;
  return { volume: Math.round(vol), grade, score: grade == null ? -999 : Math.round((grade - 50) * Math.log10(1 + vol) * 10) / 10 };
}

export const POOL_QUOTA: Record<string, number> = { QB: 30, RB: 45, WR: 75, TE: 30, OL: 70, DL: 50, EDGE: 40, LB: 45, DB: 80 };
export interface PoolCandidate { athleteId: string; group: string; score: number; volume: number }
/**
 * The pool: the best-scoring players of each position group up to its quota, among those who
 * played enough to judge (150 graded snaps or plays). Returned best first across groups, so the
 * list has an order before our grade exists.
 */
export function pickPool(cands: PoolCandidate[], skip: Set<string>, quota: Record<string, number> = POOL_QUOTA): PoolCandidate[] {
  const out: PoolCandidate[] = [];
  for (const [group, n] of Object.entries(quota)) {
    out.push(...cands.filter((c) => c.group === group && c.volume >= 150 && c.score > 0 && !skip.has(c.athleteId)).sort((a, b) => b.score - a.score).slice(0, n));
  }
  // Across groups the raw score isn't comparable (a lineman logs more snaps than a back has plays): order by place within the group.
  const place = new Map<string, number>();
  for (const group of Object.keys(quota)) out.filter((c) => c.group === group).forEach((c, i) => place.set(c.athleteId, i / Math.max(1, quota[group]!)));
  return out.sort((a, b) => place.get(a.athleteId)! - place.get(b.athleteId)! || b.score - a.score);
}

/* ---------------- A season from weekly charting rows ---------------- */

/** What each report's rates and grades are weighted by when weeks are combined. */
const VOLUME: Record<string, string[]> = {
  rec_: ["rec_routes", "rec_targets"], rush_: ["rush_attempts"], pass_: ["pass_dropbacks", "pass_attempts"], pres_: ["pass_dropbacks"],
  prsh_: ["prsh_snap_counts_pass_rush"], rdef_: ["rdef_snap_counts_run"], cov_: ["cov_snap_counts_coverage"],
  pblk_: ["pblk_snap_counts_pass_block"], rblk_: ["rblk_snap_counts_run_block"],
};
/** Every column a season grade is weighted by. */
export const VOLUME_KEYS = [...new Set(Object.values(VOLUME).flat())];
const isRate = (key: string) => /grades_|_rate$|_percent$|_pct$|yprr|^.*avg_|_per_|rating$|yco_attempt|ypa$|yards_per/.test(key);

/**
 * Weekly rows into one season line. Counts add up; grades and rates are averaged by
 * that report's volume (routes, carries, dropbacks, snaps), so a two-snap week can't
 * swing a season grade. Weeks with no volume for a report don't count toward its rates.
 */
export function seasonFromWeeks(weeks: Record<string, number>[]): { games: number; stats: Record<string, number> } {
  const sum: Record<string, number> = {}, top: Record<string, number> = {}, bottom: Record<string, number> = {};
  for (const w of weeks) {
    for (const [key, v] of Object.entries(w)) {
      if (!Number.isFinite(v)) continue;
      if (!isRate(key)) { sum[key] = (sum[key] ?? 0) + v; continue; }
      const prefix = Object.keys(VOLUME).find((p) => key.startsWith(p));
      const volKey = prefix ? VOLUME[prefix]!.find((k) => Number.isFinite(w[k])) : undefined;
      const vol = volKey ? w[volKey]! : 1;
      if (!(vol > 0)) continue;
      top[key] = (top[key] ?? 0) + v * vol;
      bottom[key] = (bottom[key] ?? 0) + vol;
    }
  }
  const stats: Record<string, number> = {};
  for (const [k, v] of Object.entries(sum)) stats[k] = Math.round(v * 100) / 100;
  for (const [k, v] of Object.entries(top)) stats[k] = Math.round((v / bottom[k]!) * 100) / 100;
  return { games: weeks.length, stats };
}

/* ---------------- Which prospects to refresh, and how complete the data is ---------------- */

export interface RefreshRow { id: string; athleteId: string | null; triedAt: string | null; statsAt: string | null; boardRank: number | null }

/**
 * Who gets his college page read next: never tried first (best ranked first), then the
 * longest since a try, and nobody tried inside `everyMs`. Prospects with no college id are skipped.
 */
export function refreshOrder(rows: RefreshRow[], now: number, everyMs: number, limit: number): string[] {
  const due = rows.filter((r) => r.athleteId && (!r.triedAt || now - Date.parse(r.triedAt) >= everyMs));
  due.sort((a, b) => {
    if (!a.triedAt !== !b.triedAt) return a.triedAt ? 1 : -1;
    if (!a.triedAt) return (a.boardRank ?? 9999) - (b.boardRank ?? 9999);
    return Date.parse(a.triedAt) - Date.parse(b.triedAt!);
  });
  return due.slice(0, limit).map((r) => r.id);
}

export interface CoverageRow { sport: string; draftYear: number; onBoard: boolean; athleteId: string | null; hasStats: boolean; hasLog: boolean; hasPff: boolean; triedAt: string | null }
export interface Coverage { sport: string; draftYear: number; total: number; withCollegeId: number; withStats: number; withLog: number; withPff: number; neverTried: number }

/** How much of each class is filled in, for the admin data check. Only players on the board count. */
export function coverage(rows: CoverageRow[]): Coverage[] {
  const out = new Map<string, Coverage>();
  for (const r of rows) {
    if (!r.onBoard) continue;
    const key = `${r.sport}:${r.draftYear}`;
    const c = out.get(key) ?? out.set(key, { sport: r.sport, draftYear: r.draftYear, total: 0, withCollegeId: 0, withStats: 0, withLog: 0, withPff: 0, neverTried: 0 }).get(key)!;
    c.total++;
    if (r.athleteId) c.withCollegeId++;
    if (r.hasStats) c.withStats++;
    if (r.hasLog) c.withLog++;
    if (r.hasPff) c.withPff++;
    if (r.athleteId && !r.triedAt) c.neverTried++;
  }
  const order = (s: string) => PROSPECT_SPORTS.indexOf(s as ProspectSport);
  return [...out.values()].sort((a, b) => order(a.sport) - order(b.sport) || b.draftYear - a.draftYear);
}

/* ---------------- What the Prospects screens read (phase 2) ---------------- */

export interface StatLine { title: string; seasonLabel: string; labels: string[]; values: string[] }
export interface BoardRow {
  id: string; name: string; pos: string; school: string;
  /** The draft feed's id for him, when he is on the outside board (what mocks key players by). */
  espnId?: string | undefined;
  rank: number | null; posRank: number | null;
  /** Place in the list: the outside board's rank, then the wider pool in our order. */
  order: number;
  size: string; headshot: string | null; age: string; classYear: string;
  /** Where the newest weekly mock sends him. */
  mockPick: number | null; mockTeam: string | null;
  /** Board spots gained over about a week (positive = rising); null until there is a week of history. */
  trend: number | null;
  stat: StatLine | null;
  /** One line that says something about him (the read's headline). */
  tag?: string | undefined;
  /** The BB Prospect Grade: letter, our rank in the class and at his position. */
  grade?: { letter: string; rank: number; posRank: number; of: number } | undefined;
}
export interface ProspectBoard { sport: ProspectSport; year: number; years: number[]; rows: BoardRow[]; updatedAt: string | null }
export interface RankPoint { day: string; rank: number | null; pick: number | null }
export interface NewsItem { headline: string; description: string; link: string; published: string }
export interface ProspectDetail extends BoardRow {
  sport: ProspectSport; year: number; birthPlace: string;
  career: { title: string; labels: string[]; rows: { season: string; team: string; values: string[] }[] } | null;
  gameLog: { labels: string[]; rows: { date: string; opponent: string; homeAway: string; result: string; score: string; values: string[] }[] };
  history: RankPoint[];
  news: NewsItem[];
  statsAt: string | null;
  /** The written read, and the facts under it that are shown on their own. */
  read: { headline: string; summary: string; wins: string[]; concerns: string[]; projection: string; watch: string; ai: boolean; writtenAt: string | null; tierLabel: string; sources: { title: string; url: string }[] } | null;
  /** The four parts of his grade, each 0–100 against the class (null = not enough to judge). */
  gradeParts: { outlook: number; production: number | null; onField: number | null; age: number } | null;
  inClass: { name: string; value: string; rank: number | null; of: number }[];
  /** Past draft picks most like him on paper, and what they became. Null when there isn't enough to compare. */
  comps: { summary: string; ranked: boolean; rows: { name: string; pos: string; school: string; year: number; pick: number; similarity: number; tier: string; label: string; line: string }[] } | null;
  trajectory: string[];
  bigGames: string[];
}
export interface HomeNews extends NewsItem { prospectId: string; name: string; pos: string }

/** Rank change against the snapshot closest to a week back (5 to 10 days). Null without one. */
export function weekTrend(history: RankPoint[], today: string): number | null {
  const now = [...history].reverse().find((h) => h.rank != null);
  if (!now) return null;
  const age = (d: string) => (Date.parse(`${today}T00:00:00Z`) - Date.parse(`${d}T00:00:00Z`)) / 86_400_000;
  const back = history.filter((h) => h.rank != null && age(h.day) >= 5 && age(h.day) <= 10).sort((a, b) => Math.abs(age(a.day) - 7) - Math.abs(age(b.day) - 7))[0];
  return back ? back.rank! - now.rank! : null;
}

/** A stat cell as a number for sorting: "1,204" → 1204, "64.5" → 64.5, "12-3" and "" → null. */
export function statNumber(v: string | undefined): number | null {
  const t = String(v ?? "").replace(/,/g, "").trim();
  return /^-?\d+(\.\d+)?%?$/.test(t) ? Number(t.replace("%", "")) : null;
}

export type BoardSort = { by: "bb" } | { by: "rank" } | { by: "name" } | { by: "stat"; label: string };
/**
 * The board, filtered and sorted. A stat sort puts the highest first and players without
 * that number last, in rank order; stat columns differ by position, so it is offered per position.
 */
export function boardView(rows: BoardRow[], f: { pos?: string | undefined; q?: string | undefined; sort: BoardSort }): BoardRow[] {
  const q = normName(f.q ?? "");
  const byRank = (a: BoardRow, b: BoardRow) => a.order - b.order || a.name.localeCompare(b.name);
  const out = rows.filter((r) => (!f.pos || r.pos === f.pos) && (!q || normName(r.name).includes(q) || schoolKey(r.school).includes(q)));
  if (f.sort.by === "name") return out.sort((a, b) => a.name.localeCompare(b.name));
  // Our own order; players we couldn't grade follow in list order.
  if (f.sort.by === "bb") return out.sort((a, b) => (a.grade?.rank ?? 99_999) - (b.grade?.rank ?? 99_999) || byRank(a, b));
  if (f.sort.by === "stat") {
    const label = f.sort.label;
    const val = (r: BoardRow) => { const i = r.stat?.labels.indexOf(label) ?? -1; return i < 0 ? null : statNumber(r.stat!.values[i]); };
    return out.sort((a, b) => { const x = val(a), y = val(b); return x == null && y == null ? byRank(a, b) : x == null ? 1 : y == null ? -1 : y - x || byRank(a, b); });
  }
  return out.sort(byRank);
}
/** Stat columns that can be sorted for a set of rows: labels most of the rows that have stats share, numeric only. */
export function sortableStats(rows: BoardRow[]): string[] {
  const withStats = rows.filter((r) => r.stat);
  if (withStats.length < 2) return [];
  const count = new Map<string, number>();
  for (const r of withStats) r.stat!.labels.forEach((l, i) => { if (statNumber(r.stat!.values[i]) != null) count.set(l, (count.get(l) ?? 0) + 1); });
  return [...count.entries()].filter(([, n]) => n >= Math.max(2, withStats.length * 0.6)).map(([l]) => l);
}

const GROUP_START: Record<string, string> = { CMP: "Passing", REC: "Receiving", CAR: "Rushing", FUM: "Fumbles", TOT: "Tackles", SOLO: "Tackles", SACK: "Pass rush", SACKS: "Pass rush", INT: "Interceptions", FGM: "Kicking", PUNTS: "Punting", KR: "Returns", PR: "Returns" };
/**
 * A season line split into its parts. The feed sends one flat row where receiving, rushing
 * and fumbles follow each other with the same column names (YDS, AVG, TD twice); a new part
 * starts at a column that opens one (REC, CAR, CMP, FUM, TOT...) or when a name repeats.
 */
export function statGroups(labels: string[], values: string[]): { title: string; cells: { label: string; value: string }[] }[] {
  const out: { title: string; cells: { label: string; value: string }[] }[] = [];
  labels.forEach((label, i) => {
    const up = label.toUpperCase();
    const cur = out[out.length - 1];
    const opens = GROUP_START[up];
    if (!cur || (opens && cur.cells.length > 0 && opens !== cur.title) || cur.cells.some((c) => c.label.toUpperCase() === up)) out.push({ title: opens ?? "", cells: [] });
    out[out.length - 1]!.cells.push({ label, value: values[i] ?? "" });
  });
  return out.length === 1 ? [{ title: "", cells: out[0]!.cells }] : out;
}
