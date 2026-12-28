import type { RowGame } from "./player-game";
import { createServerFn } from "@tanstack/react-start";
import type { SupabaseClient } from "@supabase/supabase-js";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Database } from "@/integrations/supabase/types";
import type { LeagueSettings } from "./league-settings";
import { FANTASY_SPORTS, isFantasySport, isDailySport } from "./fantasy-sports";

async function engine() {
  return await import("./engine.server");
}

/** True only when the caller holds the site-admin role. */
async function assertSiteAdmin(supabase: SupabaseClient<Database>, userId: string) {
  const { data: isAdmin } = await supabase.rpc("has_role", { _user_id: userId, _role: "admin" });
  if (!isAdmin) throw new Error("Site admin access required.");
}

export const listMyLeagues = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const e = await engine();
    return { leagues: await e.listUserLeagues(context.userId) };
  });

export const createLeague = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { name: string; settings: LeagueSettings; teamName?: string; sport?: string; scoringFormat?: string }) => d)
  .handler(async ({ data, context }) => {
    const e = await engine();
    const sport = data.sport ?? "nfl";
    if (!isFantasySport(sport) || !FANTASY_SPORTS[sport].available) throw new Error("This fantasy sport is not available yet.");
    const scoringFormat = data.scoringFormat === "categories" || data.scoringFormat === "roto" ? data.scoringFormat : "points";
    return e.createLeague(context.userId, data.name, data.settings, { teamName: data.teamName ?? "", sport, scoringFormat });
  });

/** Commissioner: a private practice copy of this league for rehearsing the offseason (practice-league.server). */
export const makePracticeLeague = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string }) => ({ leagueId: String(d?.leagueId ?? "").slice(0, 40) }))
  .handler(async ({ data, context }) => {
    const role = await assertMember(data.leagueId, context.userId);
    if (role !== "commissioner") throw new Error("Only the commissioner can make a practice copy.");
    return (await import("./practice-league.server")).makePracticeLeague(data.leagueId, context.userId);
  });

/** Move a whole league in from Sleeper (sleeper-import.server): settings, teams, rosters, taxi, FAAB and traded picks. */
export const importSleeperLeague = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { sleeperLeagueId: string; sleeperUserId?: string | null }) => ({ sleeperLeagueId: String(d?.sleeperLeagueId ?? "").slice(0, 30), sleeperUserId: d?.sleeperUserId ? String(d.sleeperUserId).slice(0, 40) : null }))
  .handler(async ({ data, context }) => (await import("./sleeper-import.server")).importSleeperLeague(context.userId, data.sleeperLeagueId, data.sleeperUserId));

export const leagueSettings = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string }) => d)
  .handler(async ({ data, context }) => {
    await assertMember(data.leagueId, context.userId);
    const e = await engine();
    return { settings: await e.getLeagueSettings(data.leagueId) };
  });

export const saveLeagueSettings = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string; settings: LeagueSettings }) => d)
  .handler(async ({ data, context }) => {
    const role = await assertMember(data.leagueId, context.userId);
    if (role !== "commissioner" && role !== "co_commissioner") throw new Error("Commissioner only.");
    const e = await engine();
    return e.saveLeagueSettings(data.leagueId, data.settings);
  });

export const joinLeague = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { inviteCode: string }) => d)
  .handler(async ({ data, context }) => {
    const e = await engine();
    return e.joinLeagueByCode(context.userId, data.inviteCode);
  });

export const adminLeagues = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertSiteAdmin(context.supabase, context.userId);
    const e = await engine();
    return { leagues: await e.listAllLeaguesAdmin() };
  });

export const adminLeagueDetail = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string }) => d)
  .handler(async ({ data, context }) => {
    await assertSiteAdmin(context.supabase, context.userId);
    const e = await engine();
    return e.getAdminLeagueDetail(data.leagueId);
  });

export const adminUpdateLeague = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string; name?: string; status?: string; isTest?: boolean }) => d)
  .handler(async ({ data, context }) => {
    await assertSiteAdmin(context.supabase, context.userId);
    const e = await engine();
    return e.adminUpdateLeague(data.leagueId, {
      ...(data.name !== undefined ? { name: data.name } : {}),
      ...(data.status !== undefined ? { status: data.status } : {}),
      ...(data.isTest !== undefined ? { is_test_league: data.isTest } : {}),
    });
  });

export const leagueBundle = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string }) => d)
  .handler(async ({ data, context }) => {
    const e = await engine();
    return e.getLeagueBundle(data.leagueId, context.userId);
  });

async function assertMember(leagueId: string, userId: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin
    .from("league_members")
    .select("role")
    .eq("league_id", leagueId)
    .eq("user_id", userId)
    .eq("status", "active")
    .maybeSingle();
  if (!data) throw new Error("You are not in this league.");
  return data.role;
}

/**
 * Membership check for the fantasy READ screens (team week, matchup, board,
 * My Team): a yes is remembered for a minute per server, so a live screen that
 * re-checks every few seconds doesn't repeat it. Anything that writes or needs
 * the role keeps using assertMember.
 */
const memberMemo = new Map<string, number>();
async function assertMemberFast(leagueId: string, userId: string) {
  const key = `${leagueId}:${userId}`;
  if (Date.now() - (memberMemo.get(key) ?? 0) < 60_000) return;
  await assertMember(leagueId, userId);
  memberMemo.set(key, Date.now());
}

/** Nobody scrolls past this many players; search reaches the rest. */
const POOL_CAP = 800;

export const playerPool = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string; position?: string; search?: string; limit?: number }) => d)
  .handler(async ({ data, context }) => {
    await assertMember(data.leagueId, context.userId);
    if (isDailySport(await leagueSport(data.leagueId))) {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { FANTASY_SPORTS } = await import("./fantasy-sports");
      const { loadPool } = await import("./hoops.server");
      const sport = (await leagueSport(data.leagueId)) as "nba" | "nhl" | "mlb";
      const { data: ls } = await supabaseAdmin.from("league_settings").select("scoring_json").eq("league_id", data.leagueId).maybeSingle();
      const def = FANTASY_SPORTS[sport];
      const sj = ls?.scoring_json as Record<string, number> | null;
      const weights = sj && typeof sj === "object" && Object.keys(def.defaultPoints).some((k) => k in sj) ? sj : def.defaultPoints;
      const [players, { data: taken }, waiverUntil] = await Promise.all([
        loadPool(supabaseAdmin, weights, sport),
        supabaseAdmin.from("fantasy_rosters").select("player_id, team_id").eq("league_id", data.leagueId),
        (await wv()).waiverUntilMap(data.leagueId, sport).catch(() => new Map<string, string>()),
      ]);
      const ownerByPlayer = new Map((taken ?? []).map((row) => [row.player_id, row.team_id]));
      const position = data.position && data.position !== "ALL" ? data.position : null;
      const search = data.search?.trim().toLowerCase() ?? "";
      return {
        week: 1,
        season: new Date().getFullYear(),
        feedUpdatedAt: null,
        feedError: null,
        players: players.filter((player) => !position || player.positions.includes(position)).filter((player) => !search || player.name.toLowerCase().includes(search)).slice(0, Math.min(data.limit ?? 300, POOL_CAP)).map((player, index) => ({ id: player.id, name: player.name, position: player.positions.join("/"), nflTeam: player.team ?? "", injury: player.injury ?? "", headshot: player.headshot, projected: /^(out|o|ir|injured|sus|doubt|d$)/i.test((player.injury ?? "").trim()) ? 0 : player.proj, scored: null as number | null, played: false, game: null as RowGame | null, rank: player.rank ?? index + 1, order: index + 1, ownedByTeamId: ownerByPlayer.get(player.id) ?? null, waiverUntil: waiverUntil.get(player.id) ?? null, yearsExp: null as number | null })),
      };
    }
    const e = await engine();
    return e.getPlayerPool(data.leagueId, {
      ...(data.position !== undefined ? { position: data.position } : {}),
      ...(data.search !== undefined ? { search: data.search } : {}),
      limit: Math.min(data.limit ?? 500, POOL_CAP),
    });
  });

export const refreshPlayerFeed = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string }) => d)
  .handler(async ({ data, context }) => {
    const role = await assertMember(data.leagueId, context.userId);
    if (role !== "commissioner" && role !== "co_commissioner") throw new Error("Commissioner only.");
    const { syncNflPlayers, syncNflState } = await import("./sleeper.server");
    await syncNflState(0);
    return syncNflPlayers(true);
  });

export const draftState = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  // board: false for screens that only need the draft's status and picks (the board is heavy).
  .inputValidator((d: { leagueId: string; board?: boolean }) => ({ leagueId: String(d.leagueId).slice(0, 40), board: d.board !== false }))
  .handler(async ({ data, context }) => {
    await assertMember(data.leagueId, context.userId);
    const e = await engine();
    const [state, board] = await Promise.all([e.getDraftState(data.leagueId), data.board ? e.getAvailableBoard(data.leagueId, 300) : Promise.resolve([] as Awaited<ReturnType<typeof e.getAvailableBoard>>)]);
    return { ...state, board, now: new Date().toISOString() };
  });

export const draftRecap = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string }) => d)
  .handler(async ({ data, context }) => {
    await assertMember(data.leagueId, context.userId);
    const { buildDraftRecap } = await import("./draft-recap.server");
    return buildDraftRecap(data.leagueId, context.userId);
  });


export const myDraftQueue = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string }) => d)
  .handler(async ({ data, context }) => {
    await assertMember(data.leagueId, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    void supabaseAdmin;
    const team = await (await import("./team-access.server")).myTeamInLeague(data.leagueId, context.userId);
    if (!team) return { teamId: null as string | null, playerIds: [] as string[] };
    const e = await engine();
    return { teamId: team.id, playerIds: await e.getDraftQueue(data.leagueId, team.id) };
  });

export const saveDraftQueue = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string; playerIds: string[] }) => d)
  .handler(async ({ data, context }) => {
    await assertMember(data.leagueId, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    void supabaseAdmin;
    const team = await (await import("./team-access.server")).myTeamInLeague(data.leagueId, context.userId);
    if (!team) throw new Error("Claim a team before building a queue.");
    const e = await engine();
    await e.setDraftQueue(data.leagueId, team.id, data.playerIds);
    return { ok: true };
  });

export const startLeagueDraft = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string; rounds: number; secondsPerPick: number }) => ({
    leagueId: String(d.leagueId).slice(0, 40),
    rounds: Math.min(40, Math.max(1, Math.round(Number(d.rounds) || 15))),
    secondsPerPick: Math.min(86_400, Math.max(10, Math.round(Number(d.secondsPerPick) || 90))),
  }))
  .handler(async ({ data, context }) => {
    const role = await assertMember(data.leagueId, context.userId);
    if (role !== "commissioner" && role !== "co_commissioner") throw new Error("Commissioner only.");
    const e = await engine();
    await e.startDraft(data.leagueId, data.rounds, data.secondsPerPick);
    return { ok: true };
  });

