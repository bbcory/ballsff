/**
 * My Week (pure, client-safe): the personal weekly recap across every league
 * and sport. The week runs Tuesday through Monday Eastern, the same window as
 * the NFL fantasy week, and the recap covers the last finished one.
 */

const DAY = 86_400_000;

/** Today's date in US Eastern time as YYYY-MM-DD. */
export function easternDate(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
  return parts; // en-CA formats as 2026-11-08
}

function addDays(date: string, n: number): string {
  return new Date(Date.parse(`${date}T12:00:00Z`) + n * DAY).toISOString().slice(0, 10);
}

/** The last finished Tuesday–Monday week (Eastern dates, both ends included). */
export function lastWeekWindow(now: Date = new Date()): { start: string; end: string } {
  const today = easternDate(now);
  const weekday = new Date(`${today}T12:00:00Z`).getUTCDay(); // 0 = Sunday
  const sinceTuesday = (weekday - 2 + 7) % 7;
  const thisStart = addDays(today, -sinceTuesday);
  return { start: addDays(thisStart, -7), end: addDays(thisStart, -1) };
}

/** The UTC instant of midnight Eastern at the start of a YYYY-MM-DD date (handles EST/EDT). */
export function easternMidnightUtc(date: string): string {
  for (const h of [4, 5]) {
    const t = Date.parse(`${date}T0${h}:00:00Z`);
    if (easternDate(new Date(t)) === date && easternDate(new Date(t - 3_600_000)) !== date) return new Date(t).toISOString();
  }
  return `${date}T05:00:00.000Z`;
}

export { addDays as addDateDays };

/** "Nov 3 – 9" or "Oct 28 – Nov 3". */
export function windowLabel(w: { start: string; end: string }): string {
  const fmt = (d: string, month: boolean) =>
    new Date(`${d}T12:00:00Z`).toLocaleDateString("en-US", { timeZone: "UTC", ...(month ? { month: "short" } : {}), day: "numeric" });
  const sameMonth = w.start.slice(0, 7) === w.end.slice(0, 7);
  return `${fmt(w.start, true)} – ${fmt(w.end, !sameMonth)}`;
}

/* ------------------------------------------------------------- BB Points */

export type PointsBucket = "check_ins" | "challenges" | "watching" | "picks" | "levels" | "cards" | "other";

const BUCKET_OF: Record<string, PointsBucket> = {
  points_daily: "check_ins",
  points_streak: "check_ins",
  points_challenge: "challenges",
  points_sweep: "challenges",
  points_weekly: "challenges",
  live_watch: "watching",
  live_pick: "picks",
  live_pick_streak: "picks",
  points_level: "levels",
  card_payback: "cards",
};

export const BUCKET_LABEL: Record<PointsBucket, string> = {
  check_ins: "Daily check-ins",
  challenges: "Challenges",
  watching: "Watching live",
  picks: "Live Picks",
  levels: "Level rewards",
  cards: "Cards",
  other: "Other",
};

export interface PointsWeek {
  earned: number;
  spent: number;
  buckets: Array<{ bucket: PointsBucket; label: string; amount: number }>;
}

/** Earned and spent BB Points for the week, with where the points came from. */
export function summarizePoints(rows: Array<{ amount: number; ref_type: string }>): PointsWeek {
  let earned = 0;
  let spent = 0;
  const by = new Map<PointsBucket, number>();
  for (const r of rows) {
    const a = Number(r.amount) || 0;
    if (a < 0) { spent += -a; continue; }
    earned += a;
    const b = BUCKET_OF[r.ref_type] ?? "other";
    by.set(b, (by.get(b) ?? 0) + a);
  }
  const buckets = [...by.entries()]
    .filter(([, v]) => v > 0)
    .sort((a, b) => b[1] - a[1])
    .map(([bucket, amount]) => ({ bucket, label: BUCKET_LABEL[bucket], amount }));
  return { earned, spent, buckets };
}

/* ----------------------------------------------------------------- Cards */

