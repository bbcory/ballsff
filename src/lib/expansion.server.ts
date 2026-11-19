/**
 * Dynasty league expansion engine: add franchises, collect protection lists,
 * run the expansion draft with a per-team loss cap, then hand off to the
 * rookie draft order (setRookieOrder reads the completed expansion).
 */
import { assertDynasty, ensurePickAssets } from "./dynasty.server";
import {
  defaultExpansionRounds,
  defaultProtectCount,
  expansionPickOrder,
  teamCanLose,
  type RookieEntry,
} from "./expansion";

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

/** Broadcast expansion moments into league chat so the whole league follows along. */
async function announce(leagueId: string, userId: string | null | undefined, body: string) {
  if (!userId) return;
  try {
    const db = await admin();
    await db.from("chat_messages").insert({
      league_id: leagueId,
      user_id: userId,
      display_name: "Expansion Draft",
      team_name: "League",
      body,
      mentions: [] as never,
    } as never);
  } catch {
    /* chat is best-effort */
  }
}

async function teamNames(leagueId: string, ids: string[]) {
  const db = await admin();
  const { data } = await db.from("teams_v2").select("id, name").eq("league_id", leagueId).in("id", ids);
  return new Map((data ?? []).map((t) => [t.id, t.name as string]));
}

async function activeExpansion(leagueId: string) {
  const db = await admin();
  const { data } = await db
    .from("league_expansions")
    .select("*")
    .eq("league_id", leagueId)
    .in("status", ["protect", "draft"])
    .maybeSingle();
  return data;
}

interface PlayerCard { name: string; position: string; team: string; age: number | null; headshot: string | null }

/**
 * Where a league keeps its players. Football: roster_spots / taxi_spots / nfl_players /
 * dynasty_values / dynasty_pick_assets. Basketball, hockey, baseball and college:
 * fantasy_rosters (taxi flag) / fantasy_players / the sport's dynasty board / hoops_draft_picks.
 */
interface ExpansionStore {
  daily: boolean;
  /** Offseason check + the season the expansion belongs to. */
  guard(): Promise<{ season: number }>;
  spots(): Promise<{ team_id: string; player_id: string }[]>;
  taxi(): Promise<Set<string>>;
  values(ids: string[]): Promise<Map<string, number>>;
  cards(ids: string[]): Promise<Map<string, PlayerCard>>;
  move(playerId: string, toTeamId: string): Promise<void>;
  ensurePicks(): Promise<void>;
  dropPicks(teamIds: string[]): Promise<void>;
  rosterSize(): Promise<number>;
}

async function store(leagueId: string): Promise<ExpansionStore> {
  const db = await admin();
  const { data: lg } = await db.from("leagues").select("sport").eq("id", leagueId).maybeSingle();
  const { isDailySport } = await import("./fantasy-sports");
  if (isDailySport(lg?.sport)) return dailyStore(leagueId, lg!.sport as import("./fantasy-sports").DailySport);
  return {
    daily: false,
    async guard() {
      const { season, league } = await assertDynasty(leagueId);
      if (league?.status === "in_season") throw new Error("Expansion runs in the offseason. Finish the season first.");
      return { season };
    },
    async spots() {
      const { data } = await db.from("roster_spots").select("team_id, player_id").eq("league_id", leagueId);
      return (data ?? []) as { team_id: string; player_id: string }[];
    },
    async taxi() {
      const { data } = await db.from("taxi_spots").select("player_id").eq("league_id", leagueId);
      return new Set((data ?? []).map((t) => t.player_id as string));
    },
    async values(ids) {
      if (!ids.length) return new Map();
      const { data } = await db.from("dynasty_values").select("player_id, value").in("player_id", ids);
      return new Map((data ?? []).map((r) => [r.player_id as string, Number(r.value) || 0]));
    },
    async cards(ids) {
      if (!ids.length) return new Map();
      const { data } = await db.from("nfl_players").select("id, full_name, position, nfl_team, age, headshot_url").in("id", ids);
      return new Map((data ?? []).map((p) => [p.id as string, { name: p.full_name as string, position: p.position ?? "", team: p.nfl_team ?? "", age: p.age ?? null, headshot: p.headshot_url ?? null }]));
    },
    async move(playerId, toTeamId) {
      await db
        .from("roster_spots")
        .update({ team_id: toTeamId, acquisition: "expansion", acquired_at: new Date().toISOString(), trade_block: false })
        .eq("league_id", leagueId)
        .eq("player_id", playerId);
      await (await import("./lineup.server")).releaseFromLineups(leagueId, [playerId]);
    },
    async ensurePicks() {
      await ensurePickAssets(leagueId).catch(() => null);
    },
    async dropPicks(teamIds) {
      await db.from("dynasty_pick_assets").delete().eq("league_id", leagueId).in("original_team_id", teamIds);
    },
    async rosterSize() {
      const { data } = await db.from("league_settings").select("roster_slots_json").eq("league_id", leagueId).maybeSingle();
      const slots = (data?.roster_slots_json as { slot?: string; count?: number }[] | null) ?? [];
      return slots.filter((s) => s.slot !== "IR").reduce((n, s) => n + (Number(s.count) || 1), 0) || 16;
    },
  };
}