/** Commissioner: cancel an unfinished startup/redraft draft (back to pre-draft). */
export const cancelLeagueDraft = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string }) => ({ leagueId: String(d.leagueId).slice(0, 40) }))
  .handler(async ({ data, context }) => {
    const role = await assertMember(data.leagueId, context.userId);
    if (role !== "commissioner" && role !== "co_commissioner") throw new Error("Commissioner only.");
    const { data: lg } = await context.supabase.from("leagues").select("sport").eq("id", data.leagueId).maybeSingle();
    if (isDailySport(lg?.sport)) throw new Error("Cancelling a basketball draft isn't available yet.");
    const e = await engine();
    return e.cancelDraft(data.leagueId);
  });

/** Commissioner: set, move or clear the draft time. Everyone is notified and reminded. */
export const setDraftTime = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string; at: string | null; autoStart?: boolean }) => ({
    leagueId: String(d.leagueId).slice(0, 40),
    at: d.at ? String(d.at).slice(0, 40) : null,
    autoStart: Boolean(d.autoStart),
  }))
  .handler(async ({ data, context }) => {
    const role = await assertMember(data.leagueId, context.userId);
    if (role !== "commissioner" && role !== "co_commissioner") throw new Error("Commissioner only.");
    const { cleanDraftTime } = await import("./draft-schedule");
    const at = cleanDraftTime(data.at);
    if (data.at && !at) throw new Error("Pick a time in the next year.");
    if (at && Date.parse(at) < Date.now() - 60_000) throw new Error("That time has already passed.");
    const e = await engine();
    const current = await e.getLeagueSettings(data.leagueId);
    const { settings } = await e.saveLeagueSettings(data.leagueId, { ...current, draft: { ...current.draft, scheduled_at: at, auto_start: data.autoStart && !!at } });
    return { at: settings.draft.scheduled_at, autoStart: Boolean(settings.draft.auto_start) };
  });

/** Commissioner: start an auction draft (NFL leagues). */
export const startAuctionDraftFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string; rounds: number; bidSeconds: number; budget: number }) => ({
    leagueId: String(d.leagueId).slice(0, 40),
    rounds: Math.min(30, Math.max(1, Math.round(Number(d.rounds) || 15))),
    bidSeconds: Number(d.bidSeconds) || 20,
    budget: Number(d.budget) || 200,
  }))
  .handler(async ({ data, context }) => {
    const role = await assertMember(data.leagueId, context.userId);
    if (role !== "commissioner" && role !== "co_commissioner") throw new Error("Commissioner only.");
    if ((await leagueSport(data.leagueId)) !== "nfl") throw new Error("Auction drafts are available for football leagues.");
    const { startAuctionDraft } = await import("./auction.server");
    await startAuctionDraft(data.leagueId, data.rounds, data.bidSeconds, data.budget);
    return { ok: true };
  });

/** Auction: put a player on the block (your turn) or raise the bid. */
export const auctionActionFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string; action: { kind: "nominate"; playerId: string; amount: number } | { kind: "bid"; amount: number } }) => ({
    leagueId: String(d.leagueId).slice(0, 40),
    action: d.action.kind === "nominate"
      ? { kind: "nominate" as const, playerId: String(d.action.playerId).slice(0, 40), amount: Math.round(Number(d.action.amount)) }
      : { kind: "bid" as const, amount: Math.round(Number(d.action.amount)) },
  }))
  .handler(async ({ data, context }) => {
    await assertMember(data.leagueId, context.userId);
    const { assertNotDemo } = await import("./demo-account.server");
    await assertNotDemo(context.userId, "bid");
    const team = await (await import("./team-access.server")).myTeamInLeague(data.leagueId, context.userId);
    if (!team) throw new Error("Claim a team to take part in the auction.");
    const a = await import("./auction.server");
    return data.action.kind === "nominate"
      ? a.nominate(data.leagueId, team.id, data.action.playerId, data.action.amount)
      : a.placeBid(data.leagueId, team.id, data.action.amount);
  });

/** Commissioner: set the snake order by listing team ids first to last. */
export const setDraftOrderFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string; teamIds: string[] }) => d)
  .handler(async ({ data, context }) => {
    const role = await assertMember(data.leagueId, context.userId);
    if (role !== "commissioner" && role !== "co_commissioner") throw new Error("Commissioner only.");
    const e = await engine();
    return e.writeDraftOrder(data.leagueId, data.teamIds);
  });

export const setDraftStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string; status: "live" | "paused" }) => d)
  .handler(async ({ data, context }) => {
    const role = await assertMember(data.leagueId, context.userId);
    if (role !== "commissioner" && role !== "co_commissioner") throw new Error("Commissioner only.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: draft } = await supabaseAdmin.from("drafts").select("id, kind, seconds_per_pick, current_overall_pick").eq("league_id", data.leagueId).maybeSingle();
    const { clockForRound, pickDeadline } = await import("./draft-rules");
    // Resuming restarts the clock at the current round's length (later rounds can be faster).
    let seconds = draft?.seconds_per_pick ?? 90;
    if (draft && data.status === "live" && draft.kind !== "rookie") {
      const [{ data: pick }, settings] = await Promise.all([
        supabaseAdmin.from("draft_picks_v2").select("round").eq("draft_id", draft.id).eq("overall_pick", draft.current_overall_pick ?? 1).maybeSingle(),
        (await import("./engine.server")).getLeagueSettings(data.leagueId).catch(() => null),
      ]);
      seconds = clockForRound(seconds, Number(pick?.round ?? 1), settings?.draft.late_clock);
    }
    await supabaseAdmin
      .from("drafts")
      .update({
        status: data.status,
        pick_expires_at:
          data.status === "live" ? new Date(pickDeadline(Date.now(), seconds)).toISOString() : null,
      })
      .eq("league_id", data.leagueId)
      // Only a running draft can be paused or resumed (never reopen a finished one).
      .in("status", ["live", "paused"]);
    if (data.status === "live") {
      const n = await import("./notify.server");
      await n.notifyDraftState({ leagueId: data.leagueId, state: "live" }).catch(() => null);
    }
    return { ok: true };
  });

export const makeDraftPick = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string; teamId: string; playerId: string }) => d)
  .handler(async ({ data, context }) => {
    const role = await assertMember(data.leagueId, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: team } = await supabaseAdmin.from("teams_v2").select("owner_user_id, league_id").eq("id", data.teamId).maybeSingle();
    if (!team || team.league_id !== data.leagueId) throw new Error("That team is not in this league.");
    void role;
    // Nobody drafts for another team, commissioners included (they can force an autopick).
    const manages = await (await import("./team-access.server")).managesTeam(data.teamId, context.userId, team.owner_user_id);
    if (!manages) throw new Error("You can only draft for your own team.");
    const e = await engine();
    await e.makePick({ leagueId: data.leagueId, teamId: data.teamId, playerId: data.playerId, byCommissioner: false });
    return { ok: true };
  });

/** Forces an instant autopick. Only the team's owner or a league commissioner may do this. */
export const autopickNow = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string; teamId: string }) => d)
  .handler(async ({ data, context }) => {
    const role = await assertMember(data.leagueId, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: team } = await supabaseAdmin.from("teams_v2").select("owner_user_id, league_id").eq("id", data.teamId).maybeSingle();
    if (!team || team.league_id !== data.leagueId) throw new Error("That team is not in this league.");
    const isCommish = role === "commissioner" || role === "co_commissioner";
    if (!isCommish && !(await (await import("./team-access.server")).managesTeam(data.teamId, context.userId, team.owner_user_id))) throw new Error("Only the team's managers or the commissioner can force an autopick.");
    const e = await engine();
    await e.autopickFor(data.leagueId, data.teamId);
    return { ok: true };
  });

export const tickDraftClock = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string }) => d)
  .handler(async ({ data, context }) => {
    await assertMember(data.leagueId, context.userId);
    const e = await engine();
    return e.sweepExpiredPick(data.leagueId);
  });

export const claimTeam = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string; teamId: string }) => d)
  .handler(async ({ data, context }) => {
    await assertMember(data.leagueId, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: team } = await supabaseAdmin.from("teams_v2").select("owner_user_id, league_id").eq("id", data.teamId).maybeSingle();
    if (!team || team.league_id !== data.leagueId) throw new Error("That team is not in this league.");
    if (team.owner_user_id === context.userId) return { ok: true };
    if (team.owner_user_id) throw new Error("That team is already claimed.");
    if ((await (await import("./team-access.server")).coManagedTeamIds(context.userId, data.leagueId)).length) {
      throw new Error("You co-manage a team in this league. Leave it before claiming your own.");
    }
    // Claim only if still open, so two people tapping at once can't both get it.
    const { data: claimed, error } = await supabaseAdmin
      .from("teams_v2")
      .update({ owner_user_id: context.userId })
      .eq("id", data.teamId)
      .eq("league_id", data.leagueId)
      .is("owner_user_id", null)
      .select("id");
    if (error) throw new Error(error.message);
    if (!claimed?.length) throw new Error("That team is already claimed.");
    return { ok: true };
  });

export const teamOwners = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string }) => d)
  .handler(async ({ data, context }) => {
    const role = await assertMember(data.leagueId, context.userId).catch(async () => {
      await assertSiteAdmin(context.supabase, context.userId);
      return "admin";
    });
    const e = await engine();
    return { ...(await e.listTeamOwners(data.leagueId)), role };
  });

