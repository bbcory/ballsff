/**
 * Trade hub data: who is shopping whom, untouchables, wants, targets and
 * dynasty picks on the block. Everything here is public inside one league.
 */
import { getLeagueSettings } from "./engine.server";
import { loadPlayerValues, normalizeGroup } from "./player-value.server";

export type BlockStatus = "shopping" | "listening" | "untouchable";

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

export interface HubPlayer {
  playerId: string;
  teamId: string;
  name: string;
  position: string;
  nflTeam: string;
  headshot: string | null;
  injury: string;
  value: number;
  status: BlockStatus | null;
  note: string;
  targetedBy: string[];
}

export interface HubPick {
  pickId: string;
  teamId: string;
  season: number;
  round: number;
  label: string;
  status: BlockStatus | null;
  note: string;
}

export interface HubWant {
  teamId: string;
  positions: string[];
  rounds: number[];
  note: string;
}

export interface TradeHub {
  myTeamId: string | null;
  isCommish: boolean;
  dynasty: boolean;
  teams: { id: string; name: string; abbr: string }[];
  players: HubPlayer[];
  picks: HubPick[];
  wants: HubWant[];
  targets: { teamId: string; playerId: string }[];
  counts: { onBlock: number; untouchable: number; offersForMe: number; myListed: number };
}

/** Rest-of-season value above positional replacement, in this league's scoring. */
async function valueMap(leagueId: string): Promise<Map<string, number>> {
  try {
    const settings = await getLeagueSettings(leagueId);
    const { ros, pool } = await loadPlayerValues(settings);
    const replacement: Record<string, number> = {};
    for (const [group, list] of Object.entries(pool)) {
      const idx = Math.min(list.length - 1, Math.max(0, Math.floor(list.length * 0.45)));
      replacement[group] = list[idx] ?? 0;
    }
    const out = new Map<string, number>();
    for (const [id, v] of ros) out.set(id, Math.round(v * 10) / 10);
    return Object.keys(replacement).length ? out : out;
  } catch {
    return new Map();
  }
}

export async function getTradeHub(leagueId: string, userId: string, role: string): Promise<TradeHub> {
  const db = await admin();
  const isCommish = role === "commissioner" || role === "co_commissioner";

  const [teamsRes, spotsRes, entriesRes, targetsRes, wantsRes, pickRes, blockPickRes, tradesRes] =
    await Promise.all([
      db.from("teams_v2").select("id, name, abbr, owner_user_id").eq("league_id", leagueId),
      db.from("roster_spots").select("player_id, team_id").eq("league_id", leagueId),
      db.from("trade_block_entries").select("team_id, player_id, status, note").eq("league_id", leagueId),
      db.from("trade_targets").select("team_id, player_id").eq("league_id", leagueId),
      db.from("trade_wants").select("team_id, positions, rounds, note").eq("league_id", leagueId),
      db
        .from("dynasty_pick_assets")
        .select("id, current_team_id, season, round")
        .eq("league_id", leagueId)
        .eq("voided", false)
        .is("used_player_id", null),
      db.from("trade_block_picks").select("pick_id, status, note").eq("league_id", leagueId),
      db.from("league_trades").select("to_team_id, status").eq("league_id", leagueId),
    ]);

  const teams = (teamsRes.data ?? []).map((t) => ({
    id: t.id,
    name: t.name,
    abbr: t.abbr ?? "",
  }));
  const myTeamId = (teamsRes.data ?? []).find((t) => t.owner_user_id === userId)?.id ?? null;

  const spots = spotsRes.data ?? [];
  const ids = spots.map((s) => s.player_id);
  const [players, values] = await Promise.all([
    ids.length
      ? db
          .from("nfl_players")
          .select("id, full_name, position, nfl_team, headshot_url, injury_status")
          .in("id", ids)
          .then((r) => r.data ?? [])
      : Promise.resolve([]),
    valueMap(leagueId),
  ]);

  const infoById = new Map(players.map((p) => [p.id, p]));
  const entryBy = new Map(
    (entriesRes.data ?? []).map((e) => [e.player_id, { status: e.status as BlockStatus, note: e.note ?? "" }]),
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
    const entry = entryBy.get(s.player_id) ?? null;
    return [
      {
        playerId: s.player_id,
        teamId: s.team_id,
        name: info.full_name,
        position: normalizeGroup(info.position),
        nflTeam: info.nfl_team ?? "",
        headshot: info.headshot_url ?? null,
        injury: info.injury_status ?? "",
        value: values.get(s.player_id) ?? 0,
        status: entry?.status ?? null,
        note: entry?.note ?? "",
        targetedBy: targetsByPlayer.get(s.player_id) ?? [],
      },
    ];
  });
  hubPlayers.sort((a, b) => b.value - a.value);

  const pickStatus = new Map(
    (blockPickRes.data ?? []).map((p) => [p.pick_id, { status: p.status as BlockStatus, note: p.note ?? "" }]),
  );
  const picks: HubPick[] = (pickRes.data ?? []).map((p) => {
    const s = pickStatus.get(p.id) ?? null;
    return {
      pickId: p.id,
      teamId: p.current_team_id,
      season: p.season,
      round: p.round,
      label: `${p.season} Round ${p.round}`,
      status: s?.status ?? null,
      note: s?.note ?? "",
    };
  });
  picks.sort((a, b) => a.season - b.season || a.round - b.round);

  const wants: HubWant[] = (wantsRes.data ?? []).map((w) => ({
    teamId: w.team_id,
    positions: w.positions ?? [],
    rounds: w.rounds ?? [],
    note: w.note ?? "",
  }));

  const offersForMe = (tradesRes.data ?? []).filter(
    (t) => t.to_team_id === myTeamId && (t.status === "pending" || t.status === "in_review"),
  ).length;

  return {
    myTeamId,
    isCommish,
    dynasty: picks.length > 0,
    teams,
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
  const { data } = await db.from("teams_v2").select("owner_user_id").eq("id", teamId).maybeSingle();
  if (!data || data.owner_user_id !== userId) throw new Error("That is not your team.");
}