function dailyStore(leagueId: string, sport: import("./fantasy-sports").DailySport): ExpansionStore {
  const h = () => import("./hoops.server");
  return {
    daily: true,
    async guard() {
      const ctx = await (await import("./hoops-dynasty.server")).dailyRookieOrderFor(leagueId);
      if (!ctx.b.isDynasty) throw new Error("This is a redraft league.");
      if (ctx.b.state.status === "drafting") throw new Error("Finish the current draft first.");
      if (!ctx.seasonOver) throw new Error("Expansion runs after the season (and playoffs) end, before the rookie draft.");
      const season = Number(ctx.b.state.season);
      // Save the finished season to History before new franchises exist (it's skipped if already saved).
      await (await import("./dynasty-season.server")).archiveDailySeason(leagueId, season).catch((e: unknown) => console.error("archiveDailySeason", e));
      return { season };
    },
    async spots() {
      const db = await admin();
      const { data } = await db.from("fantasy_rosters").select("team_id, player_id").eq("league_id", leagueId);
      return ((data ?? []) as { team_id: string; player_id: string | number }[]).map((r) => ({ team_id: r.team_id, player_id: String(r.player_id) }));
    },
    async taxi() {
      return (await h()).hoopsTaxiIds(await admin(), leagueId);
    },
    async values(ids) {
      const all = await (await import("./hoops-dynasty.server")).dailyDynastyValues(sport);
      return new Map(ids.map((id) => [id, all.get(id)?.value ?? 0]));
    },
    async cards(ids) {
      if (!ids.length) return new Map();
      const db = await admin();
      const { data } = await db.from("fantasy_players").select("id, full_name, positions, team_code, age, headshot_url").eq("sport", sport).in("id", ids);
      return new Map(((data ?? []) as any[]).map((p) => [String(p.id), { name: p.full_name as string, position: Array.isArray(p.positions) ? p.positions.join("/") : "", team: p.team_code ?? "", age: p.age ?? null, headshot: p.headshot_url ?? null }]));
    },
    async move(playerId, toTeamId) {
      const db = await admin();
      await db.from("fantasy_rosters").update({ team_id: toTeamId, acquired_via: "expansion", taxi: false } as never).eq("league_id", leagueId).eq("player_id", playerId);
      // Lineups he was saved into for upcoming days belong to his old team.
      const { easternDayKey } = await import("./sports-config");
      await db.from("daily_lineups").delete().eq("league_id", leagueId).eq("player_id", playerId).gte("lineup_date", easternDayKey());
    },
    async ensurePicks() {
      const m = await h();
      await m.ensureHoopsPicks(await m.hoopsLeagueBundle(leagueId)).catch(() => null);
    },
    async dropPicks(teamIds) {
      const db = await admin();
      await db.from("hoops_draft_picks").delete().eq("league_id", leagueId).in("original_team", teamIds);
    },
    async rosterSize() {
      const b = await (await h()).hoopsLeagueBundle(leagueId);
      return b.slots.filter((s) => s.slot !== "IR" && s.slot !== "IL").reduce((n, s) => n + (Number(s.count) || 0), 0) || 13;
    },
  };
}

