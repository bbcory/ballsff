/**
 * Trade hub data: who is shopping whom, untouchables, wants, targets and
 * dynasty picks on the block. Everything here is public inside one league.
 */
import { isDynastyFormat } from "./dynasty";
import { normalizeGroup } from "./player-value.server";
import { packageValue } from "./trade-engine";
import type {
  BlockStatus,
  HubPick,
  HubPlayer,
  HubWant,
  PackageSuggestion,
  TradeHubData,
} from "./trade-block-types";
import { isDailySport, type DailySport } from "./fantasy-sports";

export type { BlockStatus, HubPick, HubPlayer, HubWant, PackageSuggestion };
export type TradeHub = TradeHubData;

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

/** Rest-of-season value above positional replacement, in this league's scoring. */
async function leagueSport(leagueId: string) {
  const db = await admin();
  const { data } = await db.from("leagues").select("sport, league_format").eq("id", leagueId).maybeSingle();
  return { sport: (isDailySport(data?.sport) ? data!.sport : "nfl") as "nfl" | DailySport, dynasty: isDynastyFormat(data?.league_format) };
}

async function valueMap(leagueId: string, sport: "nfl" | DailySport, dynasty: boolean): Promise<Map<string, number>> {
  try {
    if (isDailySport(sport)) {
      const { loadPool, dynastyScore } = await import("./hoops.server");
      const { FANTASY_SPORTS } = await import("./fantasy-sports");
      const pool = await loadPool(await admin() as never, FANTASY_SPORTS[sport].defaultPoints, sport);
      if (dynasty && sport !== "nba") return new Map(pool.map((player) => [player.id, Math.round(dynastyScore(player) * 10) / 10]));
      if (dynasty) {
        const { nbaDynastyBoard } = await import("./dynasty-rank.server");
        return new Map((await nbaDynastyBoard()).map((player) => [player.id, player.score]));
      }
      const { scarcityValues } = await import("./daily-scarcity");
      const { count } = await (await admin()).from("teams_v2").select("id", { count: "exact", head: true }).eq("league_id", leagueId);
      return scarcityValues(pool as never, FANTASY_SPORTS[sport].defaultSlots, count || 12);
    }
    // NFL: the league value board — the same values the Trade Calculator and
    // the admin Trade Lab grade with, so lists, finders and grades agree.
    const { boardValues, cachedValueBoard } = await import("./admin-trade-lab.server");
    const board = await cachedValueBoard(leagueId);
    return boardValues(board);
  } catch {
    return new Map();
  }
}

/* ---------- ready-made player values ---------- */

const valuesKey = (leagueId: string) => `trade-values:v1:${leagueId}`;
/** How old the saved values may get before an open asks for new ones (after the reply). Football's are also kept current by the value-board-warm job. */
const VALUES_REFRESH_MS = { nfl: 4 * 60 * 60_000, daily: 10 * 60_000 };

/** Keep just the numbers from a value board: about 20 KB, where the whole board is about 700 KB. */
export async function saveTradeValues(leagueId: string, values: Map<string, number>): Promise<void> {
  if (!values.size) return;
  const db = await admin();
  await db.from("lab_cache").upsert({ key: valuesKey(leagueId), payload: { v: Object.fromEntries(values) }, built_at: new Date().toISOString() }, { onConflict: "key" }).then(() => null, () => null);
}

/** The saved values whatever their age, or null when this league has never had any. Two small reads at most, never a build. */
async function savedValues(leagueId: string, sport: "nfl" | DailySport): Promise<{ values: Map<string, number>; ageMs: number } | null> {
  const db = await admin();
  const { data } = await db.from("lab_cache").select("payload, built_at").eq("key", valuesKey(leagueId)).maybeSingle();
  const v = (data?.payload as { v?: Record<string, number> } | null)?.v;
  if (v) return { values: new Map(Object.entries(v)), ageMs: Date.now() - Date.parse(data!.built_at) };
  if (sport !== "nfl") return null;
  // First open since this was added: take them from the board already saved for this week.
  const { valueBoardKey, boardValues } = await import("./admin-trade-lab.server");
  const { data: row } = await db.from("lab_cache").select("payload, built_at").eq("key", await valueBoardKey(leagueId)).maybeSingle();
  const board = row?.payload as unknown as Parameters<typeof boardValues>[0] | null;
  if (!board?.assets?.length) return null;
  const values = boardValues(board);
  await saveTradeValues(leagueId, values);
  return { values, ageMs: Date.now() - Date.parse(row!.built_at) };
}

