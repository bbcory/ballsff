import { RANKED_GROUPS } from "./league-types";
import { createServerFn } from "@tanstack/react-start";

import { getLeagueSettings } from "./engine.server";
import {
  bandScores,
  blendBoardOrder,
  marketFlag,
  replacementLevels,
  scoreTeamRooms,
  VALUE_GROUPS,
  type PlayerRole,
  type RoomResult,
  type ValuedPlayer,
} from "./player-value";
import { loadPlayerValues, marketPositionRanks, refreshMarketValues } from "./player-value.server";
import { compositeFromSurplus } from "./positional-composite";
import { db, requireCommissioner, requireMember, requireSiteAdmin } from "./session.server";


export interface BoardPlayer {
  player_id: string;
  overall_rank: number;
  position: string;
  position_rank: number;
  note: string;
  prev_overall_rank: number | null;
  full_name: string;
  nfl_team: string;
  headshot_url: string | null;
  injury_status: string;
  proj_ppr: number;
}

const BOARD_POSITIONS = ["QB", "RB", "WR", "TE", "K", "DEF"] as const;

function normalizePosition(raw: string | null | undefined) {
  const p = (raw ?? "").toUpperCase();
  if (p === "DST" || p === "D/ST" || p === "DEF") return "DEF";
  if (p === "PK") return "K";
  return p;
}

type PlayerRow = {
  id: string;
  full_name: string;
  position: string | null;
  nfl_team: string | null;
  headshot_url: string | null;
  injury_status: string | null;
  proj_ppr: number | null;
};

const PLAYER_COLUMNS = "id, full_name, position, nfl_team, headshot_url, injury_status, proj_ppr";

function toBoardPlayer(row: PlayerRow, overall: number, extra?: Partial<BoardPlayer>): BoardPlayer {
  return {
    player_id: row.id,
    overall_rank: overall,
    position: normalizePosition(row.position),
    position_rank: 0,
    note: "",
    prev_overall_rank: null,
    full_name: row.full_name,
    nfl_team: (row.nfl_team ?? "").toUpperCase(),
    headshot_url: row.headshot_url,
    injury_status: row.injury_status ?? "",
    proj_ppr: Number(row.proj_ppr ?? 0),
    ...extra,
  };
}

function withPositionRanks(list: BoardPlayer[]): BoardPlayer[] {
  const counters = new Map<string, number>();
  return list.map((p, i) => {
    const next = (counters.get(p.position) ?? 0) + 1;
    counters.set(p.position, next);
    return { ...p, overall_rank: i + 1, position_rank: next };
  });
}

/** Per-position seeding quotas so every group has real depth on the board. */
const SEED_QUOTAS: Record<string, number> = { QB: 80, RB: 90, WR: 120, TE: 48, K: 32, DEF: 32 };

/**
 * Past this many players per position, only bodies the model actually expects
 * to produce stay on the board — that keeps real backup quarterbacks in while
 * leaving third-stringers out.
 */
const PLAYING_FLOOR: Record<string, number> = { QB: 32, RB: 60, WR: 80, TE: 32, K: 32, DEF: 32 };

/**
 * The automatic board: the deepest active fantasy-relevant players at every
 * position (including low/zero-projection bodies), ordered by projected PPR.
 */
async function projectionBoard(): Promise<BoardPlayer[]> {
  const supabase = await db();
  const batches = await Promise.all(
    Object.entries(SEED_QUOTAS).map(async ([position, quota]) => {
      const { data } = await supabase
        .from("nfl_players")
        .select(PLAYER_COLUMNS)
        .eq("is_fantasy", true)
        .eq("is_active", true)
        .eq("position", position)
        .order("proj_ppr", { ascending: false, nullsFirst: false })
        .limit(quota);
      const floor = PLAYING_FLOOR[position] ?? quota;
      return ((data ?? []) as PlayerRow[])
        .filter((r) => normalizePosition(r.position) === position)
        .filter((r, i) => i < floor || Number(r.proj_ppr ?? 0) > 0);
    }),
  );
  const merged = batches.flat();
  const { overallValueOrder, anchorsFromAdp } = await import("./overall-board");
  const { data: adpRows } = await supabase.from("nfl_players").select("position, adp_ppr").eq("is_active", true).eq("is_fantasy", true).lt("adp_ppr", 999).order("adp_ppr").limit(400);
  const anchors = anchorsFromAdp(((adpRows ?? []) as { position: string; adp_ppr: number | null }[]).map((r) => ({ position: normalizePosition(r.position), adp: r.adp_ppr })));
  const ordered = overallValueOrder(
    merged.map((r) => ({ row: r, position: normalizePosition(r.position), points: Number(r.proj_ppr ?? 0) })),
    anchors,
  ).map((x) => x.row);
  return withPositionRanks(ordered.map((r, i) => toBoardPlayer(r, i + 1)));
}

