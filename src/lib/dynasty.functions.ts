import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { OffseasonStage } from "./dynasty";

async function requireMember(leagueId: string, userId: string) {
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

async function isSiteAdminCtx(context: { supabase: unknown; userId: string }) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data } = await (context.supabase as any).rpc("has_role", { _user_id: context.userId, _role: "admin" });
  return Boolean(data);
}

/** Race to the 1.01 "recorded a stat" rule on every week: read / set the site switch (race-rule.server.ts). */
export const getRaceRule = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    if (!(await isSiteAdminCtx(context))) return null;
    return { mode: await (await import("./race-rule.server")).raceRuleMode() };
  });

export const setRaceRule = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { mode: string }) => ({ mode: d?.mode === "everyone" || d?.mode === "off" ? d.mode : "admin" }) as { mode: "admin" | "everyone" | "off" })
  .handler(async ({ data, context }) => {
    if (!(await isSiteAdminCtx(context))) throw new Error("Site admin only.");
    await (await import("./race-rule.server")).setRaceRuleMode(data.mode);
    return { mode: data.mode };
  });

async function requireCommish(leagueId: string, userId: string) {
  const role = await requireMember(leagueId, userId);
  if (role !== "commissioner" && role !== "co_commissioner") throw new Error("Commissioner only.");
}

/** Contracts can only be changed by the team's own manager or a commissioner. */
async function requireOwnTeamOrCommish(leagueId: string, teamId: string, userId: string) {
  const role = await requireMember(leagueId, userId);
  if (role === "commissioner" || role === "co_commissioner") return;
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: team } = await supabaseAdmin.from("teams_v2").select("owner_user_id").eq("id", teamId).eq("league_id", leagueId).maybeSingle();
  if (!team || !(await (await import("./team-access.server")).managesTeam(teamId, userId, team.owner_user_id))) throw new Error("You can only change contracts on your own team.");
}

export const getDynastyOverview = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string }) => d)
  .handler(async ({ data, context }) => {
    await requireMember(data.leagueId, context.userId);
    const { dynastyOverview } = await import("./dynasty.server");
    return dynastyOverview(data.leagueId, context.userId);
  });

/** A saved league-wide copy (league-copy.server): rebuilt only when the league changed or it's a few hours old. */
async function copy<T>(key: string, leagueId: string, build: () => Promise<T>) {
  const { leagueCopy } = await import("./league-copy.server");
  return leagueCopy({ key, leagueId, build });
}
async function myTeamId(leagueId: string, userId: string): Promise<string | null> {
  const { myTeamInLeague } = await import("./team-access.server");
  return (await myTeamInLeague<{ id: string }>(leagueId, userId, "id").catch(() => null))?.id ?? null;
}

/** Now vs Future rankings, windows and age/value profiles for every team (dynasty-outlook.server). */
/** Basketball, hockey, baseball and college leagues run dynasty on the daily tables. */
async function isDailyLeague(leagueId: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin.from("leagues").select("sport").eq("id", leagueId).maybeSingle();
  return (await import("./fantasy-sports")).isDailySport(data?.sport);
}

export const getDynastyRankings = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string }) => d)
  .handler(async ({ data, context }) => {
    await requireMember(data.leagueId, context.userId);
    if (await isDailyLeague(data.leagueId)) {
      const { dailyDynastyRankings } = await import("./hoops-dynasty.server");
      return dailyDynastyRankings(data.leagueId, context.userId);
    }
    const { dynastyRankings } = await import("./dynasty-outlook.server");
    const [{ value, refreshing }, mine] = await Promise.all([
      copy(`dyn-ranks:v1:${data.leagueId}`, data.leagueId, () => dynastyRankings(data.leagueId, null)),
      myTeamId(data.leagueId, context.userId),
    ]);
    return { ...value, teams: value.teams.map((t) => ({ ...t, mine: t.teamId === mine })), refreshing };
  });

/** Season-by-season forecast for every team (football dynasty leagues). Null for daily sports. */
export const getDynastyForecast = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string }) => d)
  .handler(async ({ data, context }) => {
    await requireMember(data.leagueId, context.userId);
    if (await isDailyLeague(data.leagueId)) return null;
    const { dynastyForecast } = await import("./dynasty-outlook.server");
    const [{ value, refreshing }, mine] = await Promise.all([
      copy(`dyn-forecast:v1:${data.leagueId}`, data.leagueId, () => dynastyForecast(data.leagueId, null)),
      myTeamId(data.leagueId, context.userId),
    ]);
    return { ...value, myTeamId: mine, refreshing };
  });