/**
 * Trade HQ, built so opening it never waits on heavy work (Dec 26, 2026, Cory: "stuck in this screen for a while").
 * Player values come from the last saved numbers and are refreshed after the reply; who may trade comes from a saved
 * answer too (sending an offer checks it exactly, transactions.server assertTradesOpen). `refreshing` = something newer
 * is on its way, so the screen asks again in a few seconds. Every read here that can run beside another one does.
 */
export async function getTradeHub(leagueId: string, userId: string, role: string): Promise<TradeHub> {
  const db = await admin();
  const isCommish = role === "commissioner" || role === "co_commissioner";
  const league = await leagueSport(leagueId);
  const savedP = savedValues(leagueId, league.sport).catch(() => null);
  const mineP = import("./team-access.server").then((m) => m.managedTeamIds(userId, leagueId));
  const startupP = import("./startup-picks.server").then((m) => m.listStartupPicks(leagueId)).catch(() => []);

  const [teamsRes, spotsRes, entriesRes, targetsRes, wantsRes, pickRes, blockPickRes, tradesRes] =
    await Promise.all([
      db.from("teams_v2").select("id, name, abbr, owner_user_id").eq("league_id", leagueId),
      db.from(isDailySport(league.sport) ? "fantasy_rosters" : "roster_spots").select("player_id, team_id").eq("league_id", leagueId),
      db.from("trade_block_entries").select("team_id, player_id, status, note, asking, listed_at").eq("league_id", leagueId),
      db.from("trade_targets").select("team_id, player_id").eq("league_id", leagueId),
      db.from("trade_wants").select("team_id, positions, rounds, note").eq("league_id", leagueId),
      isDailySport(league.sport)
        ? db.from("hoops_draft_picks").select("id, owner_team, season, round").eq("league_id", leagueId).eq("used", false)
        : db.from("dynasty_pick_assets").select("id, current_team_id, season, round").eq("league_id", leagueId).eq("voided", false).is("used_player_id", null),
      db.from("trade_block_picks").select("pick_id, status, note").eq("league_id", leagueId),
      db.from("league_trades").select("id, to_team_id, status").eq("league_id", leagueId),
    ]);

  const teams = (teamsRes.data ?? []).map((t) => ({
    id: t.id,
    name: t.name,
    abbr: t.abbr ?? "",
    ownerUserId: (t.owner_user_id as string | null) ?? null,
  }));
  const mineIds = new Set(await mineP);
  const myTeamId = (teamsRes.data ?? []).find((t) => mineIds.has(t.id))?.id ?? null;
  const teamIds = teams.map((t) => t.id);
  const tradeableP = import("./lab-cache.server")
    .then(async (m) => m.durableFeedMeta(`tradeable:v1:${leagueId}`, 60_000, 24 * 60 * 60_000, async () => ({ t: await (await import("./transactions.server")).tradeableTeams(leagueId, teamIds) })))
    .catch(() => ({ value: { t: null as string[] | null }, rebuilding: false }));
  const partiesP = myTeamId
    ? db.from("league_trade_parties").select("trade_id").eq("team_id", myTeamId).eq("is_proposer", false).is("accepted_at", null).then((r) => r.data ?? [])
    : Promise.resolve([] as { trade_id: string }[]);

  const spots = spotsRes.data ?? [];
  const ids = spots.map((s) => s.player_id);
  const [players, saved] = await Promise.all([
    ids.length
      ? isDailySport(league.sport)
        ? db.from("fantasy_players").select("id, full_name, positions, team_code, headshot_url, injury_status").eq("sport", league.sport).in("id", ids).then((r) => r.data ?? [])
        : db.from("nfl_players").select("id, full_name, position, nfl_team, headshot_url, injury_status").in("id", ids).then((r) => r.data ?? [])
      : Promise.resolve([]),
    savedP,
  ]);
  // No numbers yet (a new league) and nowhere to work after the reply: build them now, as before.
  const refreshValues = async () => saveTradeValues(leagueId, await valueMap(leagueId, league.sport, league.dynasty));
  const oldValues = !saved || saved.ageMs > (league.sport === "nfl" ? VALUES_REFRESH_MS.nfl : VALUES_REFRESH_MS.daily);

  const infoById = new Map(
    players.map((p) => {
      if (isDailySport(league.sport)) {
        const row = p as { id: string; full_name: string; positions: string[]; team_code: string | null; headshot_url: string | null; injury_status: string | null };
        return [row.id, { id: row.id, name: row.full_name, position: row.positions?.join("/") ?? "UTIL", team: row.team_code ?? "", headshot: row.headshot_url, injury: row.injury_status ?? "" }] as const;
      }
      const row = p as { id: string; full_name: string; position: string; nfl_team: string; headshot_url: string | null; injury_status: string };
      return [row.id, { id: row.id, name: row.full_name, position: normalizeGroup(row.position), team: row.nfl_team ?? "", headshot: row.headshot_url, injury: row.injury_status ?? "" }] as const;
    }),
  );
  // A block listing belongs to the team that set it. Once a player is traded
  // away, the old owner's listing no longer applies, so it drops off.
  const entryBy = new Map(
    (entriesRes.data ?? []).map((e) => [`${e.team_id}|${e.player_id}`, { status: e.status as BlockStatus, note: e.note ?? "", asking: (e.asking ?? []) as string[], listedAt: (e.listed_at ?? null) as string | null }]),
  );
  const targets = (targetsRes.data ?? []).map((t) => ({ teamId: t.team_id, playerId: t.player_id }));
  const targetsByPlayer = new Map<string, string[]>();
  for (const t of targets) {
    const list = targetsByPlayer.get(t.playerId) ?? [];
    list.push(t.teamId);
    targetsByPlayer.set(t.playerId, list);
  }

  const hubPlayers: HubPlayer[] = spots.flatMap((s) => {
    const info = infoById.get(s.player_id);
    if (!info) return [];
    const entry = entryBy.get(`${s.team_id}|${s.player_id}`) ?? null;
    return [
      {
        playerId: s.player_id,
        teamId: s.team_id,
        name: info.name,
        position: info.position,
        nflTeam: info.team,
        headshot: info.headshot ?? null,
        injury: info.injury,
        value: saved?.values.get(s.player_id) ?? 0,
        status: entry?.status ?? null,
        note: entry?.note ?? "",
        targetedBy: targetsByPlayer.get(s.player_id) ?? [],
        asking: entry?.asking ?? [],
        listedAt: entry?.listedAt ?? null,
      },
    ];
  });
  hubPlayers.sort((a, b) => b.value - a.value);

  const pickStatus = new Map(
    (blockPickRes.data ?? []).map((p) => [p.pick_id, { status: p.status as BlockStatus, note: p.note ?? "" }]),
  );
  const normalizedPicks = (pickRes.data ?? []).map((p) => isDailySport(league.sport)
    ? { id: p.id, teamId: (p as { owner_team: string }).owner_team, season: p.season, round: p.round }
    : { id: p.id, teamId: (p as { current_team_id: string }).current_team_id, season: p.season, round: p.round });
  const picks: HubPick[] = normalizedPicks.map((p) => {
    const s = pickStatus.get(p.id) ?? null;
    return {
      pickId: p.id,
      teamId: p.teamId,
      season: p.season,
      round: p.round,
      label: `${p.season} Round ${p.round}`,
      status: s?.status ?? null,
      note: s?.note ?? "",
    };
  });
  // Startup draft picks (any league, before/while its first draft runs) come first.
  {
    const startup = await startupP;
    const names = new Map(teams.map((t) => [t.id, t.abbr || t.name]));
    for (const p of startup) {
      if (p.used) continue;
      picks.push({ pickId: p.id, teamId: p.currentTeamId, season: 0, round: p.round, label: `${p.label}${p.currentTeamId !== p.originalTeamId ? ` (via ${names.get(p.originalTeamId) ?? "trade"})` : ""}`, status: null, note: "" });
    }
  }
  picks.sort((a, b) => a.season - b.season || a.round - b.round || a.label.localeCompare(b.label));

  const wants: HubWant[] = (wantsRes.data ?? []).map((w) => ({
    teamId: w.team_id,
    positions: w.positions ?? [],
    rounds: w.rounds ?? [],
    note: w.note ?? "",
  }));

  const [myParties, tradeable] = await Promise.all([partiesP, tradeableP]);
  const waitingIds = new Set(myParties.map((p) => p.trade_id));
  const offersForMe = (tradesRes.data ?? []).filter((t) => t.status === "pending" && waitingIds.has(t.id)).length;

  // Last, so nothing above waits behind it.
  let valuesComing = false;
  if (oldValues) {
    const { runAfterReply } = await import("./background.server");
    valuesComing = runAfterReply(refreshValues);
    if (!valuesComing && !saved) {
      const now = await valueMap(leagueId, league.sport, league.dynasty);
      await saveTradeValues(leagueId, now);
      for (const p of hubPlayers) p.value = now.get(p.playerId) ?? 0;
      hubPlayers.sort((a, b) => b.value - a.value);
    }
  }

  return {
    refreshing: valuesComing || tradeable.rebuilding,
    sport: league.sport,
    myTeamId,
    isCommish,
    dynasty: league.dynasty,
    teams,
    tradeable: tradeable.value.t,
    players: hubPlayers,
    picks,
    wants,
    targets,
    counts: {
      onBlock: hubPlayers.filter((p) => p.status === "shopping" || p.status === "listening").length,
      untouchable: hubPlayers.filter((p) => p.status === "untouchable").length,
      offersForMe,
      myListed: hubPlayers.filter((p) => p.teamId === myTeamId && p.status && p.status !== "untouchable")
        .length,
    },
  };
}

