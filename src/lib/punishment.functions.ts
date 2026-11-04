import { createServerFn } from "@tanstack/react-start";
import { queryOptions } from "@tanstack/react-query";
import type { SupabaseClient } from "@supabase/supabase-js";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

async function db(): Promise<SupabaseClient> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as unknown as SupabaseClient;
}

async function role(conn: SupabaseClient, leagueId: string, userId: string) {
  const { data } = await conn.from("league_members").select("role").eq("league_id", leagueId).eq("user_id", userId).eq("status", "active").maybeSingle();
  if (!data) throw new Error("You are not in this league.");
  return { isCommish: data.role === "commissioner" || data.role === "co_commissioner" };
}

const leagueOnly = (d: { leagueId: string }) => ({ leagueId: String(d.leagueId).slice(0, 40) });

export const getPunishment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(leagueOnly)
  .handler(async ({ data, context }) => {
    const conn = await db();
    const me = await role(conn, data.leagueId, context.userId);
    const { currentWeek, getStandings } = await import("./lineup.server");
    const { getLeagueSettings } = await import("./engine.server");
    const [{ season, week }, settings, { data: rows }, { data: league }] = await Promise.all([
      currentWeek(),
      getLeagueSettings(data.leagueId),
      conn.from("league_punishments").select("*").eq("league_id", data.leagueId).order("season", { ascending: false }),
      conn.from("leagues").select("sport, season_year").eq("id", data.leagueId).maybeSingle(),
    ]);
    const yr = Number(league?.season_year ?? season);
    const current = (rows ?? []).find((r) => r.season === yr) ?? null;
    // Danger zone: the bottom three, with how far each is from escaping.
    let danger: { teamId: string; name: string; record: string; pointsFor: number; seed: number }[] = [];
    let regularSeasonOver = false;
    if ((league?.sport ?? "nfl") === "nfl") {
      const st = await getStandings(data.leagueId).catch(() => null);
      const list = st?.standings ?? [];
      danger = list.slice(-3).reverse().map((r) => ({ teamId: r.id, name: r.name, record: `${r.wins}-${r.losses}${r.ties ? `-${r.ties}` : ""}`, pointsFor: r.pointsFor, seed: r.seed }));
      regularSeasonOver = week > settings.schedule.regular_season_weeks;
    }
    const mine = new Set(await (await import("./team-access.server")).managedTeamIds(context.userId, data.leagueId));
    const paths = (rows ?? []).map((r) => r.proof_path).filter(Boolean) as string[];
    const signed = paths.length ? (await conn.storage.from("chat-images").createSignedUrls(paths, 3600)).data ?? [] : [];
    const url = new Map(signed.map((s) => [s.path, s.signedUrl]));
    type Row = { season: number; description: string; loser_team_id: string | null; loser_name: string | null; proof_path: string | null; proof_caption: string | null; completed_at: string | null };
    const view = (r: Row) => ({
      season: r.season,
      description: r.description,
      loserTeamId: r.loser_team_id ?? null,
      loserName: r.loser_name ?? null,
      proofUrl: r.proof_path ? url.get(r.proof_path) ?? null : null,
      proofCaption: r.proof_caption ?? null,
      completedAt: r.completed_at ?? null,
      iAmLoser: Boolean(r.loser_team_id && mine.has(r.loser_team_id)),
    });
    return {
      season: yr,
      isCommish: me.isCommish,
      current: current ? view(current) : null,
      danger,
      regularSeasonOver,
      past: (rows ?? []).filter((r) => r.season !== yr && r.loser_name).map(view),
    };
  });