export const assignTeamOwner = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string; teamId: string; userId: string | null }) => d)
  .handler(async ({ data, context }) => {
    const role = await assertMember(data.leagueId, context.userId).catch(() => null);
    if (role !== "commissioner" && role !== "co_commissioner") {
      await assertSiteAdmin(context.supabase, context.userId);
    }
    const e = await engine();
    return e.setTeamOwner(data.leagueId, data.teamId, data.userId);
  });

/** Leave a league: releases your team to open teams and removes your membership. */
export const leaveLeague = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string }) => d)
  .handler(async ({ data, context }) => {
    const role = await assertMember(data.leagueId, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    if (role !== "member") {
      const { count } = await supabaseAdmin
        .from("league_members")
        .select("id", { count: "exact", head: true })
        .eq("league_id", data.leagueId)
        .eq("status", "active")
        .neq("role", "member")
        .neq("user_id", context.userId);
      if (!count) {
        throw new Error("You're the only commissioner — hand the league to someone else before leaving.");
      }
    }
    await supabaseAdmin
      .from("teams_v2")
      .update({ owner_user_id: null })
      .eq("league_id", data.leagueId)
      .eq("owner_user_id", context.userId);
    await (supabaseAdmin as unknown as import("@supabase/supabase-js").SupabaseClient).from("team_managers").delete().eq("league_id", data.leagueId).eq("user_id", context.userId);
    await supabaseAdmin
      .from("league_members")
      .delete()
      .eq("league_id", data.leagueId)
      .eq("user_id", context.userId);
    return { ok: true };
  });

/** Commissioner: remove a manager from the league. Their team stays, just opens up. */
export const removeLeagueMember = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string; userId: string }) => d)
  .handler(async ({ data, context }) => {
    const role = await assertMember(data.leagueId, context.userId).catch(() => null);
    if (role !== "commissioner" && role !== "co_commissioner") {
      await assertSiteAdmin(context.supabase, context.userId);
    }
    if (data.userId === context.userId) throw new Error("Use Leave league to remove yourself.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: target } = await supabaseAdmin
      .from("league_members")
      .select("role")
      .eq("league_id", data.leagueId)
      .eq("user_id", data.userId)
      .maybeSingle();
    if (!target) throw new Error("That person isn't in this league.");
    if (target.role === "commissioner") throw new Error("The commissioner can't be removed.");
    await supabaseAdmin
      .from("teams_v2")
      .update({ owner_user_id: null })
      .eq("league_id", data.leagueId)
      .eq("owner_user_id", data.userId);
    await (supabaseAdmin as unknown as import("@supabase/supabase-js").SupabaseClient).from("team_managers").delete().eq("league_id", data.leagueId).eq("user_id", data.userId);
    await supabaseAdmin.from("league_members").delete().eq("league_id", data.leagueId).eq("user_id", data.userId);
    // Remember the removal so the same invite code can't bring them straight back.
    await (supabaseAdmin as unknown as import("@supabase/supabase-js").SupabaseClient)
      .from("league_removed_members")
      .upsert({ league_id: data.leagueId, user_id: data.userId, removed_by: context.userId, removed_at: new Date().toISOString() }, { onConflict: "league_id,user_id" });
    return { ok: true };
  });

async function assertCommish(leagueId: string, userId: string, supabase: Parameters<typeof assertSiteAdmin>[0]) {
  const role = await assertMember(leagueId, userId).catch(() => null);
  if (role !== "commissioner" && role !== "co_commissioner") await assertSiteAdmin(supabase, userId);
}

/** People the commissioner removed (they can't rejoin with the code until let back in). */
export const listRemovedMembers = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string }) => ({ leagueId: String(d.leagueId).slice(0, 40) }))
  .handler(async ({ data, context }) => {
    await assertCommish(data.leagueId, context.userId, context.supabase);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const db = supabaseAdmin as unknown as import("@supabase/supabase-js").SupabaseClient;
    const { data: rows, error } = await db.from("league_removed_members").select("user_id, removed_at").eq("league_id", data.leagueId).order("removed_at", { ascending: false });
    if (error || !rows?.length) return { removed: [] as { userId: string; name: string; removedAt: string }[] };
    const { data: profs } = await supabaseAdmin.from("profiles").select("user_id, display_name, username").in("user_id", rows.map((r) => r.user_id as string));
    const name = new Map((profs ?? []).map((p) => [p.user_id, p.display_name || p.username || "Member"]));
    return { removed: rows.map((r) => ({ userId: r.user_id as string, name: name.get(r.user_id as string) ?? "Member", removedAt: r.removed_at as string })) };
  });

/**
 * Commissioner: bring back someone they removed, straight onto a team (the one
 * picked, or the first open team). Only people this league removed, so a
 * commissioner can't pull strangers into a league.
 */
export const addBackRemovedMember = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string; userId: string; teamId?: string | null }) => ({ leagueId: String(d.leagueId).slice(0, 40), userId: String(d.userId).slice(0, 40), teamId: d.teamId ? String(d.teamId).slice(0, 40) : null }))
  .handler(async ({ data, context }) => {
    await assertCommish(data.leagueId, context.userId, context.supabase);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const db = supabaseAdmin as unknown as import("@supabase/supabase-js").SupabaseClient;
    const { data: was } = await db.from("league_removed_members").select("user_id").eq("league_id", data.leagueId).eq("user_id", data.userId).maybeSingle();
    if (!was) throw new Error("Only people removed from this league can be added back here. Share the invite code instead.");
    const e = await engine();
    return e.addMemberToTeam(data.leagueId, data.userId, data.teamId);
  });

/** Let a removed person rejoin with the invite code. */
export const allowRemovedMember = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string; userId: string }) => ({ leagueId: String(d.leagueId).slice(0, 40), userId: String(d.userId).slice(0, 40) }))
  .handler(async ({ data, context }) => {
    await assertCommish(data.leagueId, context.userId, context.supabase);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await (supabaseAdmin as unknown as import("@supabase/supabase-js").SupabaseClient).from("league_removed_members").delete().eq("league_id", data.leagueId).eq("user_id", data.userId);
    return { ok: true };
  });

/** New invite code: old links and codes stop working. */
export const resetInviteCode = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string }) => ({ leagueId: String(d.leagueId).slice(0, 40) }))
  .handler(async ({ data, context }) => {
    await assertCommish(data.leagueId, context.userId, context.supabase);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    for (let attempt = 0; attempt < 5; attempt++) {
      const bytes = crypto.getRandomValues(new Uint8Array(6));
      const code = Array.from(bytes, (b) => alphabet[b % alphabet.length]).join("");
      const { error } = await supabaseAdmin.from("leagues").update({ invite_code: code }).eq("id", data.leagueId);
      if (!error) return { inviteCode: code };
    }
    throw new Error("Couldn't make a new code. Try again.");
  });

/** Hand the league to another member: they become commissioner, you become a member. */
export const transferCommissioner = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string; userId: string }) => d)
  .handler(async ({ data, context }) => {
    const role = await assertMember(data.leagueId, context.userId);
    if (role !== "commissioner") throw new Error("Only the commissioner can hand over the league.");
    if (data.userId === context.userId) throw new Error("Pick someone else.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: target } = await supabaseAdmin
      .from("league_members")
      .select("id")
      .eq("league_id", data.leagueId)
      .eq("user_id", data.userId)
      .eq("status", "active")
      .maybeSingle();
    if (!target) throw new Error("That person is not in this league.");
    await supabaseAdmin.from("league_members").update({ role: "commissioner" }).eq("id", target.id);
    await supabaseAdmin
      .from("league_members")
      .update({ role: "member" })
      .eq("league_id", data.leagueId)
      .eq("user_id", context.userId);
    return { ok: true };
  });

/** Permanently delete a league and everything in it. Commissioner only. */
export const deleteLeague = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string; confirmName: string }) => d)
  .handler(async ({ data, context }) => {
    const role = await assertMember(data.leagueId, context.userId);
    if (role !== "commissioner") throw new Error("Only the commissioner can delete the league.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: league } = await supabaseAdmin
      .from("leagues")
      .select("id, name")
      .eq("id", data.leagueId)
      .maybeSingle();
    if (!league) throw new Error("That league no longer exists.");
    if ((data.confirmName ?? "").trim().toLowerCase() !== league.name.trim().toLowerCase()) {
      throw new Error("Type the league name exactly to delete it.");
    }
    await supabaseAdmin
      .from("user_preferences")
      .update({ last_active_league_id: null })
      .eq("last_active_league_id", data.leagueId);
    const { error } = await supabaseAdmin.from("leagues").delete().eq("id", data.leagueId);
    if (error) throw new Error("Couldn't delete the league. Try again.");
    return { ok: true };
  });

export const setActiveLeague = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string; sport?: string }) => d)
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await assertMember(data.leagueId, context.userId);
    const { data: league } = await supabaseAdmin.from("leagues").select("sport").eq("id", data.leagueId).maybeSingle();
    const sport = league?.sport ?? "nfl";
    await supabaseAdmin
      .from("user_preferences")
      .upsert({
        user_id: context.userId,
        last_active_league_id: data.leagueId,
        ...(sport === "nba" ? { last_active_nba_league_id: data.leagueId } : sport === "nfl" ? { last_active_nfl_league_id: data.leagueId } : {}),
        updated_at: new Date().toISOString(),
      }, { onConflict: "user_id" });
    return { ok: true };
  });

