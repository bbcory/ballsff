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

/* ---------------- A season from weekly charting rows ---------------- */

/** What each report's rates and grades are weighted by when weeks are combined. */
const VOLUME: Record<string, string[]> = {
  rec_: ["rec_routes", "rec_targets"], rush_: ["rush_attempts"], pass_: ["pass_dropbacks", "pass_attempts"], pres_: ["pass_dropbacks"],
  prsh_: ["prsh_snap_counts_pass_rush"], rdef_: ["rdef_snap_counts_run"], cov_: ["cov_snap_counts_coverage"],
  pblk_: ["pblk_snap_counts_pass_block"], rblk_: ["rblk_snap_counts_run_block"],
};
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
  rank: number | null; posRank: number | null;
  size: string; headshot: string | null; age: string; classYear: string;
  /** Where the newest weekly mock sends him. */
  mockPick: number | null; mockTeam: string | null;
  /** Board spots gained over about a week (positive = rising); null until there is a week of history. */
  trend: number | null;
  stat: StatLine | null;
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

export type BoardSort = { by: "rank" } | { by: "name" } | { by: "stat"; label: string };
/**
 * The board, filtered and sorted. A stat sort puts the highest first and players without
 * that number last, in rank order; stat columns differ by position, so it is offered per position.
 */
export function boardView(rows: BoardRow[], f: { pos?: string | undefined; q?: string | undefined; sort: BoardSort }): BoardRow[] {
  const q = normName(f.q ?? "");
  const byRank = (a: BoardRow, b: BoardRow) => (a.rank ?? 9999) - (b.rank ?? 9999) || a.name.localeCompare(b.name);
  const out = rows.filter((r) => (!f.pos || r.pos === f.pos) && (!q || normName(r.name).includes(q) || schoolKey(r.school).includes(q)));
  if (f.sort.by === "name") return out.sort((a, b) => a.name.localeCompare(b.name));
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
