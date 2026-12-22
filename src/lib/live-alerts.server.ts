import { isHoops, isBaseball } from "@/lib/sports-config";
/** Cross-sport, preference-aware alerts for real games. */
import { notify } from "./notify.server";
import { FAVORITES_TARGET, fansFor, followedTeams, type FavoriteFan } from "./team-alerts";
import { earnedFirstDown, inOvertime, inRedZone, isCloseLate, leadChanged, overtimeTitle, periodEndTitle } from "./game-alert-rules";

type AlertEvent = "start" | "score" | "first_down" | "red_zone" | "turnover" | "card" | "lineup" | "extra_time" | "penalties" | "period_end" | "close" | "final";
type AlertGame = {
  sport: string; competition: string; external_id: string; status: string; period: number;
  period_label: string; clock: string; status_detail: string; home_code: string; away_code: string;
  home_score: number; away_score: number; possession: string;
};

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

async function acquire(g: AlertGame, kind: AlertEvent, ref = "") {
  const db = await admin();
  const key = { sport: g.sport, competition: g.competition, external_game_id: g.external_id, kind, ref };
  const { data: existing } = await db.from("game_alert_log").select("id,status,attempted_at,attempts").match(key).maybeSingle();
  if (existing?.status === "sent") return null;
  if (existing?.status === "pending" && Date.now() - new Date(existing.attempted_at).getTime() < 2 * 60_000) return null;
  if (existing) {
    await db.from("game_alert_log").update({ status: "pending", attempts: Number(existing.attempts ?? 0) + 1, attempted_at: new Date().toISOString(), last_error: null }).eq("id", existing.id);
    return existing.id as string;
  }
  const { data, error } = await db.from("game_alert_log").insert({ ...key, status: "pending" }).select("id").maybeSingle();
  return error ? null : (data?.id as string | undefined) ?? null;
}

async function finish(id: string, sent: number, error?: string) {
  const db = await admin();
  await db.from("game_alert_log").update({ status: sent > 0 ? "sent" : "failed", sent_count: sent, last_error: error?.slice(0, 500) ?? (sent > 0 ? null : "No eligible registered devices") }).eq("id", id);
}

/** Fans with the favorite-team switch on (team-alerts.ts), read once per run. */
let fansThisRun: FavoriteFan[] = [];

async function loadFans(): Promise<FavoriteFan[]> {
  const db = await admin();
  const { data: rows } = await db.from("game_alert_prefs").select("user_id,events")
    .eq("sport", FAVORITES_TARGET.sport).eq("competition", FAVORITES_TARGET.competition).eq("external_game_id", FAVORITES_TARGET.externalGameId);
  const subs = (rows ?? []).filter((r) => ((r.events as string[]) ?? []).length > 0);
  if (subs.length === 0) return [];
  const { data: prefs } = await db.from("user_sport_prefs").select("user_id,favorite_teams").in("user_id", subs.map((r) => r.user_id as string));
  const teamsOf = new Map((prefs ?? []).map((p) => [p.user_id as string, ((p.favorite_teams ?? {}) as Record<string, string[]>)]));
  return subs.map((r) => ({ userId: r.user_id as string, events: (r.events as string[]) ?? [], teams: teamsOf.get(r.user_id as string) ?? {} }));
}

async function recipients(g: AlertGame, event: AlertEvent, team?: string | null) {
  const db = await admin();
  const { data } = await db.from("game_alert_prefs").select("user_id,events,team_code")
    .eq("sport", g.sport).eq("competition", g.competition).eq("external_game_id", g.external_id);
  const perGame = (data ?? []).filter((row) => {
    const events = (row.events as string[]) ?? [];
    const scoped = (row.team_code as string | null) ?? null;
    return events.includes(event) && (!team || !scoped || scoped === team);
  }).map((row) => row.user_id as string);
  return [...new Set([...perGame, ...fansFor(fansThisRun, g, event)])];
}

async function deliver(g: AlertGame, event: AlertEvent, ref: string, title: string, body: string, team?: string | null) {
  const users = await recipients(g, event, team);
  if (users.length === 0) return 0;
  const logId = await acquire(g, event, ref);
  if (!logId) return 0;
  try {
    const result = await notify(users, "game_alerts", {
      title,
      body,
      path: `/live/${encodeURIComponent(g.external_id)}?sport=${encodeURIComponent(g.sport)}${g.competition ? `&competition=${encodeURIComponent(g.competition)}` : ""}`,
    });
    await finish(logId, result.sent ?? 0);
    return result.sent ?? 0;
  } catch (error) {
    await finish(logId, 0, error instanceof Error ? error.message : "Push delivery failed");
    return 0;
  }
}

const line = (g: AlertGame) => `${g.away_code} ${g.away_score} — ${g.home_code} ${g.home_score}`;
const startTitle = (sport: string) => isHoops(sport) ? "Tip-off" : sport === "nhl" ? "Puck drop" : isBaseball(sport) ? "First pitch" : "Kickoff";