export const teamRoster = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string }) => d)
  .handler(async ({ data, context }) => {
    await assertMember(data.leagueId, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    if (isDailySport(await leagueSport(data.leagueId))) {
      const sport = (await leagueSport(data.leagueId)) as "nba" | "nhl" | "mlb";
      const { FANTASY_SPORTS } = await import("./fantasy-sports");
      const { loadPool } = await import("./hoops.server");
      const { data: ls } = await supabaseAdmin.from("league_settings").select("scoring_json").eq("league_id", data.leagueId).maybeSingle();
      const def = FANTASY_SPORTS[sport];
      const sj = ls?.scoring_json as Record<string, number> | null;
      const weights = sj && typeof sj === "object" && Object.keys(def.defaultPoints).some((k) => k in sj) ? sj : def.defaultPoints;
      const [{ data: rows }, pool] = await Promise.all([
        supabaseAdmin.from("fantasy_rosters").select("team_id, player_id, acquired_via").eq("league_id", data.leagueId),
        loadPool(supabaseAdmin, weights, sport),
      ]);
      const byId = new Map(pool.map((player) => [player.id, player]));
      return {
        rows: (rows ?? []).flatMap((row) => {
          const player = byId.get(row.player_id);
          return player ? [{
            teamId: row.team_id,
            playerId: player.id,
            name: player.name,
            position: player.positions.join("/") || "UTIL",
            nflTeam: player.team ?? "",
            injury: player.injury ?? "",
            headshot: player.headshot,
            rank: player.rank,
            proj: player.proj,
          }] : [];
        }),
      };
    }
    const { data: rows } = await supabaseAdmin
      .from("roster_spots")
      .select(
        "team_id, acquisition, nfl_players(id, full_name, position, nfl_team, injury_status, headshot_url, search_rank, ppr_rank, proj_ppr)",
      )
      .eq("league_id", data.leagueId);
    return {
      rows: (rows ?? []).map((r) => ({
        teamId: r.team_id,
        playerId: r.nfl_players?.id ?? "",
        name: r.nfl_players?.full_name ?? "",
        position: r.nfl_players?.position ?? "",
        nflTeam: r.nfl_players?.nfl_team ?? "",
        injury: r.nfl_players?.injury_status ?? "",
        headshot: r.nfl_players?.headshot_url ?? null,
        rank: r.nfl_players?.ppr_rank ?? r.nfl_players?.search_rank ?? 9999,
        proj: Number(r.nfl_players?.proj_ppr ?? 0),
      })),
    };
  });

/* ---------- Lineups, schedule and scoring (our engine, not ESPN) ---------- */

async function lineups() {
  return await import("./lineup.server");
}

async function leagueSport(leagueId: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin.from("leagues").select("sport").eq("id", leagueId).maybeSingle();
  return (data?.sport ?? "nfl") as "nfl" | "nba" | "nhl" | "mlb" | "ncaaf";
}

async function assertTeamOwner(leagueId: string, teamId: string, userId: string, role: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: team } = await supabaseAdmin
    .from("teams_v2")
    .select("owner_user_id, league_id")
    .eq("id", teamId)
    .maybeSingle();
  if (!team || team.league_id !== leagueId) throw new Error("That team is not in this league.");
  const isCommish = role === "commissioner" || role === "co_commissioner";
  if (!isCommish && !(await (await import("./team-access.server")).managesTeam(teamId, userId, team.owner_user_id))) throw new Error("That is not your team.");
}

export const leagueWeekInfo = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string }) => d)
  .handler(async ({ data, context }) => {
    await assertMember(data.leagueId, context.userId);
    if (isDailySport(await leagueSport(data.leagueId))) {
      const h = await import("./hoops.server");
      const info: WeekInfoOut = await h.getHoopsWeekInfo(data.leagueId);
      return info;
    }
    const l = await lineups();
    // `weeks` is the last week you can open, playoffs included; `regular` is the regular season's length.
    const [{ week, season }, weeks, regular] = await Promise.all([l.leagueNow(data.leagueId), l.leagueLastWeek(data.leagueId), l.leagueWeeks(data.leagueId)]);
    const out: WeekInfoOut = { week: Math.min(week, weeks), season, weeks, regular, ...(await playoffWeekMeta(data.leagueId)) };
    return out;
  });

export const teamWeek = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string; teamId: string; week: number }) => d)
  .handler(async ({ data, context }) => {
    // Shared ready-made copy (fantasy-copy.server.ts): football and daily sports alike.
    // (Dec 28, 2026: the membership check, the copy's own lookups and its read all go out together. See readAhead.)
    const member = assertMemberFast(data.leagueId, context.userId);
    member.catch(() => null);
    const [{ sharedCopy, readAhead }, { teamWeekCopy }] = await Promise.all([import("./fantasy-copy.server"), import("./fantasy-copy-builders.server")]);
    const ahead = readAhead("teamweek", data.leagueId, data.teamId, data.week);
    const [spec] = await Promise.all([teamWeekCopy(data.leagueId, data.teamId, data.week), member]);
    return sharedCopy(spec, ahead);
  });

/** "What you need to win": the remaining players' season games + league scoring, loaded when the strip opens. */
export const winNeedDetail = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string; week: number; playerIds: string[] }) => ({
    leagueId: String(d.leagueId),
    week: Math.max(1, Math.min(22, Math.floor(Number(d.week) || 1))),
    playerIds: (Array.isArray(d.playerIds) ? d.playerIds : []).map(String).slice(0, 12),
  }))
  .handler(async ({ data, context }) => {
    await assertMemberFast(data.leagueId, context.userId);
    return (await import("./win-need.server")).winNeedDetail(data.leagueId, data.week, data.playerIds);
  });

/** Projection moves: how each player's projection for the coming week moved since before this week's games. */
export const projectionMoves = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string; teamId?: string | null }) => ({
    leagueId: String(d.leagueId),
    teamId: d.teamId ? String(d.teamId) : null,
  }))
  .handler(async ({ data, context }) => {
    await assertMemberFast(data.leagueId, context.userId);
    return (await import("./projection-moves.server")).readProjectionMoves(data.leagueId, context.userId, data.teamId);
  });

/**
 * My Team in one round trip: resolves the caller's team and the current week
 * on the server, then loads that week — no client-side waterfall.
 */
export const myTeamOpen = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string }) => d)
  .handler(async ({ data, context }) => {
    // Dec 28, 2026: these used to run one after another (membership, then team and sport, then the week, then the
    // copy: five or six trips to the database at about half a second each). Now everything that doesn't depend on
    // another answer goes out together, and the copy is read while its own small lookups run.
    type Info = { week: number; season: number; weeks: number; regular?: number; first?: number; labels?: Record<number, string> };
    const member = assertMember(data.leagueId, context.userId);
    member.catch(() => null);
    const [{ sharedCopy, readAhead }, { teamWeekCopy, leagueSportCached }, access] = await Promise.all([import("./fantasy-copy.server"), import("./fantasy-copy-builders.server"), import("./team-access.server")]);
    const sportP = leagueSportCached(data.leagueId);
    // (Football's week, asked for before the sport is known: nearly every league is football, and for the others it is two small reads thrown away.)
    const footballP = (async (): Promise<Info> => {
      const l = await lineups();
      const [{ week, season }, weeks, regular, meta] = await Promise.all([l.leagueNow(data.leagueId), l.leagueLastWeek(data.leagueId), l.leagueWeeks(data.leagueId), playoffWeekMeta(data.leagueId)]);
      return { week: Math.min(week, weeks), season, weeks, regular, ...meta };
    })();
    footballP.catch(() => null);
    const [mine, sport] = await Promise.all([access.myTeamInLeague(data.leagueId, context.userId), sportP, member]);
    const info: Info = isDailySport(sport as never) ? ((await (await import("./hoops.server")).getHoopsWeekInfo(data.leagueId)) as Info) : await footballP;
    const teamId = (mine?.id as string | undefined) ?? null;
    if (!teamId) return { info, teamId: null, teamWeek: null };
    const ahead = readAhead("teamweek", data.leagueId, teamId, info.week);
    const teamWeek = await sharedCopy(await teamWeekCopy(data.leagueId, teamId, info.week), ahead);
    return { info, teamId, teamWeek };
  });

export const saveTeamLineup = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string; teamId: string; week: number; override?: boolean; assignments: { slotId: string; playerId: string | null }[] }) => d)
  .handler(async ({ data, context }) => {
    const [role, sport] = await Promise.all([assertMember(data.leagueId, context.userId), leagueSport(data.leagueId)]);
    const isCommish = role === "commissioner" || role === "co_commissioner";
    if (data.override && !isCommish) throw new Error("Commissioner only.");
    // Site admin with "Quiet lineup edits" on: an after-lock edit leaves no trace members can see.
    // Asked beside the team check, not after it: each is its own trip to the database.
    const quietWanted = async () => {
      if (!data.override || isDailySport(sport)) return false;
      const [{ data: isAdmin }, on] = await Promise.all([
        context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" }),
        import("./site-settings.functions").then((m) => m.quietLineupEditsOn()).catch(() => false),
      ]);
      return Boolean(isAdmin && on);
    };
    const [, quiet] = await Promise.all([assertTeamOwner(data.leagueId, data.teamId, context.userId, role), quietWanted()]);
    if (isDailySport(sport)) {
      const h = await import("./hoops.server");
      const current = await h.getHoopsTeamWeek(data.leagueId, data.teamId, data.week);
      const day = current.lineupId.split(":").at(-1) ?? "";
      if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) throw new Error("Could not determine the lineup day.");
      const slots = data.assignments.map((assignment) => {
        const currentSlot = current.slots.find((slot) => slot.slotId === assignment.slotId);
        return { slot: currentSlot?.slot ?? "BN", index: currentSlot?.index ?? 0, playerId: assignment.playerId };
      });
      return h.saveHoopsLineup(data.leagueId, context.userId, data.teamId, day, slots);
    }
    const l = await lineups();
    return l.saveLineup(data.leagueId, data.teamId, data.week, data.assignments, {
      override: Boolean(data.override),
      userId: context.userId,
      quiet,
    });
  });

export const weekScoreboard = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string; week: number }) => d)
  .handler(async ({ data, context }) => {
    // The whole-league board is the heaviest build in the app: one shared copy per
    // league and week (fantasy-copy.server.ts), shown at once while a newer one builds.
    const member = assertMemberFast(data.leagueId, context.userId);
    member.catch(() => null);
    const [{ sharedCopy, readAhead }, { boardCopy }] = await Promise.all([import("./fantasy-copy.server"), import("./fantasy-copy-builders.server")]);
    const ahead = readAhead("board", data.leagueId, null, data.week);
    const [spec] = await Promise.all([boardCopy(data.leagueId, data.week), member]);
    return sharedCopy(spec, ahead);
  });

/** Who a team plays this week — tiny, so the matchup screen can load both sides at once. */
export const matchupOpponent = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string; teamId: string; week: number }) => d)
  .handler(async ({ data, context }) => {
    await assertMember(data.leagueId, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: rows } = await supabaseAdmin.from("schedule_matchups").select("home_team_id, away_team_id")
      .eq("league_id", data.leagueId).eq("week", data.week)
      .or(`home_team_id.eq.${data.teamId},away_team_id.eq.${data.teamId}`).limit(1);
    const m = rows?.[0];
    if (!m) return { opponentId: null as string | null };
    return { opponentId: (m.home_team_id === data.teamId ? m.away_team_id : m.home_team_id) as string | null };
  });