/** This week's dynasty report for the signed-in manager's team. */
export const getDynastyReport = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string }) => d)
  .handler(async ({ data, context }) => {
    await requireMember(data.leagueId, context.userId);
    if (await isDailyLeague(data.leagueId)) {
      const { dailyDynastyReport } = await import("./hoops-dynasty.server");
      return dailyDynastyReport(data.leagueId, context.userId);
    }
    const { dynastyReport } = await import("./dynasty-outlook.server");
    // The report is about one team, so the copy is per team (anyone who manages it shares it).
    const team = await myTeamId(data.leagueId, context.userId);
    if (!team) return dynastyReport(data.leagueId, context.userId);
    return (await copy(`dyn-report:v1:${data.leagueId}:${team}`, data.leagueId, () => dynastyReport(data.leagueId, context.userId))).value;
  });

export const getRookieBoard = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { season: number }) => d)
  .handler(async ({ data }) => {
    const { getRookieClass } = await import("./dynasty.server");
    return getRookieClass(data.season);
  });

export const getRookieScouting = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string; season: number }) => ({ leagueId: String(d.leagueId).slice(0, 40), season: Math.min(2100, Math.max(2000, Math.round(Number(d.season)) || new Date().getFullYear())) }))
  .handler(async ({ data, context }) => {
    await requireMember(data.leagueId, context.userId);
    const { rookieScouting } = await import("./dynasty.server");
    return (await copy(`dyn-rookies:v1:${data.leagueId}:${data.season}`, data.leagueId, () => rookieScouting(data.leagueId, data.season))).value;
  });

export const syncRookieClass = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string; season?: number }) => d)
  .handler(async ({ data, context }) => {
    await requireCommish(data.leagueId, context.userId);
    const { refreshRookieClass } = await import("./dynasty.server");
    return refreshRookieClass(data.season);
  });

export const syncDynastyValues = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string }) => d)
  .handler(async ({ data, context }) => {
    await requireCommish(data.leagueId, context.userId);
    const { refreshDynastyValues } = await import("./dynasty.server");
    return refreshDynastyValues();
  });

export const buildPickAssets = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string }) => d)
  .handler(async ({ data, context }) => {
    await requireCommish(data.leagueId, context.userId);
    const { ensurePickAssets } = await import("./dynasty.server");
    return ensurePickAssets(data.leagueId);
  });

export const runRookieOrder = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string; manualOrder?: string[] }) => d)
  .handler(async ({ data, context }) => {
    await requireCommish(data.leagueId, context.userId);
    const { setRookieOrder, getSeasonStage } = await import("./dynasty.server");
    const before = await getSeasonStage(data.leagueId);
    const result = await setRookieOrder(data.leagueId, data.manualOrder ? { manualOrder: data.manualOrder } : undefined);
    // Mid-season this is only a projection from today's standings — no reveal show for it.
    if (before === "in_season" || before === "preseason") return { order: result.order, lotteryRan: false };
    try {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { topOdds } = await import("./draft-reveal");
      const { saveReveal } = await import("./draft-reveal.functions");
      const { data: teams } = await supabaseAdmin.from("teams_v2").select("id, name, logo_url").eq("league_id", data.leagueId);
      const byId = new Map((teams ?? []).map((t) => [t.id, t]));
      const lot = result.lottery as { entered: { teamId: string; weight: number }[] } | null;
      const entered = lot?.entered ?? [];
      const odds = topOdds(entered.map((e) => e.weight));
      const oddsBy = new Map(entered.map((e, i) => [e.teamId, odds[i] ?? 0]));
      const projBy = new Map(entered.map((e, i) => [e.teamId, i + 1]));
      const entries = result.order.map((id: string, i: number) => ({
        pick: i + 1,
        teamId: id,
        teamName: byId.get(id)?.name ?? "Team",
        logoUrl: byId.get(id)?.logo_url ?? null,
        oddsTop: oddsBy.get(id) ?? 0,
        projected: lot ? (projBy.get(id) ?? i + 1) : null,
      }));
      await saveReveal(data.leagueId, context.userId, "rookie", lot ? "weighted" : data.manualOrder ? "manual" : "reverse", entries);
    } catch {
      /* reveal is best-effort */
    }
    return { order: result.order, lotteryRan: Boolean(result.lottery) };
  });