async function assertOwnsTeam(leagueId: string, teamId: string, userId: string, isCommish: boolean) {
  if (isCommish) return;
  const db = await admin();
  const { data } = await db.from("teams_v2").select("owner_user_id, league_id").eq("id", teamId).maybeSingle();
  if (!data || data.league_id !== leagueId || !(await (await import("./team-access.server")).managesTeam(teamId, userId, data.owner_user_id))) throw new Error("That is not your team.");
}

export async function setBlockStatus(opts: {
  leagueId: string;
  teamId: string;
  playerId: string;
  status: BlockStatus | null;
  note?: string;
  asking?: string[];
  userId: string;
  isCommish: boolean;
}) {
  await assertOwnsTeam(opts.leagueId, opts.teamId, opts.userId, opts.isCommish);
  const db = await admin();
  const sport = (await leagueSport(opts.leagueId)).sport;
  const { data: prev } = await db.from("trade_block_entries").select("status, note, asking, listed_at")
    .eq("league_id", opts.leagueId).eq("player_id", opts.playerId).eq("team_id", opts.teamId).maybeSingle();
  if (!opts.status) {
    await db
      .from("trade_block_entries")
      .delete()
      .eq("league_id", opts.leagueId)
      .eq("player_id", opts.playerId);
    if (sport === "nfl") await db.from("roster_spots").update({ trade_block: false }).eq("league_id", opts.leagueId).eq("player_id", opts.playerId);
    return { status: null };
  }
  await db.from("trade_block_entries").upsert(
    {
      league_id: opts.leagueId,
      team_id: opts.teamId,
      player_id: opts.playerId,
      status: opts.status,
      note: opts.note ?? prev?.note ?? "",
      asking: (opts.asking ?? (prev?.asking as string[] | null) ?? []).slice(0, 6),
      listed_at: wasListed(prev?.status) && isListed(opts.status) && prev?.listed_at ? prev.listed_at : new Date().toISOString(),
      updated_at: new Date().toISOString(),
    },
    { onConflict: "league_id,player_id" },
  );
  if (!wasListed(prev?.status) && isListed(opts.status)) {
    void alertTargeters(opts.leagueId, opts.teamId, opts.playerId, sport).catch(() => undefined);
  }
  if (sport === "nfl") await db.from("roster_spots").update({ trade_block: opts.status !== "untouchable" }).eq("league_id", opts.leagueId).eq("player_id", opts.playerId);
  return { status: opts.status };
}

