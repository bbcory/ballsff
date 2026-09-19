/**
 * Mini Games engine.
 *
 * Builds each game's questions from the same slate data Predict uses, then
 * grades finished runs. Every point movement goes through the database
 * functions (mini_enter / mini_settle) so caps and the ledger can't be dodged.
 */

import { DEFAULT_SCORING } from "./league-settings";
import { scoreStatLine, type StatLine } from "./scoring";
import type { SportKey } from "./sports-config";

export type MiniGame = "quick_snap" | "start_sit" | "drive" | "streak" | "hot_take";

/** Mini games are free to play — no entry fee, results can only add points. */
export const MINI_FEES: Record<MiniGame, number> = {
  quick_snap: 0,
  start_sit: 0,
  drive: 0,
  streak: 0,
  hot_take: 0,
};

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

function isToday(iso: string | null): boolean {
  if (!iso) return false;
  const d = new Date(iso).toLocaleDateString("en-CA", { timeZone: "America/New_York" });
  const now = new Date().toLocaleDateString("en-CA", { timeZone: "America/New_York" });
  return d === now;
}

/* ------------------------------------------------------------ Quick Snap */

export async function buildQuickSnap(sport: SportKey, rosterNames: string[]) {
  const db = await admin();
  const { data } = await db
    .from("predict_markets")
    .select("id, title, subtitle, side_a, side_b, lock_at, kind, player_name")
    .eq("sport", sport)
    .eq("status", "open")
    .gt("lock_at", new Date(Date.now() + 5 * 60_000).toISOString())
    .order("lock_at", { ascending: true })
    .limit(60);

  const pool = data ?? [];
  if (pool.length < 4) return null;

  // Prefer a mix: two game questions, two player questions where possible.
  const games = pool.filter((m) => m.kind === "winner" || m.kind === "total");
  const props = pool.filter((m) => m.kind === "player_prop");
  const mine = props.filter((m) => rosterNames.includes((m.player_name ?? "").toLowerCase()));
  const picked = [...mine.slice(0, 1), ...games.slice(0, 2), ...props.slice(0, 3)]
    .filter((m, i, arr) => arr.findIndex((x) => x.id === m.id) === i)
    .slice(0, 4);
  if (picked.length < 4) return null;

  const lockAt = picked.reduce((min, m) => (min && min < m.lock_at ? min : m.lock_at), picked[0]!.lock_at);
  return {
    lockAt,
    questions: picked.map((m) => ({
      marketId: m.id,
      title: m.title,
      subtitle: m.subtitle,
      sideA: m.side_a,
      sideB: m.side_b,
      yourGuy: rosterNames.includes((m.player_name ?? "").toLowerCase()),
    })),
  };
}

/* -------------------------------------------------------------- Start/Sit */

interface Candidate {
  id: string;
  name: string;
  team: string;
  position: string;
  avg: number;
}

async function slateCandidates(sport: SportKey): Promise<Candidate[]> {
  const db = await admin();
  const { data: games } = await db
    .from("sport_games")
    .select("home_code, away_code, start_time, status")
    .eq("sport", sport)
    .in("status", ["pre", "in"])
    .gte("start_time", new Date(Date.now() - 2 * 3600_000).toISOString())
    .order("start_time", { ascending: true })
    .limit(20);

  const teams = new Set<string>();
  for (const g of games ?? []) {
    if (!isToday(g.start_time)) continue;
    if (g.home_code) teams.add(g.home_code);
    if (g.away_code) teams.add(g.away_code);
  }
  if (teams.size === 0) return [];

  const { data: rows } = await db
    .from("player_game_scores")
    .select("athlete_id, athlete_name, team_code, position, bb_score, stat_line")
    .eq("sport", sport)
    .in("team_code", [...teams])
    .order("game_date", { ascending: false })
    .limit(1200);

  const byPlayer = new Map<string, { name: string; team: string; pos: string; pts: number[] }>();
  for (const r of rows ?? []) {
    const entry = byPlayer.get(r.athlete_id) ?? {
      name: r.athlete_name,
      team: r.team_code,
      pos: r.position || "",
      pts: [],
    };
    const value =
      sport === "nfl"
        ? scoreStatLine((r.stat_line ?? {}) as StatLine, r.position || "", DEFAULT_SCORING)
        : Number(r.bb_score ?? 0);
    entry.pts.push(value);
    byPlayer.set(r.athlete_id, entry);
  }

  const out: Candidate[] = [];
  for (const [id, v] of byPlayer) {
    if (v.pts.length < 3) continue;
    const avg = v.pts.slice(0, 8).reduce((a, b) => a + b, 0) / Math.min(8, v.pts.length);
    if (avg <= 0) continue;
    out.push({ id, name: v.name, team: v.team, position: v.pos, avg: Math.round(avg * 10) / 10 });
  }
  return out.sort((a, b) => b.avg - a.avg);
}