/** Saved board when one exists, otherwise the projection board. */
export const getRankingBoard = createServerFn({ method: "GET" }).handler(async () => {
  await requireMember();
  const supabase = await db();
  const { data } = await supabase
    .from("ranking_board_entries")
    .select(`overall_rank, position, position_rank, note, prev_overall_rank, nfl_players(${PLAYER_COLUMNS})`)
    .order("overall_rank");

  const rows = (data ?? []) as unknown as {
    overall_rank: number;
    position: string;
    position_rank: number;
    note: string;
    prev_overall_rank: number | null;
    nfl_players: PlayerRow | null;
  }[];

  const saved = rows
    .filter((r) => r.nfl_players)
    .map((r) =>
      toBoardPlayer(r.nfl_players!, r.overall_rank, {
        position: r.position || normalizePosition(r.nfl_players!.position),
        position_rank: r.position_rank,
        note: r.note,
        prev_overall_rank: r.prev_overall_rank,
      }),
    );

  if (saved.length > 0) return { source: "custom" as const, players: saved };
  return { source: "projections" as const, players: await projectionBoard() };
});

/** The untouched projection order, for the "reset to projections" button. */
export const getProjectionBoard = createServerFn({ method: "GET" }).handler(async () => {
  await requireMember();
  return { players: await projectionBoard() };
});

/** Player search for adding someone who isn't on the board yet. */
export const searchRankablePlayers = createServerFn({ method: "POST" })
  .inputValidator((d: { search: string; position?: string }) => d)
  .handler(async ({ data }) => {
    await requireSiteAdmin();
    const supabase = await db();
    const term = (data.search ?? "").trim();
    if (term.length < 2) return { players: [] as BoardPlayer[] };
    let query = supabase
      .from("nfl_players")
      .select(PLAYER_COLUMNS)
      .eq("is_fantasy", true)
      .ilike("search_name", `%${term.toLowerCase()}%`)
      .order("proj_ppr", { ascending: false })
      .limit(25);
    const pos = normalizePosition(data.position);
    if (pos) query = query.eq("position", pos);
    const { data: rows } = await query;
    return { players: ((rows ?? []) as PlayerRow[]).map((r, i) => toBoardPlayer(r, i + 1)) };
  });

/** Replace the whole board in one save, remembering where each player sat before. */
export const saveRankingBoard = createServerFn({ method: "POST" })
  .inputValidator((d: { players: { player_id: string; note?: string }[] }) => d)
  .handler(async ({ data }) => {
    await requireSiteAdmin();
    const supabase = await db();

    const ordered = (data.players ?? []).filter((p) => p.player_id);
    if (ordered.length === 0) throw new Error("Add at least one player before saving.");

    const ids = ordered.map((p) => p.player_id);
    const { data: playerRows } = await supabase
      .from("nfl_players")
      .select(PLAYER_COLUMNS)
      .in("id", ids);
    const byId = new Map(((playerRows ?? []) as PlayerRow[]).map((r) => [r.id, r]));

    const { data: existing } = await supabase
      .from("ranking_board_entries")
      .select("player_id, overall_rank");
    const prevById = new Map(
      ((existing ?? []) as { player_id: string; overall_rank: number }[]).map((r) => [
        r.player_id,
        r.overall_rank,
      ]),
    );

    const counters = new Map<string, number>();
    const rows = ordered
      .filter((p) => byId.has(p.player_id))
      .map((p, index) => {
        const player = byId.get(p.player_id)!;
        const position = normalizePosition(player.position);
        const positionRank = (counters.get(position) ?? 0) + 1;
        counters.set(position, positionRank);
        const prev = prevById.get(p.player_id);
        return {
          player_id: p.player_id,
          overall_rank: index + 1,
          position,
          position_rank: positionRank,
          note: (p.note ?? "").slice(0, 160),
          prev_overall_rank: prev ?? null,
          updated_at: new Date().toISOString(),
        };
      });

    const { backupCurrentBoard } = await import("./rank-backups.server");
    await backupCurrentBoard("Before save");
    await supabase.from("ranking_board_entries").delete().gte("overall_rank", 0);
    const { error } = await supabase.from("ranking_board_entries").insert(rows);
    if (error) throw new Error(error.message);

    // Keep a snapshot so old boards stay readable in the archive.
    const stamp = new Date().toLocaleDateString("en-US", { month: "short", day: "numeric" });
    await supabase.from("player_ranking_snapshots").insert({
      label: `Commissioner board — ${stamp}`,
      source: "commissioner",
      player_count: rows.length,
      players: rows.map((r) => ({
        rank: r.overall_rank,
        name: byId.get(r.player_id)?.full_name ?? "",
        position: r.position,
        nfl_team: (byId.get(r.player_id)?.nfl_team ?? "").toUpperCase(),
        tier: "",
        source: "commissioner",
      })),
    });

    return { ok: true, count: rows.length };
  });

