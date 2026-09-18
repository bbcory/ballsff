/** Owner-only reads over the user directory and activity log. */

async function db() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

export type AdminUserRow = {
  userId: string;
  username: string;
  displayName: string;
  avatarPath: string | null;
  createdAt: string | null;
  lastSeenAt: string | null;
  siteAdmin: boolean;
  leagues: string[];
  role: string;
  sessions7: number;
  sessions30: number;
  events30: number;
};

function daysAgo(n: number) {
  return new Date(Date.now() - n * 86_400_000).toISOString();
}

let lastCleanup = 0;
async function maybeCleanup() {
  if (Date.now() - lastCleanup < 86_400_000) return;
  lastCleanup = Date.now();
  const supabase = await db();
  try {
    await supabase.rpc("delete_old_activity" as never);
  } catch {
    /* cleanup is best effort */
  }
}

export async function adminUserList(opts: { search?: string; sort?: string }) {
  await maybeCleanup();
  const supabase = await db();
  const search = (opts.search ?? "").trim().toLowerCase();

  const [{ data: profiles }, { data: roles }, { data: members }, { data: leagues }, { data: sessions }, { data: events }] =
    await Promise.all([
      supabase
        .from("profiles")
        .select("user_id, username, display_name, avatar_path, created_at, last_seen_at")
        .limit(2000),
      supabase.from("user_roles").select("user_id, role"),
      supabase.from("league_members").select("user_id, league_id, role, status"),
      supabase.from("leagues").select("id, name"),
      supabase.from("user_sessions").select("user_id, last_seen_at").gte("last_seen_at", daysAgo(30)).limit(20000),
      supabase.from("user_activity_events").select("user_id").gte("created_at", daysAgo(30)).limit(50000),
    ]);

  const leagueName = new Map((leagues ?? []).map((l) => [l.id, l.name]));
  const cutoff7 = daysAgo(7);
  const sess7 = new Map<string, number>();
  const sess30 = new Map<string, number>();
  for (const s of sessions ?? []) {
    sess30.set(s.user_id, (sess30.get(s.user_id) ?? 0) + 1);
    if (s.last_seen_at >= cutoff7) sess7.set(s.user_id, (sess7.get(s.user_id) ?? 0) + 1);
  }
  const ev30 = new Map<string, number>();
  for (const e of events ?? []) ev30.set(e.user_id, (ev30.get(e.user_id) ?? 0) + 1);

  const memberOf = new Map<string, { names: string[]; role: string }>();
  for (const m of members ?? []) {
    if (m.status !== "active") continue;
    const entry = memberOf.get(m.user_id) ?? { names: [], role: "member" };
    const name = leagueName.get(m.league_id);
    if (name) entry.names.push(name);
    if (m.role && m.role !== "member") entry.role = m.role;
    memberOf.set(m.user_id, entry);
  }
  const admins = new Set((roles ?? []).filter((r) => r.role === "admin").map((r) => r.user_id));

  let rows: AdminUserRow[] = (profiles ?? []).map((p) => {
    const m = memberOf.get(p.user_id);
    return {
      userId: p.user_id,
      username: p.username ?? "",
      displayName: p.display_name ?? p.username ?? "",
      avatarPath: p.avatar_path ?? null,
      createdAt: p.created_at ?? null,
      lastSeenAt: (p as { last_seen_at?: string | null }).last_seen_at ?? null,
      siteAdmin: admins.has(p.user_id),
      leagues: m?.names ?? [],
      role: m?.role ?? "—",
      sessions7: sess7.get(p.user_id) ?? 0,
      sessions30: sess30.get(p.user_id) ?? 0,
      events30: ev30.get(p.user_id) ?? 0,
    };
  });

  if (search) {
    rows = rows.filter(
      (r) =>
        r.username.toLowerCase().includes(search) ||
        r.displayName.toLowerCase().includes(search) ||
        r.leagues.some((l) => l.toLowerCase().includes(search)),
    );
  }

  const sort = opts.sort ?? "recent";
  rows.sort((a, b) => {
    if (sort === "active") return b.events30 - a.events30 || b.sessions30 - a.sessions30;
    if (sort === "new") return (b.createdAt ?? "").localeCompare(a.createdAt ?? "");
    return (b.lastSeenAt ?? "").localeCompare(a.lastSeenAt ?? "");
  });

  return { users: rows, total: rows.length };
}

export type ActivityRow = {
  id: number;
  kind: string;
  name: string;
  route: string | null;
  createdAt: string;
  meta: Record<string, string | number | boolean | null>;
};

