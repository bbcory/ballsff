/**
 * ESPN-style waivers, league-scoped.
 *
 * - Dropped players sit on waivers for the league's waiver period.
 * - While on waivers, teams place claims instead of adding instantly.
 * - Claims are settled by rolling priority (lowest number wins, winner moves
 *   to the back) or by FAAB bid, depending on league settings.
 * - Players nobody claims become instant-add free agents.
 */
import { getLeagueSettings } from "./engine.server";
import { addDropPlayer } from "./transactions.server";
import { isDailySport, type DailySport } from "./fantasy-sports";

type WaiverSport = "nfl" | DailySport;

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

/** When a player dropped right now would clear waivers. */
async function leagueSport(leagueId: string): Promise<WaiverSport> {
  const db = await admin();
  const { data } = await db.from("leagues").select("sport").eq("id", leagueId).maybeSingle();
  return isDailySport(data?.sport) ? data!.sport as DailySport : "nfl";
}

function nextClearAt(days: number, weekday: string, time: string) {
  const minimum = new Date(Date.now() + Math.max(0, days) * 86_400_000);
  const targetDay = { sun: 0, mon: 1, tue: 2, wed: 3, thu: 4, fri: 5, sat: 6 }[weekday] ?? minimum.getUTCDay();
  const [hours, minutes] = time.split(":").map(Number);
  const result = new Date(minimum);
  result.setUTCHours(Number.isFinite(hours) ? (hours ?? 3) : 3, Number.isFinite(minutes) ? (minutes ?? 0) : 0, 0, 0);
  const delta = (targetDay - result.getUTCDay() + 7) % 7;
  result.setUTCDate(result.getUTCDate() + delta);
  if (result.getTime() < minimum.getTime()) result.setUTCDate(result.getUTCDate() + 7);
  return result;
}

export async function waiverClearTime(leagueId: string) {
  const settings = await getLeagueSettings(leagueId);
  const days = Math.max(0, settings.waivers.waiver_days ?? 2);
  return {
    iso: nextClearAt(days, settings.waivers.lock_weekday, settings.waivers.lock_time).toISOString(),
    type: settings.waivers.type,
  };
}

/** Put a dropped player on waivers unless the league runs without waivers. */
export async function placeOnWaivers(leagueId: string, playerId: string) {
  const { iso, type } = await waiverClearTime(leagueId);
  if (type === "none") return;
  const db = await admin();
  const sport = await leagueSport(leagueId);
  await db
    .from("league_waiver_assets")
    .upsert({ league_id: leagueId, asset_sport: sport, player_key: playerId, waiver_until: iso }, { onConflict: "league_id,asset_sport,player_key" });
}

/** True while the player is still locked behind the waiver period. */
export async function isOnWaivers(leagueId: string, playerId: string) {
  const db = await admin();
  const sport = await leagueSport(leagueId);
  const { data } = await db
    .from("league_waiver_assets")
    .select("waiver_until")
    .eq("league_id", leagueId)
    .eq("asset_sport", sport)
    .eq("player_key", playerId)
    .maybeSingle();
  return Boolean(data && new Date(data.waiver_until).getTime() > Date.now());
}

async function myTeam(leagueId: string, userId: string) {
  const db = await admin();
  const { data } = await db
    .from("teams_v2")
    .select("id, name, waiver_priority, faab_balance")
    .eq("league_id", leagueId)
    .eq("owner_user_id", userId)
    .maybeSingle();
  if (!data) throw new Error("You do not have a team in this league.");
  return data;
}

export async function placeClaim(opts: {
  leagueId: string;
  userId: string;
  playerId: string;
  dropPlayerId?: string | null;
  bid?: number;
}) {
  const db = await admin();
  const team = await myTeam(opts.leagueId, opts.userId);
  const settings = await getLeagueSettings(opts.leagueId);
  const sport = await leagueSport(opts.leagueId);
  if (settings.waivers.type === "none") throw new Error("This league does not use waivers.");

  const bid = settings.waivers.type === "faab" ? Math.max(0, Math.round(opts.bid ?? 0)) : 0;
  if (settings.waivers.type === "faab" && bid > Number(team.faab_balance ?? 0)) {
    throw new Error("That bid is more than your remaining budget.");
  }

  const { data: existing } = await db
    .from("league_waiver_claims")
    .select("id")
    .eq("league_id", opts.leagueId)
    .eq("team_id", team.id)
    .eq("asset_sport", sport)
    .eq("player_key", opts.playerId)
    .eq("status", "pending")
    .maybeSingle();
  if (existing) throw new Error("You already have a claim in for that player.");

  const { error } = await db.from("league_waiver_claims").insert({
    league_id: opts.leagueId,
    team_id: team.id,
    asset_sport: sport,
    player_key: opts.playerId,
    drop_player_key: opts.dropPlayerId ?? null,
    bid,
    created_by: opts.userId,
  });
  if (error) throw new Error("Could not place that claim.");
  return { ok: true as const };
}

