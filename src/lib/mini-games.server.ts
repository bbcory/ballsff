/**
 * Mini games — one-tap daily questions that live next to the scores.
 *
 * Kept deliberately separate from Pick 5 and from prediction props: these are
 * graded right/wrong and tracked as accuracy and streaks.
 */

import { pagedQuery } from "@/lib/paged-read";
import { hasBBScore } from "./bb-score";
import { listCandidates } from "./daily-picks.server";
import type { SportKey } from "./sports-config";
import { listGames } from "./sports-scores.server";

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

export interface MiniOption {
  id: string;
  label: string;
  detail: string;
}

export interface MiniQuestion {
  key: "top_grade" | "biggest_win" | "highest_scoring";
  label: string;
  options: MiniOption[];
  locked: boolean;
  result: string;
  mySelection: string | null;
  myResult: string;
}

function slateLocked(games: Awaited<ReturnType<typeof listGames>>) {
  return games.every((g) => g.status !== "pre");
}

export async function listQuestions(
  sport: SportKey,
  date: string,
  userId: string | null,
): Promise<MiniQuestion[]> {
  if (!hasBBScore(sport)) return [];
  const games = await listGames(sport, date);
  if (!games.length) return [];

  const locked = slateLocked(games);
  const candidates = (await listCandidates(sport, date)).slice(0, 8);

  const questions: MiniQuestion[] = [];

  if (candidates.length >= 3) {
    questions.push({
      key: "top_grade",
      label: "Who posts the top BB Score today?",
      options: candidates.slice(0, 6).map((c) => ({
        id: c.athleteId,
        label: c.name,
        detail: `${c.team}${c.averageScore ? ` · avg ${c.averageScore}` : ""}`,
      })),
      locked,
      result: "",
      mySelection: null,
      myResult: "",
    });
  }

  questions.push({
    key: "biggest_win",
    label: "Which game ends in the biggest blowout?",
    options: games.slice(0, 6).map((g) => ({
      id: g.externalId,
      label: `${g.away.code} @ ${g.home.code}`,
      detail: g.statusDetail,
    })),
    locked,
    result: "",
    mySelection: null,
    myResult: "",
  });

  questions.push({
    key: "highest_scoring",
    label: "Which team puts up the most points?",
    options: games
      .slice(0, 4)
      .flatMap((g) => [
        { id: `${g.externalId}:${g.away.code}`, label: g.away.code, detail: `at ${g.home.code}` },
        { id: `${g.externalId}:${g.home.code}`, label: g.home.code, detail: `vs ${g.away.code}` },
      ]),
    locked,
    result: "",
    mySelection: null,
    myResult: "",
  });

  const db = await admin();
  const { data: results } = await db
    .from("mini_game_picks")
    .select("question_key, result")
    .eq("sport", sport)
    .eq("game_date", date)
    .not("result", "eq", "")
    .limit(200);
  const resultOf = new Map((results ?? []).map((r) => [String(r["question_key"]), String(r["result"])]));

  let mine = new Map<string, { selection: string; result: string }>();
  if (userId) {
    const { data } = await db
      .from("mini_game_picks")
      .select("question_key, selection, result")
      .eq("user_id", userId)
      .eq("sport", sport)
      .eq("game_date", date);
    mine = new Map(
      (data ?? []).map((r) => [
        String(r["question_key"]),
        { selection: String(r["selection"]), result: String(r["result"] ?? "") },
      ]),
    );
  }

  for (const question of questions) {
    question.result = resultOf.get(question.key) ?? "";
    const own = mine.get(question.key);
    question.mySelection = own?.selection ?? null;
    question.myResult = own?.result ?? "";
  }
  return questions;
}

