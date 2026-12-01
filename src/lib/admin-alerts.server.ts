/**
 * Site-admin alerts: I/O (rules in admin-alerts.ts). Preferences per admin live in
 * site_settings `admin_alerts` ({ [userId]: prefs }); run state in `admin_alerts_state`.
 * Checked every minute from the refresh-news job: cheap reads only. Delivered through
 * notify() (Activity + push, quiet hours apply), path /admin.
 */
import { pagedQuery } from "@/lib/paged-read";
import { ADMIN_ALERT_DEFAULTS, cameBack, cleanAdminPrefs, namesLine, type AdminAlertKey, type AdminAlertPrefs } from "./admin-alerts";

const PREFS_KEY = "admin_alerts";
const STATE_KEY = "admin_alerts_state";

async function db() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as any;
}

async function readSetting<T>(key: string): Promise<T | null> {
  const conn = await db();
  const { data } = await conn.from("site_settings").select("value").eq("key", key).maybeSingle();
  return (data?.value ?? null) as T | null;
}

async function writeSetting(key: string, value: unknown) {
  const conn = await db();
  await conn.from("site_settings").upsert({ key, value, updated_at: new Date().toISOString() });
}

export async function adminIds(): Promise<string[]> {
  const conn = await db();
  const { data } = await conn.from("user_roles").select("user_id").eq("role", "admin");
  return ((data ?? []) as Array<{ user_id: string }>).map((r) => r.user_id);
}

export async function getAdminAlertPrefs(userId: string): Promise<AdminAlertPrefs> {
  const all = (await readSetting<Record<string, unknown>>(PREFS_KEY)) ?? {};
  return cleanAdminPrefs(all[userId]);
}

export async function saveAdminAlertPrefs(userId: string, prefs: Partial<AdminAlertPrefs>) {
  const all = (await readSetting<Record<string, unknown>>(PREFS_KEY)) ?? {};
  const next = cleanAdminPrefs({ ...cleanAdminPrefs(all[userId]), ...prefs });
  await writeSetting(PREFS_KEY, { ...all, [userId]: next });
  return next;
}

/** Admins who have this alert on. */
export async function adminsWanting(key: AdminAlertKey): Promise<string[]> {
  const [ids, all] = await Promise.all([adminIds(), readSetting<Record<string, unknown>>(PREFS_KEY)]);
  return ids.filter((id) => (all?.[id] ? cleanAdminPrefs(all[id])[key] : ADMIN_ALERT_DEFAULTS[key]));
}

async function nameMap(ids: string[]): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  if (!ids.length) return out;
  const conn = await db();
  const { data } = await conn.from("profiles").select("user_id, display_name, username").in("user_id", ids.slice(0, 200));
  for (const p of (data ?? []) as Array<{ user_id: string; display_name: string | null; username: string | null }>) {
    out.set(p.user_id, (p.display_name || p.username || "Someone").trim());
  }
  return out;
}

async function send(to: string[], title: string, body: string, path = "/admin") {
  if (!to.length) return;
  const { notify } = await import("./notify.server");
  await notify(to, "league_announcements", { title, body, path }).catch((e) => console.error("[admin-alerts] send failed", e));
}

type State = { lastRun?: string; announced?: Record<string, string>; dailyKey?: string };

function easternParts(now: Date) {
  const f = new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hour12: false });
  const parts = Object.fromEntries(f.formatToParts(now).map((p) => [p.type, p.value]));
  return { day: `${parts["year"]}-${parts["month"]}-${parts["day"]}`, hour: Number(parts["hour"]) % 24 };
}