/** Same ranking the pack opener uses (rarest first). */
const FINISH_RANK: Record<string, number> = { black: 10, moment: 9, super: 8, molten: 7, goldfoil: 6, nebula: 5, glass: 4, ice: 3, refractor: 2, holo: 1, base: 0 };

export const FINISH_LABEL: Record<string, string> = {
  black: "Black", moment: "Moment", super: "Super", molten: "Molten", goldfoil: "Gold Foil",
  nebula: "Nebula", glass: "Glass", ice: "Ice", refractor: "Refractor", holo: "Holo", base: "Base",
};

export interface PulledCard { print_id?: string; finish: string; serial?: number | null; print_run?: number | null; duplicate?: boolean }

export interface CardsWeek {
  packs: number;
  cards: number;
  newCards: number;
  /** Count by finish, rarest first, base left out. */
  finishes: Array<{ finish: string; label: string; count: number }>;
  best: PulledCard | null;
}

export function summarizePacks(opens: Array<{ results: unknown }>): CardsWeek {
  let packs = 0;
  let cards = 0;
  let newCards = 0;
  let best: PulledCard | null = null;
  const count = new Map<string, number>();
  for (const o of opens) {
    const list = ((o.results as { cards?: unknown } | null)?.cards ?? []) as PulledCard[];
    if (!Array.isArray(list) || list.length === 0) continue;
    packs += 1;
    for (const c of list) {
      cards += 1;
      if (!c.duplicate) newCards += 1;
      const f = String(c.finish ?? "base");
      count.set(f, (count.get(f) ?? 0) + 1);
      const rank = FINISH_RANK[f] ?? 0;
      if (!best || rank > (FINISH_RANK[best.finish] ?? 0) || (rank === (FINISH_RANK[best.finish] ?? 0) && (c.print_run ?? 999) < (best.print_run ?? 999))) best = c;
    }
  }
  const finishes = [...count.entries()]
    .filter(([f]) => f !== "base")
    .sort((a, b) => (FINISH_RANK[b[0]] ?? 0) - (FINISH_RANK[a[0]] ?? 0))
    .map(([finish, n]) => ({ finish, label: FINISH_LABEL[finish] ?? finish, count: n }));
  return { packs, cards, newCards, finishes, best: best && (FINISH_RANK[best.finish] ?? 0) > 0 ? best : null };
}

/* ------------------------------------------------------- Your real teams */

interface FinalGame {
  sport: string;
  competition?: string;
  externalId: string;
  gameDate: string;
  status: string;
  home: { code: string; score: number | null };
  away: { code: string; score: number | null };
}

export interface TeamResult {
  sport: string;
  code: string;
  wins: number;
  losses: number;
  ties: number;
  games: Array<{ externalId: string; competition: string; gameDate: string; opponent: string; home: boolean; us: number; them: number; result: "W" | "L" | "T" }>;
}

/** Your favorite teams' finished games in the window, grouped per team. */
export function favoriteResults(games: FinalGame[], favorites: Record<string, string[]>): TeamResult[] {
  const out = new Map<string, TeamResult>();
  const seen = new Set<string>();
  for (const g of games) {
    if (g.status !== "post" || g.home.score == null || g.away.score == null) continue;
    for (const side of ["home", "away"] as const) {
      const us = g[side];
      const them = side === "home" ? g.away : g.home;
      if (!(favorites[g.sport] ?? []).includes(us.code)) continue;
      const dedupe = `${g.sport}:${g.externalId}:${us.code}`;
      if (seen.has(dedupe)) continue;
      seen.add(dedupe);
      const key = `${g.sport}:${us.code}`;
      const row = out.get(key) ?? { sport: g.sport, code: us.code, wins: 0, losses: 0, ties: 0, games: [] };
      const a = Number(us.score), b = Number(them.score);
      const result = a > b ? "W" : a < b ? "L" : "T";
      if (result === "W") row.wins++; else if (result === "L") row.losses++; else row.ties++;
      row.games.push({ externalId: g.externalId, competition: g.competition ?? "", gameDate: g.gameDate, opponent: them.code, home: side === "home", us: a, them: b, result });
      out.set(key, row);
    }
  }
  for (const r of out.values()) r.games.sort((a, b) => a.gameDate.localeCompare(b.gameDate));
  return [...out.values()].sort((a, b) => b.games.length - a.games.length || a.sport.localeCompare(b.sport));
}