function isListed(s: string | null | undefined) {
  return s === "shopping" || s === "listening";
}
const wasListed = isListed;

async function playerName(playerId: string, sport: string) {
  const db = await admin();
  const { data } = isDailySport(sport)
    ? await db.from("fantasy_players").select("full_name").eq("id", playerId).maybeSingle()
    : await db.from("nfl_players").select("full_name").eq("id", playerId).maybeSingle();
  return data?.full_name ?? "A player";
}

/** Tell every team that starred this player that he just hit the block. */
async function alertTargeters(leagueId: string, teamId: string, playerId: string, sport: string) {
  const db = await admin();
  const { data: rows } = await db.from("trade_targets").select("team_id").eq("league_id", leagueId).eq("player_id", playerId).neq("team_id", teamId);
  const teamIds = [...new Set((rows ?? []).map((r) => r.team_id))];
  if (!teamIds.length) return;
  const [{ data: teams }, name] = await Promise.all([
    db.from("teams_v2").select("id, owner_user_id, name").in("id", [...teamIds, teamId]),
    playerName(playerId, sport),
  ]);
  const seller = (teams ?? []).find((t) => t.id === teamId)?.name ?? "A team";
  const users = (teams ?? []).filter((t) => t.id !== teamId).map((t) => t.owner_user_id).filter(Boolean) as string[];
  const { notify } = await import("./notify.server");
  await notify(users, "trades", { title: `${name} is on the block`, body: `${seller} just listed a player you're targeting. Make an offer.`, path: "/trades?tab=market" });
}

