/**
 * Predict engine.
 *
 * Builds the "BB Line" for upcoming games (our own numbers, never presented as
 * official odds), grades markets once games go final, and runs the mini games.
 * Every point movement goes through the database functions so the caps, stakes
 * and ledger can't be bypassed.
 */

import { sportConfig, type SportKey } from "./sports-config";

/** Sports that carry markets. College is deliberately left out for now. */
export const PREDICT_SPORTS: SportKey[] = ["nfl", "nba", "nhl", "mlb"];

export const TOTAL_DEFAULTS: Record<string, number> = {
  nfl: 44.5,
  nba: 224.5,
  nhl: 6.5,
  mlb: 8.5,
};

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

/* --------------------------------------------------------------- BB Line */

/** Turns a spread into two multipliers: favourite first, underdog second. */
export function winnerMultipliers(spread: number): [number, number] {
  const s = Math.abs(spread);
  if (!s) return [1.85, 1.85];
  if (s <= 1) return [1.9, 1.9];
  if (s <= 3) return [1.75, 2.0];
  if (s <= 6) return [1.6, 2.3];
  if (s <= 10) return [1.45, 2.8];
  return [1.35, 3.4];
}

/** "KC -6.5" → { code: "KC", points: 6.5 }. Blank when we can't read it. */
function parseSpread(raw: string): { code: string; points: number } | null {
  const m = /([A-Z]{2,4})\s*(-?\d+(?:\.\d+)?)/.exec((raw ?? "").toUpperCase());
  if (!m || !m[1] || !m[2]) return null;
  const points = Number(m[2]);
  if (!Number.isFinite(points) || points === 0) return null;
  return { code: m[1], points: Math.abs(points) };
}

function half(n: number): number {
  return Math.round(n * 2) / 2 || 0.5;
}

/** The one stat we post a line on for each sport. */
function propStat(sport: SportKey, avg: Record<string, number>) {
  if (sport === "nba") return { key: "pts", label: "Points" };
  if (sport === "nhl") return { key: "sog", label: "Shots on goal" };
  if (sport === "mlb") {
    if ((avg["ip"] ?? 0) >= 3) return { key: "k", label: "Strikeouts" };
    return { key: "h", label: "Hits" };
  }
  if ((avg["pass_att"] ?? 0) >= 10) return { key: "pass_yd", label: "Passing yards" };
  if ((avg["rec"] ?? 0) >= 2) return { key: "rec_yd", label: "Receiving yards" };
  if ((avg["rush_att"] ?? 0) >= 5) return { key: "rush_yd", label: "Rushing yards" };
  return null;
}

interface StarLine {
  athleteId: string;
  name: string;
  team: string;
  statKey: string;
  statLabel: string;
  line: number;
}

/** Season averages for the best-graded players on the two teams in a game. */
async function starProps(sport: SportKey, codes: string[], limit = 4): Promise<StarLine[]> {
  const db = await admin();
  const since = new Date(Date.now() - 120 * 86_400_000).toISOString().slice(0, 10);
  const { data } = await db
    .from("player_game_scores")
    .select("athlete_id, athlete_name, team_code, bb_score, stat_line")
    .eq("sport", sport)
    .in("team_code", codes)
    .gte("game_date", since)
    .order("game_date", { ascending: false })
    .limit(900);

  const byPlayer = new Map<
    string,
    { name: string; team: string; games: number; score: number; totals: Record<string, number> }
  >();
  for (const row of data ?? []) {
    const key = row.athlete_id;
    if (!key) continue;
    const entry =
      byPlayer.get(key) ??
      { name: row.athlete_name, team: row.team_code, games: 0, score: 0, totals: {} };
    entry.games += 1;
    entry.score += Number(row.bb_score ?? 0);
    for (const [k, v] of Object.entries((row.stat_line ?? {}) as Record<string, number>)) {
      entry.totals[k] = (entry.totals[k] ?? 0) + Number(v ?? 0);
    }
    byPlayer.set(key, entry);
  }

  const out: StarLine[] = [];
  const ranked = [...byPlayer.entries()]
    .filter(([, e]) => e.games >= 3)
    .sort((a, b) => b[1].score / b[1].games - a[1].score / a[1].games);

  for (const [athleteId, e] of ranked) {
    const avg: Record<string, number> = {};
    for (const [k, v] of Object.entries(e.totals)) avg[k] = v / e.games;
    const stat = propStat(sport, avg);
    if (!stat) continue;
    const value = avg[stat.key] ?? 0;
    if (value < 0.75) continue;
    out.push({
      athleteId,
      name: e.name,
      team: e.team,
      statKey: stat.key,
      statLabel: stat.label,
      line: half(value),
    });
    if (out.length >= limit) break;
  }
  return out;
}

