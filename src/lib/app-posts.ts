/**
 * App posts and other-sport fantasy posts (pure, tested). Everything is
 * snapshotted into the post's config when it's prepared, so the graphic
 * renders with no extra fetches and looks the same at approval and posting.
 *  - Fantasy lists for basketball, hockey, baseball and college football
 *    from the daily Lab pool (hot streaks, pickups, breakouts).
 *  - Live: last night's best finals across every sport, tonight's slate.
 *  - Cards: today's rarest pulls (no usernames; "Hide my pulls" respected upstream).
 *  - Features: a What's New highlight as a feature spotlight.
 */
import { z } from "zod";

import { type DailySport, type FanMode } from "./app-post-kinds";
export * from "./app-post-kinds";

/* ------------------------------------------------------------- schema */

const row = z.object({ title: z.string().max(60), sub: z.string().max(90), value: z.string().max(14), unit: z.string().max(14), tag: z.string().max(24) });
const game = z.object({ sport: z.string().max(12), away: z.string().max(8), home: z.string().max(8), as: z.number().nullable(), hs: z.number().nullable(), status: z.string().max(30), note: z.string().max(80) });

export const appPostSchema = z.object({
  kind: z.literal("app_post"),
  type: z.enum(["list", "scores", "feature", "moment"]),
  sport: z.string().max(12),
  headline: z.string().max(100),
  kicker: z.string().max(80),
  caption: z.string().max(280),
  rows: z.array(row).max(6).default([]),
  games: z.array(game).max(6).default([]),
  bullets: z.array(z.string().max(120)).max(4).default([]),
  cta: z.string().max(90),
  /** Big-moment posts: the player and the night. */
  hero: z.object({ name: z.string().max(60), team: z.string().max(12), heat: z.string().max(24), stat: z.string().max(10), unit: z.string().max(14), chips: z.array(z.string().max(30)).max(4), score: z.number().nullable(), result: z.string().max(80) }).nullable().default(null),
  /** Players featured (so the calendar can avoid repeats). */
  ids: z.array(z.string().max(60)).max(6).default([]),
  look: z.enum(["metal", "blitz", "scoreboard", "headline", "carbon"]).default("metal"),
  format: z.enum(["story", "portrait", "square"]).default("portrait"),
});
export type AppPost = z.infer<typeof appPostSchema>;
export type AppRow = AppPost["rows"][number];
export type AppGame = AppPost["games"][number];

const r1 = (n: number) => (Math.round(n * 10) / 10).toFixed(1);

/* ------------------------------------------------------ fantasy lists */

export interface DailyPlayerLite { id: string; name: string; team: string; pos: string[]; injury: string; season: number; last5: number | null; gp: number; rostered: number | null; proj: number }

const healthy = (p: DailyPlayerLite) => !/out|injured|suspend|day-to-day|dtd|il\d*/i.test(p.injury ?? "");

/** Players for a fantasy list post. Recently used ids are skipped; one per team. */
export function fantasyRows(mode: FanMode, players: DailyPlayerLite[], recent: Set<string>, breakoutIds: string[] = [], n = 5): { ids: string[]; rows: AppRow[] } {
  const pool = players.filter((p) => healthy(p) && !recent.has(p.id) && p.gp >= 5 && p.last5 !== null);
  let list: DailyPlayerLite[];
  if (mode === "fan_hot") list = pool.filter((p) => (p.last5 ?? 0) > p.season * 1.15 && p.season >= p.proj * 0.6).sort((a, b) => ((b.last5 ?? 0) - b.season) - ((a.last5 ?? 0) - a.season));
  else if (mode === "fan_adds") list = pool.filter((p) => p.rostered !== null && p.rostered < 45 && (p.last5 ?? 0) >= p.season).sort((a, b) => (b.last5 ?? 0) - (a.last5 ?? 0));
  else { const order = new Map(breakoutIds.map((id, i) => [id, i])); list = pool.filter((p) => order.has(p.id)).sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0)); }
  const out: DailyPlayerLite[] = [], teams = new Set<string>();
  for (const p of list) { if (out.length >= n) break; if (teams.has(p.team)) continue; teams.add(p.team); out.push(p); }
  return {
    ids: out.map((p) => p.id),
    rows: out.map((p) => ({
      title: p.name.slice(0, 60),
      sub: `${p.team} · ${p.pos.slice(0, 2).join("/")} · season ${r1(p.season)}${mode === "fan_adds" && p.rostered !== null ? ` · ${Math.round(p.rostered)}% rostered` : ""}`.slice(0, 90),
      value: r1(p.last5 ?? 0),
      unit: "LAST 5",
      tag: mode === "fan_hot" ? `+${r1((p.last5 ?? 0) - p.season)}` : mode === "fan_adds" ? "ADD" : "RISING",
    })),
  };
}