/** Tell the owner when a team stars one of his listed players. */
async function alertSeller(leagueId: string, buyerTeamId: string, playerId: string) {
  const db = await admin();
  const { data: entry } = await db.from("trade_block_entries").select("team_id, status").eq("league_id", leagueId).eq("player_id", playerId).maybeSingle();
  if (!entry || !isListed(entry.status) || entry.team_id === buyerTeamId) return;
  const sport = (await leagueSport(leagueId)).sport;
  const [{ data: teams }, name] = await Promise.all([
    db.from("teams_v2").select("id, owner_user_id, name").in("id", [entry.team_id, buyerTeamId]),
    playerName(playerId, sport),
  ]);
  const owner = (teams ?? []).find((t) => t.id === entry.team_id)?.owner_user_id;
  const buyer = (teams ?? []).find((t) => t.id === buyerTeamId)?.name ?? "A team";
  if (!owner) return;
  const { notify } = await import("./notify.server");
  await notify([owner], "trades", { title: `Interest in ${name}`, body: `${buyer} is targeting ${name} from your block.`, path: "/trades?tab=market" });
}

export async function setPickBlock(opts: {
  leagueId: string;
  teamId: string;
  pickId: string;
  status: BlockStatus | null;
  note?: string;
  userId: string;
  isCommish: boolean;
}) {
  await assertOwnsTeam(opts.leagueId, opts.teamId, opts.userId, opts.isCommish);
  const db = await admin();
  if (!opts.status) {
    await db.from("trade_block_picks").delete().eq("league_id", opts.leagueId).eq("pick_id", opts.pickId);
    return { status: null };
  }
  await db.from("trade_block_picks").upsert(
    {
      league_id: opts.leagueId,
      team_id: opts.teamId,
      pick_id: opts.pickId,
      status: opts.status,
      note: opts.note ?? "",
      updated_at: new Date().toISOString(),
    },
    { onConflict: "league_id,pick_id" },
  );
  return { status: opts.status };
}

export async function toggleTarget(opts: {
  leagueId: string;
  teamId: string;
  playerId: string;
  userId: string;
  isCommish: boolean;
}) {
  await assertOwnsTeam(opts.leagueId, opts.teamId, opts.userId, opts.isCommish);
  const db = await admin();
  const { data: existing } = await db
    .from("trade_targets")
    .select("id")
    .eq("league_id", opts.leagueId)
    .eq("team_id", opts.teamId)
    .eq("player_id", opts.playerId)
    .maybeSingle();
  if (existing) {
    await db.from("trade_targets").delete().eq("id", existing.id);
    return { targeting: false };
  }
  await db.from("trade_targets").insert({
    league_id: opts.leagueId,
    team_id: opts.teamId,
    player_id: opts.playerId,
  });
  void alertSeller(opts.leagueId, opts.teamId, opts.playerId).catch(() => undefined);
  return { targeting: true };
}

