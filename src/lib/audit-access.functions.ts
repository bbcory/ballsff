import { createServerFn } from "@tanstack/react-start";
import { queryOptions } from "@tanstack/react-query";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/** Hidden, read-only league access for the audit/test account. Site admin only. */
const AUDIT_USERNAME = "test";
const AUDIT_LEAGUE_NAME = "Big Balls";

async function ctx(supabase: any, userId: string) {
  const { data: isAdmin } = await supabase.rpc("has_role", { _user_id: userId, _role: "admin" });
  if (!isAdmin) throw new Error("Site admin only.");
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const [{ data: user }, { data: league }] = await Promise.all([
    supabaseAdmin.from("profiles").select("user_id, username").eq("username_key", AUDIT_USERNAME).maybeSingle(),
    supabaseAdmin.from("leagues").select("id, name").eq("name", AUDIT_LEAGUE_NAME).order("season_year", { ascending: false }).limit(1).maybeSingle(),
  ]);
  if (!user || !league) throw new Error("Test account or league not found.");
  const { data: row } = await supabaseAdmin
    .from("league_members").select("id, hidden").eq("league_id", league.id).eq("user_id", user.user_id).maybeSingle();
  return { db: supabaseAdmin, user, league, row };
}

export const getAuditAccess = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { user, league, row } = await ctx(context.supabase, context.userId);
    return { username: user.username, league: league.name, enabled: Boolean(row?.hidden), realMember: Boolean(row && !row.hidden) };
  });

export const setAuditAccess = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { enabled: boolean }) => d)
  .handler(async ({ data, context }) => {
    const { db, user, league, row } = await ctx(context.supabase, context.userId);
    if (row && !row.hidden) throw new Error("That account is a real member of this league.");
    if (data.enabled && !row) {
      const { error } = await db.from("league_members").insert({ league_id: league.id, user_id: user.user_id, role: "member", status: "active", hidden: true });
      if (error) throw new Error(error.message);
    } else if (!data.enabled && row) {
      await db.from("league_members").delete().eq("id", row.id);
    }
    return { enabled: data.enabled };
  });

export const auditAccessQuery = queryOptions({ queryKey: ["admin", "audit-access"], queryFn: () => getAuditAccess(), staleTime: 30_000 });
