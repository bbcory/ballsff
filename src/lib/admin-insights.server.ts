import { pagedQuery } from "@/lib/paged-read";
/** Site-admin insight rollups: totals and trends only, never message contents. */

async function db() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

const DAY = 86_400_000;
const daysAgo = (n: number) => new Date(Date.now() - n * DAY).toISOString();

export const NOTIFICATION_TYPES = [
  { key: "push_enabled", label: "Push notifications (master)" },
  { key: "trades", label: "Trades" },
  { key: "waivers", label: "Waivers" },
  { key: "player_news", label: "Injuries & player news" },
  { key: "game_alerts", label: "Game alerts" },
  { key: "matchup_swings", label: "Matchup swings" },
  { key: "matchup_results", label: "Matchup results" },
  { key: "lineup_reminders", label: "Lineup reminders" },
  { key: "roster_moves", label: "Roster moves" },
  { key: "league_pickups", label: "League pickups" },
  { key: "projection_moves", label: "Projection moves" },
  { key: "draft", label: "Draft" },
  { key: "draft_reminders", label: "Draft reminders" },
  { key: "chat_all", label: "All chat messages" },
  { key: "chat_mentions", label: "Chat mentions" },
  { key: "direct_messages", label: "Direct messages" },
  { key: "league_announcements", label: "League announcements" },
  { key: "weekly_recap", label: "Weekly recap" },
  { key: "playoffs", label: "Playoffs" },
] as const;

/** Friendly feature buckets for screen names in the activity log. */
function feature(name: string): string {
  const n = name.toLowerCase();
  if (n.startsWith("live") || n.startsWith("scores")) return "Scores";
  if (n === "home") return "Home";
  if (n.includes("roster") || n.includes("lineup")) return "My Team";
  if (n.includes("trade")) return "Trades";
  if (n.includes("chat") || n.includes("message")) return "Chat";
  if (n.includes("draft")) return "Draft";
  if (n.includes("player")) return "Players";
  if (n.includes("rank")) return "Rankings";
  if (n.includes("badge") || n.includes("trophy")) return "Badges";
  if (n.includes("shop")) return "Shop";
  if (n.includes("matchup") || n.includes("scoreboard")) return "Matchups";
  if (n.includes("standing")) return "Standings";
  if (n.includes("profile") || n.includes("account") || n.includes("settings")) return "Account";
  if (n.includes("predict") || n.includes("mini")) return "Mini games";
  if (n.includes("admin")) return "Admin";
  if (n === "start" || n.includes("league")) return "Leagues";
  return "Other";
}

function deviceLabel(platform: string | null | undefined, ua: string | null | undefined) {
  const p = (platform ?? "").toLowerCase();
  const u = (ua ?? "").toLowerCase();
  if (p.includes("ios") || /iphone|ipad/.test(u)) return "iPhone";
  if (p.includes("android") || u.includes("android")) return "Android";
  return "Web";
}

export type EngagementTag = "Power" | "Regular" | "Drifting" | "Gone quiet" | "Never active";

function tagFor(lastSeen: string | null, events7: number): EngagementTag {
  if (!lastSeen) return "Never active";
  const age = Date.now() - new Date(lastSeen).getTime();
  if (age > 21 * DAY) return "Gone quiet";
  if (age > 7 * DAY) return "Drifting";
  return events7 >= 60 ? "Power" : "Regular";
}

async function pageAll<T>(fetchPage: (from: number) => PromiseLike<{ data: T[] | null }>, cap = 60000) {
  const out: T[] = [];
  for (let from = 0; from < cap; from += 1000) {
    const { data } = await fetchPage(from);
    const rows = data ?? [];
    out.push(...rows);
    if (rows.length < 1000) break;
  }
  return out;
}

/* ---------- Overview ---------- */

