/**
 * Scouting hub "This Week" (Phase 5): which prospects play in the coming days and what they
 * did in their last game. Pure, tested in tests/prospect-week.test.ts.
 *
 * Games are matched to a prospect's SCHOOL by the school's name, written the way the college
 * feed writes it (location, display name or short name). This is a team-name match, not a
 * player-name match: prospects carry a school name and no team id. A school that doesn't match
 * simply has no game shown.
 */
export interface WeekProspect { id: string; name: string; pos: string; school: string; rank: number | null; headshot: string | null; letter: string | null }
export interface WeekGame {
  id: string; date: string; state: string;
  /** Bowl or playoff name when the feed gives one. */
  label: string | null;
  tv: string | null;
  teams: { names: string[]; short: string; homeAway: string }[];
}
export interface LogRow { date: string; opponent: string; homeAway: string; result: string; score: string; values: string[] }
export interface UpcomingGame { id: string; date: string; label: string | null; tv: string | null; matchup: string; players: WeekProspect[] }
export interface RecentLine { player: WeekProspect; date: string; opponent: string; result: string; stats: { label: string; value: string }[] }
export interface WeekView { mode: "games" | "quiet"; upcoming: UpcomingGame[]; recent: RecentLine[] }

export const schoolKey = (s: string) => s.toLowerCase().replace(/&/g, " and ").replace(/\bst\.?(?=\s|$)/g, "state").replace(/[^a-z0-9]+/g, " ").trim();

/** Up to `n` stats worth showing from a game line: skips blanks, dashes and zeros. */
export function statLine(labels: string[], values: string[], n = 4): { label: string; value: string }[] {
  const out: { label: string; value: string }[] = [];
  labels.forEach((label, i) => {
    const v = String(values[i] ?? "").trim();
    if (out.length >= n || !label || !v || v === "-" || v === "--" || /^0(\.0+)?$/.test(v) || v === "0-0" || v === "0/0") return;
    out.push({ label, value: v });
  });
  return out;
}

/** The newest row of a game log (logs come newest-first or oldest-first depending on the source). */
export function latestGame(rows: LogRow[]): LogRow | null {
  let best: LogRow | null = null, at = -Infinity;
  for (const r of rows) { const t = Date.parse(r.date); if (Number.isFinite(t) && t > at) { at = t; best = r; } }
  return best;
}

export function weekView(o: {
  prospects: WeekProspect[];
  logs: Map<string, { labels: string[]; rows: LogRow[] }>;
  games: WeekGame[];
  now: number;
  /** Starred players sort first. */
  watch?: Set<string>;
}): WeekView {
  const first = (a: WeekProspect, b: WeekProspect) => Number(o.watch?.has(b.id) ?? false) - Number(o.watch?.has(a.id) ?? false) || (a.rank ?? 9999) - (b.rank ?? 9999);
  const bySchool = new Map<string, WeekProspect[]>();
  for (const p of o.prospects) { const k = schoolKey(p.school); if (k) (bySchool.get(k) ?? bySchool.set(k, []).get(k)!).push(p); }

  const upcoming: UpcomingGame[] = [];
  for (const g of o.games) {
    const t = Date.parse(g.date);
    if (!Number.isFinite(t) || g.state === "post" || t < o.now - 4 * 3_600_000 || t > o.now + 21 * 86_400_000) continue;
    const players = new Map<string, WeekProspect>();
    for (const team of g.teams) for (const n of team.names) for (const p of bySchool.get(schoolKey(n)) ?? []) players.set(p.id, p);
    if (!players.size) continue;
    const away = g.teams.find((x) => x.homeAway === "away") ?? g.teams[0], home = g.teams.find((x) => x.homeAway === "home") ?? g.teams[1];
    upcoming.push({ id: g.id, date: g.date, label: g.label, tv: g.tv, matchup: away && home ? `${away.short} at ${home.short}` : g.teams.map((x) => x.short).join(" vs "), players: [...players.values()].sort(first) });
  }
  upcoming.sort((a, b) => Date.parse(a.date) - Date.parse(b.date));

  const recent: RecentLine[] = [];
  for (const p of o.prospects) {
    const log = o.logs.get(p.id);
    const g = log ? latestGame(log.rows) : null;
    if (!g || !log) continue;
    const t = Date.parse(g.date);
    if (t < o.now - 10 * 86_400_000 || t > o.now) continue;
    const stats = statLine(log.labels, g.values);
    if (!stats.length) continue;
    recent.push({ player: p, date: g.date, opponent: `${g.homeAway === "@" || /away/i.test(g.homeAway) ? "at" : "vs"} ${g.opponent}`, result: [g.result, g.score].filter(Boolean).join(" "), stats });
  }
  recent.sort((a, b) => first(a.player, b.player));
  return { mode: upcoming.length || recent.length ? "games" : "quiet", upcoming: upcoming.slice(0, 40), recent: recent.slice(0, 60) };
}