/** Only your own game for the week — the fastest read on the home screen. */
export const myMatchup = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string; week?: number }) => d)
  .handler(async ({ data, context }) => {
    // (Dec 28, 2026: membership, sport, my team and the week go out together; the copy is read beside its own lookups.)
    const member = assertMemberFast(data.leagueId, context.userId);
    member.catch(() => null);
    const [{ sharedCopy, readAhead }, { matchupCopy, leagueSportCached }, access] = await Promise.all([import("./fantasy-copy.server"), import("./fantasy-copy-builders.server"), import("./team-access.server")]);
    // (Football's answers, asked for before the sport is known: nearly every league is football.)
    const footballTeam = access.myTeamInLeague<{ id: string }>(data.leagueId, context.userId, "id").then((t) => t?.id ?? null);
    const footballWeek = data.week !== undefined ? Promise.resolve(data.week) : lineups().then((l) => l.leagueNow(data.leagueId)).then((n) => n.week);
    footballTeam.catch(() => null);
    footballWeek.catch(() => null);
    const [sport] = await Promise.all([leagueSportCached(data.leagueId), member]);
    const daily = isDailySport(sport as never);
    const teamId = daily ? await (await import("./hoops.server")).hoopsMyTeamId(data.leagueId, context.userId) : await footballTeam;
    // Shared copy per team; someone with no team in the league gets a direct build.
    // Football keys "this week" by its number, so Tuesday's switchover never shows last week's copy.
    if (teamId) {
      const week = data.week ?? (daily ? null : await footballWeek);
      const ahead = readAhead("matchup", data.leagueId, teamId, week);
      return sharedCopy(await matchupCopy(data.leagueId, teamId, week), ahead);
    }
    const res = daily
      ? await (await import("./hoops.server")).getHoopsTeamMatchup(data.leagueId, null, data.week)
      : await (await lineups()).getTeamMatchup(data.leagueId, null, data.week);
    return { ...res, refreshing: false };
  });



export const matchupWinHistory = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string; week: number; homeTeamId: string }) => d)
  .handler(async ({ data, context }) => {
    await assertMember(data.leagueId, context.userId);
    const { getWinHistory } = await import("./win-history.server");
    return getWinHistory(data.leagueId, data.week, data.homeTeamId);
  });


export const leagueStandings = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string }) => d)
  .handler(async ({ data, context }) => {
    await assertMember(data.leagueId, context.userId);
    if (isDailySport(await leagueSport(data.leagueId))) {
      const h = await import("./hoops.server");
      return h.getHoopsStandings(data.leagueId);
    }
    const l = await lineups();
    return l.getStandings(data.leagueId);
  });

export const leagueSchedule = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string }) => d)
  .handler(async ({ data, context }) => {
    await assertMember(data.leagueId, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const sport = await leagueSport(data.leagueId);
    const [{ data: teams }, e] = await Promise.all([
      supabaseAdmin.from("teams_v2").select("id, name, abbr, owner_user_id").eq("league_id", data.leagueId).order("draft_slot"),
      engine(),
    ]);
    let games: { id: string; week: number; home_team_id: string; away_team_id: string; is_playoff: boolean }[];
    if (isDailySport(sport)) {
      const { data: hoopGames } = await supabaseAdmin.from("hoops_matchups").select("week, team_a, team_b").eq("league_id", data.leagueId).order("week");
      games = (hoopGames ?? []).filter((game) => Boolean(game.team_b)).map((game) => ({ id: `${data.leagueId}:${game.week}:${game.team_a}`, week: game.week, home_team_id: game.team_a, away_team_id: game.team_b ?? "", is_playoff: false }));
    } else {
      const { data: footballGames } = await supabaseAdmin.from("schedule_matchups").select("id, week, home_team_id, away_team_id, is_playoff").eq("league_id", data.leagueId).order("week");
      games = footballGames ?? [];
    }
    const settings = await e.getLeagueSettings(data.leagueId);
    let scores: { team_id: string; week: number; actual: number | null }[] = [];
    if (!isDailySport(sport)) {
      const { data: s } = await supabaseAdmin.from("team_week_scores").select("team_id, week, actual").eq("league_id", data.leagueId);
      scores = (s ?? []) as typeof scores;
    }
    return { games, teams: teams ?? [], rivalry: settings.schedule.rivalry, scores };
  });

export const saveRivalryMatchups = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string; week: number; pairs: { homeTeamId: string; awayTeamId: string }[] }) => d)
  .handler(async ({ data, context }) => {
    const role = await assertMember(data.leagueId, context.userId);
    if (role !== "commissioner" && role !== "co_commissioner") throw new Error("Commissioner only.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const [{ data: teams }, e] = await Promise.all([
      supabaseAdmin.from("teams_v2").select("id").eq("league_id", data.leagueId),
      engine(),
    ]);
    const settings = await e.getLeagueSettings(data.leagueId);
    if (!settings.schedule.rivalry.enabled || settings.schedule.rivalry.week !== data.week) throw new Error("Save the Rivalry Week setting first.");
    const { validateRivalryPairs } = await import("./rivalry-week");
    const validation = validateRivalryPairs((teams ?? []).map((team) => team.id), data.pairs);
    if (validation) throw new Error(validation);
    const info = isDailySport(await leagueSport(data.leagueId))
      ? await (await import("./hoops.server")).getHoopsWeekInfo(data.leagueId)
      : await (await lineups()).currentWeek();
    if (data.week <= info.week) throw new Error("Rivalry matchups lock when that scoring period starts.");
    const { data: count, error } = await context.supabase.rpc("set_rivalry_matchups", {
      _league_id: data.leagueId,
      _week: data.week,
      _pairs: data.pairs,
    });
    if (error) throw error;
    return { games: count ?? data.pairs.length };
  });

/** Commissioner edit of any week's pairings, from the current week onward. */
export const saveWeekMatchups = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string; week: number; pairs: { homeTeamId: string; awayTeamId: string }[] }) => d)
  .handler(async ({ data, context }) => {
    const role = await assertMember(data.leagueId, context.userId);
    if (role !== "commissioner" && role !== "co_commissioner") throw new Error("Commissioner only.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: teams } = await supabaseAdmin.from("teams_v2").select("id").eq("league_id", data.leagueId);
    const { validateRivalryPairs } = await import("./rivalry-week");
    const validation = validateRivalryPairs((teams ?? []).map((team) => team.id), data.pairs);
    if (validation) throw new Error(validation);
    const info = isDailySport(await leagueSport(data.leagueId))
      ? await (await import("./hoops.server")).getHoopsWeekInfo(data.leagueId)
      : await (await lineups()).currentWeek();
    if (data.week < info.week) throw new Error("Past weeks can't be changed.");
    const { data: count, error } = await context.supabase.rpc("set_rivalry_matchups", {
      _league_id: data.leagueId,
      _week: data.week,
      _pairs: data.pairs,
    });
    if (error) throw error;
    return { games: count ?? data.pairs.length };
  });

export const buildSchedule = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string }) => d)
  .handler(async ({ data, context }) => {
    const role = await assertMember(data.leagueId, context.userId);
    if (role !== "commissioner" && role !== "co_commissioner") throw new Error("Commissioner only.");
    const l = await lineups();
    return l.generateSchedule(data.leagueId);
  });

/** One-time port of the ESPN season into this league. Site admin only. */
export const importEspnSeasonNow = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string }) => d)
  .handler(async ({ data, context }) => {
    await assertSiteAdmin(context.supabase, context.userId);
    const { importEspnSeason, espnRecordCheck } = await import("./espn-import.server");
    const result = await importEspnSeason(data.leagueId);
    const check = await espnRecordCheck(data.leagueId).catch(() => []);
    return { ...result, espnRecords: check };
  });


/* ---------- Transactions: add, drop, trade ---------- */

async function tx() {
  return await import("./transactions.server");
}

async function myTeamIds(leagueId: string, userId: string) {
  return (await import("./team-access.server")).managedTeamIds(userId, leagueId);
}

/** The league's trade deadline for the countdown: light, no trade rows. Members only. */
export const leagueTradeDeadline = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string }) => ({ leagueId: String(d?.leagueId ?? "").slice(0, 40) }))
  .handler(async ({ data, context }) => {
    await assertMember(data.leagueId, context.userId);
    const w = await (await tx()).tradeWindow(data.leagueId);
    return { deadlineWeek: w.deadlineWeek, open: w.open, closesAt: w.closesAt, eliminatedOpen: w.eliminatedOpen, now: Date.now() };
  });

export const leagueTrades = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string }) => d)
  .handler(async ({ data, context }) => {
    await assertMember(data.leagueId, context.userId);
    const t = await tx();
    await t.expireStaleOffers(data.leagueId).catch(() => null);
    const settled = await t.settleDueTrades(data.leagueId).catch(() => null);
    if (settled?.settled) (await engine()).forgetPlayerPool(data.leagueId);
    const [trades, window, mine] = await Promise.all([
      t.listTrades(data.leagueId),
      t.tradeWindow(data.leagueId),
      import("./team-access.server").then((m) => m.managedTeamIds(context.userId, data.leagueId)),
    ]);
    // Offers between other teams: show that one was sent, never what's in it (removed here, not just hidden on screen).
    const { offerIsPrivate } = await import("./trade-groups");
    const list = trades.trades.map((tr) =>
      offerIsPrivate(tr.status, tr.parties.map((p) => p.teamId), mine)
        ? { ...tr, items: [], note: null, hidden: true }
        : tr,
    );
    return { ...trades, trades: list, window };
  });

export const voteLeagueTrade = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string; tradeId: string; vote: "veto" | "allow" }) => d)
  .handler(async ({ data, context }) => {
    await assertMember(data.leagueId, context.userId);
    return (await tx()).voteOnTrade({
      leagueId: data.leagueId,
      tradeId: data.tradeId,
      userId: context.userId,
      vote: data.vote,
    });
  });

/* ---------- Playoffs ---------- */

async function playoffs() {
  return await import("./playoffs.server");
}