/* ------------------------------------------------------------- scores */

export interface GameLite { sport: string; away: string; home: string; awayScore: number; homeScore: number; status: string; detail: string; period: number; start: string | null; awayRank: number | null; homeRank: number | null; leaders: { player: string; stat: string; team?: string }[] }

const REGULATION: Record<string, number> = { nfl: 4, ncaaf: 4, nba: 4, wnba: 4, ncaab: 2, nhl: 3, mlb: 9 };

/** How worth showing a final is: close games, overtime and ranked teams first. */
export function gameInterest(g: GameLite) {
  const margin = Math.abs(g.awayScore - g.homeScore);
  const total = Math.max(1, g.awayScore + g.homeScore);
  const close = 1 - Math.min(1, margin / Math.max(3, total * 0.12));
  const ot = g.period > (REGULATION[g.sport] ?? 99) ? 0.6 : 0;
  const ranked = (g.awayRank ? 0.2 : 0) + (g.homeRank ? 0.2 : 0);
  return close + ot + ranked;
}

export function scoresPost(games: GameLite[], n = 5): AppGame[] {
  const finals = games.filter((g) => g.status === "post").sort((a, b) => gameInterest(b) - gameInterest(a));
  const out: GameLite[] = [], perSport: Record<string, number> = {};
  // Mix sports: no more than 3 from one league unless nothing else finished.
  for (const g of finals) { if (out.length >= n) break; if ((perSport[g.sport] ?? 0) >= 3) continue; perSport[g.sport] = (perSport[g.sport] ?? 0) + 1; out.push(g); }
  for (const g of finals) { if (out.length >= n) break; if (!out.includes(g)) out.push(g); }
  return out.map((g) => ({ sport: g.sport, away: g.away, home: g.home, as: g.awayScore, hs: g.homeScore, status: g.period > (REGULATION[g.sport] ?? 99) ? "Final/OT" : "Final", note: g.leaders[0] ? `${g.leaders[0].player} ${g.leaders[0].stat}`.slice(0, 80) : "" }));
}

const timeET = (iso: string) => new Date(iso).toLocaleTimeString("en-US", { timeZone: "America/New_York", hour: "numeric", minute: "2-digit" });

export function tonightPost(games: GameLite[], n = 6): AppGame[] {
  const upcoming = games.filter((g) => g.status === "pre" && g.start).sort((a, b) => ((b.awayRank ? 1 : 0) + (b.homeRank ? 1 : 0)) - ((a.awayRank ? 1 : 0) + (a.homeRank ? 1 : 0)) || (a.start ?? "").localeCompare(b.start ?? ""));
  const out: GameLite[] = [], perSport: Record<string, number> = {};
  for (const g of upcoming) { if (out.length >= n) break; if ((perSport[g.sport] ?? 0) >= 2) continue; perSport[g.sport] = (perSport[g.sport] ?? 0) + 1; out.push(g); }
  return out.sort((a, b) => (a.start ?? "").localeCompare(b.start ?? "")).map((g) => ({ sport: g.sport, away: g.away, home: g.home, as: null, hs: null, status: `${timeET(g.start!)} ET`, note: "" }));
}

/* -------------------------------------------------------------- cards */

export interface PullLite { name: string; team: string; finish: string; finishLabel: string; serial: number | null; printRun: number | null; setName: string; cardType: string; bbScore: number }

export function pullRows(pulls: PullLite[], n = 5): AppRow[] {
  return pulls.slice(0, n).map((p) => ({
    title: p.name.slice(0, 60),
    sub: `${p.team} · ${p.setName}${p.cardType && p.cardType !== "base" ? ` · ${p.cardType}` : ""}`.slice(0, 90),
    value: p.serial && p.printRun ? `${p.serial}/${p.printRun}` : String(Math.round(p.bbScore)),
    unit: p.serial && p.printRun ? "SERIAL" : "BB SCORE",
    tag: p.finishLabel.toUpperCase().slice(0, 24),
  }));
}