export async function savePick(
  userId: string,
  sport: SportKey,
  date: string,
  questionKey: string,
  selection: string,
  label: string,
) {
  const games = await listGames(sport, date);
  if (!games.length) return { ok: false, message: "No games today." };
  if (slateLocked(games)) return { ok: false, message: "Today's games already started." };

  const db = await admin();
  const { error } = await db.from("mini_game_picks").upsert(
    {
      user_id: userId,
      sport,
      game_date: date,
      question_key: questionKey,
      selection,
      label,
      result: "",
    },
    { onConflict: "user_id,sport,game_date,question_key" },
  );
  if (error) throw error;
  return { ok: true };
}

/** Work out the right answers for a finished slate and mark everyone. */
export async function gradeDay(sport: SportKey, date: string) {
  if (!hasBBScore(sport)) return { graded: 0 };
  const games = await listGames(sport, date);
  if (!games.length || games.some((g) => g.status !== "post")) return { graded: 0 };

  const db = await admin();
  const { data: grades } = await db
    .from("player_game_scores")
    .select("athlete_id, bb_score")
    .eq("sport", sport)
    .eq("game_date", date)
    .order("bb_score", { ascending: false })
    .limit(1);

  const answers: Record<string, string> = {};
  if (grades?.length) answers["top_grade"] = String(grades[0]!["athlete_id"]);

  const blowout = [...games].sort(
    (a, b) =>
      Math.abs(b.home.score - b.away.score) - Math.abs(a.home.score - a.away.score),
  )[0];
  if (blowout) answers["biggest_win"] = blowout.externalId;

  let best: { id: string; score: number } | null = null;
  for (const game of games) {
    for (const side of [game.home, game.away]) {
      if (!best || side.score > best.score) {
        best = { id: `${game.externalId}:${side.code}`, score: side.score };
      }
    }
  }
  if (best) answers["highest_scoring"] = best.id;

  let graded = 0;
  for (const [key, answer] of Object.entries(answers)) {
    const { data: rows } = await db
      .from("mini_game_picks")
      .select("id, selection")
      .eq("sport", sport)
      .eq("game_date", date)
      .eq("question_key", key);
    for (const row of rows ?? []) {
      await db
        .from("mini_game_picks")
        .update({
          result: String(row["selection"]) === answer ? "win" : "loss",
          graded_at: new Date().toISOString(),
        })
        .eq("id", row["id"] as string);
      graded += 1;
    }
  }
  return { graded };
}

export interface MiniBoardRow {
  userId: string;
  name: string;
  wins: number;
  played: number;
  streak: number;
}

export async function getMiniBoard(sport: SportKey | null): Promise<MiniBoardRow[]> {
  const db = await admin();
  let query = db
    .from("mini_game_picks")
    .select("user_id, result, game_date")
    .not("result", "eq", "")
    .order("game_date", { ascending: false });
  if (sport) query = query.eq("sport", sport);
  const { data } = await pagedQuery(query, 5000);

  const stats = new Map<string, { wins: number; played: number; streak: number; live: boolean }>();
  for (const row of data ?? []) {
    const id = String(row["user_id"]);
    const win = String(row["result"]) === "win";
    const s = stats.get(id) ?? { wins: 0, played: 0, streak: 0, live: true };
    s.played += 1;
    if (win) s.wins += 1;
    if (s.live) {
      if (win) s.streak += 1;
      else s.live = false;
    }
    stats.set(id, s);
  }
  if (!stats.size) return [];

  const ids = [...stats.keys()];
  const { data: profiles } = await db
    .from("profiles")
    .select("user_id, display_name, username")
    .in("user_id", ids);
  const nameOf = new Map(
    (profiles ?? []).map((p) => [
      String(p["user_id"]),
      String(p["display_name"] ?? p["username"] ?? "Player"),
    ]),
  );

  return ids
    .map((id) => ({
      userId: id,
      name: nameOf.get(id) ?? "Player",
      wins: stats.get(id)!.wins,
      played: stats.get(id)!.played,
      streak: stats.get(id)!.streak,
    }))
    .sort((a, b) => b.wins - a.wins || b.streak - a.streak)
    .slice(0, 50);
}