export async function cancelClaim(claimId: string, userId: string) {
  const db = await admin();
  const { data: claim } = await db
    .from("league_waiver_claims")
    .select("id, league_id, team_id, status")
    .eq("id", claimId)
    .maybeSingle();
  if (!claim || claim.status !== "pending") throw new Error("That claim is no longer pending.");
  const team = await myTeam(claim.league_id, userId);
  if (team.id !== claim.team_id) throw new Error("That is not your claim.");
  await db.from("league_waiver_claims").update({ status: "cancelled", processed_at: new Date().toISOString() }).eq("id", claimId);
  return { ok: true as const };
}

async function playerMeta(sport: WaiverSport, ids: string[]) {
  const db = await admin();
  if (!ids.length) return new Map<string, { name: string; position: string; team: string; headshot: string | null }>();
  if (isDailySport(sport)) {
    const { data } = await db.from("fantasy_players").select("id, full_name, positions, team_code, headshot_url").eq("sport", sport).in("id", ids);
    return new Map((data ?? []).map((p) => [p.id, { name: p.full_name, position: (p.positions ?? []).join("/"), team: p.team_code ?? "", headshot: p.headshot_url }]));
  }
  const { data } = await db.from("nfl_players").select("id, full_name, position, nfl_team, headshot_url").in("id", ids);
  return new Map((data ?? []).map((p) => [p.id, { name: p.full_name, position: p.position, team: p.nfl_team, headshot: p.headshot_url }]));
}

export async function listClaims(leagueId: string, userId: string) {
  const db = await admin();
  const sport = await leagueSport(leagueId);
  const team = await myTeam(leagueId, userId).catch(() => null);
  const [{ data: claims }, { data: waiverPlayers }] = await Promise.all([
    db
      .from("league_waiver_claims")
      .select("id, team_id, player_key, drop_player_key, bid, status, result_note, created_at, processed_at, teams_v2(name)")
      .eq("league_id", leagueId)
      .eq("asset_sport", sport)
      .or(`status.neq.pending,created_by.eq.${userId}`)
      .order("created_at", { ascending: false })
      .limit(60),
    db
      .from("league_waiver_assets")
      .select("player_key, waiver_until")
      .eq("league_id", leagueId)
      .eq("asset_sport", sport)
      .gt("waiver_until", new Date().toISOString())
      .order("waiver_until"),
  ]);
  const ids = [...new Set([...(claims ?? []).flatMap((c) => [c.player_key, c.drop_player_key].filter(Boolean)), ...(waiverPlayers ?? []).map((w) => w.player_key)])] as string[];
  const meta = await playerMeta(sport, ids);

  return {
    claims: (claims ?? []).map((c) => ({
      id: c.id,
      teamId: c.team_id,
      teamName: c.teams_v2?.name ?? "",
      playerId: c.player_key,
      playerName: meta.get(c.player_key)?.name ?? "",
      position: meta.get(c.player_key)?.position ?? "",
      nflTeam: meta.get(c.player_key)?.team ?? "",
      headshot: meta.get(c.player_key)?.headshot ?? null,
      dropPlayerId: c.drop_player_key,
      dropPlayerName: c.drop_player_key ? meta.get(c.drop_player_key)?.name ?? null : null,
      bid: Number(c.bid ?? 0),
      status: c.status,
      note: c.result_note,
      createdAt: c.created_at,
      processedAt: c.processed_at,
    })),
    onWaivers: (waiverPlayers ?? []).map((w) => ({
      playerId: w.player_key,
      clearsAt: w.waiver_until,
      name: meta.get(w.player_key)?.name ?? "",
      position: meta.get(w.player_key)?.position ?? "",
      nflTeam: meta.get(w.player_key)?.team ?? "",
      headshot: meta.get(w.player_key)?.headshot ?? null,
    })),
    myTeam: team ? { id: team.id, priority: team.waiver_priority, faab: Number(team.faab_balance ?? 0) } : null,
    type: (await getLeagueSettings(leagueId)).waivers.type,
  };
}

/**
 * Settle every claim whose player has cleared the waiver period.
 * Safe to run repeatedly; it only touches due players.
 */