/** Wipe the custom board so everything falls back to projections again. */
export const resetRankingBoard = createServerFn({ method: "POST" }).handler(async () => {
  await requireSiteAdmin();
  const supabase = await db();
  const { backupCurrentBoard } = await import("./rank-backups.server");
  await backupCurrentBoard("Before reset");
  await supabase.from("ranking_board_entries").delete().gte("overall_rank", 0);
  return { ok: true };
});

/** Recent versions of the board, newest first, with player details for restoring. */
export const listBoardBackups = createServerFn({ method: "POST" }).handler(async () => {
  await requireSiteAdmin();
  const { readBackups } = await import("./rank-backups.server");
  const list = await readBackups();
  const supabase = await db();
  const ids = [...new Set(list.flatMap((b) => b.players.map((p) => p.player_id)))];
  const byId = new Map<string, PlayerRow>();
  for (let i = 0; i < ids.length; i += 200) {
    const { data } = await supabase.from("nfl_players").select(PLAYER_COLUMNS).in("id", ids.slice(i, i + 200));
    for (const r of (data ?? []) as PlayerRow[]) byId.set(r.id, r);
  }
  return list.map((b) => {
    const players = b.players
      .filter((p) => byId.has(p.player_id))
      .map((p, i) => toBoardPlayer(byId.get(p.player_id)!, i + 1, { note: p.note }));
    return { at: b.at, reason: b.reason, players: withPositionRanks(players) };
  });
});

/* ---------------- Automatic team position rankings ---------------- */

export interface AutoGroupRank {
  team_id: string;
  position_group: string;
  rank: number;
  /** Room strength on the familiar 55-100 band. */
  score: number;
  /** Raw points above replacement the room is worth. */
  surplus: number;
  players: {
    name: string;
    rank: number;
    value: number;
    ros: number;
    role: PlayerRole;
    offMarket: boolean;
  }[];
}

/** Refresh the cached public market values used as a sanity check. */
export const refreshMarketValueCache = createServerFn({ method: "POST" }).handler(async () => {
  await requireCommissioner();
  return refreshMarketValues();
});

/**
 * Team position strength measured in projected points above replacement for
 * this league's exact settings. Your board sets the order within a position,
 * the projections set the size of the gaps, and each room is scored by the
 * lineup it actually fields: starters full value, the flex to the best
 * leftover, bench bodies as thin insurance.
 */