export async function adminUserActivity(opts: { userId: string; kind?: string; before?: string | null }) {
  const supabase = await db();

  let query = supabase
    .from("user_activity_events")
    .select("id, kind, name, route, created_at, meta")
    .eq("user_id", opts.userId)
    .order("created_at", { ascending: false })
    .limit(100);
  if (opts.kind === "screen" || opts.kind === "action") query = query.eq("kind", opts.kind);
  if (opts.before) query = query.lt("created_at", opts.before);

  const [{ data: rows }, { data: profile }, { data: sessions }] = await Promise.all([
    query,
    supabase
      .from("profiles")
      .select("user_id, username, display_name, avatar_path, created_at, last_seen_at")
      .eq("user_id", opts.userId)
      .maybeSingle(),
    supabase
      .from("user_sessions")
      .select("id, started_at, last_seen_at, events, platform")
      .eq("user_id", opts.userId)
      .order("last_seen_at", { ascending: false })
      .limit(500),
  ]);

  const list = sessions ?? [];
  const first = list.length > 0 ? list[list.length - 1]!.started_at : null;
  const platforms = Array.from(new Set(list.map((s) => s.platform)));

  const screens = new Map<string, number>();
  for (const r of rows ?? []) {
    if (r.kind !== "screen") continue;
    screens.set(r.name, (screens.get(r.name) ?? 0) + 1);
  }

  return {
    profile: profile
      ? {
          userId: profile.user_id,
          username: profile.username ?? "",
          displayName: profile.display_name ?? profile.username ?? "",
          avatarPath: profile.avatar_path ?? null,
          createdAt: profile.created_at ?? null,
          lastSeenAt: (profile as { last_seen_at?: string | null }).last_seen_at ?? null,
        }
      : null,
    summary: {
      firstSeen: first,
      lastSeen: list[0]?.last_seen_at ?? null,
      sessions: list.length,
      platforms,
      topScreens: Array.from(screens.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5)
        .map(([name, count]) => ({ name, count })),
    },
    events: (rows ?? []).map((r) => ({
      id: Number(r.id),
      kind: r.kind,
      name: r.name,
      route: r.route,
      createdAt: r.created_at,
      meta: (r.meta ?? {}) as Record<string, string | number | boolean | null>,
    })) as ActivityRow[],
    nextBefore: (rows ?? []).length === 100 ? (rows ?? [])[(rows ?? []).length - 1]!.created_at : null,
  };
}

export async function adminSitePulse() {
  const supabase = await db();
  const [{ data: events }, { data: sessions }, { data: profiles }] = await Promise.all([
    supabase.from("user_activity_events").select("user_id, name, kind, created_at").gte("created_at", daysAgo(7)).limit(50000),
    supabase.from("user_sessions").select("user_id, last_seen_at").gte("last_seen_at", daysAgo(7)).limit(20000),
    supabase.from("profiles").select("user_id, created_at").gte("created_at", daysAgo(7)),
  ]);

  const startToday = new Date();
  startToday.setHours(0, 0, 0, 0);
  const todayIso = startToday.toISOString();

  const activeToday = new Set<string>();
  const activeWeek = new Set<string>();
  for (const s of sessions ?? []) {
    activeWeek.add(s.user_id);
    if (s.last_seen_at >= todayIso) activeToday.add(s.user_id);
  }

  const hours = new Array(24).fill(0) as number[];
  const screens = new Map<string, number>();
  const actions = new Map<string, number>();
  for (const e of events ?? []) {
    const hour = new Date(e.created_at).getHours();
    hours[hour] = (hours[hour] ?? 0) + 1;
    if (e.kind === "action") actions.set(e.name, (actions.get(e.name) ?? 0) + 1);
    else screens.set(e.name, (screens.get(e.name) ?? 0) + 1);
  }

  const top = (m: Map<string, number>) =>
    Array.from(m.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([name, count]) => ({ name, count }));

  return {
    activeToday: activeToday.size,
    activeWeek: activeWeek.size,
    newSignups: (profiles ?? []).length,
    events7: (events ?? []).length,
    hours,
    topScreens: top(screens),
    topActions: top(actions),
  };
}

export async function adminAddUserToBigBalls(userId: string) {
  const supabase = await db();
  const { data: league, error: leagueError } = await supabase
    .from("leagues")
    .select("id")
    .eq("name", "Big Balls")
    .eq("is_test_league", false)
    .maybeSingle();
  if (leagueError || !league) throw new Error("Big Balls league was not found.");
  const { error } = await supabase.from("league_members").upsert(
    { league_id: league.id, user_id: userId, role: "member", status: "active" },
    { onConflict: "league_id,user_id" },
  );
  if (error) throw new Error(error.message);
  return { ok: true, leagueId: league.id };
}