/* ----------------------------------------------------------- features */

/** A What's New line ("Title: detail. detail | /path") as a headline + up to 3 short points. */
export function featureFromHighlight(line: string) {
  const [text = "", path = ""] = line.split(" | ");
  const colon = text.indexOf(":");
  const headline = (colon > 0 && colon < 70 ? text.slice(0, colon) : text.split(/[.,]/)[0] ?? text).trim().slice(0, 100);
  const rest = colon > 0 ? text.slice(colon + 1) : text.slice(headline.length);
  const bullets = rest.split(/(?<=\.)\s+|;\s+/).map((s) => s.trim().replace(/\.$/, "")).filter((s) => s.length >= 12).map((s) => (s.length > 120 ? `${s.slice(0, 117).replace(/\s+\S*$/, "")}…` : s)).slice(0, 3);
  return { headline, bullets, path: path.trim() };
}

/* ------------------------------------------------------------ moments */

type Stats = Record<string, number>;
const n = (s: Stats, k: string) => Number(s[k] ?? 0);

/**
 * Is this a "drop everything and post it" night? Either a rare BB Score
 * (92+, the same rarity in every sport) or a milestone fans talk about.
 * Returns the reason, or null.
 */
export function bigMoment(sport: string, stats: Stats, bb: number): string | null {
  const hoops = sport === "nba" || sport === "wnba" || sport === "ncaab" || sport === "ncaam" || sport === "ncaaw";
  if (hoops) {
    const pts = n(stats, "pts"), reb = n(stats, "reb"), ast = n(stats, "ast");
    if (pts >= (sport === "nba" ? 45 : 35)) return `${pts}-point night`;
    if (pts >= 25 && reb >= 10 && ast >= 10) return "Triple-double";
  } else if (sport === "nfl" || sport === "ncaaf") {
    const big = sport === "nfl" ? 1 : 1.25;
    if (n(stats, "pass_yd") >= 400 * big || n(stats, "pass_td") >= 5) return "Air show";
    if (n(stats, "rush_yd") >= 175 * big) return `${n(stats, "rush_yd")} rushing yards`;
    if (n(stats, "rec_yd") >= 175 * big) return `${n(stats, "rec_yd")} receiving yards`;
    if (n(stats, "rush_td") + n(stats, "rec_td") >= 3) return "Three-touchdown day";
  } else if (sport === "nhl") {
    if (n(stats, "g") >= 3) return "Hat trick";
    if (n(stats, "g") + n(stats, "a") >= 5) return `${n(stats, "g") + n(stats, "a")}-point night`;
    if (n(stats, "saves") >= 45 && n(stats, "goals_against") <= 1) return "Brick wall";
  } else if (sport === "mlb") {
    if (n(stats, "hr") >= 3) return "Three-homer game";
    if (n(stats, "k") >= 13) return `${n(stats, "k")} strikeouts`;
  } else if (sport === "soccer") {
    if (n(stats, "goals") >= 3) return "Hat trick";
  }
  return bb >= 92 ? "Elite BB Score" : null;
}

/** The hero block for a big-moment post, from a graded performance's headline ("50 pts · 9 reb · 7 ast"). */
export function momentHero(p: { name: string; team: string; headline: string; bb: number }, reason: string, result: string) {
  const chips = p.headline.split(" · ").map((c) => c.trim()).filter(Boolean);
  const first = chips[0] ?? "";
  const m = first.match(/^([\d.-]+)\s*(.*)$/);
  return {
    name: p.name.slice(0, 60), team: p.team.slice(0, 12), heat: (p.bb >= 96 ? "Historic" : "On fire").slice(0, 24),
    stat: (m?.[1] ?? String(Math.round(p.bb))).slice(0, 10), unit: (m?.[2] || (m ? "" : "BB SCORE")).toUpperCase().slice(0, 14),
    chips: [reason, ...chips.slice(m ? 1 : 0)].slice(0, 4).map((c) => c.slice(0, 30)), score: Math.round(p.bb), result: result.slice(0, 80),
  };
}
