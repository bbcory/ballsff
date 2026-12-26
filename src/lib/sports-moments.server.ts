import { pagedQuery } from "@/lib/paged-read";
import { scopeCompetition } from "@/lib/college-divisions";
import type { SportKey } from "./sports-config";
import {
  MOMENT_DEFINITIONS,
  evaluatePlayMoments,
  evaluatePlaySequenceMoments,
  evaluateStatMoments,
  momentDedupeKey,
  type MomentCandidate,
  type MomentImportance,
} from "./sports-moments";

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

async function publicDb() {
  return admin();
}

export type SportMoment = {
  id: string;
  ruleId: string;
  sport: SportKey;
  competition: string;
  gameId: string;
  gameDate: string;
  athleteId: string;
  athleteName: string;
  teamCode: string;
  opponentCode: string;
  title: string;
  summary: string;
  detail: string;
  statLabel: string;
  statValue: number | null;
  importance: MomentImportance;
  triggerSequence: number | null;
  period: number | null;
  periodLabel: string;
  clock: string;
  homeScore: number | null;
  awayScore: number | null;
  contributingGames: Array<{ gameId: string; date: string; value: number }>;
  detectedAt: string;
};

function toMoment(row: Record<string, unknown>): SportMoment {
  return {
    id: String(row["id"]), ruleId: String(row["rule_id"]), sport: row["sport"] as SportKey, competition: String(row["competition"] ?? ""),
    gameId: String(row["external_game_id"]), gameDate: String(row["game_date"]),
    athleteId: String(row["athlete_id"] ?? ""), athleteName: String(row["athlete_name"] ?? ""),
    teamCode: String(row["team_code"] ?? ""), opponentCode: String(row["opponent_code"] ?? ""),
    title: String(row["title"]), summary: String(row["summary"]), detail: String(row["detail"] ?? ""),
    statLabel: String(row["stat_label"] ?? ""), statValue: row["stat_value"] == null ? null : Number(row["stat_value"]),
    importance: Math.min(3, Math.max(1, Number(row["importance"]))) as MomentImportance,
    triggerSequence: row["trigger_sequence"] == null ? null : Number(row["trigger_sequence"]),
    period: row["period"] == null ? null : Number(row["period"]), periodLabel: String(row["period_label"] ?? ""),
    clock: String(row["clock"] ?? ""), homeScore: row["home_score"] == null ? null : Number(row["home_score"]),
    awayScore: row["away_score"] == null ? null : Number(row["away_score"]),
    contributingGames: Array.isArray(row["contributing_games"]) ? row["contributing_games"] as SportMoment["contributingGames"] : [],
    detectedAt: String(row["detected_at"]),
  };
}

/** Set once this server has seen the stored rules match the code's. */
let definitionsOk = false;

/** Dec 25, 2026: this rewrote all 48 rules on every pass (about 4,300 times a day). Now it writes only when one differs. */
async function ensureDefinitions() {
  if (definitionsOk) return;
  const db = await admin();
  const rows = MOMENT_DEFINITIONS.flatMap((d) => d.sports.map((sport) => ({
    id: `${d.id}:${sport}`, sport, name: d.name, category: d.category, trigger_type: d.trigger,
    importance: d.importance, config: {}, updated_at: new Date().toISOString(),
  })));
  const { data: stored } = await db.from("sports_achievement_definitions").select("id, name, category, trigger_type, importance").limit(1000);
  const have = new Map((stored ?? []).map((r) => [r.id, `${r.name}|${r.category}|${r.trigger_type}|${r.importance}`]));
  const behind = rows.filter((r) => have.get(r.id) !== `${r.name}|${r.category}|${r.trigger_type}|${r.importance}`);
  if (behind.length) {
    const { error } = await db.from("sports_achievement_definitions").upsert(behind, { onConflict: "id" });
    if (error) throw error;
  }
  definitionsOk = true;
}

function rowFor(moment: MomentCandidate, competition = "") {
  return {
    dedupe_key: `${competition}:${momentDedupeKey(moment)}`, rule_id: `${moment.ruleId}:${moment.sport}`, sport: moment.sport, competition,
    external_game_id: moment.gameId, game_date: moment.gameDate, season: moment.season,
    athlete_id: moment.athleteId || null, athlete_name: moment.athleteName || null,
    team_code: moment.teamCode || null, opponent_code: moment.opponentCode || null,
    title: moment.title, summary: moment.summary, detail: moment.detail, stat_label: moment.statLabel,
    stat_value: moment.statValue, importance: moment.importance, trigger_sequence: moment.triggerSequence,
    period: moment.period, period_label: moment.periodLabel, clock: moment.clock,
    home_score: moment.homeScore, away_score: moment.awayScore, evidence: moment.evidence as never,
    contributing_games: moment.contributingGames as never, status: "active", updated_at: new Date().toISOString(),
  };
}