/* ------------------------------------------------------- market building */

interface MarketDraft {
  sport: string;
  game_id: string;
  external_game_id: string;
  kind: string;
  title: string;
  subtitle: string;
  player_id: string;
  player_name: string;
  stat_key: string;
  line: number | null;
  side_a: string;
  side_b: string;
  side_a_key: string;
  side_b_key: string;
  mult_a: number;
  mult_b: number;
  lock_at: string;
}

/** Posts markets for every upcoming game in a sport. Safe to run repeatedly. */
export async function syncSlate(sport: SportKey): Promise<number> {
  if (!PREDICT_SPORTS.includes(sport)) return 0;
  const db = await admin();
  const now = Date.now();
  const { data: games } = await db
    .from("sport_games")
    .select(
      "id, external_id, start_time, status, home_code, home_name, away_code, away_name, spread, over_under",
    )
    .eq("sport", sport)
    .eq("status", "pre")
    .gte("start_time", new Date(now - 3 * 3_600_000).toISOString())
    .lte("start_time", new Date(now + 4 * 86_400_000).toISOString())
    .order("start_time", { ascending: true })
    .limit(20);

  const drafts: MarketDraft[] = [];
  for (const g of games ?? []) {
    if (!g.start_time) continue;
    const lock = g.start_time;
    const spread = parseSpread(g.spread ?? "");
    const [favMult, dogMult] = winnerMultipliers(spread?.points ?? 0);
    const homeFav = spread ? spread.code === (g.home_code ?? "").toUpperCase() : true;
    const base = {
      sport,
      game_id: g.id,
      external_game_id: g.external_id,
      player_id: "",
      player_name: "",
      stat_key: "",
      lock_at: lock,
    };

    drafts.push({
      ...base,
      kind: "winner",
      title: `${g.away_code} at ${g.home_code}`,
      subtitle: "Who wins",
      line: null,
      side_a: g.away_name || g.away_code,
      side_b: g.home_name || g.home_code,
      side_a_key: "away",
      side_b_key: "home",
      mult_a: homeFav ? dogMult : favMult,
      mult_b: homeFav ? favMult : dogMult,
    });

    const posted = Number(String(g.over_under ?? "").replace(/[^0-9.]/g, ""));
    const total = Number.isFinite(posted) && posted > 0 ? posted : (TOTAL_DEFAULTS[sport] ?? 44.5);
    drafts.push({
      ...base,
      kind: "total",
      title: `${g.away_code} at ${g.home_code}`,
      subtitle: `Total points ${total}`,
      line: total,
      side_a: `Over ${total}`,
      side_b: `Under ${total}`,
      side_a_key: "over",
      side_b_key: "under",
      mult_a: 1.85,
      mult_b: 1.85,
    });

    const stars = await starProps(sport, [g.home_code, g.away_code].filter(Boolean));
    for (const s of stars) {
      drafts.push({
        ...base,
        kind: "player_prop",
        title: s.name,
        subtitle: `${s.statLabel} ${s.line}`,
        player_id: s.athleteId,
        player_name: s.name,
        stat_key: s.statKey,
        line: s.line,
        side_a: `Over ${s.line}`,
        side_b: `Under ${s.line}`,
        side_a_key: "over",
        side_b_key: "under",
        mult_a: 1.85,
        mult_b: 1.85,
      });
    }
  }

  if (!drafts.length) return 0;
  const { error } = await db
    .from("predict_markets")
    .upsert(drafts, { onConflict: "sport,external_game_id,kind,player_id,stat_key" });
  if (error) throw error;
  return drafts.length;
}

/* ------------------------------------------------------------ settlement */

async function statFor(sport: SportKey, externalId: string, athleteId: string, key: string) {
  const db = await admin();
  const { data } = await db
    .from("player_game_scores")
    .select("stat_line")
    .eq("sport", sport)
    .eq("external_game_id", externalId)
    .eq("athlete_id", athleteId)
    .maybeSingle();
  if (!data) return null;
  const line = (data.stat_line ?? {}) as Record<string, number>;
  return Number(line[key] ?? 0);
}