export async function adminOverview() {
  const s = await db();
  const [events, sessions, profiles, alerts, jobs, reports] = await Promise.all([
    pageAll<{ user_id: string; name: string; kind: string; created_at: string }>((f) =>
      s.from("user_activity_events").select("user_id, name, kind, created_at").gte("created_at", daysAgo(30)).range(f, f + 999),
    ),
    pageAll<{ user_id: string; last_seen_at: string }>((f) =>
      s.from("user_sessions").select("user_id, last_seen_at").gte("last_seen_at", daysAgo(30)).range(f, f + 999),
    ),
    pagedQuery(s.from("profiles").select("user_id, created_at, last_seen_at"), 5000),
    pagedQuery(s.from("game_alert_log").select("status").gte("created_at", daysAgo(7)), 20000),
    s.from("job_locks").select("job, last_run_at, last_result, locked_until"),
    s.from("content_reports").select("id", { count: "exact", head: true }).eq("status", "open"),
  ]);

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const active = (since: number) => new Set(sessions.filter((r) => new Date(r.last_seen_at).getTime() >= since).map((r) => r.user_id)).size;

  const daily: { day: string; users: number }[] = [];
  const perDay = new Map<string, Set<string>>();
  for (const e of events) {
    const d = e.created_at.slice(0, 10);
    if (!perDay.has(d)) perDay.set(d, new Set());
    perDay.get(d)!.add(e.user_id);
  }
  for (let i = 29; i >= 0; i--) {
    const d = new Date(Date.now() - i * DAY).toISOString().slice(0, 10);
    daily.push({ day: d, users: perDay.get(d)?.size ?? 0 });
  }

  const screens = new Map<string, number>();
  const actions = new Map<string, number>();
  for (const e of events) {
    if (new Date(e.created_at).getTime() < Date.now() - 7 * DAY) continue;
    if (e.kind === "screen") screens.set(feature(e.name), (screens.get(feature(e.name)) ?? 0) + 1);
    else actions.set(e.name, (actions.get(e.name) ?? 0) + 1);
  }
  const top = (m: Map<string, number>) =>
    [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([name, count]) => ({ name, count }));

  const failedAlerts = (alerts.data ?? []).filter((a) => a.status === "failed").length;
  const staleJobs = (jobs.data ?? []).filter(
    (j) => j.last_run_at && Date.now() - new Date(j.last_run_at).getTime() > 6 * 3600_000,
  ).length;
  const failingJobs = (jobs.data ?? []).filter((j) => /error|fail/i.test(j.last_result ?? "")).length;

  const totalUsers = (profiles.data ?? []).length;
  const newWeek = (profiles.data ?? []).filter((p) => p.created_at && p.created_at >= daysAgo(7)).length;

  return {
    totalUsers,
    activeToday: active(today.getTime()),
    activeWeek: active(Date.now() - 7 * DAY),
    activeMonth: active(Date.now() - 30 * DAY),
    newWeek,
    daily,
    topScreens: top(screens),
    topActions: top(actions),
    warnings: [
      failedAlerts > 0 ? `${failedAlerts} alerts failed to send this week` : null,
      failingJobs > 0 ? `${failingJobs} background jobs reported an error on their last run` : null,
      staleJobs > 0 ? `${staleJobs} background jobs haven't run in 6+ hours` : null,
      (reports.count ?? 0) > 0 ? `${reports.count} open content reports` : null,
    ].filter(Boolean) as string[],
  };
}

/* ---------- Engagement ---------- */