export async function processWaivers(leagueId: string) {
  const db = await admin();
  const settings = await getLeagueSettings(leagueId);
  const sport = await leagueSport(leagueId);
  if (settings.waivers.type === "none") return { processed: 0, awarded: 0 };

  const nowIso = new Date().toISOString();
  const { data: due } = await db
    .from("league_waiver_assets")
    .select("player_key")
    .eq("league_id", leagueId)
    .eq("asset_sport", sport)
    .lte("waiver_until", nowIso);
  const duePlayers = (due ?? []).map((d) => d.player_key);

  const { data: pending } = await db
    .from("league_waiver_claims")
    .select("id, team_id, player_key, drop_player_key, bid, created_at, created_by")
    .eq("league_id", leagueId)
    .eq("asset_sport", sport)
    .eq("status", "pending")
    .order("created_at");

  const claimable = (pending ?? []).filter((c) => duePlayers.includes(c.player_key) || !duePlayers.length);
  const targets = duePlayers.length ? duePlayers : [...new Set(claimable.map((c) => c.player_key))];

  const { data: teams } = await db
    .from("teams_v2")
    .select("id, name, waiver_priority, faab_balance")
    .eq("league_id", leagueId);
  const teamById = new Map((teams ?? []).map((t) => [t.id, t]));

  let awarded = 0;
  // Collected so owners can be told how their claims went once everything settles.
  const outcomes: { teamId: string; playerId: string; won: boolean; bid?: number | null; dropPlayerId?: string | null }[] = [];
  for (const playerId of targets) {
    const claims = claimable.filter((c) => c.player_key === playerId);
    if (claims.length) {
      const sorted = [...claims].sort((a, b) => {
        if (settings.waivers.type === "faab" && Number(b.bid) !== Number(a.bid)) return Number(b.bid) - Number(a.bid);
        const pa = teamById.get(a.team_id)?.waiver_priority ?? 99;
        const pb = teamById.get(b.team_id)?.waiver_priority ?? 99;
        return pa - pb;
      });

      let winnerId: string | null = null;
      for (const claim of sorted) {
        if (winnerId) {
          await db
            .from("league_waiver_claims")
            .update({ status: "lost", result_note: "Another team had the better claim.", processed_at: nowIso })
            .eq("id", claim.id);
          outcomes.push({ teamId: claim.team_id, playerId: claim.player_key, won: false });
          continue;
        }
        try {
          if (isDailySport(sport)) {
            const { hoopsAddDrop } = await import("./hoops.server");
            await hoopsAddDrop(leagueId, claim.created_by, claim.team_id, claim.player_key, claim.drop_player_key, true);
          } else {
            await addDropPlayer({ leagueId, teamId: claim.team_id, userId: claim.created_by, addPlayerId: claim.player_key, dropPlayerId: claim.drop_player_key, viaWaiver: true });
          }
          winnerId = claim.team_id;
          awarded += 1;
          outcomes.push({ teamId: claim.team_id, playerId: claim.player_key, won: true, bid: settings.waivers.type === "faab" ? Number(claim.bid ?? 0) : null, dropPlayerId: claim.drop_player_key ?? null });
          await db
            .from("league_waiver_claims")
            .update({ status: "won", result_note: "Claim awarded.", processed_at: nowIso })
            .eq("id", claim.id);

          const winner = teamById.get(claim.team_id);
          if (settings.waivers.type === "faab") {
            await db
              .from("teams_v2")
              .update({ faab_balance: Math.max(0, Number(winner?.faab_balance ?? 0) - Number(claim.bid ?? 0)) })
              .eq("id", claim.team_id);
          } else {
            const maxPriority = (teams ?? []).length;
            const oldPriority = winner?.waiver_priority ?? maxPriority;
            for (const t of teams ?? []) {
              if (t.id === claim.team_id) continue;
              if ((t.waiver_priority ?? maxPriority) > oldPriority) {
                await db
                  .from("teams_v2")
                  .update({ waiver_priority: (t.waiver_priority ?? maxPriority) - 1 })
                  .eq("id", t.id);
              }
            }
            await db.from("teams_v2").update({ waiver_priority: maxPriority }).eq("id", claim.team_id);
          }
        } catch (err) {
          await db
            .from("league_waiver_claims")
            .update({
              status: "failed",
              result_note: err instanceof Error ? err.message : "Claim could not be processed.",
              processed_at: nowIso,
            })
            .eq("id", claim.id);
        }
      }
    }

    await db.from("league_waiver_assets").delete().eq("league_id", leagueId).eq("asset_sport", sport).eq("player_key", playerId);
  }

  await db.from("league_settings").update({ waivers_processed_at: nowIso }).eq("league_id", leagueId);

  if (outcomes.length) {
    try {
      const nameMeta = await playerMeta(sport, [...new Set([...outcomes.map((o) => o.playerId), ...outcomes.map((o) => o.dropPlayerId).filter((id): id is string => Boolean(id))])]);
      const { notifyWaiverResults } = await import("./notify.server");
      await notifyWaiverResults(
        outcomes.map((o) => ({
          teamId: o.teamId,
          playerName: nameMeta.get(o.playerId)?.name ?? "that player",
          won: o.won,
          bid: o.bid ?? null,
          droppedName: o.dropPlayerId ? nameMeta.get(o.dropPlayerId)?.name ?? null : null,
        })),
      );
    } catch {
      // Notifications are best-effort; waivers still processed.
    }
  }

  return { processed: targets.length, awarded };
}
