/** The promo videos' account: made on first use, given a fresh sample league, and signed in for one recording. See showcase.ts. */
import { SHOWCASE_LEAGUE, SHOWCASE_USER_ID, SHOWCASE_USERNAME } from "./showcase";
import { USERNAME_DOMAIN } from "./account.functions";

/* eslint-disable @typescript-eslint/no-explicit-any */
const EMAIL = `${SHOWCASE_USERNAME}@${USERNAME_DOMAIN}`;
/** The league is copied again when it's older than this, so a video never shows last week's scores. */
const LEAGUE_FRESH_MS = 10 * 3_600_000;

async function admin() {
  return (await import("@/integrations/supabase/client.server")).supabaseAdmin;
}

async function ensureAccount() {
  const db = await admin();
  const { data: have } = await db.auth.admin.getUserById(SHOWCASE_USER_ID);
  if (!have?.user) {
    // Random and thrown away: nobody signs in to this account with a password.
    const secret = [...crypto.getRandomValues(new Uint8Array(32))].map((b) => b.toString(16).padStart(2, "0")).join("");
    const { error } = await db.auth.admin.createUser({ id: SHOWCASE_USER_ID, email: EMAIL, password: secret, email_confirm: true });
    if (error) throw new Error(`showcase account: ${error.message}`);
  }
  const { data: profile } = await db.from("profiles").select("user_id").eq("user_id", SHOWCASE_USER_ID).maybeSingle();
  if (!profile) {
    const { error } = await db.from("profiles").insert({
      user_id: SHOWCASE_USER_ID, username: SHOWCASE_USERNAME, username_key: SHOWCASE_USERNAME, display_name: "BB Sports", espn_team_id: null,
      username_locked: true, hide_profile_details: true, hide_public_picks: true, stubs_showcase: false, terms_accepted_at: new Date().toISOString(),
    } as never);
    if (error) throw new Error(`showcase profile: ${error.message}`);
    await db.from("user_roles").insert({ user_id: SHOWCASE_USER_ID, role: "member" });
  }
}

/** The site admin's own football dynasty league, copied with made-up team names. */
async function ensureLeague(now: number): Promise<string | null> {
  const db = (await admin()) as any;
  const { data: have } = await db.from("leagues").select("id, created_at").eq("created_by", SHOWCASE_USER_ID).eq("is_test_league", true).order("created_at", { ascending: false }).limit(5);
  const newest = have?.[0] as { id: string; created_at: string } | undefined;
  if (newest && now - Date.parse(newest.created_at) < LEAGUE_FRESH_MS) return newest.id;
  const { data: admins } = await db.from("user_roles").select("user_id").eq("role", "admin");
  const ids = ((admins ?? []) as { user_id: string }[]).map((r) => r.user_id);
  const { data: src } = ids.length
    ? await db.from("leagues").select("id").in("created_by", ids).eq("is_test_league", false).eq("sport", "nfl").eq("league_format", "dynasty").order("created_at").limit(1)
    : { data: null };
  const from = src?.[0]?.id as string | undefined;
  if (!from) return newest?.id ?? null;
  const { makePracticeLeague } = await import("./practice-league.server");
  const made = await makePracticeLeague(from, SHOWCASE_USER_ID, { showcase: SHOWCASE_LEAGUE }).catch((e: unknown) => {
    console.error("[showcase] league", e instanceof Error ? e.message : e);
    return null;
  });
  if (!made) return newest?.id ?? null;
  for (const o of (have ?? []) as { id: string }[]) await db.from("leagues").delete().eq("id", o.id).eq("created_by", SHOWCASE_USER_ID);
  return made.leagueId;
}

/** Five finished games for the Stubs page, once. */
async function ensureStubs() {
  const db = (await admin()) as any;
  const { count } = await db.from("attendance").select("id", { count: "exact", head: true }).eq("user_id", SHOWCASE_USER_ID);
  if (Number(count ?? 0) > 0) return;
  const { data } = await db.from("attendance").select("sport, competition, game_id, home_team, away_team, home_code, away_code, home_logo, away_logo, home_color, away_color, home_score, away_score, status, game_date, venue, leaders, stage")
    .in("sport", ["nfl", "nba", "mlb"]).eq("status", "final").not("game_id", "is", null).not("venue", "is", null).order("game_date", { ascending: false }).limit(60);
  // Public game facts only: never anybody's seat, note, photo or side.
  const seen = new Set<string>();
  const rows = ((data ?? []) as Array<Record<string, unknown>>).filter((r) => { const k = String(r["game_id"]); if (seen.has(k)) return false; seen.add(k); return true; }).slice(0, 5)
    .map((r) => ({ ...r, user_id: SHOWCASE_USER_ID, side: "home" }));
  if (rows.length) await db.from("attendance").insert(rows);
}

/**
 * One sign-in for one recording: the account, its league, and a session. The caller has already proved it is the
 * render job on main (post-render.ts). The session is never logged or stored here.
 */
export async function showcaseSession(now = Date.now()) {
  await ensureAccount();
  const leagueId = await ensureLeague(now).catch((e: unknown) => { console.error("[showcase] league", e instanceof Error ? e.message : e); return null; });
  await ensureStubs().catch(() => null);
  const db = await admin();
  // Makes a one-time code; no email is sent.
  const { data: link, error } = await db.auth.admin.generateLink({ type: "magiclink", email: EMAIL });
  const hash = link?.properties?.hashed_token;
  if (error || !hash) throw new Error(`showcase sign-in: ${error?.message ?? "no code"}`);
  const url = process.env["SUPABASE_URL"], key = process.env["SUPABASE_PUBLISHABLE_KEY"];
  if (!url || !key) throw new Error("showcase sign-in: the app's public settings are missing");
  const res = await fetch(`${url}/auth/v1/verify`, { method: "POST", headers: { "Content-Type": "application/json", apikey: key }, body: JSON.stringify({ type: "magiclink", token_hash: hash }) });
  const session = (await res.json().catch(() => null)) as { access_token?: string; refresh_token?: string; user?: { id?: string } } | null;
  if (!res.ok || !session?.access_token || session.user?.id !== SHOWCASE_USER_ID) throw new Error(`showcase sign-in failed (${res.status})`);
  return { session, storageKey: `sb-${new URL(url).hostname.split(".")[0]}-auth-token`, leagueId };
}