/**
 * Locks markets whose game has started and grades the ones whose game is over.
 * Idempotent: a market that is already graded is never touched again.
 */
export async function settleDue(): Promise<{ locked: number; graded: number; voided: number }> {
  const db = await admin();
  const nowIso = new Date().toISOString();

  const { data: locking } = await db
    .from("predict_markets")
    .update({ status: "locked", updated_at: nowIso })
    .eq("status", "open")
    .lte("lock_at", nowIso)
    .select("id");

  const { data: pending } = await db
    .from("predict_markets")
    .select("id, sport, external_game_id, kind, player_id, stat_key, line, lock_at")
    .in("status", ["locked", "pending"])
    .limit(200);

  let graded = 0;
  let voided = 0;

  for (const m of pending ?? []) {
    const { data: game } = await db
      .from("sport_games")
      .select("status, status_detail, home_score, away_score, start_time")
      .eq("sport", m.sport)
      .eq("external_id", m.external_game_id)
      .maybeSingle();

    const started = m.lock_at ? new Date(m.lock_at).getTime() : 0;
    const stale = started > 0 && Date.now() - started > 36 * 3_600_000;

    if (!game || game.status !== "post") {
      if (stale) {
        await db.rpc("predict_grade_market", { _market: m.id, _result: "void" });
        voided += 1;
      }
      continue;
    }

    let result: "a" | "b" | "void" = "void";
    let value: number | null = null;

    if (m.kind === "winner") {
      const home = Number(game.home_score ?? 0);
      const away = Number(game.away_score ?? 0);
      value = home - away;
      result = home === away ? "void" : home > away ? "b" : "a";
    } else if (m.kind === "total") {
      const total = Number(game.home_score ?? 0) + Number(game.away_score ?? 0);
      value = total;
      const line = Number(m.line ?? 0);
      result = total === line ? "void" : total > line ? "a" : "b";
    } else if (m.kind === "player_prop") {
      const got = await statFor(m.sport as SportKey, m.external_game_id, m.player_id, m.stat_key);
      if (got === null) {
        result = "void";
      } else {
        value = got;
        const line = Number(m.line ?? 0);
        result = got === line ? "void" : got > line ? "a" : "b";
      }
    }

    await db.rpc("predict_grade_market", {
      _market: m.id,
      _result: result,
      ...(value === null ? {} : { _value: value }),
    });
    if (result === "void") voided += 1;
    else graded += 1;
  }

  await gradeMiniRuns();
  return { locked: locking?.length ?? 0, graded, voided };
}

/* ------------------------------------------------------------ mini games */

export const MINI_FEES = { quick_snap: 25, drive: 50, hot_take: 15 } as const;

/** Four two-way questions from tonight's slate. */
export async function buildQuickSnap(sport: SportKey) {
  const db = await admin();
  const { data } = await db
    .from("predict_markets")
    .select("id, title, subtitle, side_a, side_b, lock_at, kind")
    .eq("sport", sport)
    .eq("status", "open")
    .gt("lock_at", new Date(Date.now() + 5 * 60_000).toISOString())
    .order("lock_at", { ascending: true })
    .limit(40);
  const pool = (data ?? []).filter((m) => m.kind !== "winner" || true);
  if (pool.length < 4) return null;
  const picked = pool.slice(0, 4);
  const lock = picked.reduce(
    (min, m) => (min && min < m.lock_at ? min : m.lock_at),
    picked[0]?.lock_at ?? "",
  );
  return {
    lockAt: lock,
    questions: picked.map((m) => ({
      marketId: m.id,
      title: m.title,
      subtitle: m.subtitle,
      sideA: m.side_a,
      sideB: m.side_b,
    })),
  };
}

/** Three pregame questions about one game. */
export async function buildDrive(sport: SportKey) {
  const db = await admin();
  const { data } = await db
    .from("sport_games")
    .select("id, external_id, start_time, home_code, home_name, away_code, away_name")
    .eq("sport", sport)
    .eq("status", "pre")
    .gt("start_time", new Date(Date.now() + 5 * 60_000).toISOString())
    .order("start_time", { ascending: true })
    .limit(1);
  const g = data?.[0];
  if (!g) return null;
  return {
    lockAt: g.start_time,
    game: { externalId: g.external_id, home: g.home_code, away: g.away_code, sport },
    questions: [
      { key: "first_score", text: "First team to score", sideA: g.away_code, sideB: g.home_code },
      { key: "first_ten", text: "First team to 10 points", sideA: g.away_code, sideB: g.home_code },
      { key: "big_half", text: "Higher scoring half", sideA: "First", sideB: "Second" },
    ],
  };
}