export async function adminEngagement() {
  const s = await db();
  const [events, profiles, leagues] = await Promise.all([
    pageAll<{ user_id: string; name: string; kind: string; created_at: string; league_id: string | null }>((f) =>
      s
        .from("user_activity_events")
        .select("user_id, name, kind, created_at, league_id")
        .eq("kind", "screen")
        .gte("created_at", daysAgo(30))
        .range(f, f + 999),
    ),
    pagedQuery(s.from("profiles").select("user_id, created_at, last_seen_at"), 5000),
    s.from("leagues").select("id, sport"),
  ]);

  const sportOf = new Map((leagues.data ?? []).map((l) => [l.id, l.sport ?? "nfl"]));
  const feat = new Map<string, { views: number; users: Set<string> }>();
  const bySport = new Map<string, number>();
  const hours = Array.from({ length: 24 }, () => 0);
  const weekdays = Array.from({ length: 7 }, () => 0);

  for (const e of events) {
    const f = feature(e.name);
    if (!feat.has(f)) feat.set(f, { views: 0, users: new Set() });
    const row = feat.get(f)!;
    row.views += 1;
    row.users.add(e.user_id);
    if (e.league_id) {
      const sp = (sportOf.get(e.league_id) ?? "nfl").toUpperCase();
      bySport.set(sp, (bySport.get(sp) ?? 0) + 1);
    }
    // New York time for the busiest-hour chart.
    const local = new Date(new Date(e.created_at).toLocaleString("en-US", { timeZone: "America/New_York" }));
    hours[local.getHours()]! += 1;
    weekdays[local.getDay()]! += 1;
  }

  const activeUsers = new Set(events.map((e) => e.user_id)).size || 1;
  const features = [...feat.entries()]
    .filter(([name]) => name !== "Admin" && name !== "Other")
    .map(([name, v]) => ({ name, views: v.views, users: v.users.size, reach: Math.round((v.users.size / activeUsers) * 100) }))
    .sort((a, b) => b.views - a.views);

  // "Came back" = last seen at least N days after signing up.
  const retention = [1, 7, 30].map((n) => {
    const eligible = (profiles.data ?? []).filter((p) => p.created_at && Date.now() - new Date(p.created_at).getTime() >= n * DAY);
    const back = eligible.filter(
      (p) => p.last_seen_at && new Date(p.last_seen_at).getTime() - new Date(p.created_at!).getTime() >= n * DAY,
    ).length;
    return { days: n, eligible: eligible.length, pct: eligible.length ? Math.round((back / eligible.length) * 100) : 0 };
  });

  const { cohortTable, dailyActive, firstDaysFeatures } = await import("./retention");
  const lite = events.map((e) => ({ user_id: e.user_id, created_at: e.created_at, feature: feature(e.name) })).filter((e) => e.feature !== "Admin" && e.feature !== "Other");
  const profs = (profiles.data ?? []) as { user_id: string; created_at: string | null; last_seen_at: string | null }[];

  return {
    cohorts: cohortTable(profs),
    active: dailyActive(lite),
    firstDays: firstDaysFeatures(lite, profs),
    features,
    rarelyUsed: features.filter((f) => f.reach < 15).map((f) => f.name),
    sports: [...bySport.entries()].sort((a, b) => b[1] - a[1]).map(([sport, views]) => ({ sport, views })),
    hours,
    weekdays,
    retention,
    activeUsers,
  };
}

/* ---------- Notifications ---------- */

type PrefRow = Record<string, unknown> & { user_id: string };

export async function adminNotifications() {
  const s = await db();
  const [prefs, tokens, profiles, alertLog] = await Promise.all([
    pagedQuery(s.from("notification_preferences").select("*"), 5000),
    s.from("push_device_tokens").select("user_id, platform"),
    pagedQuery(s.from("profiles").select("user_id"), 5000),
    pagedQuery(s.from("game_alert_log").select("kind, sport, status, sent_count").gte("created_at", daysAgo(7)), 20000),
  ]);
  const rows = (prefs.data ?? []) as unknown as PrefRow[];
  const types = NOTIFICATION_TYPES.map((t) => {
    const on = rows.filter((r) => r[t.key] === true).length;
    const off = rows.filter((r) => r[t.key] === false).length;
    return { key: t.key, label: t.label, on, off, offPct: on + off ? Math.round((off / (on + off)) * 100) : 0 };
  });

  const withDevice = new Set((tokens.data ?? []).map((t) => t.user_id));
  const platforms = new Map<string, number>();
  for (const t of tokens.data ?? []) {
    const k = deviceLabel(t.platform, null);
    platforms.set(k, (platforms.get(k) ?? 0) + 1);
  }

  const sent = new Map<string, { sent: number; failed: number }>();
  for (const a of alertLog.data ?? []) {
    const k = `${(a.sport ?? "").toUpperCase()} ${a.kind ?? "alert"}`.trim();
    if (!sent.has(k)) sent.set(k, { sent: 0, failed: 0 });
    const v = sent.get(k)!;
    if (a.status === "failed") v.failed += 1;
    else v.sent += Math.max(1, a.sent_count ?? 0);
  }

  const totalUsers = (profiles.data ?? []).length;
  return {
    totalUsers,
    savedSettings: rows.length,
    pushOn: rows.filter((r) => r["push_enabled"] === true).length,
    quietHours: rows.filter((r) => r["quiet_hours_enabled"] === true).length,
    withDevice: withDevice.size,
    noDevice: Math.max(0, totalUsers - withDevice.size),
    platforms: [...platforms.entries()].map(([name, count]) => ({ name, count })),
    types,
    mostMuted: [...types].filter((t) => t.on + t.off > 0).sort((a, b) => b.offPct - a.offPct).slice(0, 3),
    sent: [...sent.entries()].map(([name, v]) => ({ name, ...v })).sort((a, b) => b.sent - a.sent),
  };
}