export async function setBlockStatus(opts: {
  leagueId: string;
  teamId: string;
  playerId: string;
  status: BlockStatus | null;
  note?: string;
  userId: string;
  isCommish: boolean;
}) {
  await assertOwnsTeam(opts.leagueId, opts.teamId, opts.userId, opts.isCommish);
  const db = await admin();
  if (!opts.status) {
    await db
      .from("trade_block_entries")
      .delete()
      .eq("league_id", opts.leagueId)
      .eq("player_id", opts.playerId);
    await db
      .from("roster_spots")
      .update({ trade_block: false })
      .eq("league_id", opts.leagueId)
      .eq("player_id", opts.playerId);
    return { status: null };
  }
  await db.from("trade_block_entries").upsert(
    {
      league_id: opts.leagueId,
      team_id: opts.teamId,
      player_id: opts.playerId,
      status: opts.status,
      note: opts.note ?? "",
      updated_at: new Date().toISOString(),
    },
    { onConflict: "league_id,player_id" },
  );
  await db
    .from("roster_spots")
    .update({ trade_block: opts.status !== "untouchable" })
    .eq("league_id", opts.leagueId)
    .eq("player_id", opts.playerId);
  return { status: opts.status };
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

export interface PackageSuggestion {
  playerIds: string[];
  names: string[];
  value: number;
  gap: number;
  label: string;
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
  const [{ data: spots }, values, { data: entries }] = await Promise.all([
    db.from("roster_spots").select("player_id").eq("league_id", opts.leagueId).eq("team_id", opts.myTeamId),
    valueMap(opts.leagueId),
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

  const { data: players } = await db
    .from("nfl_players")
    .select("id, full_name, position")
    .in("id", ids);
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
      combos.push({ ids: [a.id, b.id], names: [a.name, b.name], value: a.value + b.value });
      for (let k = j + 1; k < pool.length; k += 1) {
        const c = pool[k]!;
        const total = a.value + b.value + c.value;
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
    .filter((c) => c.miss <= Math.max(12, opts.wantValue * 0.28))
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
        Math.abs(c.gap) <= 3
          ? "Even money"
          : c.gap > 0
            ? `You give ${c.gap} more`
            : `You give ${Math.abs(c.gap)} less`,
    });
    if (out.length >= 4) break;
  }
  return out;
}