/** Five trivia questions. Graded the moment they're answered. */
export async function buildHotTake() {
  const db = await admin();
  const { data } = await db.from("predict_trivia").select("id, question, choices, answer").eq("active", true);
  const pool = [...(data ?? [])].sort(() => Math.random() - 0.5).slice(0, 5);
  return pool.map((q) => ({
    id: q.id,
    question: q.question,
    choices: q.choices as string[],
    answer: q.answer,
  }));
}

function halfTotals(plays: { period: number; home_score: number; away_score: number }[], perHalf: number) {
  let first = 0;
  let second = 0;
  let prev = 0;
  for (const p of plays) {
    const total = Number(p.home_score ?? 0) + Number(p.away_score ?? 0);
    const gain = Math.max(0, total - prev);
    prev = total;
    if (p.period <= perHalf) first += gain;
    else second += gain;
  }
  return { first, second };
}

/** Grades any mini game run whose games have finished. */
export async function gradeMiniRuns(): Promise<number> {
  const db = await admin();
  const { data: runs } = await db
    .from("predict_mini_runs")
    .select("id, game_type, prompt, answers, total")
    .eq("status", "pending")
    .limit(100);

  let done = 0;
  for (const run of runs ?? []) {
    const prompt = (run.prompt ?? {}) as Record<string, unknown>;
    const answers = (run.answers ?? []) as string[];
    let correct = 0;
    let ready = true;

    if (run.game_type === "quick_snap") {
      const ids = ((prompt["questions"] as { marketId: string }[]) ?? []).map((q) => q.marketId);
      const { data: markets } = await db
        .from("predict_markets")
        .select("id, status, result_side")
        .in("id", ids);
      for (const [i, id] of ids.entries()) {
        const m = (markets ?? []).find((x) => x.id === id);
        if (!m || (m.status !== "graded" && m.status !== "void")) {
          ready = false;
          break;
        }
        if (m.status === "graded" && m.result_side === answers[i]) correct += 1;
      }
    } else if (run.game_type === "drive") {
      const game = (prompt["game"] ?? {}) as { externalId?: string; sport?: string; home?: string; away?: string };
      const { data: row } = await db
        .from("sport_games")
        .select("status, home_code, away_code")
        .eq("sport", game.sport ?? "nfl")
        .eq("external_id", game.externalId ?? "")
        .maybeSingle();
      if (!row || row.status !== "post") {
        ready = false;
      } else {
        const { data: plays } = await db
          .from("game_plays")
          .select("period, home_score, away_score, sequence")
          .eq("external_game_id", game.externalId ?? "")
          .order("sequence", { ascending: true })
          .limit(1200);
        const list = plays ?? [];
        let firstScore: "a" | "b" | "" = "";
        let firstTen: "a" | "b" | "" = "";
        for (const p of list) {
          const h = Number(p.home_score ?? 0);
          const a = Number(p.away_score ?? 0);
          if (!firstScore && (h > 0 || a > 0)) firstScore = h > a ? "b" : "a";
          if (!firstTen && (h >= 10 || a >= 10)) firstTen = h >= 10 ? "b" : "a";
        }
        const perHalf = game.sport === "nhl" ? 2 : game.sport === "mlb" ? 4 : 2;
        const halves = halfTotals(
          list.map((p) => ({
            period: p.period,
            home_score: p.home_score,
            away_score: p.away_score,
          })),
          perHalf,
        );
        const bigHalf = halves.first === halves.second ? "" : halves.first > halves.second ? "a" : "b";
        const truth = [firstScore, firstTen, bigHalf];
        truth.forEach((t, i) => {
          if (t && t === answers[i]) correct += 1;
        });
      }
    }

    if (!ready) continue;
    await db.rpc("predict_grade_mini", { _run: run.id, _correct: correct });
    done += 1;
  }
  return done;
}

/** Human label for a sport, used in copy. */
export function sportLabel(sport: SportKey) {
  return sportConfig(sport).label;
}