async function rosterSize(leagueId: string) {
  const db = await admin();
  const st = await store(leagueId);
  const [size, { count }] = await Promise.all([st.rosterSize(), db.from("teams_v2").select("id", { count: "exact", head: true }).eq("league_id", leagueId)]);
  return { size, teamCount: count ?? 0 };
}

export async function expansionDefaults(leagueId: string, addTeams: number) {
  const { size, teamCount } = await rosterSize(leagueId);
  return {
    protectCount: defaultProtectCount(teamCount, size),
    rounds: defaultExpansionRounds(teamCount, addTeams, 1),
    teamCount,
    rosterSize: size,
  };
}

export async function startExpansion(opts: {
  leagueId: string;
  userId: string;
  addTeams: number;
  protectCount?: number | undefined;
  rounds?: number | undefined;
  rookieEntry: RookieEntry;
}) {
  const db = await admin();
  const st = await store(opts.leagueId);
  const { season } = await st.guard();
  if (await activeExpansion(opts.leagueId)) throw new Error("An expansion is already in progress.");
  const add = Math.max(1, Math.min(4, Math.round(opts.addTeams)));
  const defaults = await expansionDefaults(opts.leagueId, add);
  const existing = defaults.teamCount;
  if (existing + add > 20) throw new Error("Leagues max out at 20 teams.");
  const protectCount = Math.max(3, Math.min(20, Math.round(opts.protectCount ?? defaults.protectCount)));
  const maxRounds = defaultExpansionRounds(existing, add, 1);
  const rounds = Math.max(1, Math.min(maxRounds, Math.round(opts.rounds ?? defaults.rounds)));

  const { data: teams } = await db.from("teams_v2").select("faab_balance, draft_slot").eq("league_id", opts.leagueId);
  const faab = Math.max(0, ...(teams ?? []).map((t) => Number(t.faab_balance) || 0));
  const topSlot = Math.max(0, ...(teams ?? []).map((t) => t.draft_slot ?? 0));
  const rows = Array.from({ length: add }, (_, i) => ({
    league_id: opts.leagueId,
    name: `Expansion Team ${i + 1}`,
    abbr: `EX${i + 1}`,
    draft_slot: topSlot + i + 1,
    waiver_priority: i + 1,
    faab_balance: faab,
    owner_user_id: null,
  }));
  const { data: created, error } = await db.from("teams_v2").insert(rows).select("id");
  if (error || !created) throw new Error("Could not create expansion teams.");
  const newIds = created.map((t) => t.id);

  // Expansion teams jump to the front of waivers.
  const { data: others } = await db.from("teams_v2").select("id, waiver_priority").eq("league_id", opts.leagueId).not("id", "in", `(${newIds.join(",")})`);
  for (const t of others ?? []) {
    await db.from("teams_v2").update({ waiver_priority: (t.waiver_priority ?? 0) + add }).eq("id", t.id);
  }
  await db.from("league_settings").update({ team_count: existing + add }).eq("league_id", opts.leagueId);
  await st.ensurePicks();

  const { data: exp, error: expErr } = await db
    .from("league_expansions")
    .insert({
      league_id: opts.leagueId,
      season,
      status: "protect",
      new_team_ids: newIds,
      protect_count: protectCount,
      max_loss: 1,
      rounds,
      rookie_entry: opts.rookieEntry,
      created_by: opts.userId,
    })
    .select("id")
    .single();
  if (expErr || !exp) throw new Error("Could not start the expansion.");
  await announce(
    opts.leagueId,
    opts.userId,
    `👑 EXPANSION IS HERE! ${newIds.length} new franchise${newIds.length === 1 ? "" : "s"} joining the league. Every team protects ${protectCount} players — lock in your list in Dynasty HQ → Expansion.`,
  );
  return { expansionId: exp.id, newTeamIds: newIds };
}