export async function adminNotificationUsers(key: string, on: boolean) {
  if (!NOTIFICATION_TYPES.some((t) => t.key === key)) throw new Error("Unknown notification type.");
  const s = await db();
  const { data } = await s.from("notification_preferences").select("user_id").eq(key as "trades", on).limit(1000);
  const ids = (data ?? []).map((r) => r.user_id);
  if (ids.length === 0) return [];
  const { data: profiles } = await s.from("profiles").select("user_id, display_name, username, avatar_path").in("user_id", ids);
  return (profiles ?? [])
    .map((p) => ({ userId: p.user_id, displayName: p.display_name || p.username || "Member", username: p.username ?? "", avatarPath: p.avatar_path }))
    .sort((a, b) => a.displayName.localeCompare(b.displayName));
}

/* ---------- People extras ---------- */

export async function adminPeopleExtras() {
  const s = await db();
  const [profiles, sessions, tokens, prefs, events, sportPrefs] = await Promise.all([
    pagedQuery(s.from("profiles").select("user_id, last_seen_at, preferred_sports"), 5000),
    pageAll<{ user_id: string; platform: string | null; user_agent: string | null; last_seen_at: string }>((f) =>
      s.from("user_sessions").select("user_id, platform, user_agent, last_seen_at").gte("last_seen_at", daysAgo(60)).order("last_seen_at", { ascending: false }).range(f, f + 999),
    ),
    s.from("push_device_tokens").select("user_id"),
    pagedQuery(s.from("notification_preferences").select("user_id, push_enabled"), 5000),
    pageAll<{ user_id: string }>((f) => s.from("user_activity_events").select("user_id").gte("created_at", daysAgo(7)).range(f, f + 999)),
    s.from("user_sport_prefs").select("user_id, sport_order"),
  ]);

  const device = new Map<string, string>();
  for (const r of sessions) if (!device.has(r.user_id)) device.set(r.user_id, deviceLabel(r.platform, r.user_agent));
  const hasToken = new Set((tokens.data ?? []).map((t) => t.user_id));
  const pushPref = new Map((prefs.data ?? []).map((p) => [p.user_id, p.push_enabled]));
  const ev7 = new Map<string, number>();
  for (const e of events) ev7.set(e.user_id, (ev7.get(e.user_id) ?? 0) + 1);
  const sportOrder = new Map((sportPrefs.data ?? []).map((r) => [r.user_id, r.sport_order as unknown]));

  const out: Record<string, { device: string; push: boolean; tag: EngagementTag; favoriteSport: string | null }> = {};
  for (const p of profiles.data ?? []) {
    const order = sportOrder.get(p.user_id);
    const pref = Array.isArray(order) ? order : Array.isArray(p.preferred_sports) ? p.preferred_sports : [];
    out[p.user_id] = {
      device: device.get(p.user_id) ?? "—",
      push: hasToken.has(p.user_id) && pushPref.get(p.user_id) !== false,
      tag: tagFor(p.last_seen_at, ev7.get(p.user_id) ?? 0),
      favoriteSport: pref[0] ? String(pref[0]).toUpperCase() : null,
    };
  }
  return out;
}