/** Two players of similar value from tonight's slate. Prefers one of yours. */
export async function buildStartSit(sport: SportKey, rosterNames: string[], usedPairs: string[]) {
  const pool = await slateCandidates(sport);
  if (pool.length < 2) return null;

  const mine = pool.filter((p) => rosterNames.includes(p.name.toLowerCase()));
  const tryPairs: [Candidate, Candidate][] = [];

  for (const a of mine.length ? mine : pool.slice(0, 12)) {
    for (const b of pool) {
      if (b.id === a.id || b.team === a.team) continue;
      if (a.position && b.position && a.position !== b.position) continue;
      if (Math.abs(a.avg - b.avg) > Math.max(3, a.avg * 0.3)) continue;
      const key = [a.id, b.id].sort().join(":");
      if (usedPairs.includes(key)) continue;
      tryPairs.push([a, b]);
    }
  }
  const pair = tryPairs[Math.floor(Math.random() * Math.min(tryPairs.length, 10))];
  if (!pair) return null;
  const [a, b] = pair;

  const { data: gamesA } = await (await admin())
    .from("sport_games")
    .select("start_time, home_code, away_code")
    .eq("sport", sport)
    .in("status", ["pre", "in"])
    .or(`home_code.eq.${a.team},away_code.eq.${a.team},home_code.eq.${b.team},away_code.eq.${b.team}`)
    .order("start_time", { ascending: true })
    .limit(6);

  const lockAt =
    (gamesA ?? []).map((g) => g.start_time).filter(Boolean).sort().slice(-1)[0] ??
    new Date(Date.now() + 3600_000).toISOString();

  return {
    lockAt,
    sport,
    pairKey: [a.id, b.id].sort().join(":"),
    players: [a, b].map((p) => ({
      id: p.id,
      name: p.name,
      team: p.team,
      position: p.position,
      projected: p.avg,
      yourGuy: rosterNames.includes(p.name.toLowerCase()),
    })),
  };
}

/* ------------------------------------------------------------------ Drive */

export async function buildDrive(sport: SportKey, externalId?: string) {
  const db = await admin();
  let query = db
    .from("sport_games")
    .select("external_id, start_time, home_code, away_code, home_name, away_name, over_under")
    .eq("sport", sport)
    .eq("status", "pre")
    .gt("start_time", new Date(Date.now() + 5 * 60_000).toISOString());
  if (externalId) query = query.eq("external_id", externalId);
  const { data } = await query.order("start_time", { ascending: true }).limit(1);

  const g = data?.[0];
  if (!g) return null;
  const mod = await import("./predict.server");
  const total = Number(g.over_under) || mod.TOTAL_DEFAULTS[sport] || 44.5;

  return {
    lockAt: g.start_time,
    game: { externalId: g.external_id, home: g.home_code, away: g.away_code, sport },
    total,
    questions: [
      { key: "first_score", text: "First team to score", sideA: g.away_code, sideB: g.home_code },
      { key: "big_half", text: "Higher scoring half", sideA: "First", sideB: "Second" },
      { key: "total", text: `Total points ${total}`, sideA: "Over", sideB: "Under" },
    ],
  };
}

/* ----------------------------------------------------------------- Streak */

export async function buildStreak(sport: SportKey) {
  const db = await admin();
  const { data } = await db
    .from("predict_markets")
    .select("id, title, subtitle, side_a, side_b, lock_at, kind")
    .eq("sport", sport)
    .eq("status", "open")
    .in("kind", ["winner", "total"])
    .gt("lock_at", new Date(Date.now() + 5 * 60_000).toISOString())
    .order("lock_at", { ascending: true })
    .limit(12);

  const m = (data ?? [])[0];
  if (!m) return null;
  return {
    lockAt: m.lock_at,
    questions: [
      { marketId: m.id, title: m.title, subtitle: m.subtitle, sideA: m.side_a, sideB: m.side_b, yourGuy: false },
    ],
  };
}

/* --------------------------------------------------------------- Hot Take */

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

/* ---------------------------------------------------------------- grading */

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

