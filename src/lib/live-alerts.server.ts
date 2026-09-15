/**
 * Alerts for the Live Scores Hub: kickoff, scores, close games and finals,
 * sent only to people who follow that game or one of its teams.
 * Every alert is logged so the same moment is never sent twice.
 */

import { notify } from "./notify.server";

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

/** Records the alert and returns false when it was already sent. */
async function claim(externalGameId: string, kind: string, ref = "") {
  const db = await admin();
  const { error } = await db.from("game_alert_log").insert({ external_game_id: externalGameId, kind, ref });
  return !error;
}

/** Everyone following this game or either team. */
async function followers(externalGameId: string, teams: string[]) {
  const db = await admin();
  const [byGame, byTeam] = await Promise.all([
    db.from("game_follows").select("user_id").eq("external_game_id", externalGameId),
    db.from("game_follows").select("user_id").in("team_code", teams),
  ]);
  return [...new Set([...(byGame.data ?? []), ...(byTeam.data ?? [])].map((r) => r.user_id as string))];
}

async function send(externalGameId: string, teams: string[], title: string, body: string) {
  const users = await followers(externalGameId, teams);
  if (users.length === 0) return 0;
  const result = await notify(users, "game_alerts", {
    title,
    body,
    data: { path: `/live/${externalGameId}` },
  });
  return result.sent ?? 0;
}

/**
 * Look at the week's games and send anything new: kickoff, each scoring play,
 * a close-game warning inside the last two minutes, and the final.
 */
export async function dispatchGameAlerts(season: number, week: number) {
  const db = await admin();
  const { data: games } = await db
    .from("nfl_games")
    .select("external_id, home_team, away_team, home_score, away_score, status, period, clock, seconds_remaining")
    .eq("season", season)
    .eq("week", week)
    .in("status", ["in", "post"]);

  let sent = 0;
  for (const g of games ?? []) {
    const id = g.external_id as string;
    const teams = [g.home_team as string, g.away_team as string];
    const line = `${g.away_team} ${g.away_score} — ${g.home_team} ${g.home_score}`;

    if (g.status === "in" && (await claim(id, "kickoff"))) {
      sent += await send(id, teams, "Kickoff", `${g.away_team} at ${g.home_team} is underway.`);
    }

    if (g.status === "post" && (await claim(id, "final"))) {
      sent += await send(id, teams, "Final", line);
      continue;
    }

    if (g.status !== "in") continue;

    // Scoring plays since the last pass.
    const { data: scores } = await db
      .from("game_plays")
      .select("sequence, text, home_score, away_score")
      .eq("external_game_id", id)
      .eq("is_scoring", true)
      .order("sequence", { ascending: false })
      .limit(4);
    for (const play of (scores ?? []).reverse()) {
      if (!(await claim(id, "score", String(play.sequence)))) continue;
      sent += await send(
        id,
        teams,
        `${g.away_team} ${play.away_score} — ${g.home_team} ${play.home_score}`,
        (play.text as string) || "Score",
      );
    }

    // Close game inside the last two minutes.
    const margin = Math.abs((g.home_score as number) - (g.away_score as number));
    const secs = (g.seconds_remaining as number) ?? 0;
    if ((g.period as number) >= 4 && secs > 0 && secs <= 120 && margin <= 8) {
      if (await claim(id, "close")) {
        sent += await send(id, teams, "Close game", `${line} · ${g.clock} left in Q${g.period}`);
      }
    }
  }
  return { sent };
}
