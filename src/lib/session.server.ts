import { getRequest } from "@tanstack/react-start/server";

export type Role = "member" | "commissioner";

export async function db() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

/** The signed-in user id, taken from the request bearer token. */
export async function currentUserId(): Promise<string> {
  const request = getRequest();
  const authHeader = request?.headers?.get("authorization") ?? "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : "";
  if (!token || token.split(".").length !== 3) throw new Error("Please sign in again.");

  const { createClient } = await import("@supabase/supabase-js");
  const url = process.env["SUPABASE_URL"];
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
  if (!url || !key) throw new Error("Auth is not configured.");
  const client = createClient(url, key, {
    auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await client.auth.getClaims(token);
  const userId = data?.claims?.sub;
  if (error || !userId) throw new Error("Please sign in again.");
  return userId as string;
}

async function isSiteAdmin(userId: string) {
  const supabase = await db();
  const { data } = await supabase.rpc("has_role", { _user_id: userId, _role: "admin" });
  return Boolean(data);
}

/** Which league the caller is currently looking at, plus their role in it. */
export async function currentLeague(): Promise<{
  userId: string;
  leagueId: string | null;
  role: Role;
  siteAdmin: boolean;
}> {
  const userId = await currentUserId();
  const supabase = await db();

  const { data: pref } = await supabase
    .from("user_preferences")
    .select("last_active_league_id")
    .eq("user_id", userId)
    .maybeSingle();

  // The league picked on this device wins over the saved preference, so a
  // basketball screen never loads a football league's data (or vice versa).
  const headerLeague = getRequest()?.headers?.get("x-bb-league")?.trim() || null;
  let leagueId = pref?.last_active_league_id ?? null;

  const memberships = await supabase
    .from("league_members")
    .select("league_id, role")
    .eq("user_id", userId)
    .eq("status", "active")
    .order("created_at", { ascending: true });

  const rows = memberships.data ?? [];
  if (headerLeague && rows.some((m) => m.league_id === headerLeague)) {
    leagueId = headerLeague;
  } else if (!leagueId || !rows.some((m) => m.league_id === leagueId)) {
    leagueId = rows[0]?.league_id ?? null;
  }
  const mine = rows.find((m) => m.league_id === leagueId);
  const siteAdmin = await isSiteAdmin(userId);
  const role: Role =
    mine?.role === "commissioner" || mine?.role === "co_commissioner" || siteAdmin
      ? "commissioner"
      : "member";

  return { userId, leagueId, role, siteAdmin };
}

/** Caller must be in a league. Returns that league and their role. */
export async function requireLeague() {
  const ctx = await currentLeague();
  if (!ctx.leagueId) throw new Error("Join or create a league first.");
  return { ...ctx, leagueId: ctx.leagueId };
}

/** Caller must run the league they are looking at (or be a site admin). */
export async function requireLeagueCommish() {
  const ctx = await requireLeague();
  if (ctx.role !== "commissioner") throw new Error("Commissioner only.");
  return ctx;
}

export async function requireMember(): Promise<Role> {
  const ctx = await currentLeague();
  return ctx.role;
}

export async function requireCommissioner(): Promise<Role> {
  await requireLeagueCommish();
  return "commissioner";
}

/** Caller must be the platform owner (site admin role). */
export async function requireSiteAdmin(): Promise<string> {
  const userId = await currentUserId();
  if (!(await isSiteAdmin(userId))) throw new Error("Site admin only.");
  return userId;
}