/** One minute's check. Returns what went out. */
export async function adminAlertsTick(now = new Date()) {
  const [ids, prefsAll, state0] = await Promise.all([adminIds(), readSetting<Record<string, unknown>>(PREFS_KEY), readSetting<State>(STATE_KEY)]);
  if (!ids.length) return { skipped: "no admins" };
  const want = (key: AdminAlertKey) => ids.filter((id) => (prefsAll?.[id] ? cleanAdminPrefs(prefsAll[id])[key] : ADMIN_ALERT_DEFAULTS[key]));
  const state: State = { ...(state0 ?? {}) };
  // First run (or a long gap): look back at most 10 minutes so nothing old floods in.
  const since = new Date(Math.max(Date.parse(state.lastRun ?? "") || 0, now.getTime() - 10 * 60_000)).toISOString();
  const nowIso = now.toISOString();
  const conn = await db();
  const out: Record<string, number> = {};
  const skip = new Set(ids);

  const activeTo = want("active");
  if (activeTo.length) {
    const { data: fresh } = await conn.from("user_sessions").select("id, user_id, started_at").gt("started_at", since).lte("started_at", nowIso).limit(500);
    const sessions = (fresh ?? []) as Array<{ id: string; user_id: string; started_at: string }>;
    const users = [...new Set(sessions.map((s) => s.user_id))].filter((u) => !skip.has(u));
    if (users.length) {
      const freshIds = new Set(sessions.map((s) => s.id));
      const { data: older } = await pagedQuery(conn
        .from("user_sessions")
        .select("id, user_id, last_seen_at")
        .in("user_id", users.slice(0, 200))
        .gte("last_seen_at", new Date(now.getTime() - 3 * 86_400_000).toISOString()), 2000);
      const prev = new Map<string, number>();
      for (const o of (older ?? []) as Array<{ id: string; user_id: string; last_seen_at: string }>) {
        if (freshIds.has(o.id)) continue;
        prev.set(o.user_id, Math.max(prev.get(o.user_id) ?? 0, Date.parse(o.last_seen_at)));
      }
      const back = cameBack(sessions, prev, state.announced ?? {}, skip, now.getTime());
      if (back.length) {
        const names = await nameMap(back);
        const list = back.map((u) => names.get(u) ?? "Someone");
        await send(activeTo, back.length === 1 ? `${list[0]} is on BB Sports` : `${back.length} people just opened BB Sports`, `${namesLine(list, back.length === 1 ? "opened the app." : "opened the app.")}`, "/admin/people");
        const announced = { ...(state.announced ?? {}) };
        for (const u of back) announced[u] = nowIso;
        // Forget entries older than a day.
        for (const [k, v] of Object.entries(announced)) if (now.getTime() - Date.parse(v) > 86_400_000) delete announced[k];
        state.announced = announced;
        out["active"] = back.length;
      }
    }
  }

  const signupTo = want("signups");
  if (signupTo.length) {
    const { data: fresh } = await conn.from("profiles").select("user_id, display_name, username").gt("created_at", since).lte("created_at", nowIso).limit(50);
    const rows = (fresh ?? []) as Array<{ user_id: string; display_name: string | null; username: string | null }>;
    if (rows.length) {
      const list = rows.map((p) => (p.display_name || p.username || "Someone").trim());
      await send(signupTo, rows.length === 1 ? "New sign-up" : `${rows.length} new sign-ups`, `${namesLine(list, rows.length === 1 ? "just made an account." : "just made accounts.")}`, "/admin/people");
      out["signups"] = rows.length;
    }
  }

  const leagueTo = want("leagues");
  if (leagueTo.length) {
    const { data: fresh } = await conn.from("leagues").select("id, name, sport, league_format, created_by, is_test_league").gt("created_at", since).lte("created_at", nowIso).limit(20);
    const rows = ((fresh ?? []) as Array<{ id: string; name: string; sport: string | null; league_format: string | null; created_by: string | null; is_test_league: boolean | null }>).filter((l) => !l.is_test_league);
    if (rows.length) {
      const names = await nameMap(rows.map((l) => l.created_by).filter((x): x is string => Boolean(x)));
      for (const l of rows.slice(0, 5)) {
        const by = l.created_by ? names.get(l.created_by) ?? "Someone" : "Someone";
        const kind = [String(l.sport ?? "nfl").toUpperCase(), l.league_format && l.league_format !== "redraft" ? l.league_format : "redraft"].join(" ");
        await send(leagueTo, "New league", `${by} created ${l.name} (${kind}).`, "/admin/leagues");
      }
      out["leagues"] = rows.length;
    }
  }

  const feedbackTo = want("feedback");
  if (feedbackTo.length) {
    const { data: fresh } = await conn.from("feedback_submissions").select("user_id, category, message").gt("created_at", since).lte("created_at", nowIso).limit(10);
    const rows = (fresh ?? []) as Array<{ user_id: string | null; category: string | null; message: string | null }>;
    if (rows.length) {
      const names = await nameMap(rows.map((r) => r.user_id).filter((x): x is string => Boolean(x)));
      for (const r of rows.slice(0, 3)) {
        const who = r.user_id ? names.get(r.user_id) ?? "Someone" : "Someone";
        const line = (r.message ?? "").replace(/\s+/g, " ").trim();
        await send(feedbackTo, `Feedback from ${who}${r.category ? ` · ${r.category}` : ""}`, line.length > 110 ? `${line.slice(0, 107)}…` : line || "Open it to read.", "/admin/feedback");
      }
      out["feedback"] = rows.length;
    }
  }

  // Daily summary at 9 AM Eastern, once a day.
  const dailyTo = want("daily");
  const { day, hour } = easternParts(now);
  if (dailyTo.length && hour >= 9 && state.dailyKey !== day) {
    const end = new Date(`${day}T05:00:00Z`); // midnight Eastern (standard time; close enough for a daily count)
    const start = new Date(end.getTime() - 86_400_000);
    const range = [start.toISOString(), end.toISOString()] as const;
    const [sessions, signups, leagues] = await Promise.all([
      pagedQuery(conn.from("user_sessions").select("user_id").gte("last_seen_at", range[0]).lt("started_at", range[1]), 20000),
      conn.from("profiles").select("user_id", { count: "exact", head: true }).gte("created_at", range[0]).lt("created_at", range[1]),
      conn.from("leagues").select("id", { count: "exact", head: true }).gte("created_at", range[0]).lt("created_at", range[1]).eq("is_test_league", false),
    ]);
    const active = new Set(((sessions.data ?? []) as Array<{ user_id: string }>).map((r) => r.user_id).filter((u) => !skip.has(u))).size;
    await send(dailyTo, "Yesterday on BB Sports", `${active} ${active === 1 ? "person" : "people"} used the app · ${signups.count ?? 0} new sign-up${signups.count === 1 ? "" : "s"} · ${leagues.count ?? 0} new league${leagues.count === 1 ? "" : "s"}.`, "/admin/people");
    state.dailyKey = day;
    out["daily"] = 1;
  }

  state.lastRun = nowIso;
  await writeSetting(STATE_KEY, state);
  return out;
}
