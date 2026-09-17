/**
 * Pregame predictions: winner, spread, total, team totals and player props.
 *
 * Markets are derived from our cached game row plus the public summary feed.
 * Grading runs off the final score (and the box score for player props), so
 * every market we offer is one we can settle without guesswork.
 */

import { sportConfig, type SportKey } from "./sports-config";
import { getSportGameRow, type SportGame } from "./sports-scores.server";

const BASE = "https://site.api.espn.com/apis/site/v2/sports";

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

async function getJson<T>(url: string): Promise<T | null> {
  try {
    const res = await fetch(url, { headers: { accept: "application/json" } });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

/* ----------------------------------------------------------------- markets */

export interface PredictionOption {
  value: string;
  label: string;
}

export interface PredictionMarket {
  kind: "winner" | "spread" | "total" | "prop";
  propKey: string;
  title: string;
  subtitle: string;
  line: number | null;
  options: PredictionOption[];
}

function parseSpread(text: string): { team: string; line: number } | null {
  const m = /([A-Z]{2,4})\s*([+-]\d+(?:\.\d+)?)/.exec(text ?? "");
  if (!m) return null;
  const line = Number(m[2]);
  if (!Number.isFinite(line) || Math.abs(line) > 40) return null; // moneyline, not a spread
  return { team: m[1]!, line };
}

function parseTotal(text: string): number | null {
  const m = /(\d+(?:\.\d+)?)/.exec(text ?? "");
  if (!m) return null;
  const n = Number(m[1]);
  return Number.isFinite(n) && n > 0 ? n : null;
}

function gamesPlayed(record: string): number {
  const parts = (record ?? "").split("-").map((p) => Number(p.trim()));
  const total = parts.filter((n) => Number.isFinite(n)).reduce((a, b) => a + b, 0);
  return total > 0 ? total : 0;
}

/** Leader categories we know how to settle from the box score. */
const PROP_STATS: Record<string, { label: string; statLabel: string; group: string }> = {
  passingyards: { label: "Passing Yards", statLabel: "YDS", group: "passing" },
  rushingyards: { label: "Rushing Yards", statLabel: "YDS", group: "rushing" },
  receivingyards: { label: "Receiving Yards", statLabel: "YDS", group: "receiving" },
  points: { label: "Points", statLabel: "PTS", group: "" },
  rebounds: { label: "Rebounds", statLabel: "REB", group: "" },
  assists: { label: "Assists", statLabel: "AST", group: "" },
  goals: { label: "Goals", statLabel: "G", group: "" },
  hits: { label: "Hits", statLabel: "H", group: "batting" },
  homeruns: { label: "Home Runs", statLabel: "HR", group: "batting" },
  strikeouts: { label: "Strikeouts", statLabel: "K", group: "pitching" },
};

interface SummaryLeaders {
  leaders?: Array<{
    team?: { abbreviation?: string };
    leaders?: Array<{
      name?: string;
      displayName?: string;
      leaders?: Array<{ value?: number; athlete?: { id?: string; shortName?: string; displayName?: string } }>;
    }>;
  }>;
}

export async function listMarkets(sport: SportKey, externalId: string): Promise<{
  game: SportGame | null;
  locked: boolean;
  markets: PredictionMarket[];
}> {
  const game = await getSportGameRow(sport, externalId);
  if (!game) return { game: null, locked: true, markets: [] };
  const locked = game.status !== "pre";

  const markets: PredictionMarket[] = [
    {
      kind: "winner",
      propKey: "",
      title: sport === "ufc" ? "Who wins the fight?" : "Who wins?",
      subtitle: sport === "ufc" ? "Fight winner" : "Moneyline",
      line: null,
      options: [
        { value: "away", label: `${game.away.code || game.away.name}` },
        { value: "home", label: `${game.home.code || game.home.name}` },
      ],
    },
  ];

  // ESPN's public UFC summary endpoint is not reliable for fight-level stats,
  // so only offer the market we can grade cleanly from winner flags/scores.
  if (sport === "ufc") return { game, locked, markets };

  const spread = parseSpread(game.spread);
  if (spread) {
    const favHome = spread.team === game.home.code;
    const homeLine = favHome ? spread.line : -spread.line;
    markets.push({
      kind: "spread",
      propKey: "",
      title: "Against the spread",
      subtitle: game.spread,
      line: homeLine,
      options: [
        { value: "away", label: `${game.away.code} ${fmtLine(-homeLine)}` },
        { value: "home", label: `${game.home.code} ${fmtLine(homeLine)}` },
      ],
    });
  }

  const total = parseTotal(game.overUnder);
  if (total) {
    markets.push({
      kind: "total",
      propKey: "",
      title: "Total score",
      subtitle: `O/U ${total}`,
      line: total,
      options: [
        { value: "over", label: `Over ${total}` },
        { value: "under", label: `Under ${total}` },
      ],
    });

    if (spread) {
      const favHome = spread.team === game.home.code;
      const homeLine = favHome ? spread.line : -spread.line;
      const homeTotal = round5(total / 2 - homeLine / 2);
      const awayTotal = round5(total - homeTotal);
      for (const [side, code, teamTotal] of [
        ["home", game.home.code, homeTotal],
        ["away", game.away.code, awayTotal],
      ] as const) {
        markets.push({
          kind: "prop",
          propKey: `teamtotal:${side}`,
          title: `${code} team total`,
          subtitle: "Implied from the line",
          line: teamTotal,
          options: [
            { value: "over", label: `Over ${teamTotal}` },
            { value: "under", label: `Under ${teamTotal}` },
          ],
        });
      }
    }
  }

  // Player props: season pace per game, settled from the box score.
  const cfg = sportConfig(sport);
  const summary = await getJson<SummaryLeaders>(
    `${BASE}/${cfg.path}/summary?event=${encodeURIComponent(externalId)}`,
  );
  for (const teamBlock of summary?.leaders ?? []) {
    const code = teamBlock.team?.abbreviation ?? "";
    const played = gamesPlayed(code === game.home.code ? game.home.record : game.away.record);
    if (!played) continue;
    for (const cat of (teamBlock.leaders ?? []).slice(0, 3)) {
      const key = (cat.name ?? "").toLowerCase().replace(/[^a-z]/g, "");
      const meta = PROP_STATS[key];
      const top = cat.leaders?.[0];
      const athlete = top?.athlete;
      const season = Number(top?.value);
      if (!meta || !athlete?.id || !Number.isFinite(season) || season <= 0) continue;
      const line = round5(season / played);
      if (line < 0.5) continue;
      const player = athlete.shortName ?? athlete.displayName ?? "";
      markets.push({
        kind: "prop",
        propKey: `player:${athlete.id}:${key}`,
        title: `${player} ${meta.label}`,
        subtitle: `${code} · season pace ${line}`,
        line,
        options: [
          { value: "over", label: `Over ${line}` },
          { value: "under", label: `Under ${line}` },
        ],
      });
    }
  }

  // BB Score over/unders: our own grade for a performance, lined off the
  // player's recent BB Score history so it never depends on a sportsbook.
  const { hasBBScore } = await import("./bb-score");
  if (hasBBScore(sport)) {
    const { listAthleteGrades } = await import("./bb-score.server");
    const seen = new Set<string>();
    for (const teamBlock of summary?.leaders ?? []) {
      const code = teamBlock.team?.abbreviation ?? "";
      const top = teamBlock.leaders?.[0]?.leaders?.[0]?.athlete;
      if (!top?.id || seen.has(top.id)) continue;
      seen.add(top.id);
      const history = await listAthleteGrades(top.id, 5);
      const scores = history.rows.map((h) => h.score).filter((n: number) => Number.isFinite(n));
      if (scores.length < 2) continue;
      const line = Math.round((scores.reduce((a: number, b: number) => a + b, 0) / scores.length) * 2) / 2;
      const player = top.shortName ?? top.displayName ?? "";
      markets.push({
        kind: "prop",
        propKey: `bb:${top.id}`,
        title: `${player} BB Score`,
        subtitle: `${code} · last ${scores.length} average ${line}`,
        line,
        options: [
          { value: "over", label: `Over ${line}` },
          { value: "under", label: `Under ${line}` },
        ],
      });
    }
  }

  return { game, locked, markets };
}

function fmtLine(n: number) {
  return n > 0 ? `+${n}` : `${n}`;
}
function round5(n: number) {
  return Math.round(n * 2) / 2;
}

/* ------------------------------------------------------------------ writes */

export interface SavePredictionInput {
  userId: string;
  sport: SportKey;
  externalGameId: string;
  kind: "winner" | "spread" | "total" | "prop";
  propKey: string;
  selection: string;
  line: number | null;
  label: string;
}

export async function savePrediction(input: SavePredictionInput) {
  const game = await getSportGameRow(input.sport, input.externalGameId);
  if (!game) throw new Error("Game not found");
  if (game.status !== "pre") throw new Error("Picks are locked once the game starts");

  const db = await admin();
  const { error } = await db.from("game_predictions").upsert(
    {
      user_id: input.userId,
      sport: input.sport,
      external_game_id: input.externalGameId,
      game_date: game.gameDate,
      kind: input.kind,
      prop_key: input.propKey,
      selection: input.selection,
      line: input.line,
      label: input.label,
      result: "pending",
      graded_at: null,
    },
    { onConflict: "user_id,sport,external_game_id,kind,prop_key" },
  );
  if (error) throw error;
  return { ok: true };
}

export async function clearPrediction(userId: string, sport: SportKey, externalGameId: string, kind: string, propKey: string) {
  const db = await admin();
  await db
    .from("game_predictions")
    .delete()
    .eq("user_id", userId)
    .eq("sport", sport)
    .eq("external_game_id", externalGameId)
    .eq("kind", kind)
    .eq("prop_key", propKey);
  return { ok: true };
}

export interface MyPick {
  kind: string;
  propKey: string;
  selection: string;
  line: number | null;
  label: string;
  result: string;
}

export async function listMyPicks(userId: string, sport: SportKey, externalGameId: string): Promise<MyPick[]> {
  const db = await admin();
  const { data } = await db
    .from("game_predictions")
    .select("kind, prop_key, selection, line, label, result")
    .eq("user_id", userId)
    .eq("sport", sport)
    .eq("external_game_id", externalGameId);
  return (data ?? []).map((r) => ({
    kind: r.kind as string,
    propKey: (r.prop_key as string) ?? "",
    selection: r.selection as string,
    line: r.line == null ? null : Number(r.line),
    label: (r.label as string) ?? "",
    result: (r.result as string) ?? "pending",
  }));
}

/* ----------------------------------------------------------------- grading */

interface BoxAthlete {
  athlete?: { id?: string };
  stats?: string[];
}
interface BoxGroup {
  name?: string;
  labels?: string[];
  athletes?: BoxAthlete[];
}
interface BoxTeam {
  statistics?: BoxGroup[];
}
interface Summary {
  boxscore?: { players?: BoxTeam[] };
}

function boxStat(summary: Summary | null, athleteId: string, statLabel: string, group: string): number | null {
  for (const team of summary?.boxscore?.players ?? []) {
    for (const grp of team.statistics ?? []) {
      if (group && !(grp.name ?? "").toLowerCase().includes(group)) continue;
      const idx = (grp.labels ?? []).findIndex((l) => l.toUpperCase() === statLabel.toUpperCase());
      if (idx < 0) continue;
      for (const a of grp.athletes ?? []) {
        if (a.athlete?.id !== athleteId) continue;
        const raw = a.stats?.[idx];
        const n = Number(String(raw ?? "").replace(/[^0-9.-]/g, ""));
        if (Number.isFinite(n)) return n;
      }
    }
  }
  return null;
}

function overUnderResult(actual: number, line: number, selection: string) {
  if (actual === line) return "push";
  const over = actual > line;
  return (selection === "over") === over ? "correct" : "incorrect";
}

/** Settle every pending pick on games that have finished. */
export async function gradePredictions(limitGames = 40) {
  const db = await admin();
  const { data: pending } = await db
    .from("game_predictions")
    .select("id, sport, external_game_id, kind, prop_key, selection, line")
    .eq("result", "pending")
    .limit(2000);
  if (!pending?.length) return { graded: 0 };

  const keys = Array.from(new Set(pending.map((p) => `${p.sport}|${p.external_game_id}`))).slice(0, limitGames);
  let graded = 0;

  for (const key of keys) {
    const [sport, externalId] = key.split("|") as [SportKey, string];
    const game = await getSportGameRow(sport, externalId);
    if (!game || game.status !== "post") continue;
    const home = Number(game.home.score);
    const away = Number(game.away.score);
    if (!Number.isFinite(home) || !Number.isFinite(away)) continue;

    const rows = pending.filter((p) => p.sport === sport && p.external_game_id === externalId);
    const needsBox = rows.some((r) => String(r.prop_key ?? "").startsWith("player:"));
    const summary = needsBox
      ? await getJson<Summary>(`${BASE}/${sportConfig(sport).path}/summary?event=${encodeURIComponent(externalId)}`)
      : null;

    for (const row of rows) {
      const selection = row.selection as string;
      const line = row.line == null ? null : Number(row.line);
      let result: string | null = null;

      if (row.kind === "winner") {
        if (home === away) result = "push";
        else result = (home > away ? "home" : "away") === selection ? "correct" : "incorrect";
      } else if (row.kind === "spread" && line != null) {
        const margin = home + line - away; // line is the home side
        if (margin === 0) result = "push";
        else result = (margin > 0 ? "home" : "away") === selection ? "correct" : "incorrect";
      } else if (row.kind === "total" && line != null) {
        result = overUnderResult(home + away, line, selection);
      } else if (row.kind === "prop" && line != null) {
        const propKey = String(row.prop_key ?? "");
        if (propKey.startsWith("teamtotal:")) {
          const side = propKey.split(":")[1];
          result = overUnderResult(side === "home" ? home : away, line, selection);
        } else if (propKey.startsWith("bb:")) {
          const athleteId = propKey.slice(3);
          const { listGameGrades } = await import("./bb-score.server");
          const grades = await listGameGrades(sport, externalId);
          const grade = grades.find((g) => g.athleteId === athleteId);
          if (grade) result = overUnderResult(grade.score, line, selection);
        } else if (propKey.startsWith("player:")) {
          const [, athleteId, statKey] = propKey.split(":");
          const meta = PROP_STATS[statKey ?? ""];
          if (meta && athleteId) {
            const actual = boxStat(summary, athleteId, meta.statLabel, meta.group);
            if (actual != null) result = overUnderResult(actual, line, selection);
          }
        }
      }

      if (!result) continue;
      await db
        .from("game_predictions")
        .update({ result, graded_at: new Date().toISOString() })
        .eq("id", row.id as string);
      graded += 1;
    }
  }

  return { graded };
}

/* ------------------------------------------------------- accuracy + boards */

export interface AccuracyRow {
  scope: string;
  correct: number;
  incorrect: number;
  push: number;
  pending: number;
  pct: number;
}

function tally(rows: Array<{ sport: string; result: string }>) {
  const by = new Map<string, AccuracyRow>();
  const get = (scope: string) => {
    let r = by.get(scope);
    if (!r) {
      r = { scope, correct: 0, incorrect: 0, push: 0, pending: 0, pct: 0 };
      by.set(scope, r);
    }
    return r;
  };
  for (const row of rows) {
    for (const scope of ["overall", row.sport]) {
      const r = get(scope);
      if (row.result === "correct") r.correct += 1;
      else if (row.result === "incorrect") r.incorrect += 1;
      else if (row.result === "push") r.push += 1;
      else r.pending += 1;
    }
  }
  for (const r of by.values()) {
    const decided = r.correct + r.incorrect;
    r.pct = decided ? Math.round((r.correct / decided) * 1000) / 10 : 0;
  }
  return Array.from(by.values()).sort((a, b) => (a.scope === "overall" ? -1 : b.scope === "overall" ? 1 : a.scope.localeCompare(b.scope)));
}

export async function getAccuracy(userId: string): Promise<AccuracyRow[]> {
  const db = await admin();
  const { data } = await db.from("game_predictions").select("sport, result").eq("user_id", userId);
  return tally((data ?? []) as Array<{ sport: string; result: string }>);
}

export interface LeaderboardRow {
  userId: string;
  name: string;
  correct: number;
  decided: number;
  pct: number;
}

export async function getLeaderboard(sport: string | null, limit = 50): Promise<LeaderboardRow[]> {
  const db = await admin();
  let q = db.from("game_predictions").select("user_id, result").neq("result", "pending").neq("result", "push");
  if (sport) q = q.eq("sport", sport);
  const { data } = await q.limit(20000);

  const by = new Map<string, { correct: number; decided: number }>();
  for (const row of (data ?? []) as Array<{ user_id: string; result: string }>) {
    const r = by.get(row.user_id) ?? { correct: 0, decided: 0 };
    r.decided += 1;
    if (row.result === "correct") r.correct += 1;
    by.set(row.user_id, r);
  }

  const ids = Array.from(by.keys());
  if (!ids.length) return [];
  const { data: profiles } = await db.from("profiles").select("user_id, display_name, username").in("user_id", ids);
  const names = new Map(
    (profiles ?? []).map((p) => [
      p.user_id as string,
      ((p.display_name as string) || (p.username as string) || "Member") as string,
    ]),
  );

  return ids
    .map((id) => {
      const r = by.get(id)!;
      return {
        userId: id,
        name: names.get(id) ?? "Member",
        correct: r.correct,
        decided: r.decided,
        pct: r.decided ? Math.round((r.correct / r.decided) * 1000) / 10 : 0,
      };
    })
    .filter((r) => r.decided >= 3)
    .sort((a, b) => b.pct - a.pct || b.decided - a.decided)
    .slice(0, limit);
}