export const autoTeamPositionRanks = createServerFn({ method: "POST" })
  .inputValidator((d: { leagueId: string }) => d)
  .handler(async ({ data }) => {
    await requireMember();
    const supabase = await db();
    const { data: lg } = await supabase.from("leagues").select("sport").eq("id", data.leagueId).maybeSingle();
    if ((await import("./fantasy-sports")).isDailySport(lg?.sport)) return (await import("./hoops.server")).getHoopsTeamRanks(data.leagueId);
    const settings = await getLeagueSettings(data.leagueId);

    const [{ data: teams }, { data: spots }, boardRes, values, market] = await Promise.all([
      supabase.from("teams_v2").select("id, name, abbr").eq("league_id", data.leagueId),
      supabase
        .from("roster_spots")
        .select(`team_id, nfl_players(${PLAYER_COLUMNS})`)
        .eq("league_id", data.leagueId),
      supabase
        .from("ranking_board_entries")
        .select("player_id, overall_rank, position, position_rank")
        .order("overall_rank"),
      loadPlayerValues(settings),
      marketPositionRanks(),
    ]);

    const boardRows = (boardRes.data ?? []) as {
      player_id: string;
      overall_rank: number;
      position: string;
      position_rank: number;
    }[];

    let boardEntries = boardRows.map((r) => ({
      player_id: r.player_id,
      position: normalizePosition(r.position),
      position_rank: r.position_rank,
    }));
    if (boardEntries.length === 0) {
      const fallback = await projectionBoard();
      boardEntries = fallback.map((p) => ({
        player_id: p.player_id,
        position: normalizePosition(p.position),
        position_rank: p.position_rank,
      }));
    }
    const boardRankByPlayer = new Map(boardEntries.map((r) => [r.player_id, r.position_rank]));

    const teamRows = (teams ?? []) as { id: string; name: string; abbr: string }[];
    const rosterRows = (spots ?? []) as unknown as { team_id: string; nfl_players: PlayerRow | null }[];

    // Board order decides who is ahead; projections decide by how much.
    const byPosition = new Map<string, { id: string; ros: number; boardRank: number }[]>();
    for (const entry of boardEntries) {
      const list = byPosition.get(entry.position) ?? [];
      list.push({
        id: entry.player_id,
        ros: values.ros.get(entry.player_id) ?? 0,
        boardRank: entry.position_rank,
      });
      byPosition.set(entry.position, list);
    }
    const blended = new Map<string, number>();
    for (const list of byPosition.values()) {
      for (const [id, value] of blendBoardOrder(list)) blended.set(id, value);
    }


    const levels = replacementLevels(values.pool, settings.slots, settings.teamCount);

    const byTeam = new Map<string, ValuedPlayer[]>();
    for (const row of rosterRows) {
      const p = row.nfl_players;
      if (!p) continue;
      const group = normalizePosition(p.position);
      const ros = blended.get(p.id) ?? values.ros.get(p.id) ?? 0;
      const list = byTeam.get(row.team_id) ?? [];
      list.push({
        id: p.id,
        name: p.full_name,
        position: group,
        ros,
        vor: Math.max(0, Math.round((ros - (levels[group] ?? 0)) * 10) / 10),
        boardRank: boardRankByPlayer.get(p.id) ?? 0,
      });
      byTeam.set(row.team_id, list);
    }

    const rooms = new Map<string, Record<string, RoomResult>>();
    for (const team of teamRows) {
      rooms.set(team.id, scoreTeamRooms(byTeam.get(team.id) ?? [], settings.slots));
    }

    const results: AutoGroupRank[] = [];
    for (const group of VALUE_GROUPS) {
      const raws = teamRows.map((t) => rooms.get(t.id)?.[group]?.raw ?? 0);
      const band = bandScores(raws);
      const scored = teamRows.map((team) => {
        const room = rooms.get(team.id)?.[group];
        const raw = room?.raw ?? 0;
        return {
          team_id: team.id,
          position_group: group as string,
          surplus: raw,
          score: band(raw),
          players: (room?.players ?? []).map((p) => ({
            name: p.name,
            rank: p.boardRank,
            value: p.contribution,
            ros: p.ros,
            role: p.role,
            offMarket: marketFlag(p.boardRank, market.get(p.id)),
          })),
          rank: 0,
        };
      });
      scored.sort((a, b) => b.surplus - a.surplus);
      scored.forEach((row, i) => results.push({ ...row, rank: i + 1 }));
    }

    // Lineup-first strength model drives the grades and order.
    const ts = await import("./team-strength.server");
    const strength = await ts.computeLeagueStrength(data.leagueId).catch(() => null);
    let composite: (ReturnType<typeof compositeFromSurplus>[number] & Partial<import("./team-strength").StrengthDetail>)[] = compositeFromSurplus(results);
    if (strength?.teams.length) {
      const prior = await ts.snapshotAndPrior(data.leagueId, strength).catch(() => new Map<string, number>());
      const byTeam = new Map(strength.teams.map((t) => [t.team_id, t]));
      for (const group of VALUE_GROUPS) {
        const rowsG = results.filter((r) => r.position_group === group);
        for (const r of rowsG) r.score = byTeam.get(r.team_id)?.grades[group] ?? r.score;
        rowsG.sort((a, b) => b.score - a.score || b.surplus - a.surplus).forEach((r, i) => (r.rank = i + 1));
      }
      composite = strength.teams.map((t) => ({
        team_id: t.team_id,
        rank: t.rank,
        avgRank: 0,
        score: t.score,
        delta: prior.has(t.team_id) ? prior.get(t.team_id)! - t.rank : null,
        starters: t.starters,
        depth: t.depth,
        assets: t.assets,
        upside: t.upside,
        grades: t.grades,
        benchProfile: t.benchProfile,
        why: t.why,
        lineup: t.lineup,
        bench: t.bench.slice(0, 8),
        byeCrunch: t.byeCrunch,
      }));
    }

    return {
      teams: teamRows,
      entries: results,
      composite,
      hasCustomBoard: boardRows.length > 0,
      groups: [...RANKED_GROUPS] as string[],
    };
  });