export const advanceDynastyStage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string; direction?: "next" | "back"; force?: boolean }) => ({ leagueId: String(d.leagueId).slice(0, 40), direction: d.direction === "back" ? ("back" as const) : ("next" as const), force: Boolean(d.force) }))
  .handler(async ({ data, context }): Promise<{ stage: OffseasonStage }> => {
    await requireCommish(data.leagueId, context.userId);
    const { advanceOffseason, rewindOffseason } = await import("./dynasty.server");
    // Stages only move one step at a time: each step does real work (saving the season, the draft order, the schedule).
    if (data.direction === "back") return rewindOffseason(data.leagueId);
    return advanceOffseason(data.leagueId, { force: data.force });
  });

export const movePickAsset = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string; pickId: string; toTeamId: string }) => d)
  .handler(async ({ data, context }) => {
    await requireCommish(data.leagueId, context.userId);
    const { assignPick } = await import("./dynasty.server");
    return assignPick(data.leagueId, data.pickId, data.toTeamId);
  });

/** Race to the first pick: every team's standing for next year's rookie draft, live. Any league member. */
export const getPickRace = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string }) => d)
  .handler(async ({ data, context }) => {
    await requireMember(data.leagueId, context.userId);
    return (await import("./dynasty.server")).pickRace(data.leagueId, { viewerAdmin: await isSiteAdminCtx(context) });
  });

/** One team's max potential points, week by week: best possible lineup spot by spot. Any league member. */
export const getPickRaceTeam = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string; teamId: string }) => ({ leagueId: String(d.leagueId), teamId: String(d.teamId) }))
  .handler(async ({ data, context }) => {
    await requireMember(data.leagueId, context.userId);
    return (await import("./dynasty.server")).pickRaceTeam(data.leagueId, data.teamId, { viewerAdmin: await isSiteAdminCtx(context) });
  });

/** A team's taxi squad with Taxi Grades (football). Any league member can look at any team's; only its manager gets `mine`. */
export const getTaxiBoard = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string; teamId: string }) => d)
  .handler(async ({ data, context }) => {
    await requireMember(data.leagueId, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: team } = await supabaseAdmin.from("teams_v2").select("owner_user_id").eq("id", data.teamId).eq("league_id", data.leagueId).maybeSingle();
    if (!team) throw new Error("That team is not in this league.");
    const [board, mine] = await Promise.all([
      import("./dynasty.server").then((m) => m.taxiBoard(data.leagueId, data.teamId)),
      import("./team-access.server").then((m) => m.managesTeam(data.teamId, context.userId, team.owner_user_id)).catch(() => false),
    ]);
    // Who could be stashed is the manager's business; other members see the squad itself.
    return { ...board, candidates: mine ? board.candidates : [], mine };
  });

export const toggleTaxiSpot = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string; teamId: string; playerId: string; on: boolean }) => d)
  .handler(async ({ data, context }) => {
    await requireMember(data.leagueId, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: team } = await supabaseAdmin.from("teams_v2").select("owner_user_id").eq("id", data.teamId).eq("league_id", data.leagueId).maybeSingle();
    if (!team || !(await (await import("./team-access.server")).managesTeam(data.teamId, context.userId, team.owner_user_id))) throw new Error("You can only manage your own taxi squad.");
    // Daily sports keep taxi players on fantasy_rosters (taxi flag).
    const { data: lg } = await supabaseAdmin.from("leagues").select("sport").eq("id", data.leagueId).maybeSingle();
    if ((await import("./fantasy-sports")).isDailySport(lg?.sport)) {
      const { setDailyTaxi } = await import("./hoops-dynasty.server");
      return setDailyTaxi(data.leagueId, data.teamId, data.playerId, data.on);
    }
    const { setTaxi } = await import("./dynasty.server");
    return setTaxi(data.leagueId, data.teamId, data.playerId, data.on);
  });