/* --------------------------------------------------------------- Fantasy */

export interface FantasyWeekLine {
  leagueId: string;
  league: string;
  week: number;
  teamName: string;
  opponent: string;
  us: number;
  them: number;
  projected: number;
  result: "W" | "L" | "T";
  record: string;
  seed: number | null;
  teams: number;
  top: { name: string; points: number } | null;
  /** Best bench score that beat your worst starter (points left on the bench). */
  benchMiss: { bench: string; benchPoints: number; starter: string; starterPoints: number } | null;
}

interface SlotLike { slot: string; player: { id: string; name: string; points: number } | null }

/** Top starter, and the biggest bench-over-starter miss (only when it would have mattered). */
export function lineupNotes(slots: SlotLike[], margin: number): Pick<FantasyWeekLine, "top" | "benchMiss"> {
  const starters = slots.filter((s) => s.slot !== "BN" && s.slot !== "IR" && s.player).map((s) => s.player!);
  const bench = slots.filter((s) => s.slot === "BN" && s.player).map((s) => s.player!);
  const top = starters.length ? starters.reduce((a, b) => (b.points > a.points ? b : a)) : null;
  const worst = starters.length ? starters.reduce((a, b) => (b.points < a.points ? b : a)) : null;
  const bestBench = bench.length ? bench.reduce((a, b) => (b.points > a.points ? b : a)) : null;
  const gap = bestBench && worst ? bestBench.points - worst.points : 0;
  // Only call it out when the swap was real points (and on a loss, when it would have flipped it).
  const benchMiss = bestBench && worst && gap >= 5 && (margin >= 0 || gap > -margin)
    ? { bench: bestBench.name, benchPoints: round1(bestBench.points), starter: worst.name, starterPoints: round1(worst.points) }
    : null;
  return { top: top ? { name: top.name, points: round1(top.points) } : null, benchMiss };
}

/* -------------------------------------------------------------- Headline */

export interface WeekHeadlineInput {
  fantasy: Array<Pick<FantasyWeekLine, "result">>;
  teams: Array<Pick<TeamResult, "wins" | "losses">>;
  points: number;
  best: PulledCard | null;
  stubs: number;
}

/** One line for the top of the recap and the share card. Plain and factual. */
export function weekHeadline(i: WeekHeadlineInput): string {
  const parts: string[] = [];
  if (i.fantasy.length) {
    const w = i.fantasy.filter((f) => f.result === "W").length;
    const l = i.fantasy.filter((f) => f.result === "L").length;
    const t = i.fantasy.length - w - l;
    parts.push(`${w}–${l}${t ? `–${t}` : ""} in fantasy`);
  }
  if (i.teams.length) {
    const w = i.teams.reduce((s, t) => s + t.wins, 0);
    const l = i.teams.reduce((s, t) => s + t.losses, 0);
    if (w + l > 0) parts.push(`your teams went ${w}–${l}`);
  }
  if (i.points > 0) parts.push(`${i.points.toLocaleString("en-US")} BB Points`);
  if (i.best) parts.push(`a ${FINISH_LABEL[i.best.finish] ?? i.best.finish} pull`);
  if (i.stubs > 0) parts.push(`${i.stubs} game${i.stubs === 1 ? "" : "s"} in person`);
  if (!parts.length) return "A quiet week.";
  const line = parts.length === 1 ? parts[0]! : `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}`;
  return `${line.charAt(0).toUpperCase()}${line.slice(1)}.`;
}

function round1(n: number) {
  return Math.round(n * 10) / 10;
}