export const setPunishment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string; season: number; description: string }) => ({ ...leagueOnly(d), season: Math.round(Number(d.season)), description: String(d.description ?? "").trim().slice(0, 500) }))
  .handler(async ({ data, context }) => {
    const conn = await db();
    if (!(await role(conn, data.leagueId, context.userId)).isCommish) throw new Error("Only the commissioner sets the punishment.");
    if (data.description.length < 3) throw new Error("Describe the punishment.");
    const { data: existing } = await conn.from("league_punishments").select("id, description").eq("league_id", data.leagueId).eq("season", data.season).maybeSingle();
    if (existing) await conn.from("league_punishments").update({ description: data.description }).eq("id", existing.id);
    else await conn.from("league_punishments").insert({ league_id: data.leagueId, season: data.season, description: data.description, set_by: context.userId });
    if (!existing) {
      const { notifyAnnouncement } = await import("./notify.server");
      await notifyAnnouncement({ leagueId: data.leagueId, authorId: context.userId, body: `This season's last-place punishment: ${data.description}` }).catch(() => null);
    }
    return { ok: true };
  });

/** Commissioner names the loser (defaults to last in the standings). */
export const setPunishmentLoser = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string; season: number; teamId: string }) => ({ ...leagueOnly(d), season: Math.round(Number(d.season)), teamId: String(d.teamId).slice(0, 40) }))
  .handler(async ({ data, context }) => {
    const conn = await db();
    if (!(await role(conn, data.leagueId, context.userId)).isCommish) throw new Error("Only the commissioner names the loser.");
    const { data: team } = await conn.from("teams_v2").select("id, name, league_id").eq("id", data.teamId).maybeSingle();
    if (!team || team.league_id !== data.leagueId) throw new Error("That team isn't in this league.");
    const { data: row } = await conn.from("league_punishments").update({ loser_team_id: team.id, loser_name: team.name }).eq("league_id", data.leagueId).eq("season", data.season).select("description").maybeSingle();
    if (!row) throw new Error("Set the punishment first.");
    const { notifyAnnouncement } = await import("./notify.server");
    await notifyAnnouncement({ leagueId: data.leagueId, authorId: context.userId, body: `${team.name} finished last. Punishment: ${row.description}. Proof goes in the Hall of Shame.` }).catch(() => null);
    return { ok: true };
  });

/** The loser posts proof (photo already uploaded to chat-images under their own folder). */
export const submitPunishmentProof = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string; season: number; path: string; caption: string }) => ({ ...leagueOnly(d), season: Math.round(Number(d.season)), path: String(d.path ?? "").slice(0, 200), caption: String(d.caption ?? "").trim().slice(0, 300) }))
  .handler(async ({ data, context }) => {
    const conn = await db();
    await role(conn, data.leagueId, context.userId);
    if (!data.path.startsWith(`${context.userId}/`)) throw new Error("Upload the photo first.");
    const { data: row } = await conn.from("league_punishments").select("id, loser_team_id").eq("league_id", data.leagueId).eq("season", data.season).maybeSingle();
    if (!row?.loser_team_id) throw new Error("No loser has been named yet.");
    const { managesTeam } = await import("./team-access.server");
    if (!(await managesTeam(row.loser_team_id as string, context.userId))) throw new Error("Only the last-place team posts the proof.");
    await conn.from("league_punishments").update({ proof_path: data.path, proof_caption: data.caption || null, proof_by: context.userId }).eq("id", row.id);
    return { ok: true };
  });

export const completePunishment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string; season: number; done: boolean }) => ({ ...leagueOnly(d), season: Math.round(Number(d.season)), done: Boolean(d.done) }))
  .handler(async ({ data, context }) => {
    const conn = await db();
    if (!(await role(conn, data.leagueId, context.userId)).isCommish) throw new Error("Only the commissioner signs off.");
    await conn.from("league_punishments").update({ completed_at: data.done ? new Date().toISOString() : null }).eq("league_id", data.leagueId).eq("season", data.season);
    return { ok: true };
  });

export const punishmentQuery = (leagueId: string | null) =>
  queryOptions({ queryKey: ["punishment", leagueId], queryFn: () => getPunishment({ data: { leagueId: leagueId! } }), enabled: Boolean(leagueId), staleTime: 60_000 });
