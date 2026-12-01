/**
 * BB Score leaderboards: highest single-game performances and best player
 * averages, over a season, a rolling window, or everything we have stored.
 */

import { pagedQuery } from "@/lib/paged-read";
import { hasBBScore, type BBSport } from "./bb-score";
import { easternDayKey, type SportKey } from "./sports-config";
import { minGamesFor, type LeaderMode, type LeaderRange, type LeaderRow } from "./bb-leaders";

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

function shift(day: string, days: number) {
  const [y, m, d] = day.split("-").map(Number);
  const dt = new Date(Date.UTC(y ?? 2026, (m ?? 1) - 1, d ?? 1));
  dt.setUTCDate(dt.getUTCDate() + days);
  return dt.toISOString().slice(0, 10);
}

/** The month a league's regular season normally opens. */
function seasonOpenMonth(sport: BBSport) {
  if (sport === "nfl" || sport === "ncaaf" || sport === "soccer") return 8; // August
  if (sport === "mlb") return 3; // March
  return 10; // basketball + hockey
}

/** First day of the season currently in progress (or the last one played). */
export function seasonStart(sport: BBSport, today = easternDayKey()) {
  const [y, m] = today.split("-").map(Number);
  const open = seasonOpenMonth(sport);
  const year = (m ?? 1) >= open ? (y ?? 2026) : (y ?? 2026) - 1;
  return `${year}-${String(open).padStart(2, "0")}-01`;
}

export function rangeStart(sport: BBSport, range: LeaderRange): string | null {
  const today = easternDayKey();
  if (range === "all") return null;
  if (range === "season") return seasonStart(sport, today);
  return shift(today, -Number(range));
}

export interface LeaderQuery {
  sport: SportKey;
  range: LeaderRange;
  mode: LeaderMode;
  position?: string;
  term?: string;
  limit?: number;
  offset?: number;
}

function emptyRow(): LeaderRow {
  return {
    athleteId: "",
    name: "",
    team: "",
    position: "",
    score: 0,
    gameId: "",
    date: "",
    headline: "",
    games: 0,
    best: 0,
  };
}

export async function listLeaders(q: LeaderQuery) {
  const sport = q.sport;
  if (!hasBBScore(sport)) return { rows: [] as LeaderRow[], positions: [] as string[], minGames: 0 };
  const from = rangeStart(sport as BBSport, q.range);
  const limit = Math.min(100, Math.max(10, q.limit ?? 50));
  const offset = Math.max(0, q.offset ?? 0);
  const position = q.position && q.position !== "ALL" ? q.position : "";
  const term = (q.term ?? "").trim();
  const db = await admin();

  let rows: LeaderRow[] = [];
  let minGames = 0;

  if (q.mode === "average") {
    minGames = minGamesFor(sport as BBSport, q.range);
    const { data } = await db.rpc("bb_leader_averages", {
      _sport: sport,
      _from: from as string,
      _min: minGames,
      _limit: 200,
      _offset: 0,
    });
    const all = (data ?? []) as Array<Record<string, unknown>>;
    rows = all.map((r) => ({
      ...emptyRow(),
      athleteId: String(r["athlete_id"] ?? ""),
      name: String(r["athlete_name"] ?? ""),
      team: String(r["team_code"] ?? ""),
      position: String(r["pos"] ?? ""),
      score: Number(r["avg_score"] ?? 0),
      games: Number(r["games"] ?? 0),
      best: Number(r["best_score"] ?? 0),
    }));
    if (position) rows = rows.filter((r) => r.position === position);
    if (term) rows = rows.filter((r) => `${r.name} ${r.team}`.toLowerCase().includes(term.toLowerCase()));
    rows = rows.slice(offset, offset + limit);
  } else {
    let query = db
      .from("player_game_scores")
      .select("athlete_id, athlete_name, team_code, position, bb_score, headline, game_date, external_game_id")
      .eq("sport", sport);
    if (from) query = query.gte("game_date", from);
    if (position) query = query.eq("position", position);
    if (term) query = query.ilike("athlete_name", `%${term.replaceAll("%", "")}%`);
    const { data } = await query
      .order("bb_score", { ascending: false })
      .range(offset, offset + limit - 1);
    rows = (data ?? []).map((r) => ({
      ...emptyRow(),
      athleteId: String(r.athlete_id ?? ""),
      name: String(r.athlete_name ?? ""),
      team: String(r.team_code ?? ""),
      position: String(r.position ?? ""),
      score: Number(r.bb_score ?? 0),
      headline: String(r.headline ?? ""),
      date: String(r.game_date ?? ""),
      gameId: String(r.external_game_id ?? ""),
    }));
  }

  // Position chips come from a light sample of the same window.
  let posQuery = db.from("player_game_scores").select("position").eq("sport", sport);
  if (from) posQuery = posQuery.gte("game_date", from);
  const { data: posRows } = await pagedQuery(posQuery.order("game_date", { ascending: false }), 2000);
  const positions = [...new Set((posRows ?? []).map((r) => String(r.position ?? "")).filter(Boolean))].sort();

  return { rows, positions, minGames };
}