/** Top players by dynasty value, used to auto-protect teams that never submitted. */
async function autoProtect(st: ExpansionStore, teamPlayerIds: string[], count: number) {
  if (!teamPlayerIds.length) return [];
  const value = await st.values(teamPlayerIds);
  return [...teamPlayerIds].sort((a, b) => (value.get(b) ?? 0) - (value.get(a) ?? 0)).slice(0, count);
}

export async function saveProtections(opts: { leagueId: string; teamId: string; playerIds: string[] }) {
  const db = await admin();
  const exp = await activeExpansion(opts.leagueId);
  if (!exp || exp.status !== "protect") throw new Error("Protection lists are closed.");
  if (exp.new_team_ids.includes(opts.teamId)) throw new Error("Expansion teams don't protect players.");
  const ids = [...new Set(opts.playerIds)];
  if (ids.length > exp.protect_count) throw new Error(`You can protect up to ${exp.protect_count} players.`);
  const st = await store(opts.leagueId);
  const mine = new Set((await st.spots()).filter((r) => r.team_id === opts.teamId).map((r) => r.player_id));
  if (ids.some((id) => !mine.has(id))) throw new Error("You can only protect players on your roster.");
  await db.from("expansion_protections").upsert(
    { expansion_id: exp.id, team_id: opts.teamId, player_ids: ids, auto_filled: false, submitted_at: new Date().toISOString() },
    { onConflict: "expansion_id,team_id" },
  );
  return { saved: ids.length };
}

export async function startExpansionDraft(leagueId: string, userId?: string) {
  const db = await admin();
  const exp = await activeExpansion(leagueId);
  if (!exp || exp.status !== "protect") throw new Error("No expansion waiting on protections.");
  const st = await store(leagueId);
  const [{ data: teams }, spots, { data: prot }] = await Promise.all([
    db.from("teams_v2").select("id").eq("league_id", leagueId),
    st.spots(),
    db.from("expansion_protections").select("team_id").eq("expansion_id", exp.id),
  ]);
  const done = new Set((prot ?? []).map((p) => p.team_id));
  for (const t of teams ?? []) {
    if (exp.new_team_ids.includes(t.id) || done.has(t.id)) continue;
    const ids = (spots ?? []).filter((s) => s.team_id === t.id).map((s) => s.player_id);
    const pick = await autoProtect(st, ids, exp.protect_count);
    await db.from("expansion_protections").insert({ expansion_id: exp.id, team_id: t.id, player_ids: pick, auto_filled: true });
  }
  const order = expansionPickOrder(exp.new_team_ids, exp.rounds);
  await db.from("league_expansions").update({ status: "draft", pick_order: order, current_pick: 0, updated_at: new Date().toISOString() }).eq("id", exp.id);
  const names = await teamNames(leagueId, exp.new_team_ids);
  await announce(
    leagueId,
    userId,
    `🚨 THE EXPANSION DRAFT IS LIVE! ${order.length} picks. ${names.get(order[0]!) ?? "The first expansion team"} is on the clock. Watch it in Dynasty HQ → Expansion.`,
  );
  return { picks: order.length };
}