const maintainedAt = new Map<string, number>();

export const leaguePlayoffs = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string }) => d)
  .handler(async ({ data, context }) => {
    await assertMember(data.leagueId, context.userId);
    if (isDailySport(await leagueSport(data.leagueId))) return (await import("./hoops.server")).getHoopsPlayoffs(data.leagueId);
    const p = await playoffs();
    // The weekly job keeps the bracket moving; a view only nudges it at most every 15 minutes per league.
    const last = maintainedAt.get(data.leagueId) ?? 0;
    if (Date.now() - last > 15 * 60_000) {
      maintainedAt.set(data.leagueId, Date.now());
      await p.maintainPlayoffs(data.leagueId).catch(() => null);
    }
    return p.getPlayoffs(data.leagueId);
  });

export const leagueProjectedBracket = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string }) => d)
  .handler(async ({ data, context }) => {
    await assertMember(data.leagueId, context.userId);
    if (isDailySport(await leagueSport(data.leagueId))) return (await import("./hoops.server")).getHoopsProjectedBracket(data.leagueId);
    return (await playoffs()).getProjectedBracket(data.leagueId);
  });

export const rebuildPlayoffBracket = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string; reseed?: boolean }) => d)
  .handler(async ({ data, context }) => {
    const role = await assertMember(data.leagueId, context.userId);
    if (role !== "commissioner" && role !== "co_commissioner") throw new Error("Commissioner only.");
    if (isDailySport(await leagueSport(data.leagueId))) return (await import("./hoops.server")).getHoopsPlayoffs(data.leagueId);
    const p = await playoffs();
    // Before the last regular-season week is final, "Update" only refreshes the projected bracket;
    // seeding waits for the final standings (playoff-timing.ts). "Reseed" says why it can't yet.
    try {
      await p.seedPlayoffs(data.leagueId, { force: data.reseed === true });
    } catch (e) {
      if (data.reseed === true) throw e;
    }
    return p.buildPlayoffBracket(data.leagueId);
  });


export const leagueTransactions = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string; limit?: number }) => d)
  .handler(async ({ data, context }) => {
    await assertMember(data.leagueId, context.userId);
    return (await tx()).listTransactions(data.leagueId, data.limit ?? 50);
  });

export const proposeLeagueTrade = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (d: {
      leagueId: string;
      fromTeamId: string;
      toTeamId: string;
      sendPlayerIds: string[];
      receivePlayerIds: string[];
      sendPickIds?: string[];
      receivePickIds?: string[];
      note?: string;
    }) => d,
  )
  .handler(async ({ data, context }) => {
    const role = await assertMember(data.leagueId, context.userId);
    await assertTeamOwner(data.leagueId, data.fromTeamId, context.userId, role);
    const result = await (await tx()).proposeTrade({
      leagueId: data.leagueId,
      userId: context.userId,
      from: { teamId: data.fromTeamId, playerIds: data.sendPlayerIds, pickIds: data.sendPickIds ?? [] },
      to: { teamId: data.toTeamId, playerIds: data.receivePlayerIds, pickIds: data.receivePickIds ?? [] },
      note: data.note ?? "",
    });
    const n = await import("./notify.server");
    await n
      .notifyTradeProposed({
        leagueId: data.leagueId,
        tradeId: (result as { tradeId?: string } | null)?.tradeId ?? null,
        fromTeamId: data.fromTeamId,
        toTeamId: data.toTeamId,
        proposerId: context.userId,
      })
      .catch(() => null);
    return result;
  });

/** Propose a 2–4 team trade where every piece has its own destination. */
export const proposeMultiTeamTrade = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (d: {
      leagueId: string;
      proposerTeamId: string;
      teamIds: string[];
      items: { kind: "player" | "pick"; id: string; from: string; to: string }[];
      note?: string;
    }) => d,
  )
  .handler(async ({ data, context }) => {
    const role = await assertMember(data.leagueId, context.userId);
    await assertTeamOwner(data.leagueId, data.proposerTeamId, context.userId, role);
    const result = await (await tx()).proposeMultiTrade({
      leagueId: data.leagueId,
      userId: context.userId,
      proposerTeamId: data.proposerTeamId,
      teamIds: data.teamIds.slice(0, 4),
      items: data.items.slice(0, 40),
      note: (data.note ?? "").slice(0, 500),
    });
    const n = await import("./notify.server");
    await n
      .notifyTradeProposed({ leagueId: data.leagueId, tradeId: result.tradeId, fromTeamId: data.proposerTeamId, proposerId: context.userId })
      .catch(() => null);
    return result;
  });

/** Trades waiting on my answer, across every league I'm in — for the inbox. */
export const myTradeActions = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: teams } = await supabaseAdmin.from("teams_v2").select("id, league_id, name").in("id", await (await import("./team-access.server")).managedTeamIds(context.userId));
    const teamIds = (teams ?? []).map((t) => t.id);
    if (!teamIds.length) return { items: [] };
    const { data: parties } = await supabaseAdmin
      .from("league_trade_parties")
      .select("trade_id, team_id, league_id")
      .in("team_id", teamIds)
      .eq("is_proposer", false)
      .is("accepted_at", null);
    const tradeIds = [...new Set((parties ?? []).map((p) => p.trade_id))];
    if (!tradeIds.length) return { items: [] };
    const [{ data: trades }, { data: allParties }, { data: leagues }] = await Promise.all([
      supabaseAdmin.from("league_trades").select("id, league_id, from_team_id, status, created_at").in("id", tradeIds).eq("status", "pending"),
      supabaseAdmin.from("league_trade_parties").select("trade_id, team_id").in("trade_id", tradeIds),
      supabaseAdmin.from("leagues").select("id, name").in("id", [...new Set((parties ?? []).map((p) => p.league_id))]),
    ]);
    const proposerIds = [...new Set((trades ?? []).map((t) => t.from_team_id))];
    const { data: proposers } = proposerIds.length
      ? await supabaseAdmin.from("teams_v2").select("id, name").in("id", proposerIds)
      : { data: [] };
    return {
      items: (trades ?? []).map((t) => ({
        tradeId: t.id,
        leagueId: t.league_id,
        leagueName: leagues?.find((l) => l.id === t.league_id)?.name ?? "League",
        fromName: proposers?.find((p) => p.id === t.from_team_id)?.name ?? "A team",
        teamCount: (allParties ?? []).filter((p) => p.trade_id === t.id).length,
        createdAt: t.created_at,
      })),
    };
  });

export const respondLeagueTrade = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string; tradeId: string; action: "accept" | "reject" | "cancel" | "approve" | "veto" }) => d)
  .handler(async ({ data, context }) => {
    const role = await assertMember(data.leagueId, context.userId);
    const result = await (await tx()).respondToTrade({
      leagueId: data.leagueId,
      tradeId: data.tradeId,
      userId: context.userId,
      action: data.action,
      isCommish: role === "commissioner" || role === "co_commissioner",
      myTeamIds: await myTeamIds(data.leagueId, context.userId),
    });
    // Players changed teams: the pickup board's "on team X" labels are stale now.
    if ((result as { status?: string }).status === "executed") (await engine()).forgetPlayerPool(data.leagueId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: trade } = await supabaseAdmin
      .from("league_trades")
      .select("from_team_id, to_team_id")
      .eq("id", data.tradeId)
      .maybeSingle();
    if (trade) {
      // Alerts go out after the reply so the button doesn't wait on them.
      const send = async () => (await import("./notify.server"))
        .notifyTradeResolved({
          leagueId: data.leagueId,
          tradeId: data.tradeId,
          fromTeamId: trade.from_team_id,
          toTeamId: trade.to_team_id,
          actorId: context.userId,
          action: data.action,
          status: (result as { status?: string }).status,
        })
        .catch(() => null);
      const { runInBackground } = await import("./background.server");
      if (!runInBackground(send)) await send();
    }
    return result;
  });

export const rosterAddDrop = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string; teamId: string; addPlayerId?: string | null; dropPlayerId?: string | null }) => d)
  .handler(async ({ data, context }) => {
    const role = await assertMember(data.leagueId, context.userId);
    await assertTeamOwner(data.leagueId, data.teamId, context.userId, role);
    const sportNow = await leagueSport(data.leagueId);
    if (isDailySport(sportNow)) {
      const h = await import("./hoops.server");
      if (data.addPlayerId) {
        const res = await h.hoopsAddDrop(data.leagueId, context.userId, data.teamId, data.addPlayerId, data.dropPlayerId ?? null);
        (await engine()).forgetPlayerPool(data.leagueId);
        const later = async () => {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const ids = [data.addPlayerId!, data.dropPlayerId].filter(Boolean) as string[];
          const [{ data: team }, { data: ps }] = await Promise.all([
            supabaseAdmin.from("teams_v2").select("name").eq("id", data.teamId).maybeSingle(),
            supabaseAdmin.from("fantasy_players").select("id, full_name").in("id", ids),
          ]);
          const nm = new Map((ps ?? []).map((p) => [p.id, p.full_name]));
          await Promise.all([
            (await import("./notify.server")).notifyLeaguePickup({ leagueId: data.leagueId, actorId: context.userId, teamName: team?.name ?? "A team", added: nm.get(data.addPlayerId!) ?? null, dropped: data.dropPlayerId ? nm.get(data.dropPlayerId) ?? null : null }).catch(() => null),
            data.dropPlayerId ? alertWatchers(data.leagueId, data.dropPlayerId, context.userId, sportNow).catch(() => null) : null,
          ]);
        };
        const { runInBackground } = await import("./background.server");
        if (!runInBackground(later)) await later();
        return res;
      }
      if (data.dropPlayerId) {
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        await supabaseAdmin.from("fantasy_rosters").delete().eq("league_id", data.leagueId).eq("team_id", data.teamId).eq("player_id", data.dropPlayerId);
        await supabaseAdmin.from("daily_lineups").delete().eq("league_id", data.leagueId).eq("team_id", data.teamId).eq("player_id", data.dropPlayerId);
        // Workers stop un-awaited work once the response is sent.
        await alertWatchers(data.leagueId, data.dropPlayerId, context.userId, sportNow).catch(() => null);
        (await engine()).forgetPlayerPool(data.leagueId);
      }
      return { ok: true };
    }
    const isCommish = role === "commissioner" || role === "co_commissioner";
    const owned = await myTeamIds(data.leagueId, context.userId);
    const result = await (await tx()).addDropPlayer({
      leagueId: data.leagueId,
      teamId: data.teamId,
      userId: context.userId,
      addPlayerId: data.addPlayerId ?? null,
      dropPlayerId: data.dropPlayerId ?? null,
      byCommish: isCommish && !owned.includes(data.teamId),
    });
    (await engine()).forgetPlayerPool(data.leagueId);
    // Watcher alerts go out after the response so the add returns right away.
    const later = async () => {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { data: team } = await supabaseAdmin.from("teams_v2").select("name").eq("id", data.teamId).maybeSingle();
      const n = await import("./notify.server");
      await Promise.all([
        n.notifyRosterMove({ leagueId: data.leagueId, actorId: context.userId, teamName: team?.name ?? "A team", addedPlayerId: data.addPlayerId ?? null, droppedPlayerId: data.dropPlayerId ?? null }).catch(() => null),
        data.dropPlayerId ? alertWatchers(data.leagueId, data.dropPlayerId, context.userId, "nfl").catch(() => null) : null,
      ]);
    };
    const { runInBackground } = await import("./background.server");
    if (!runInBackground(later)) await later();
    return result;
  });

