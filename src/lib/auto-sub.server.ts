/**
 * Auto-sub (auto-sub.ts): the per-team switch and the job. Football leagues that allow it
 * (schedule.auto_sub). Switches live in one lab_cache row per league, "autosub:<league>".
 * runAutoSubs() is called from the refresh-reminders hook (already on a schedule, no paid API):
 * it only looks at leagues that allow it and teams that turned it on.
 */
/* eslint-disable @typescript-eslint/no-explicit-any */
type Db = { from: (t: string) => any };
async function admin(): Promise<Db> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as unknown as Db;
}
const keyOf = (leagueId: string) => `autosub:${leagueId}`;

async function switches(db: Db, leagueId: string): Promise<Record<string, boolean>> {
  const { data } = await db.from("lab_cache").select("payload").eq("key", keyOf(leagueId)).maybeSingle();
  return ((data?.payload as { teams?: Record<string, boolean> } | null)?.teams ?? {}) as Record<string, boolean>;
}

/** Whether the league allows auto-sub and whether this team has it on. */
export async function autoSubState(leagueId: string, teamId: string) {
  const [{ getLeagueSettings }, db] = await Promise.all([import("./engine.server"), admin()]);
  const settings = await getLeagueSettings(leagueId).catch(() => null);
  const allowed = Boolean(settings?.schedule.auto_sub) && !settings?.schedule.best_ball;
  return { allowed, on: allowed && Boolean((await switches(db, leagueId))[teamId]) };
}

export async function setAutoSub(leagueId: string, teamId: string, on: boolean) {
  const st = await autoSubState(leagueId, teamId);
  if (!st.allowed) throw new Error("Auto-sub is off in this league. A commissioner can allow it in League settings.");
  const db = await admin();
  const teams = { ...(await switches(db, leagueId)), [teamId]: on };
  await db.from("lab_cache").upsert({ key: keyOf(leagueId), payload: { teams }, built_at: new Date().toISOString() }, { onConflict: "key" });
  return { on };
}

/** Make every due swap in every league that allows auto-sub. Returns how many players were swapped in. */
export async function runAutoSubs(): Promise<{ swaps: number }> {
  const db = await admin();
  const [{ planAutoSubs, subMessage }, lineup, { getLeagueSettings }, n] = await Promise.all([import("./auto-sub"), import("./lineup.server"), import("./engine.server"), import("./notify.server")]);
  const { week } = await lineup.currentWeek();
  const [{ jobCopy }, { teamWeekCopy }] = await Promise.all([import("./fantasy-copy.server"), import("./fantasy-copy-builders.server")]);
  const { data: leagues } = await db.from("leagues").select("id, sport").eq("status", "in_season").limit(200);
  let swaps = 0;
  for (const lg of (leagues ?? []) as { id: string; sport: string | null }[]) {
    if (lg.sport && lg.sport !== "nfl") continue;
    const settings = await getLeagueSettings(lg.id).catch(() => null);
    if (!settings?.schedule.auto_sub || settings.schedule.best_ball) continue;
    const on = await switches(db, lg.id);
    const teamIds = Object.keys(on).filter((t) => on[t]);
    if (!teamIds.length) continue;
    const { data: teams } = await db.from("teams_v2").select("id, owner_user_id").eq("league_id", lg.id).in("id", teamIds);
    for (const team of (teams ?? []) as { id: string; owner_user_id: string | null }[]) {
      try {
        // Always built fresh (swaps hinge on the latest injury news), but kept: the lineup-alert check that runs
        // right after reuses it, and so does the next person who opens the team.
        const tw = (await jobCopy(await teamWeekCopy(lg.id, team.id, week), 0)) as Awaited<ReturnType<typeof lineup.getTeamWeek>>;
        const moves = planAutoSubs(tw.slots.map((s) => ({
          slotId: s.slotId, slot: s.slot,
          player: s.player ? { id: s.player.id, name: s.player.name, position: s.player.position, injury: s.player.injury ?? null, gameStatus: s.player.gameStatus, kickoff: s.player.kickoff ?? null, projected: Number(s.player.projected) || 0 } : null,
        })), Date.now());
        if (!moves.length) continue;
        for (const m of moves) {
          // Bench first, then the starting spot: a player is never in two spots, even if the second write fails.
          const a = await db.from("lineup_slots").update({ player_id: null }).eq("id", m.benchSlotId).eq("player_id", m.in.id).select("id");
          if (!a.data?.length) continue;
          const b = await db.from("lineup_slots").update({ player_id: m.in.id }).eq("id", m.starterSlotId).eq("player_id", m.out.id).select("id");
          if (!b.data?.length) { await db.from("lineup_slots").update({ player_id: m.in.id }).eq("id", m.benchSlotId); continue; }
          await db.from("lineup_slots").update({ player_id: m.out.id }).eq("id", m.benchSlotId);
          swaps++;
        }
        if (team.owner_user_id) {
          const { inLeague } = await import("./notify-burst");
          const msg = subMessage(moves);
          await n.notify([team.owner_user_id], "lineup_reminders", { ...msg, path: inLeague("/roster", lg.id) }).catch(() => null);
        }
      } catch { /* one team's problem never stops the rest */ }
    }
  }
  return { swaps };
}