export async function adminPersonSettings(userId: string) {
  const s = await db();
  const [prefs, tokens, follows] = await Promise.all([
    s.from("notification_preferences").select("*").eq("user_id", userId).maybeSingle(),
    s.from("push_device_tokens").select("platform, updated_at").eq("user_id", userId),
    s.from("sports_follows").select("display_name, sport, kind, alerts").eq("user_id", userId).limit(100),
  ]);
  const row = (prefs.data ?? null) as unknown as PrefRow | null;
  return {
    hasSettings: Boolean(row),
    switches: NOTIFICATION_TYPES.map((t) => ({ key: t.key, label: t.label, on: row ? row[t.key] === true : null })),
    quietHours: row ? row["quiet_hours_enabled"] === true : false,
    devices: (tokens.data ?? []).map((t) => ({ device: deviceLabel(t.platform, null), updatedAt: t.updated_at })),
    follows: (follows.data ?? []).map((f) => ({ name: f.display_name, sport: (f.sport ?? "").toUpperCase(), kind: f.kind, alerts: Boolean(f.alerts) })),
  };
}

/* ---------- Leagues ---------- */

export async function adminLeagueActivity() {
  const s = await db();
  const since = daysAgo(7);
  const [leagues, members, tx, chat, drafts, profiles] = await Promise.all([
    s.from("leagues").select("id, name, sport, status, is_test_league, created_by, created_at"),
    s.from("league_members").select("league_id, user_id, role, status"),
    pagedQuery(s.from("league_transactions").select("league_id, kind").gte("created_at", since), 20000),
    pageAll<{ league_id: string | null }>((f) => s.from("chat_messages").select("league_id").gte("created_at", since).range(f, f + 999)),
    s.from("drafts").select("league_id, status"),
    pagedQuery(s.from("profiles").select("user_id, display_name, username"), 5000),
  ]);
  const name = new Map((profiles.data ?? []).map((p) => [p.user_id, p.display_name || p.username || "Member"]));
  const count = <T,>(rows: T[], key: (r: T) => string | null) => {
    const m = new Map<string, number>();
    for (const r of rows) {
      const k = key(r);
      if (k) m.set(k, (m.get(k) ?? 0) + 1);
    }
    return m;
  };
  const memberCount = count((members.data ?? []).filter((m) => m.status !== "removed"), (m) => m.league_id);
  const trades = count((tx.data ?? []).filter((t) => /trade/i.test(t.kind ?? "")), (t) => t.league_id);
  const moves = count((tx.data ?? []).filter((t) => !/trade/i.test(t.kind ?? "")), (t) => t.league_id);
  const chats = count(chat, (c) => c.league_id);
  const draftStatus = new Map<string, string>();
  for (const d of drafts.data ?? []) {
    const cur = draftStatus.get(d.league_id);
    if (cur !== "complete") draftStatus.set(d.league_id, d.status);
  }
  const commish = new Map<string, string>();
  for (const m of members.data ?? []) if (m.role === "commish" && !commish.has(m.league_id)) commish.set(m.league_id, name.get(m.user_id) ?? "—");

  return (leagues.data ?? [])
    .map((l) => {
      const activity = (trades.get(l.id) ?? 0) * 3 + (moves.get(l.id) ?? 0) + (chats.get(l.id) ?? 0);
      const draft = draftStatus.get(l.id) ?? "none";
      return {
        id: l.id,
        name: l.name,
        sport: (l.sport ?? "nfl").toUpperCase(),
        test: Boolean(l.is_test_league),
        members: memberCount.get(l.id) ?? 0,
        commissioner: commish.get(l.id) ?? (l.created_by ? name.get(l.created_by) ?? "—" : "—"),
        draft,
        trades: trades.get(l.id) ?? 0,
        moves: moves.get(l.id) ?? 0,
        chat: chats.get(l.id) ?? 0,
        activity,
        flag: draft !== "complete" && draft !== "completed" ? "Never drafted" : activity === 0 ? "Quiet this week" : null,
      };
    })
    .sort((a, b) => b.activity - a.activity);
}

/* ---------- Health ---------- */