/** Process only games that have an active per-game subscription. */
export async function dispatchGameAlerts() {
  const db = await admin();
  const { data: prefs } = await db.from("game_alert_prefs").select("sport,competition,external_game_id");
  const perGame = (prefs ?? []).filter((p) => p.external_game_id !== FAVORITES_TARGET.externalGameId);
  const targets = [...new Map(perGame.map((p) => [`${p.sport}|${p.competition}|${p.external_game_id}`, p])).values()];

  // Favorite-team alerts: today's (and last night's) games of every followed team that are on, or just ended.
  fansThisRun = await loadFans().catch(() => []);
  const followed = followedTeams(fansThisRun);
  if (Object.keys(followed).length > 0) {
    const { easternDayKey } = await import("./sports-config");
    const days = [easternDayKey(new Date(), -1), easternDayKey()];
    const justEnded = new Date(Date.now() - 30 * 60_000).toISOString();
    for (const [sport, codes] of Object.entries(followed)) {
      const list = codes.join(",");
      const { data: games } = await db.from("sport_games").select("sport,competition,external_id,status,updated_at")
        .eq("sport", sport).in("game_date", days).or(`home_code.in.(${list}),away_code.in.(${list})`);
      for (const g of games ?? []) {
        // A final only counts while it's fresh, so turning the switch on never sends last night's result.
        if (g.status !== "in" && !(g.status === "post" && String(g.updated_at) > justEnded)) continue;
        const key = `${g.sport}|${g.competition}|${g.external_id}`;
        if (!targets.some((t) => `${t.sport}|${t.competition}|${t.external_game_id}` === key)) {
          targets.push({ sport: g.sport as string, competition: (g.competition as string) ?? "", external_game_id: g.external_id as string });
        }
      }
    }
  }
  let sent = 0;
  let evaluated = 0;

  for (const target of targets) {
    const { data } = await db.from("sport_games").select("sport,competition,external_id,status,period,period_label,clock,status_detail,home_code,away_code,home_score,away_score,possession")
      .eq("sport", target.sport).eq("competition", target.competition).eq("external_id", target.external_game_id).maybeSingle();
    if (!data || (data.status !== "in" && data.status !== "post")) continue;
    const g = data as AlertGame;
    evaluated += 1;
    if (g.status === "in") sent += await deliver(g, "start", "", startTitle(g.sport), `${g.away_code} at ${g.home_code} is underway.`);
    if (g.status === "post") {
      sent += await deliver(g, "final", "", g.sport === "soccer" ? "Full time" : "Final", line(g));
      continue;
    }

    // Look back 15 minutes (each play is sent once by sequence), so a late job run doesn't miss scores.
    const recentCutoff = new Date(Date.now() - 15 * 60_000).toISOString();
    const { data: recent } = await db.from("game_plays").select("sequence,period,team,play_type,text,is_scoring,is_turnover,home_score,away_score,down_distance,yard_line,drive_id,created_at")
      .eq("sport", g.sport).eq("competition", g.competition).eq("external_game_id", g.external_id).gte("created_at", recentCutoff).order("sequence", { ascending: false }).limit(60);
    const plays = (recent ?? []).reverse();
    const hoops = isHoops(g.sport);
    let prevScore: { home: number; away: number } | null = null;
    for (const p of plays) {
      const text = `${p.play_type ?? ""} ${p.text ?? ""}`.toLowerCase();
      const score = { home: Number(p.home_score ?? 0), away: Number(p.away_score ?? 0) };
      if (p.is_scoring) {
        if (hoops) {
          // Basketball scores every few seconds: alert on lead changes, not every basket.
          if (leadChanged(prevScore, score)) sent += await deliver(g, "score", String(p.sequence), `Lead change · ${g.away_code} ${score.away} — ${g.home_code} ${score.home}`, String(p.text || "New leader"), p.team);
        } else {
          sent += await deliver(g, "score", String(p.sequence), `${g.away_code} ${score.away} — ${g.home_code} ${score.home}`, String(p.text || "Score"), p.team);
        }
      }
      if (p.is_scoring || score.home !== prevScore?.home || score.away !== prevScore?.away) prevScore = score;
      if (p.is_turnover) sent += await deliver(g, "turnover", String(p.sequence), "Turnover", String(p.text || "Possession changed"), p.team);
      if ((g.sport === "nfl" || g.sport === "ncaaf") && earnedFirstDown(p)) sent += await deliver(g, "first_down", String(p.sequence), `${p.team || "Offense"} · First down`, String(p.text || p.down_distance), p.team);
      // Red zone: once per drive, when the offense first snaps inside the opponent's 20.
      if ((g.sport === "nfl" || g.sport === "ncaaf") && inRedZone(p.yard_line, p.team)) sent += await deliver(g, "red_zone", `drive-${p.drive_id ?? p.sequence}`, `${p.team} in the red zone`, `${String(p.down_distance ?? "").replace(/\s+at\s+.*$/i, "")} at the ${String(p.yard_line)} · ${line(g)}`.trim(), p.team);
      if (g.sport === "soccer" && /red card/.test(text)) sent += await deliver(g, "card", String(p.sequence), "Red card", String(p.text), p.team);
      if (g.sport === "soccer" && /penalt(y|ies).*shoot|shootout/.test(text)) sent += await deliver(g, "penalties", String(p.sequence), "Penalty shootout", String(p.text));
    }
    const endTitle = g.period > 1 ? periodEndTitle(g.sport, g.period - 1) : null;
    if (endTitle) sent += await deliver(g, "period_end", String(g.period - 1), endTitle, line(g));
    if (inOvertime(g)) sent += await deliver(g, "extra_time", "", overtimeTitle(g.sport), `${line(g)} · ${g.status_detail || "Tied after regulation"}`);
    // Once per game: the first time it's close and late.
    if (isCloseLate(g)) sent += await deliver(g, "close", "", "Close game", `${line(g)} · ${g.status_detail || g.clock}`);
  }
  return { sent, evaluated, subscriptions: targets.length, fans: fansThisRun.length };
}