/** Promote a taxi player and stash a rostered player in one move (football). */
export const swapTaxiSpot = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string; teamId: string; promoteId: string; stashId: string }) => d)
  .handler(async ({ data, context }) => {
    await requireMember(data.leagueId, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: team } = await supabaseAdmin.from("teams_v2").select("owner_user_id").eq("id", data.teamId).eq("league_id", data.leagueId).maybeSingle();
    if (!team || !(await (await import("./team-access.server")).managesTeam(data.teamId, context.userId, team.owner_user_id))) throw new Error("You can only manage your own taxi squad.");
    const { data: lg } = await supabaseAdmin.from("leagues").select("sport").eq("id", data.leagueId).maybeSingle();
    if ((await import("./fantasy-sports")).isDailySport(lg?.sport)) {
      // Daily sports: stash first is blocked by a full squad, so promote, then stash.
      const { setDailyTaxi } = await import("./hoops-dynasty.server");
      await setDailyTaxi(data.leagueId, data.teamId, data.promoteId, false);
      // One swap is one taxi move: the promote is counted, the stash is not.
      return setDailyTaxi(data.leagueId, data.teamId, data.stashId, true, { uncounted: true });
    }
    const { swapTaxi } = await import("./dynasty.server");
    return swapTaxi(data.leagueId, data.teamId, data.promoteId, data.stashId);
  });

/** Commissioner fix to any contract's salary and years (contracts.server). Managers can't set their own. */
export const savePlayerContract = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string; playerId: string; years: number; salary: number }) => ({ leagueId: String(d.leagueId), playerId: String(d.playerId), years: Math.floor(Number(d.years) || 0), salary: Math.round(Number(d.salary) || 0) }))
  .handler(async ({ data, context }) => {
    await requireCommish(data.leagueId, context.userId);
    return (await import("./contracts.server")).commishSetContract(data.leagueId, data.playerId, data.salary, data.years);
  });

/** The cap screen: every team's room, and one team's contracts with re-sign and tag prices. Any member can look. */
export const getCapSheet = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string; teamId?: string | null }) => ({ leagueId: String(d.leagueId), teamId: d.teamId ? String(d.teamId) : null }))
  .handler(async ({ data, context }) => {
    await requireMember(data.leagueId, context.userId);
    const mine = await myTeamId(data.leagueId, context.userId);
    const sheet = await (await import("./contracts.server")).capSheet(data.leagueId, data.teamId ?? mine);
    return { ...sheet, myTeamId: mine };
  });

/** Offseason: re-sign, tag or let go an expiring player on your own team. */
export const decideContract = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string; teamId: string; playerId: string; action: "resign" | "tag" | "walk"; years?: number }) => ({
    leagueId: String(d.leagueId), teamId: String(d.teamId), playerId: String(d.playerId),
    action: d.action === "tag" ? "tag" as const : d.action === "walk" ? "walk" as const : "resign" as const, years: Math.floor(Number(d.years) || 1),
  }))
  .handler(async ({ data, context }) => {
    await requireOwnTeamOrCommish(data.leagueId, data.teamId, context.userId);
    const c = await import("./contracts.server");
    if (data.action === "tag") return c.tagPlayer(data.leagueId, data.teamId, data.playerId);
    if (data.action === "walk") return c.letWalk(data.leagueId, data.teamId, data.playerId, context.userId);
    return c.resignPlayer(data.leagueId, data.teamId, data.playerId, data.years);
  });

export const startRookieDraftFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string; secondsPerPick?: number }) => d)
  .handler(async ({ data, context }) => {
    await requireCommish(data.leagueId, context.userId);
    const { startRookieDraft } = await import("./dynasty.server");
    const draft = await startRookieDraft(data.leagueId, data.secondsPerPick);
    return { id: draft.id as string };
  });

/* ---------------- Daily sports (basketball, hockey, baseball, college) ---------------- */

/** Dynasty HQ for a daily-sport league: picks, windows, rookie order, stage. */
export const getDailyDynastyOverview = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string }) => d)
  .handler(async ({ data, context }) => {
    await requireMember(data.leagueId, context.userId);
    const { dailyDynastyOverview } = await import("./hoops-dynasty.server");
    return dailyDynastyOverview(data.leagueId, context.userId);
  });

/** The sport's rookie class with board values and who has each one. */
export const getDailyRookieBoard = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string }) => d)
  .handler(async ({ data, context }) => {
    await requireMember(data.leagueId, context.userId);
    const { dailyRookieBoard } = await import("./hoops-dynasty.server");
    return dailyRookieBoard(data.leagueId);
  });