export async function saveWants(opts: {
  leagueId: string;
  teamId: string;
  positions: string[];
  rounds: number[];
  note: string;
  userId: string;
  isCommish: boolean;
}) {
  await assertOwnsTeam(opts.leagueId, opts.teamId, opts.userId, opts.isCommish);
  const db = await admin();
  await db.from("trade_wants").upsert(
    {
      league_id: opts.leagueId,
      team_id: opts.teamId,
      positions: opts.positions,
      rounds: opts.rounds,
      note: opts.note,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "league_id,team_id" },
  );
  return { ok: true };
}


/**
 * Packages from my roster that come closest to matching what I'm asking for,
 * preferring the smallest total value given up. Their untouchables are never
 * suggested, and my own untouchables are never offered.
 */
export async function suggestPackages(opts: {
  leagueId: string;
  myTeamId: string;
  wantValue: number;
  excludeIds: string[];
}): Promise<PackageSuggestion[]> {
  const db = await admin();
  const league = await leagueSport(opts.leagueId);
  const [{ data: spots }, values, { data: entries }] = await Promise.all([
    db.from(isDailySport(league.sport) ? "fantasy_rosters" : "roster_spots").select("player_id").eq("league_id", opts.leagueId).eq("team_id", opts.myTeamId),
    savedValues(opts.leagueId, league.sport).catch(() => null).then((s) => s?.values ?? valueMap(opts.leagueId, league.sport, league.dynasty)),
    db
      .from("trade_block_entries")
      .select("player_id, status")
      .eq("league_id", opts.leagueId)
      .eq("team_id", opts.myTeamId),
  ]);

  const untouchable = new Set(
    (entries ?? []).filter((e) => e.status === "untouchable").map((e) => e.player_id),
  );
  const ids = (spots ?? [])
    .map((s) => s.player_id)
    .filter((id) => !untouchable.has(id) && !opts.excludeIds.includes(id));
  if (ids.length === 0 || opts.wantValue <= 0) return [];

  const { data: players } = isDailySport(league.sport)
    ? await db.from("fantasy_players").select("id, full_name, positions").eq("sport", league.sport).in("id", ids)
    : await db.from("nfl_players").select("id, full_name, position").in("id", ids);
  const byId = new Map((players ?? []).map((p) => [p.id, p]));
  const pool = ids
    .map((id) => ({ id, name: byId.get(id)?.full_name ?? "Player", value: values.get(id) ?? 0 }))
    .filter((p) => p.value > 0)
    .sort((a, b) => b.value - a.value)
    .slice(0, 24);

  const combos: { ids: string[]; names: string[]; value: number }[] = [];
  for (let i = 0; i < pool.length; i += 1) {
    const a = pool[i]!;
    combos.push({ ids: [a.id], names: [a.name], value: a.value });
    for (let j = i + 1; j < pool.length; j += 1) {
      const b = pool[j]!;
      combos.push({ ids: [a.id, b.id], names: [a.name, b.name], value: packageValue([a.value, b.value], opts.wantValue) });
      for (let k = j + 1; k < pool.length; k += 1) {
        const c = pool[k]!;
        const total = packageValue([a.value, b.value, c.value], opts.wantValue);
        if (total > opts.wantValue * 1.6) continue;
        combos.push({ ids: [a.id, b.id, c.id], names: [a.name, b.name, c.name], value: total });
      }
    }
  }

  const scored = combos
    .map((c) => ({
      ...c,
      gap: Math.round((c.value - opts.wantValue) * 10) / 10,
      overpay: Math.max(0, c.value - opts.wantValue),
      miss: Math.abs(c.value - opts.wantValue),
    }))
    .filter((c) => c.miss <= Math.max(isDailySport(league.sport) ? 1.5 : 12, opts.wantValue * 0.28))
    .sort((a, b) => a.miss + a.overpay * 0.4 - (b.miss + b.overpay * 0.4));

  const seen = new Set<string>();
  const out: PackageSuggestion[] = [];
  for (const c of scored) {
    const key = [...c.ids].sort().join("|");
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({
      playerIds: c.ids,
      names: c.names,
      value: Math.round(c.value * 10) / 10,
      gap: c.gap,
      label:
        Math.abs(c.gap) <= (isDailySport(league.sport) ? Math.max(0.5, opts.wantValue * 0.08) : 3)
          ? "Close match"
          : c.gap > 0
            ? "Slight over"
            : "Slight under",
    });
    if (out.length >= 4) break;
  }
  return out;
}
