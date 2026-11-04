import { createServerFn } from "@tanstack/react-start";
import type { SupabaseClient } from "@supabase/supabase-js";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

async function db(): Promise<SupabaseClient> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as unknown as SupabaseClient;
}

type Ids = { leagueId: string; teamId: string };
const ids = (d: Ids) => ({ leagueId: String(d.leagueId).slice(0, 40), teamId: String(d.teamId).slice(0, 40) });

/** Caller's standing on this team: owner, commissioner, co-manager or none. */
async function standing(conn: SupabaseClient, leagueId: string, teamId: string, userId: string) {
  const [{ data: team }, { data: member }, { data: co }] = await Promise.all([
    conn.from("teams_v2").select("owner_user_id, league_id").eq("id", teamId).maybeSingle(),
    conn.from("league_members").select("role").eq("league_id", leagueId).eq("user_id", userId).eq("status", "active").maybeSingle(),
    conn.from("team_managers").select("user_id").eq("team_id", teamId).eq("user_id", userId).maybeSingle(),
  ]);
  if (!team || team.league_id !== leagueId) throw new Error("That team is not in this league.");
  if (!member) throw new Error("You are not in this league.");
  const commish = member.role === "commissioner" || member.role === "co_commissioner";
  return { owner: team.owner_user_id === userId, commish, coManager: Boolean(co), ownerId: team.owner_user_id as string | null };
}

async function names(conn: SupabaseClient, userIds: string[]) {
  if (!userIds.length) return new Map<string, string>();
  const { data } = await conn.from("profiles").select("user_id, display_name, username").in("user_id", userIds);
  return new Map((data ?? []).map((p) => [p.user_id as string, (p.display_name || p.username || "Member") as string]));
}

export const getTeamManagers = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(ids)
  .handler(async ({ data, context }) => {
    const conn = await db();
    const me = await standing(conn, data.leagueId, data.teamId, context.userId);
    const [{ data: rows }, { data: members }, { data: teams }, { data: allCo }] = await Promise.all([
      conn.from("team_managers").select("user_id").eq("team_id", data.teamId),
      conn.from("league_members").select("user_id").eq("league_id", data.leagueId).eq("status", "active").eq("hidden", false),
      conn.from("teams_v2").select("owner_user_id").eq("league_id", data.leagueId),
      conn.from("team_managers").select("user_id").eq("league_id", data.leagueId),
    ]);
    const busy = new Set([...(teams ?? []).map((t) => t.owner_user_id), ...(allCo ?? []).map((r) => r.user_id)].filter(Boolean) as string[]);
    const managerIds = (rows ?? []).map((r) => r.user_id as string);
    const candidateIds = (members ?? []).map((m) => m.user_id as string).filter((id) => !busy.has(id));
    const nameOf = await names(conn, [...managerIds, ...candidateIds]);
    return {
      canEdit: me.owner || me.commish,
      isCoManager: me.coManager,
      managers: managerIds.map((userId) => ({ userId, name: nameOf.get(userId) ?? "Member", isMe: userId === context.userId })),
      candidates: candidateIds.map((userId) => ({ userId, name: nameOf.get(userId) ?? "Member" })).sort((a, b) => a.name.localeCompare(b.name)),
    };
  });

export const addCoManager = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: Ids & { userId: string }) => ({ ...ids(d), userId: String(d.userId).slice(0, 40) }))
  .handler(async ({ data, context }) => {
    const conn = await db();
    const me = await standing(conn, data.leagueId, data.teamId, context.userId);
    if (!me.owner && !me.commish) throw new Error("Only the team's owner or the commissioner can add co-managers.");
    if (data.userId === me.ownerId) throw new Error("That's already the team's owner.");
    const [{ data: member }, { data: owns }] = await Promise.all([
      conn.from("league_members").select("user_id").eq("league_id", data.leagueId).eq("user_id", data.userId).eq("status", "active").maybeSingle(),
      conn.from("teams_v2").select("id").eq("league_id", data.leagueId).eq("owner_user_id", data.userId).limit(1).maybeSingle(),
    ]);
    if (!member) throw new Error("Invite them to the league first.");
    if (owns) throw new Error("They already have their own team in this league.");
    const { error } = await conn.from("team_managers").insert({ team_id: data.teamId, user_id: data.userId, league_id: data.leagueId, added_by: context.userId });
    if (error) throw new Error(error.code === "23505" ? "They already help run a team in this league." : "Couldn't add that co-manager.");
    const { data: team } = await conn.from("teams_v2").select("name").eq("id", data.teamId).maybeSingle();
    const { notify } = await import("./notify.server");
    await notify([data.userId], "roster_moves", { title: `You're now a co-manager of ${team?.name ?? "a team"}`, body: "You can set lineups, make moves and trade for this team.", path: "/roster" }).catch(() => null);
    return { ok: true };
  });

export const removeCoManager = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: Ids & { userId: string }) => ({ ...ids(d), userId: String(d.userId).slice(0, 40) }))
  .handler(async ({ data, context }) => {
    const conn = await db();
    const me = await standing(conn, data.leagueId, data.teamId, context.userId);
    const self = data.userId === context.userId;
    if (!self && !me.owner && !me.commish) throw new Error("Only the team's owner or the commissioner can remove co-managers.");
    await conn.from("team_managers").delete().eq("team_id", data.teamId).eq("user_id", data.userId);
    return { ok: true };
  });