/** Commissioner-set rookie order (league rule "Commissioner sets it"). */
export const saveDailyManualOrder = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string; order: string[] }) => ({ leagueId: d.leagueId, order: (d.order ?? []).slice(0, 40).map(String) }))
  .handler(async ({ data, context }) => {
    await requireCommish(data.leagueId, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const db = supabaseAdmin as any;
    const { data: row } = await db.from("league_settings").select("dynasty_json").eq("league_id", data.leagueId).maybeSingle();
    const next = { ...((row?.dynasty_json as Record<string, unknown> | null) ?? {}), dailyManualOrder: data.order };
    const { error } = await db.from("league_settings").update({ dynasty_json: next }).eq("league_id", data.leagueId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/**
 * Dynasty rank for every ranked player in a dynasty league: playerId → [overall, at his position].
 * Same board as the league's Dynasty Ranks page. Empty for non-dynasty leagues.
 */
export const getLeagueDynastyRanks = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string }) => ({ leagueId: String(d?.leagueId ?? "").slice(0, 40) }))
  .handler(async ({ data, context }): Promise<Record<string, [number, number]>> => {
    await requireMember(data.leagueId, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: lg } = await supabaseAdmin.from("leagues").select("sport, league_format").eq("id", data.leagueId).maybeSingle();
    const { isDynastyFormat } = await import("./dynasty");
    if (!lg || !isDynastyFormat(lg.league_format)) return {};
    const sport = String(lg.sport ?? "nfl");
    const board = await import("./dynasty-rank.server");
    let rows: { id: string; position: string; dynastyRank: number }[];
    if (sport === "nba") rows = await board.nbaDynastyBoard();
    else if (sport === "nhl" || sport === "mlb" || sport === "ncaaf") rows = await board.dailyDynastyBoard(sport);
    else {
      const settings = await (await import("./engine.server")).getLeagueSettings(data.leagueId).catch(() => null);
      rows = await board.nflDynastyBoard(settings ? { settings } : {});
    }
    const out: Record<string, [number, number]> = {};
    const atPos = new Map<string, number>();
    for (const r of [...rows].sort((a, b) => a.dynastyRank - b.dynastyRank)) {
      const pos = r.position.split("/")[0] ?? r.position;
      const n = (atPos.get(pos) ?? 0) + 1;
      atPos.set(pos, n);
      out[String(r.id)] = [r.dynastyRank, n];
    }
    return out;
  });

/**
 * Whether this league's Trades tab is currently the Scouting hub (scouting-hub.ts hubState),
 * and whether trades can be made right now. Cheap reads only; the client keeps it 5 minutes.
 */
export const getScoutingHub = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string }) => ({ leagueId: String(d?.leagueId ?? "").slice(0, 40) }))
  .handler(async ({ data, context }) => {
    await requireMember(data.leagueId, context.userId);
    const [{ getLeagueSettings }, tx, { getSeasonStage }, lineup, { prospectsLive }, { supabaseAdmin }, { hubState }] = await Promise.all([
      import("./engine.server"), import("./transactions.server"), import("./dynasty.server"), import("./lineup.server"),
      import("./prospects.server"), import("@/integrations/supabase/client.server"), import("./scouting-hub"),
    ]);
    const settings = await getLeagueSettings(data.leagueId);
    if (settings.format !== "dynasty") return { scouting: false, tradesOpen: true };
    const [window, stage, regularWeeks, live, { data: lg }] = await Promise.all([
      tx.tradeWindow(data.leagueId),
      getSeasonStage(data.leagueId).catch(() => "in_season" as OffseasonStage),
      lineup.leagueWeeks(data.leagueId),
      prospectsLive().catch(() => false),
      supabaseAdmin.from("leagues").select("sport").eq("id", data.leagueId).maybeSingle(),
    ]);
    const sport = typeof lg?.sport === "string" && lg.sport ? lg.sport : "nfl";
    // Eliminated-team trading (league setting): the deadline stays shut for teams still alive, open for teams that are out.
    let tradesOpen = window.open;
    if (!tradesOpen && window.eliminatedOpen) {
      const mine = await (await import("./team-access.server")).managedTeamIds(context.userId, data.leagueId).catch(() => [] as string[]);
      tradesOpen = (await tx.teamCanTrade(data.leagueId, mine[0] ?? null)).open;
    }
    return hubState({ format: settings.format, sport, stage, week: window.week, deadlineWeek: window.deadlineWeek, regularWeeks, tradesOpen, prospectsLive: live });
  });

/** Scouting hub Rookie Board: the class ranked overall, for this league's rules and for the caller's roster. */
export const getRookieFit = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string }) => ({ leagueId: String(d?.leagueId ?? "").slice(0, 40) }))
  .handler(async ({ data, context }) => {
    await requireMember(data.leagueId, context.userId);
    return (await import("./rookie-fit.server")).rookieFit(data.leagueId, context.userId);
  });

