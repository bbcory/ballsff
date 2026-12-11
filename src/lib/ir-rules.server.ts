/**
 * The healthy-IR lock (ir-rules.ts): when the league turns it on, a football team with a player on
 * IR who no longer qualifies can't add players or place waiver claims until he's moved off IR or
 * dropped (a drop in the same move counts). Called from transactions.server assertCanAdd (every
 * add, including bundles and waiver claims as they run) and waivers.server placeClaim.
 * Commissioner moves skip it.
 */
export async function assertIrClear(leagueId: string, teamId: string, leaving: (string | null | undefined)[] = []): Promise<void> {
  const [{ getLeagueSettings }, lu, ir, { supabaseAdmin }] = await Promise.all([
    import("./engine.server"), import("./lineup.server"), import("./ir-rules"), import("@/integrations/supabase/client.server"),
  ]);
  const settings = await getLeagueSettings(leagueId).catch(() => null);
  if (!settings?.waivers.ir_healthy_lock) return;
  const { week } = await lu.leagueNow(leagueId);
  const db = supabaseAdmin as unknown as { from: (t: string) => any };
  const { data: lineups } = await db.from("lineups").select("id").eq("league_id", leagueId).eq("team_id", teamId).eq("week", week).limit(1);
  const lineupId = (lineups ?? [])[0]?.id as string | undefined;
  if (!lineupId) return;
  const { data: seats } = await db.from("lineup_slots").select("player_id").eq("lineup_id", lineupId).eq("slot_type", "IR").not("player_id", "is", null);
  const gone = new Set(leaving.filter(Boolean) as string[]);
  const ids = ((seats ?? []) as { player_id: string }[]).map((r) => r.player_id).filter((id) => !gone.has(id));
  if (!ids.length) return;
  const { data: players } = await db.from("nfl_players").select("id, full_name, injury_status").in("id", ids).limit(50);
  const healthy = ir.healthyOnIr(((players ?? []) as { id: string; full_name: string | null; injury_status: string | null }[]).map((p) => ({ id: p.id, name: p.full_name ?? "A player", status: p.injury_status })), settings.waivers.ir_rule);
  if (healthy.length) throw new Error(ir.healthyIrMessage(healthy.map((p) => p.name), settings.waivers.ir_rule));
}