async function addStreakMoments(sport: SportKey, candidates: MomentCandidate[]) {
  const db = await admin();
  const statCandidates = Array.from(new Map(candidates
    .filter((c) => c.athleteId && c.statValue != null && c.importance >= 2 && c.ruleId !== "basketball-double-double" && c.ruleId !== "basketball-triple-double")
    .map((c) => [`${c.gameId}:${c.athleteId}:${c.ruleId}`, c])).values()).slice(0, 40);
  for (const current of statCandidates) {
    const { data } = await db.from("player_game_scores")
      .select("external_game_id, game_date, stat_line")
      .eq("sport", sport).eq("athlete_id", current.athleteId).lt("game_date", current.gameDate)
      .order("game_date", { ascending: false }).limit(4);
    const streakRule = (() => {
      if (current.ruleId === "football-multi-td") return { threshold: 2, label: "2+ touchdowns", value: (stats: Record<string, number>) => Number(stats["pass_td"] ?? 0) + Number(stats["rush_td"] ?? 0) + Number(stats["rec_td"] ?? 0) + Number(stats["def_td"] ?? 0) };
      if (current.ruleId === "football-pass-yards") return { threshold: 300, label: "300+ passing yards", value: (stats: Record<string, number>) => Number(stats["pass_yd"] ?? 0) };
      if (current.ruleId === "football-scrimmage-yards") return { threshold: 100, label: "100+ scrimmage yards", value: (stats: Record<string, number>) => Number(stats["rush_yd"] ?? 0) + Number(stats["rec_yd"] ?? 0) };
      if (current.ruleId === "basketball-scoring") return { threshold: sport === "nba" ? 30 : 25, label: `${sport === "nba" ? "30" : "25"}+ points`, value: (stats: Record<string, number>) => Number(stats["pts"] ?? 0) };
      if (current.ruleId === "baseball-home-runs") return { threshold: 1, label: "a home run", value: (stats: Record<string, number>) => Number(stats["hr"] ?? 0) };
      if (current.ruleId === "hockey-multi-point") return { threshold: 2, label: "2+ points", value: (stats: Record<string, number>) => Number(stats["g"] ?? 0) + Number(stats["a"] ?? 0) };
      return null;
    })();
    if (!streakRule) continue;
    const threshold = streakRule.threshold;
    const history: Array<{ gameId: string; date: string; value: number }> = [];
    for (const row of data ?? []) {
      const stats = (row.stat_line ?? {}) as Record<string, number>;
      const value = streakRule.value(stats);
      if (value < threshold) break;
      history.push({ gameId: String(row.external_game_id), date: String(row.game_date), value });
    }
    if (history.length < 2) continue;
    const streak = history.length + 1;
    candidates.push({ ...current, ruleId: "player-hot-streak", title: `${streak}-game streak`, summary: `${current.athleteName} has reached ${streakRule.label} in ${streak} straight games.`, detail: `The streak continued with ${current.statValue} ${current.statLabel.toLowerCase()} today.`, importance: streak >= 5 ? 3 : 2, contributingGames: [{ gameId: current.gameId, date: current.gameDate, value: Number(current.statValue) }, ...history], evidence: { baseRule: current.ruleId, threshold, streak } });
  }
}

