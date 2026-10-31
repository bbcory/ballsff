/**
 * In-app league invites. Any active league member can invite; only the invitee
 * can answer. Writes go through the server so membership and blocks are checked.
 */
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export type LeagueInviteCard = {
  id: string;
  leagueId: string;
  leagueName: string;
  sport: string;
  isDynasty: boolean;
  openTeams: number;
  teamCount: number;
  inviterName: string;
  inviterAvatar: string | null;
  createdAt: string;
};

async function adminDb() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

async function leagueFacts(db: Awaited<ReturnType<typeof adminDb>>, leagueIds: string[]) {
  const [leagues, teams] = await Promise.all([
    db.from("leagues").select("id, name, sport, league_format").in("id", leagueIds),
    db.from("teams_v2").select("league_id, owner_user_id").in("league_id", leagueIds),
  ]);
  const map = new Map<string, { name: string; sport: string; isDynasty: boolean; openTeams: number; teamCount: number }>();
  for (const l of leagues.data ?? []) {
    const ts = (teams.data ?? []).filter((t) => t.league_id === l.id);
    map.set(l.id, {
      name: l.name,
      sport: (l as { sport?: string }).sport ?? "nfl",
      isDynasty: l.league_format === "dynasty" || l.league_format === "keeper",
      teamCount: ts.length,
      openTeams: ts.filter((t) => !t.owner_user_id).length,
    });
  }
  return map;
}

/** Pending invites sent to me, with league previews. */
export const getMyLeagueInvites = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<LeagueInviteCard[]> => {
    const { data } = await context.supabase
      .from("league_invites")
      .select("id, league_id, inviter_id, created_at")
      .eq("invitee_id", context.userId)
      .eq("status", "pending")
      .order("created_at", { ascending: false })
      .limit(20);
    const rows = data ?? [];
    if (!rows.length) return [];
    const db = await adminDb();
    const [facts, people] = await Promise.all([
      leagueFacts(db, Array.from(new Set(rows.map((r) => r.league_id)))),
      db.from("profiles").select("user_id, display_name, username, avatar_path").in("user_id", rows.map((r) => r.inviter_id)),
    ]);
    return rows.flatMap((r) => {
      const f = facts.get(r.league_id);
      if (!f) return [];
      const p = (people.data ?? []).find((x) => x.user_id === r.inviter_id);
      return [{
        id: r.id,
        leagueId: r.league_id,
        leagueName: f.name,
        sport: f.sport,
        isDynasty: f.isDynasty,
        openTeams: f.openTeams,
        teamCount: f.teamCount,
        inviterName: p?.display_name || p?.username || "A manager",
        inviterAvatar: p?.avatar_path ?? null,
        createdAt: r.created_at,
      }];
    });
  });

/** Who's already in a league or invited, so the invite sheet can label people. */
export const getLeagueInviteState = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string }) => z.object({ leagueId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const [members, invites] = await Promise.all([
      context.supabase.from("league_members").select("user_id").eq("league_id", data.leagueId).eq("status", "active"),
      context.supabase.from("league_invites").select("invitee_id").eq("league_id", data.leagueId).eq("status", "pending"),
    ]);
    return {
      memberIds: (members.data ?? []).map((m) => m.user_id),
      invitedIds: (invites.data ?? []).map((i) => i.invitee_id),
    };
  });

export const sendLeagueInvite = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string; userId: string }) =>
    z.object({ leagueId: z.string().uuid(), userId: z.string().uuid() }).parse(d),
  )
  .handler(async ({ data, context }) => {
    if (data.userId === context.userId) throw new Error("You're already in this league.");
    const { data: isMember } = await context.supabase.rpc("is_league_member", { _league_id: data.leagueId, _user_id: context.userId });
    if (!isMember) throw new Error("Only league members can invite people.");
    const { data: blocked } = await context.supabase.rpc("social_blocked", { a: context.userId, b: data.userId });
    if (blocked) throw new Error("You can't invite this person.");
    const db = await adminDb();
    const { data: already } = await db
      .from("league_members").select("id").eq("league_id", data.leagueId).eq("user_id", data.userId).eq("status", "active").maybeSingle();
    if (already) throw new Error("They're already in this league.");
    const { error } = await db.from("league_invites").insert({ league_id: data.leagueId, inviter_id: context.userId, invitee_id: data.userId });
    if (error) {
      if (error.code === "23505") return { ok: true, already: true };
      throw new Error("Couldn't send that invite.");
    }
    try {
      const [{ data: me }, { data: league }] = await Promise.all([
        db.from("profiles").select("display_name, username").eq("user_id", context.userId).maybeSingle(),
        db.from("leagues").select("name").eq("id", data.leagueId).maybeSingle(),
      ]);
      const n = await import("./notify.server");
      await n.notify([data.userId], "league_announcements", {
        title: `${me?.display_name || me?.username || "Someone"} invited you to ${league?.name ?? "a league"}`,
        body: "Open the app to join.",
        path: "/chat",
      });
    } catch {
      // An invite never fails because of a push.
    }
    return { ok: true, already: false };
  });

export const respondLeagueInvite = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { id: string; accept: boolean }) => z.object({ id: z.string().uuid(), accept: z.boolean() }).parse(d))
  .handler(async ({ data, context }) => {
    const db = await adminDb();
    const { data: invite } = await db.from("league_invites").select("id, league_id, invitee_id, status").eq("id", data.id).maybeSingle();
    if (!invite || invite.invitee_id !== context.userId || invite.status !== "pending") throw new Error("This invite is no longer available.");
    let leagueId: string | null = null;
    if (data.accept) {
      const { data: league } = await db.from("leagues").select("invite_code").eq("id", invite.league_id).maybeSingle();
      if (!league?.invite_code) throw new Error("That league no longer exists.");
      const e = await import("./engine.server");
      const res = await e.joinLeagueByCode(context.userId, league.invite_code);
      leagueId = res.leagueId;
    }
    await db.from("league_invites")
      .update({ status: data.accept ? "accepted" : "declined", responded_at: new Date().toISOString() })
      .eq("id", invite.id);
    return { leagueId };
  });

/** Preview for a shared join link (/join?code=...). Signed-in only. */
export const previewLeagueCode = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { code: string }) => z.object({ code: z.string().trim().min(4).max(16) }).parse(d))
  .handler(async ({ data, context }) => {
    const db = await adminDb();
    const { data: league } = await db.from("leagues").select("id").eq("invite_code", data.code.toUpperCase()).maybeSingle();
    if (!league) return null;
    const facts = (await leagueFacts(db, [league.id])).get(league.id);
    const { data: member } = await db.from("league_members").select("id").eq("league_id", league.id).eq("user_id", context.userId).eq("status", "active").maybeSingle();
    return facts ? { leagueId: league.id, ...facts, alreadyMember: Boolean(member) } : null;
  });