export async function adminHealth() {
  const s = await db();
  const [jobs, news, nflState, alerts] = await Promise.all([
    s.from("job_locks").select("job, last_run_at, last_duration_ms, last_result, locked_until").order("job"),
    s.from("news_sync_state").select("fetched_at").maybeSingle(),
    s.from("nfl_state").select("pulled_at").eq("sport", "nfl").maybeSingle(),
    s.from("game_alert_log").select("kind, sport, last_error, attempted_at").eq("status", "failed").order("attempted_at", { ascending: false }).limit(10),
  ]);
  const { data: players } = await s.from("nfl_players").select("updated_at").order("updated_at", { ascending: false }).limit(1).maybeSingle();
  return {
    jobs: (jobs.data ?? []).map((j) => ({
      job: j.job,
      lastRun: j.last_run_at,
      ms: j.last_duration_ms,
      result: j.last_result,
      running: Boolean(j.locked_until && new Date(j.locked_until).getTime() > Date.now()),
      ok: !/error|fail/i.test(j.last_result ?? ""),
    })),
    freshness: [
      { label: "News & injury report", at: news.data?.fetched_at ?? null },
      { label: "NFL week / schedule", at: nflState.data?.pulled_at ?? null },
      { label: "Player list", at: players?.updated_at ?? null },
    ],
    recentErrors: (alerts.data ?? []).map((a) => ({
      what: `${(a.sport ?? "").toUpperCase()} ${a.kind ?? "alert"}`,
      error: (a.last_error ?? "").slice(0, 160),
      at: a.attempted_at,
    })),
  };
}

/** Data health: source freshness, fallbacks used, and Lab players missing values. */
export async function adminDataHealth() {
  const s = await db();
  const latest = async (table: string, col: string) => {
    const { data } = await s.from(table as never).select(col).order(col, { ascending: false }).limit(1).maybeSingle();
    return ((data as Record<string, string> | null)?.[col]) ?? null;
  };
  const [runs, stats, proj, adv, odds, wx, extra, market, ngs] = await Promise.all([
    s.from("data_source_runs").select("source, ran_at, used_fallback, rows, note"),
    latest("player_stats", "updated_at"), latest("player_projections", "updated_at"), latest("nfl_advanced_weekly", "updated_at"),
    latest("game_odds", "fetched_at"), latest("game_weather", "fetched_at"), latest("lab_usage_extra", "fetched_at"),
    latest("fantasy_market_roster_cache", "fetched_at"), latest("nfl_ngs_season", "updated_at"),
  ]);
  const run = new Map((runs.data ?? []).map((r) => [r.source, r]));
  const src = (label: string, at: string | null, key?: string, staleHours = 30) => {
    const r = key ? run.get(key) : undefined;
    const when = at ?? r?.ran_at ?? null;
    return { label, at: when, stale: !when || Date.now() - Date.parse(when) > staleHours * 3600_000, fallback: r?.used_fallback ?? false, note: r?.note ?? "", rows: r?.rows ?? null };
  };
  const sources = [
    src("Weekly stats", stats, undefined, 7 * 24),
    src("Projections", proj, undefined, 36),
    src("Usage (targets, carries)", adv, "usage", 7 * 24),
    src("Snaps / red zone (nflverse)", extra, "snaps_redzone", 24),
    src("Next Gen Stats", ngs, undefined, 7 * 24),
    src("Game lines", odds, "game_lines", 24),
    src("Weather", wx, "weather", 24),
    src("Roster % (ESPN)", market, "roster_pct", 24),
  ];
  // Missing values in the Lab pool (PPR), top players only.
  const { buildPool } = await import("./lab.server");
  const pool = await buildPool({});
  const { data: usageRows } = await pagedQuery(s.from("nfl_advanced_weekly").select("player_id").eq("season", pool.season), 20000);
  const withUsage = new Set((usageRows ?? []).map((r) => r.player_id));
  const top = pool.players.filter((p) => ["QB", "RB", "WR", "TE"].includes(p.pos)).slice(0, 300);
  const missing = top.flatMap((p) => {
    const why: string[] = [];
    if (p.week <= 0 && p.opp && !p.injury) why.push("No projection this week");
    if (!withUsage.has(p.id) && p.games > 0) why.push("No usage rows");
    if (!p.espnId) why.push("No ESPN link");
    return why.length ? [{ id: p.id, name: p.name, pos: p.pos, team: p.team, why }] : [];
  });
  return { sources, missing, checked: top.length };
}