/** Unprotected, non-taxi players on existing teams that haven't hit their loss cap. */
async function availablePool(leagueId: string, exp: { id: string; new_team_ids: string[]; max_loss: number }, st?: ExpansionStore) {
  const db = await admin();
  const s = st ?? (await store(leagueId));
  const [spots, { data: prot }, taxiIds, { data: picks }] = await Promise.all([
    s.spots(),
    db.from("expansion_protections").select("team_id, player_ids").eq("expansion_id", exp.id),
    s.taxi(),
    db.from("expansion_picks").select("from_team_id").eq("expansion_id", exp.id),
  ]);
  const protectedIds = new Set((prot ?? []).flatMap((p) => p.player_ids.map(String)));
  const lost = new Map<string, number>();
  for (const p of picks ?? []) lost.set(p.from_team_id, (lost.get(p.from_team_id) ?? 0) + 1);
  const pool = spots.filter(
    (s) =>
      !exp.new_team_ids.includes(s.team_id) &&
      !protectedIds.has(s.player_id) &&
      !taxiIds.has(s.player_id) &&
      teamCanLose(lost.get(s.team_id) ?? 0, exp.max_loss),
  );
  return { pool, lost };
}

export async function makeExpansionPick(opts: { leagueId: string; userId: string; isCommish: boolean; playerId: string }) {
  const db = await admin();
  const exp = await activeExpansion(opts.leagueId);
  if (!exp || exp.status !== "draft") throw new Error("The expansion draft isn't running.");
  const order = (exp.pick_order as string[]) ?? [];
  const onClock = order[exp.current_pick];
  if (!onClock) throw new Error("The expansion draft is over.");
  const { data: team } = await db.from("teams_v2").select("owner_user_id").eq("id", onClock).maybeSingle();
  if (!opts.isCommish && !(await (await import("./team-access.server")).managesTeam(onClock, opts.userId, team?.owner_user_id))) throw new Error("It's not your pick.");

  const st = await store(opts.leagueId);
  const { pool } = await availablePool(opts.leagueId, exp, st);
  const spot = pool.find((s) => s.player_id === opts.playerId);
  if (!spot) throw new Error("That player is protected or his team already lost a player.");

  const { error } = await db.from("expansion_picks").insert({
    expansion_id: exp.id,
    pick_no: exp.current_pick + 1,
    team_id: onClock,
    from_team_id: spot.team_id,
    player_id: spot.player_id,
  });
  if (error) throw new Error("Someone just made that pick. Refresh and try again.");
  await st.move(spot.player_id, onClock);

  const next = exp.current_pick + 1;
  const after = await availablePool(opts.leagueId, exp, st);
  const finished = next >= order.length || after.pool.length === 0;
  await db
    .from("league_expansions")
    .update({ current_pick: next, status: finished ? "complete" : "draft", updated_at: new Date().toISOString() })
    .eq("id", exp.id);
  const [names, cards] = await Promise.all([
    teamNames(opts.leagueId, [onClock, spot.team_id, ...(order[next] ? [order[next]!] : [])]),
    st.cards([spot.player_id]),
  ]);
  const pl = cards.get(spot.player_id);
  const who = pl ? `${pl.name}${pl.position ? ` (${pl.position})` : ""}` : "a player";
  let line = `📣 Pick ${next}: ${names.get(onClock) ?? "Expansion team"} selects ${who} from ${names.get(spot.team_id) ?? "a team"}.`;
  line += finished ? " 🏁 The expansion draft is complete — welcome to the league!" : order[next] ? ` ${names.get(order[next]!) ?? "Next team"} is on the clock.` : "";
  await announce(opts.leagueId, opts.userId, line);
  return { finished };
}

export async function cancelExpansion(leagueId: string) {
  const db = await admin();
  const exp = await activeExpansion(leagueId);
  if (!exp) throw new Error("No expansion in progress.");
  if (exp.status !== "protect") throw new Error("The draft already started — it can't be cancelled now.");
  await (await store(leagueId)).dropPicks(exp.new_team_ids);
  await db.from("teams_v2").delete().in("id", exp.new_team_ids).is("owner_user_id", null);
  const { data: s } = await db.from("league_settings").select("team_count").eq("league_id", leagueId).maybeSingle();
  await db.from("league_settings").update({ team_count: Math.max(2, (s?.team_count ?? 0) - exp.new_team_ids.length) }).eq("league_id", leagueId);
  await db.from("league_expansions").update({ status: "cancelled" }).eq("id", exp.id);
  return { cancelled: true };
}

