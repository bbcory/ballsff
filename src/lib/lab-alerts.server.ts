/**
 * Lab alerts for outside leagues (Sleeper, ESPN, MyFantasyLeague) added in the
 * Lab. BB leagues already have their own injury and waiver alerts.
 *
 * - A starter ruled out (Out / IR) before his game: once per player per week.
 * - Tuesday: the top usage riser who's a free agent in that league, once a week.
 *
 * Sent under the "Lab alerts" notification switch; every alert is logged in
 * lab_alert_log so it goes out once.
 */
import { availability } from "./player-context";
import { bestLineup, type LabLeague, type LabPlayer } from "./lab";
import { labAlertPlan, type LabAlert } from "./lab-alerts";

async function db() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as any;
}

function easternClock(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", weekday: "short", hour: "numeric", hour12: false }).formatToParts(now);
  const weekday = parts.find((p) => p.type === "weekday")?.value ?? "";
  const hour = Number(parts.find((p) => p.type === "hour")?.value ?? 0) % 24;
  return { weekday, hour };
}

/** Not playing this week: Out, Doubtful (counts as Out since Dec 11, 2026), or a long-term list (IR, PUP, suspended). */
export function ruledOut(status: string | null | undefined) {
  const s = (status ?? "").trim().toLowerCase();
  return s === "out" || s === "o" || s === "doubtful" || s === "d" || availability(s) === "long";
}

export async function runLabAlerts(now = new Date()) {
  const conn = await db();
  const { nflState, buildBasePool } = await import("./lab.server");
  const { season, week } = await nflState();
  const { data: rows } = await conn.from("lab_teams").select("id, user_id, provider, name, my_team_id, snapshot").in("provider", ["sleeper", "espn", "mfl"]);
  const teams = ((rows ?? []) as { id: string; user_id: string; provider: string; name: string; my_team_id: string | null; snapshot: LabLeague | null }[]).filter((r) => r.snapshot?.teams?.length);
  if (!teams.length) return { teams: 0, sent: 0 };

  const pool = await buildBasePool(null);
  const byId = new Map(pool.players.map((p) => [p.id, p]));

  // Starters: the league's saved lineup, else our best lineup from the roster (MFL has no lineups).
  const startersOf = (r: (typeof teams)[number]) => {
    const snap = r.snapshot!;
    const mine = snap.teams.find((t) => t.id === (r.my_team_id ?? snap.myTeamId));
    if (!mine) return [] as string[];
    if (mine.starters.length) return mine.starters;
    const roster = mine.playerIds.map((id) => byId.get(id)).filter((p): p is LabPlayer => Boolean(p));
    return bestLineup(roster, snap.slots, (p) => p.perWeek).slots.flatMap((s) => (s.player ? [s.player.id] : []));
  };
  const starterIds = [...new Set(teams.flatMap(startersOf))];

  // Fresh injury status and this week's kickoffs (never the cached pool's).
  const status = new Map<string, { name: string; injury: string | null; team: string | null }>();
  for (let i = 0; i < starterIds.length; i += 300) {
    const { data } = await conn.from("nfl_players").select("id, full_name, injury_status, nfl_team").in("id", starterIds.slice(i, i + 300));
    for (const p of data ?? []) status.set(p.id, { name: p.full_name, injury: p.injury_status, team: p.nfl_team });
  }
  const { canonicalTeamCode } = await import("./nfl-team-codes");
  const { data: games } = await conn.from("nfl_games").select("home_team, away_team, kickoff").eq("season", season).eq("week", week);
  const kickoff = new Map<string, string>();
  for (const g of games ?? []) {
    if (!g.kickoff) continue;
    for (const t of [g.home_team, g.away_team]) kickoff.set(canonicalTeamCode(t) ?? t, g.kickoff);
  }

  // Tuesday 9 AM–9 PM ET: one waiver riser per league.
  const clock = easternClock(now);
  let risers: { id: string; name: string; pos: string; team: string; jump: number; kind: "carries" | "targets" }[] = [];
  if (clock.weekday === "Tue" && clock.hour >= 9 && clock.hour < 21) {
    const { buildIntel } = await import("./lab-intel.server");
    const { waiverRisers } = await import("./lab-boards");
    const intel = await buildIntel(null).catch(() => null);
    if (intel) risers = waiverRisers(pool.players, intel).slice(0, 40).map((r) => ({ id: r.player.id, name: r.player.name, pos: r.player.pos, team: r.player.team, jump: r.jump, kind: r.kind === "carries" ? "carries" as const : "targets" as const }));
  }

  const plan: LabAlert[] = labAlertPlan({
    season, week, now: now.getTime(),
    teams: teams.map((r) => ({ id: r.id, userId: r.user_id, name: r.name, starters: startersOf(r), rostered: r.snapshot!.teams.flatMap((t) => t.playerIds) })),
    status: (id) => {
      const s = status.get(id);
      if (!s) return null;
      const code = canonicalTeamCode(s.team) ?? s.team ?? "";
      return { name: s.name, out: ruledOut(s.injury), injury: s.injury ?? "", kickoff: kickoff.get(code) ?? null };
    },
    risers,
  });
  if (!plan.length) return { teams: teams.length, sent: 0 };

  // Each alert once: drop anything already logged, log the rest, then send.
  const { data: seen } = await conn.from("lab_alert_log").select("user_id, alert_key").in("alert_key", plan.map((a) => a.key));
  const done = new Set(((seen ?? []) as { user_id: string; alert_key: string }[]).map((r) => `${r.user_id}|${r.alert_key}`));
  const fresh = plan.filter((a) => !done.has(`${a.userId}|${a.key}`));
  if (!fresh.length) return { teams: teams.length, sent: 0 };
  const { error } = await conn.from("lab_alert_log").upsert(fresh.map((a) => ({ user_id: a.userId, alert_key: a.key })), { onConflict: "user_id,alert_key", ignoreDuplicates: true });
  if (error) throw new Error(`lab_alert_log: ${error.message}`);
  const { notify } = await import("./notify.server");
  let sent = 0;
  for (const a of fresh) {
    await notify([a.userId], "lab_alerts", { title: a.title, body: a.body, path: a.path }).catch(() => null);
    sent++;
  }
  // Keep the log small.
  await conn.from("lab_alert_log").delete().lt("sent_at", new Date(now.getTime() - 60 * 86400_000).toISOString()).then(() => null, () => null);
  return { teams: teams.length, sent };
}