export async function detectSportMoments(sport: SportKey, dates: string[], competition = "") {
  await ensureDefinitions();
  const db = await admin();
  const { data: games } = await db.from("sport_games").select("external_id, game_date, home_code, away_code, status")
    .eq("sport", sport).eq("competition", scopeCompetition(sport, competition)).in("game_date", dates).in("status", ["in", "post"]);
  if (!games?.length) return { detected: 0 };
  const gameIds = games.map((g) => String(g.external_id));
  const gameMap = new Map(games.map((g) => [String(g.external_id), g]));
  const [{ data: plays }, { data: scores }] = await Promise.all([
    db.from("game_plays").select("*").eq("sport", sport).eq("competition", scopeCompetition(sport, competition)).in("external_game_id", gameIds).order("sequence", { ascending: false }).limit(1500),
    pagedQuery(db.from("player_game_scores").select("*").eq("sport", sport).in("external_game_id", gameIds), 5000),
  ]);
  const candidates: MomentCandidate[] = [];
  const playSnapshots = [] as Parameters<typeof evaluatePlaySequenceMoments>[0];
  for (const raw of plays ?? []) {
    const game = gameMap.get(String(raw.external_game_id));
    if (!game) continue;
    const snapshot = { sport, gameId: String(raw.external_game_id), gameDate: String(game.game_date), season: Number(raw.season ?? new Date(String(game.game_date)).getFullYear()), sequence: Number(raw.sequence), period: Number(raw.period ?? 0), periodLabel: String(raw.period_label ?? ""), clock: String(raw.clock ?? ""), teamCode: String(raw.team ?? ""), athleteId: String(raw.athlete_id ?? ""), athleteName: String(raw.athlete_name ?? ""), playType: String(raw.play_type ?? ""), text: String(raw.text ?? ""), isScoring: Boolean(raw.is_scoring), isTurnover: Boolean(raw.is_turnover), homeScore: Number(raw.home_score ?? 0), awayScore: Number(raw.away_score ?? 0) };
    playSnapshots.push(snapshot);
    candidates.push(...evaluatePlayMoments(snapshot));
  }
  for (const gameId of gameIds) candidates.push(...evaluatePlaySequenceMoments(playSnapshots.filter((play) => play.gameId === gameId)));
  for (const raw of scores ?? []) {
    // ESPN's current MLB summary player blocks can contain season totals rather
    // than in-game lines. Keep play-triggered MLB moments, but do not generate
    // misleading stat milestones until an authoritative game line is available.
    if (sport === "mlb") continue;
    const game = gameMap.get(String(raw.external_game_id));
    if (!game) continue;
    const team = String(raw.team_code ?? "");
    candidates.push(...evaluateStatMoments({ sport, gameId: String(raw.external_game_id), gameDate: String(raw.game_date), season: new Date(String(raw.game_date)).getFullYear(), athleteId: String(raw.athlete_id), athleteName: String(raw.athlete_name), teamCode: team, opponentCode: team === game.home_code ? String(game.away_code) : String(game.home_code), position: String(raw.position ?? ""), stats: (raw.stat_line ?? {}) as Record<string, number>, headline: String(raw.headline ?? ""), isFinal: Boolean(raw.is_final) }));
  }
  await addStreakMoments(sport, candidates);
  const rows = Array.from(new Map(candidates.map((c) => [momentDedupeKey(c), rowFor(c, scopeCompetition(sport, competition))])).values());
  // A completed game's box score is authoritative. Retire anything removed by
  // an official correction before reactivating the moments that still qualify.
  const finalIds = games.filter((game) => game.status === "post").map((game) => String(game.external_id));
  if (finalIds.length) await db.from("sport_moments").update({ status: "superseded", updated_at: new Date().toISOString() }).eq("sport", sport).eq("competition", scopeCompetition(sport, competition)).in("external_game_id", finalIds);
  if (rows.length) {
    const { error } = await db.from("sport_moments").upsert(rows.map((row) => ({ ...row, status: "active" })), { onConflict: "dedupe_key" });
    if (error) throw error;
  }
  return { detected: rows.length };
}

export async function listGameMoments(sport: SportKey, gameId: string, competition = "") {
  const db = await publicDb();
  const { data } = await db.from("sport_moments").select("*").eq("sport", sport).eq("competition", scopeCompetition(sport, competition)).eq("external_game_id", gameId).eq("status", "active").order("detected_at", { ascending: false }).limit(50);
  return (data ?? []).map((row) => toMoment(row as Record<string, unknown>));
}

export async function listPlayerMoments(sport: SportKey, athleteId: string) {
  const db = await publicDb();
  const { data } = await db.from("sport_moments").select("*").eq("sport", sport).eq("athlete_id", athleteId).eq("status", "active").order("detected_at", { ascending: false }).limit(30);
  return (data ?? []).map((row) => toMoment(row as Record<string, unknown>));
}

export async function listDayMoments(sport: SportKey, date: string, competition = "") {
  const db = await publicDb();
  const { data } = await db.from("sport_moments").select("*").eq("sport", sport).eq("competition", scopeCompetition(sport, competition)).eq("game_date", date).eq("status", "active").order("importance", { ascending: false }).order("detected_at", { ascending: false }).limit(16);
  return (data ?? []).map((row) => toMoment(row as Record<string, unknown>));
}

export async function momentDiagnostics() {
  const db = await admin();
  const [{ data: definitions }, { data: moments }] = await Promise.all([
    db.from("sports_achievement_definitions").select("sport, enabled"),
    db.from("sport_moments").select("sport, status, detected_at").order("detected_at", { ascending: false }).limit(1000),
  ]);
  const sports = MOMENT_DEFINITIONS.flatMap((d) => d.sports).filter((sport, index, all) => all.indexOf(sport) === index);
  return sports.map((sport) => {
    const rows = (moments ?? []).filter((moment) => moment.sport === sport && moment.status === "active");
    return { sport, enabledRules: (definitions ?? []).filter((definition) => definition.sport === sport && definition.enabled).length, moments: rows.length, lastDetectedAt: rows[0]?.detected_at ?? null };
  });
}