/** Everything the Expansion screen needs, scoped to the viewer. */
export async function expansionState(leagueId: string, userId: string) {
  const db = await admin();
  const { data: exp } = await db
    .from("league_expansions")
    .select("*")
    .eq("league_id", leagueId)
    .neq("status", "cancelled")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  const { data: teams } = await db.from("teams_v2").select("id, name, abbr, owner_user_id").eq("league_id", leagueId);
  const mineIds = new Set(await (await import("./team-access.server")).managedTeamIds(userId, leagueId));
  const myTeam = (teams ?? []).find((t) => mineIds.has(t.id)) ?? null;
  const teamList = (teams ?? []).map((t) => ({ id: t.id, name: t.name, abbr: t.abbr ?? "", owned: !!t.owner_user_id }));
  if (!exp) return { expansion: null, teams: teamList, myTeamId: myTeam?.id ?? null };

  const st = await store(leagueId);
  const [spots, { data: prot }, { data: picks }] = await Promise.all([
    st.spots(),
    db.from("expansion_protections").select("team_id, player_ids, auto_filled").eq("expansion_id", exp.id),
    db.from("expansion_picks").select("pick_no, team_id, from_team_id, player_id").eq("expansion_id", exp.id).order("pick_no"),
  ]);
  const myRosterIds = myTeam ? spots.filter((s) => s.team_id === myTeam.id).map((s) => s.player_id) : [];
  let poolSpots: { team_id: string; player_id: string }[] = [];
  if (exp.status === "draft") poolSpots = (await availablePool(leagueId, exp, st)).pool;
  const taxiIds = await st.taxi();
  const ids = [...new Set([...myRosterIds, ...poolSpots.map((s) => s.player_id), ...(picks ?? []).map((p) => String(p.player_id)), ...(prot ?? []).flatMap((p) => p.player_ids.map(String))])];
  const [cards, val] = await Promise.all([st.cards(ids), st.values(ids)]);
  const card = (id: string) => {
    const c = cards.get(id);
    return { id, name: c?.name ?? "Player", position: c?.position ?? "", nflTeam: c?.team ?? "", age: c?.age ?? null, headshot: c?.headshot ?? null, value: val.get(id) ?? 0 };
  };
  const myProt = (prot ?? []).find((p) => p.team_id === myTeam?.id);
  const order = (exp.pick_order as string[]) ?? [];

  return {
    myTeamId: myTeam?.id ?? null,
    teams: teamList,
    expansion: {
      id: exp.id,
      status: exp.status,
      season: exp.season,
      newTeamIds: exp.new_team_ids,
      protectCount: exp.protect_count,
      maxLoss: exp.max_loss,
      rounds: exp.rounds,
      rookieEntry: exp.rookie_entry as RookieEntry,
      currentPick: exp.current_pick,
      onClock: exp.status === "draft" ? (order[exp.current_pick] ?? null) : null,
      totalPicks: order.length,
      submittedTeamIds: (prot ?? []).filter((p) => !p.auto_filled).map((p) => p.team_id),
      // Lists stay private until the draft starts.
      lists:
        exp.status === "protect"
          ? []
          : (prot ?? []).map((p) => ({ teamId: p.team_id, autoFilled: p.auto_filled, players: p.player_ids.map((id) => card(String(id))) })),
    },
    myRoster: myRosterIds.filter((id) => !taxiIds.has(id)).map(card).sort((a, b) => b.value - a.value),
    myTaxi: myRosterIds.filter((id) => taxiIds.has(id)).map(card),
    myProtected: (myProt?.player_ids ?? []).map(String),
    pool: poolSpots.map((s) => ({ ...card(s.player_id), fromTeamId: s.team_id })).sort((a, b) => b.value - a.value),
    picks: (picks ?? []).map((p) => ({ pickNo: p.pick_no, teamId: p.team_id, fromTeamId: p.from_team_id, player: card(String(p.player_id)) })),
    daily: st.daily,
  };
}