/** Grades every run whose games have finished. Returns how many settled. */
export async function gradeMiniRuns(): Promise<number> {
  const db = await admin();
  const { data: runs } = await db
    .from("predict_mini_runs")
    .select("id, user_id, game_type, prompt, answers, total, created_at")
    .eq("status", "pending")
    .limit(150);

  let done = 0;
  for (const run of runs ?? []) {
    const prompt = (run.prompt ?? {}) as Record<string, unknown>;
    const answers = (run.answers ?? []) as string[];
    let correct = 0;
    let survived: number | null = null;
    let ready = true;
    let voidRun = false;
    let yourGuy = false;

    if (run.game_type === "quick_snap" || run.game_type === "streak") {
      const qs = (prompt["questions"] as { marketId: string; yourGuy?: boolean }[]) ?? [];
      const { data: markets } = await db
        .from("predict_markets")
        .select("id, status, result_side")
        .in("id", qs.map((q) => q.marketId));
      let alive = 0;
      for (const [i, q] of qs.entries()) {
        const m = (markets ?? []).find((x) => x.id === q.marketId);
        if (!m || (m.status !== "graded" && m.status !== "void")) {
          ready = false;
          break;
        }
        if (m.status === "void") continue;
        alive += 1;
        if (m.result_side === answers[i]) {
          correct += 1;
          if (q.yourGuy) yourGuy = true;
        }
      }
      if (!ready) continue;
      survived = alive;
      if (run.game_type === "quick_snap" && alive < 2) voidRun = true;
      if (run.game_type === "streak" && alive < 1) voidRun = true;
    } else if (run.game_type === "start_sit") {
      const players = (prompt["players"] as { id: string; name: string }[]) ?? [];
      const sport = String(prompt["sport"] ?? "nfl");
      const { data: scores } = await db
        .from("player_game_scores")
        .select("athlete_id, bb_score, stat_line, position, is_final, game_date")
        .eq("sport", sport)
        .in("athlete_id", players.map((p) => p.id))
        .gte("game_date", String(run.created_at).slice(0, 10))
        .order("game_date", { ascending: false });

      const valueFor = (id: string) => {
        const row = (scores ?? []).find((s) => s.athlete_id === id);
        if (!row || !row.is_final) return null;
        return sport === "nfl"
          ? scoreStatLine((row.stat_line ?? {}) as StatLine, row.position || "", DEFAULT_SCORING)
          : Number(row.bb_score ?? 0);
      };
      const a = valueFor(players[0]?.id ?? "");
      const b = valueFor(players[1]?.id ?? "");
      const stale = Date.now() - new Date(run.created_at).getTime() > 36 * 3600_000;
      if (a === null || b === null) {
        if (!stale) continue;
        voidRun = true;
      } else if (Math.abs(a - b) < 0.05) {
        voidRun = true;
      } else {
        const winner = a > b ? "a" : "b";
        if (answers[0] === winner) correct = 1;
      }
      survived = 1;
    } else if (run.game_type === "drive") {
      const game = (prompt["game"] ?? {}) as { externalId?: string; sport?: string };
      const total = Number(prompt["total"] ?? 0);
      const { data: row } = await db
        .from("sport_games")
        .select("status, home_score, away_score")
        .eq("sport", game.sport ?? "nfl")
        .eq("external_id", game.externalId ?? "")
        .maybeSingle();
      if (!row || row.status !== "post") continue;

      const { data: plays } = await db
        .from("game_plays")
        .select("period, home_score, away_score, sequence")
        .eq("external_game_id", game.externalId ?? "")
        .order("sequence", { ascending: true })
        .limit(1500);
      const list = plays ?? [];
      let firstScore: "a" | "b" | "" = "";
      for (const p of list) {
        const h = Number(p.home_score ?? 0);
        const a = Number(p.away_score ?? 0);
        if (!firstScore && (h > 0 || a > 0)) {
          firstScore = h > a ? "b" : "a";
          break;
        }
      }
      const perHalf = game.sport === "nhl" ? 2 : game.sport === "mlb" ? 4 : 2;
      const halves = halfTotals(
        list.map((p) => ({ period: p.period, home_score: p.home_score, away_score: p.away_score })),
        perHalf,
      );
      const bigHalf = halves.first === halves.second ? "" : halves.first > halves.second ? "a" : "b";
      const combined = Number(row.home_score ?? 0) + Number(row.away_score ?? 0);
      const overUnder = total ? (combined > total ? "a" : combined < total ? "b" : "") : "";
      [firstScore, bigHalf, overUnder].forEach((t, i) => {
        if (t && t === answers[i]) correct += 1;
      });
      survived = 3;
    } else {
      continue;
    }

    await db.rpc("mini_settle", {
      _run: run.id,
      _correct: correct,
      ...(survived === null ? {} : { _survived: survived }),
      _void: voidRun,
      _your_guy: yourGuy,
    });
    done += 1;
  }
  return done;
}