/** Site admin only: ESPN consensus, projection, production and engine ranks for the board editor. */
export const getRankAssist = createServerFn({ method: "POST" }).handler(async () => {
  await requireSiteAdmin();
  const { buildRankAssist } = await import("./rank-assist.server");
  return buildRankAssist((await db()) as never);
});

/**
 * Dynasty rankings — readable by any signed-in league member. With a football
 * dynasty league's id the board uses that league's scoring, lineup and size,
 * so it matches the league's draft room exactly.
 */
export const getDynastyRankings = createServerFn({ method: "POST" })
  .inputValidator((d: { sport: "nfl" | "nba" | "nhl" | "mlb"; superflex?: boolean; leagueId?: string | null }) => ({ sport: (["nba", "nhl", "mlb"].includes(d.sport) ? d.sport : "nfl") as "nfl" | "nba" | "nhl" | "mlb", superflex: !!d.superflex, leagueId: d.leagueId ? String(d.leagueId).slice(0, 40) : null }))
  .handler(async ({ data }) => {
    await requireMember();
    const { nflDynastyBoard, nbaDynastyBoard, dailyDynastyBoard } = await import("./dynasty-rank.server");
    if (data.sport !== "nfl") {
      const rows = data.sport === "nba" ? await nbaDynastyBoard() : await dailyDynastyBoard(data.sport);
      return { sport: data.sport, rows: rows.slice(0, 300), league: false };
    }
    let settings: Awaited<ReturnType<typeof getLeagueSettings>> | null = null;
    if (data.leagueId) {
      const conn = await db();
      const { data: lg } = await conn.from("leagues").select("sport, league_format").eq("id", data.leagueId).maybeSingle();
      if (lg && (lg.sport ?? "nfl") === "nfl" && lg.league_format === "dynasty") settings = await getLeagueSettings(data.leagueId).catch(() => null);
    }
    const superflex = settings ? settings.slots.some((s) => (s.slot === "SUPERFLEX" && s.count > 0) || (s.slot === "QB" && s.count > 1)) : data.superflex;
    const rows = await nflDynastyBoard(settings ? { superflex, settings } : { superflex });
    return { sport: data.sport, rows: rows.slice(0, 300), league: !!settings, superflex };
  });

/** Site admin only: move one player up or down the football dynasty board (−40%..+40%, 0 clears it). */
export const setDynastyAdjust = createServerFn({ method: "POST" })
  .inputValidator((d: { playerId: string; pct: number }) => ({ playerId: String(d.playerId).slice(0, 64), pct: Math.max(-40, Math.min(40, Math.round(Number(d.pct) || 0))) }))
  .handler(async ({ data }) => {
    await requireSiteAdmin();
    const { saveDynastyAdjustment } = await import("./dynasty-rank.server");
    await saveDynastyAdjustment(data.playerId, data.pct);
    return { ok: true };
  });