const idList = (v: unknown) => (Array.isArray(v) ? [...new Set(v.map(String).filter(Boolean))].slice(0, 10) : []);

/** Roster with spots (start/bench/IR/taxi), the league's IR/taxi rules and the player being added — for the Make room sheet (football). */
export const getRosterMoveOptions = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string; teamId: string; addPlayerId?: string | null }) => ({ leagueId: String(d.leagueId), teamId: String(d.teamId), addPlayerId: d.addPlayerId ? String(d.addPlayerId) : null }))
  .handler(async ({ data, context }) => {
    const role = await assertMember(data.leagueId, context.userId);
    await assertTeamOwner(data.leagueId, data.teamId, context.userId, role);
    return (await import("./roster-bundle.server")).rosterMoveOptions(data.leagueId, data.teamId, data.addPlayerId);
  });

/** Bundled roster moves in one go: add (to roster or taxi), drops, IR moves, taxi stashes (football, your own team). */
export const runRosterMoves = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string; teamId: string; addPlayerId?: string | null; addTo?: "roster" | "taxi"; drop?: string[]; toIr?: string[]; toTaxi?: string[] }) => ({
    leagueId: String(d.leagueId),
    teamId: String(d.teamId),
    addPlayerId: d.addPlayerId ? String(d.addPlayerId) : null,
    addTo: d.addTo === "taxi" ? ("taxi" as const) : ("roster" as const),
    drop: idList(d.drop),
    toIr: idList(d.toIr),
    toTaxi: idList(d.toTaxi),
  }))
  .handler(async ({ data, context }) => {
    const role = await assertMember(data.leagueId, context.userId);
    await assertTeamOwner(data.leagueId, data.teamId, context.userId, role);
    const owned = await myTeamIds(data.leagueId, context.userId);
    if (!owned.includes(data.teamId)) throw new Error("Bundled moves are for your own team.");
    const result = await (await import("./roster-bundle.server")).runRosterBundle({ ...data, userId: context.userId });
    (await engine()).forgetPlayerPool(data.leagueId);
    if (data.drop.length) {
      const later = async () => { await Promise.all(data.drop.map((id) => alertWatchers(data.leagueId, id, context.userId, "nfl").catch(() => null))); };
      const { runInBackground } = await import("./background.server");
      if (!runInBackground(later)) await later();
    }
    return result;
  });

/** Roster + limit for the "drop someone to add him" sheet. */
export const getDropChoices = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string; teamId: string }) => d)
  .handler(async ({ data, context }) => {
    const role = await assertMember(data.leagueId, context.userId);
    await assertTeamOwner(data.leagueId, data.teamId, context.userId, role);
    return (await tx()).dropChoices(data.leagueId, data.teamId);
  });

/** Tell anyone watching a just-dropped player (by id) that he's available. */
async function alertWatchers(leagueId: string, playerId: string, actorId: string, sport: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const [{ data: player }, { data: waiver }] = await Promise.all([
    sport === "nfl"
      ? supabaseAdmin.from("nfl_players").select("full_name").eq("id", playerId).maybeSingle()
      : supabaseAdmin.from("fantasy_players").select("full_name").eq("sport", sport).eq("id", playerId).maybeSingle(),
    supabaseAdmin.from("league_waiver_assets").select("waiver_until").eq("league_id", leagueId).eq("asset_sport", sport).eq("player_key", playerId).maybeSingle(),
  ]);
  const until = (waiver?.waiver_until as string | undefined) ?? null;
  const n = await import("./notify.server");
  await n.notifyWatchedDrop({
    leagueId,
    playerId,
    playerName: (player?.full_name as string | undefined) ?? "A player you're watching",
    actorId,
    waiverUntil: until && new Date(until).getTime() > Date.now() ? until : null,
  });
}

/** Commissioner records a trade between two teams and applies it right away. */
export const commishExecuteLeagueTrade = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (d: {
      leagueId: string;
      fromTeamId: string;
      toTeamId: string;
      sendPlayerIds: string[];
      receivePlayerIds: string[];
      sendPickIds?: string[];
      receivePickIds?: string[];
      note?: string;
    }) => d,
  )
  .handler(async ({ data, context }) => {
    const role = await assertMember(data.leagueId, context.userId).catch(() => "");
    const isCommish = role === "commissioner" || role === "co_commissioner";
    if (!isCommish) await assertSiteAdmin(context.supabase, context.userId);
    const result = await (await tx()).commishExecuteTrade({
      leagueId: data.leagueId,
      userId: context.userId,
      from: { teamId: data.fromTeamId, playerIds: data.sendPlayerIds, pickIds: data.sendPickIds ?? [] },
      to: { teamId: data.toTeamId, playerIds: data.receivePlayerIds, pickIds: data.receivePickIds ?? [] },
      note: data.note ?? "Commissioner-processed trade",
    });
    const n = await import("./notify.server");
    await n
      .notifyTradeResolved({
        leagueId: data.leagueId,
        fromTeamId: data.fromTeamId,
        toTeamId: data.toTeamId,
        tradeId: result.tradeId,
        actorId: context.userId,
        action: "approve",
        status: "executed",
      })
      .catch(() => null);
    return result;
  });

/** Commissioner (or site admin) hands a player to any team in the league. */
export const commishMovePlayer = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string; playerId: string; toTeamId: string }) => d)
  .handler(async ({ data, context }) => {
    const role = await assertMember(data.leagueId, context.userId).catch(() => "");
    const isCommish = role === "commissioner" || role === "co_commissioner";
    if (!isCommish) await assertSiteAdmin(context.supabase, context.userId);
    return (await tx()).forceMovePlayer({
      leagueId: data.leagueId,
      playerId: data.playerId,
      toTeamId: data.toTeamId,
      userId: context.userId,
    });
  });

/** Commissioner (or site admin) undoes a free-agent add / drop as if it never happened. Football. */
export const commishUndoMove = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string; transactionId: string }) => ({ leagueId: String(d.leagueId).slice(0, 40), transactionId: String(d.transactionId).slice(0, 40) }))
  .handler(async ({ data, context }) => {
    const role = await assertMember(data.leagueId, context.userId).catch(() => "");
    if (role !== "commissioner" && role !== "co_commissioner") await assertSiteAdmin(context.supabase, context.userId);
    return (await tx()).undoAddDrop({ leagueId: data.leagueId, transactionId: data.transactionId, userId: context.userId });
  });

/* ---------- Player detail popup + waivers ---------- */

export const playerDetail = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string; playerId: string }) => d)
  .handler(async ({ data, context }) => {
    // Basketball, hockey, baseball and college players live in fantasy_players.
    const [, sport] = await Promise.all([assertMember(data.leagueId, context.userId), leagueSport(data.leagueId)]);
    if (isDailySport(sport)) {
      const { getDailyPlayerDetail } = await import("./player-detail-daily.server");
      return getDailyPlayerDetail(data.leagueId, data.playerId, context.userId, sport);
    }
    const { getPlayerDetail } = await import("./player-detail.server");
    return getPlayerDetail(data.leagueId, data.playerId, context.userId);
  });

async function wv() {
  return await import("./waivers.server");
}

export const leagueWaivers = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string }) => d)
  .handler(async ({ data, context }) => {
    await assertMember(data.leagueId, context.userId);
    return (await wv()).listClaims(data.leagueId, context.userId);
  });

export const placeWaiverClaim = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string; playerId: string; dropPlayerId?: string | null; bid?: number; moves?: { addTo?: "roster" | "taxi"; drop?: string[]; toIr?: string[]; toTaxi?: string[] } | null }) => d)
  .handler(async ({ data, context }) => {
    await assertMember(data.leagueId, context.userId);
    return (await wv()).placeClaim({
      leagueId: data.leagueId,
      userId: context.userId,
      playerId: data.playerId,
      dropPlayerId: data.dropPlayerId ?? null,
      bid: data.bid ?? 0,
      moves: data.moves ?? null,
    });
  });

export const cancelWaiverClaim = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { claimId: string }) => d)
  .handler(async ({ data, context }) => (await wv()).cancelClaim(data.claimId, context.userId));

/** Save the order a manager wants their pending claims processed in (first = wanted most). */
export const reorderWaiverClaims = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string; claimIds: string[] }) => ({
    leagueId: String(d.leagueId),
    claimIds: (Array.isArray(d.claimIds) ? d.claimIds : []).map(String).slice(0, 100),
  }))
  .handler(async ({ data, context }) => {
    await assertMember(data.leagueId, context.userId);
    return (await wv()).reorderClaims(data.leagueId, context.userId, data.claimIds);
  });

/** Commissioner or site admin settles every claim that has cleared waivers. */
export const processWaiversNow = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string }) => d)
  .handler(async ({ data, context }) => {
    const role = await assertMember(data.leagueId, context.userId).catch(() => "");
    const isCommish = role === "commissioner" || role === "co_commissioner";
    if (!isCommish) await assertSiteAdmin(context.supabase, context.userId);
    return (await wv()).processWaivers(data.leagueId, { force: true });
  });