/** Scouting hub My Picks and Teams: the caller's picks with targets, and every team's picks and needs. */
export const getHubLeague = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string }) => ({ leagueId: String(d?.leagueId ?? "").slice(0, 40) }))
  .handler(async ({ data, context }) => {
    await requireMember(data.leagueId, context.userId);
    return (await import("./scouting-hub.server")).hubLeague(data.leagueId, context.userId);
  });

/**
 * Scouting hub: load the caller's own rookie board into his draft queue for this league, in
 * his order and without "do not draft" players. Rookies only exist as players after the NFL
 * draft; before that nothing matches and nothing is changed.
 */
export const loadBoardToQueue = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string; year: number }) => ({ leagueId: String(d?.leagueId ?? "").slice(0, 40), year: Math.round(Number(d?.year) || 0) }))
  .handler(async ({ data, context }) => {
    await requireMember(data.leagueId, context.userId);
    const team = await (await import("./team-access.server")).myTeamInLeague(data.leagueId, context.userId);
    if (!team) throw new Error("Claim a team in this league first.");
    const { boardAsPlayers } = await import("./prospect-tools.server");
    const { onBoard, playerIds } = await boardAsPlayers(context.userId, "nfl", data.year);
    if (!onBoard) throw new Error("Your board is empty.");
    if (!playerIds.length) return { loaded: 0, onBoard };
    const { setDraftQueue } = await import("./engine.server");
    await setDraftQueue(data.leagueId, (team as { id: string }).id, playerIds);
    return { loaded: playerIds.length, onBoard };
  });

/** Matchup screen "Race for the 1.01": each team's live max-potential week with waiver-level fills. */
export const getPickRaceDuel = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string; teamIds: string[] }) => ({ leagueId: String(d?.leagueId ?? "").slice(0, 40), teamIds: (Array.isArray(d?.teamIds) ? d.teamIds : []).slice(0, 2).map((x) => String(x).slice(0, 40)) }))
  .handler(async ({ data, context }) => {
    await requireMember(data.leagueId, context.userId);
    return (await import("./dynasty.server")).pickRaceDuel(data.leagueId, data.teamIds);
  });

/**
 * Race to the 1.01 team sheet: tap a player's score to see where it came from (Dec 15, 2026, Cory). One
 * player, one week: his stat line itemised with the league's scoring, and whether he counts as having played
 * (rookie-order recordedStat). Any league member.
 */
export const getRacePlayerWeek = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string; playerId: string; week: number }) => ({ leagueId: String(d.leagueId).slice(0, 40), playerId: String(d.playerId).slice(0, 40), week: Math.max(1, Math.min(22, Math.round(Number(d.week) || 1))) }))
  .handler(async ({ data, context }) => {
    await requireMember(data.leagueId, context.userId);
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const [{ currentWeek }, { leagueRules }, { scoreBreakdown }, { recordedStat }] = await Promise.all([
      import("./lineup.server"), import("./trade-history.server"), import("./scoring"), import("./rookie-order"),
    ]);
    const { season } = await currentWeek();
    const [{ data: p }, { data: rows }, rules] = await Promise.all([
      db.from("nfl_players").select("full_name, position, nfl_team, injury_status").eq("id", data.playerId).maybeSingle(),
      db.from("player_stats").select("source, stats_json").eq("player_id", data.playerId).eq("season", season).eq("week", data.week),
      leagueRules(data.leagueId),
    ]);
    // The official row wins over a live one, the same as the race.
    const row = (rows ?? []).find((r) => r.source !== "live") ?? (rows ?? [])[0] ?? null;
    const stats = (row?.stats_json ?? null) as Record<string, number> | null;
    const position = p?.position === "D/ST" ? "DEF" : p?.position ?? "";
    const parts = stats ? scoreBreakdown(stats as never, position, rules) : [];
    return {
      name: p?.full_name ?? "Player",
      position,
      team: p?.nfl_team ?? "",
      injury: p?.injury_status ?? null,
      week: data.week,
      hasLine: Boolean(stats),
      played: position === "DEF" ? Boolean(stats) : recordedStat(stats),
      parts,
      total: Math.round(parts.reduce((t, x) => t + x.points, 0) * 10) / 10,
    };
  });