/* ---------- Watchlist + trade block ---------- */

async function watch() {
  return await import("./watchlist.server");
}

export const leagueWatchlist = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string }) => d)
  .handler(async ({ data, context }) => {
    await assertMember(data.leagueId, context.userId);
    const w = await watch();
    const [watchlist, tradeBlock] = await Promise.all([
      w.listWatchlist(data.leagueId, context.userId),
      w.listTradeBlock(data.leagueId),
    ]);
    return { watchlist, tradeBlock };
  });

export const toggleWatchPlayer = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string; playerId: string; note?: string | null }) => d)
  .handler(async ({ data, context }) => {
    await assertMember(data.leagueId, context.userId);
    return (await watch()).toggleWatch({
      leagueId: data.leagueId,
      userId: context.userId,
      playerId: data.playerId,
      note: data.note ?? null,
    });
  });

export const setPlayerTradeBlock = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string; playerId: string; onBlock: boolean }) => d)
  .handler(async ({ data, context }) => {
    const role = await assertMember(data.leagueId, context.userId);
    return (await watch()).setTradeBlock({
      leagueId: data.leagueId,
      playerId: data.playerId,
      userId: context.userId,
      isCommish: role === "commissioner" || role === "co_commissioner",
      onBlock: data.onBlock,
    });
  });

/** The one league new sign-ups may join without an invite code (early-access only). */
const FEATURED_FALLBACK_LEAGUE_ID = "f1d20746-4f05-4f58-b75b-8d45d309b832";

async function featuredLeagueId() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin
    .from("site_settings")
    .select("value")
    .eq("key", "featured_league_id")
    .maybeSingle();
  const value = (data?.value ?? {}) as { leagueId?: string | null; enabled?: boolean };
  if (value.enabled === false) return null;
  return value.leagueId ?? FEATURED_FALLBACK_LEAGUE_ID;
}

/** Details for the open league offered to brand-new users. */
export const featuredLeague = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const leagueId = await featuredLeagueId();
    if (!leagueId) return { league: null };
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: league } = await supabaseAdmin
      .from("leagues")
      .select("id, name, season_year, status")
      .eq("id", leagueId)
      .maybeSingle();
    if (!league) return { league: null };
    const [{ data: membership }, { data: teams }] = await Promise.all([
      supabaseAdmin
        .from("league_members")
        .select("id")
        .eq("league_id", leagueId)
        .eq("user_id", context.userId)
        .eq("status", "active")
        .maybeSingle(),
      supabaseAdmin.from("teams_v2").select("owner_user_id").eq("league_id", leagueId),
    ]);
    return {
      league: {
        id: league.id,
        name: league.name,
        season: league.season_year,
        status: league.status,
        isMember: Boolean(membership),
        openTeams: (teams ?? []).filter((t) => !t.owner_user_id).length,
      },
    };
  });

/** Join the featured league without needing its invite code. */
export const joinFeaturedLeague = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const leagueId = await featuredLeagueId();
    if (!leagueId) throw new Error("That league isn't open to join right now.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: league } = await supabaseAdmin
      .from("leagues")
      .select("invite_code")
      .eq("id", leagueId)
      .maybeSingle();
    if (!league?.invite_code) throw new Error("That league isn't open to join right now.");
    const e = await engine();
    return e.joinLeagueByCode(context.userId, league.invite_code);
  });

/** The matchup the commissioner spotlights as game of the week. */
export const getGameOfWeek = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string; week: number }) => d)
  .handler(async ({ data, context }) => {
    await assertMember(data.leagueId, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row } = await supabaseAdmin
      .from("game_of_week")
      .select("home_team_id, updated_at")
      .eq("league_id", data.leagueId)
      .eq("week", data.week)
      .maybeSingle();
    return { homeTeamId: row?.home_team_id ?? null, updatedAt: row?.updated_at ?? null };
  });

/** Commissioners pick (or clear) the spotlighted matchup for a week. */
export const setGameOfWeek = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string; week: number; homeTeamId: string | null }) => d)
  .handler(async ({ data, context }) => {
    const role = await assertMember(data.leagueId, context.userId);
    if (role !== "commissioner" && role !== "co_commissioner") throw new Error("Commissioner only.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    if (!data.homeTeamId) {
      await supabaseAdmin.from("game_of_week").delete().eq("league_id", data.leagueId).eq("week", data.week);
      return { homeTeamId: null };
    }
    await supabaseAdmin.from("game_of_week").upsert(
      {
        league_id: data.leagueId,
        week: data.week,
        home_team_id: data.homeTeamId,
        set_by: context.userId,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "league_id,week" },
    );
    const { data: matchup } = await supabaseAdmin
      .from("schedule_matchups")
      .select("away_team_id")
      .eq("league_id", data.leagueId)
      .eq("week", data.week)
      .eq("home_team_id", data.homeTeamId)
      .maybeSingle();
    let awayTeamName: string | null = null;
    if (matchup?.away_team_id) {
      const { data: away } = await supabaseAdmin
        .from("teams_v2")
        .select("name")
        .eq("id", matchup.away_team_id as string)
        .maybeSingle();
      awayTeamName = (away?.name as string) ?? null;
    }
    const n = await import("./notify.server");
    await n
      .notifyGameOfWeek({
        leagueId: data.leagueId,
        week: data.week,
        homeTeamId: data.homeTeamId,
        awayTeamName,
        actorId: context.userId,
      })
      .catch(() => null);
    return { homeTeamId: data.homeTeamId };
  });

/** Site admin: fresh test league, already drafted. */
export const adminQuickTestLeague = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { sport: string; format: string; scoringFormat?: string; teams?: number }) => ({
    sport: isDailySport(d.sport) ? d.sport : ("nfl" as const),
    format: d.format === "dynasty" ? ("dynasty" as const) : ("redraft" as const),
    scoringFormat: d.scoringFormat === "categories" ? ("categories" as const) : ("points" as const),
    teams: Math.min(14, Math.max(4, Math.round((Number(d.teams) || 10) / 2) * 2)),
  }))
  .handler(async ({ data, context }) => {
    await assertSiteAdmin(context.supabase, context.userId);
    const e = await engine();
    return e.createQuickTestLeague(context.userId, data);
  });

/** Site admin: finish whatever draft is running in this league instantly. */
export const adminFinishDraft = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string }) => ({ leagueId: String(d.leagueId).slice(0, 40) }))
  .handler(async ({ data, context }) => {
    await assertSiteAdmin(context.supabase, context.userId);
    const { data: lg } = await context.supabase.from("leagues").select("sport").eq("id", data.leagueId).maybeSingle();
    if (isDailySport(lg?.sport)) {
      const h = await import("./hoops.server");
      return h.simulateRestOfHoopsDraft(data.leagueId);
    }
    const e = await engine();
    return e.simulateRestOfDraft(data.leagueId);
  });

export const leaguePlayoffOdds = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string }) => d)
  .handler(async ({ data, context }) => {
    await assertMember(data.leagueId, context.userId);
    return (await import("./playoff-odds.server")).getPlayoffOdds(data.leagueId);
  });

/** Playoff Leagues play weeks 19–22: the first week and a name for each, for week pickers. */
/** Week picker info; Playoff Leagues add `first` and round `labels` (week-label.ts). */
type WeekInfoOut = { week: number; season: number; weeks: number; regular?: number; first?: number; labels?: Record<number, string> };

async function playoffWeekMeta(leagueId: string): Promise<{ first?: number; labels?: Record<number, string> }> {
  const l = await lineups();
  if ((await l.leagueFormatOf(leagueId)) !== "playoff") return {};
  const { PLAYOFF_WEEK_NAME } = await import("./playoff-league");
  return { first: 19, labels: { ...PLAYOFF_WEEK_NAME } };
}

/** Commissioner or site admin: every lineup change in the league (who moved whom, and how). Football. */
export const getLineupLog = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string; week?: number | undefined; teamId?: string | undefined }) => ({
    leagueId: String(d?.leagueId ?? "").slice(0, 40),
    week: Number(d?.week) >= 1 && Number(d?.week) <= 30 ? Math.round(Number(d.week)) : undefined,
    teamId: d?.teamId ? String(d.teamId).slice(0, 40) : undefined,
  }))
  .handler(async ({ data, context }) => {
    await assertCommish(data.leagueId, context.userId, context.supabase);
    return (await import("./lineup-log.server")).lineupLog(data.leagueId, { week: data.week, teamId: data.teamId });
  });

/** Commissioner: every team's lineup this week (who set it, projected vs best, problems). Football. */
export const getCommishLineups = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string }) => d)
  .handler(async ({ data, context }) => {
    await assertCommish(data.leagueId, context.userId, context.supabase);
    if (isDailySport(await leagueSport(data.leagueId))) return { week: 0, tracked: false, rows: [], unsupported: true as const };
    return { ...(await (await import("./lineup-commish.server")).lineupBoard(data.leagueId)), unsupported: false as const };
  });

/** Commissioner: weeks teams started players who didn't play, left spots empty or had nobody at a position. Football. */
export const getLineupWatch = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string }) => d)
  .handler(async ({ data, context }) => {
    await assertCommish(data.leagueId, context.userId, context.supabase);
    if (isDailySport(await leagueSport(data.leagueId))) return { rows: [] };
    return (await import("./rookie-order.server")).lineupWatch(data.leagueId);
  });

/** Commissioner: set the best lineup for chosen teams, or for every team nobody has set this week. */
export const commishSetBestLineups = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string; teamIds?: string[]; untouched?: boolean }) => ({
    leagueId: d.leagueId,
    teamIds: Array.isArray(d.teamIds) ? d.teamIds.filter((x) => typeof x === "string").slice(0, 40) : [],
    untouched: Boolean(d.untouched),
  }))
  .handler(async ({ data, context }) => {
    await assertCommish(data.leagueId, context.userId, context.supabase);
    if (isDailySport(await leagueSport(data.leagueId))) throw new Error("Bulk best lineups are football only for now.");
    const m = await import("./lineup-commish.server");
    // Starts the run and returns its ticket; the work finishes on the server whatever the phone does.
    return m.startBestLineups(data.leagueId, data.untouched ? { untouched: true } : { teamIds: data.teamIds }, context.userId);
  });
