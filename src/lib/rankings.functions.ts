import { createServerFn } from "@tanstack/react-start";

import { compositeFromGroupScores } from "./positional-composite";
import { db, requireCommissioner, requireMember } from "./session.server";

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
const SEED_QUOTAS: Record<string, number> = { QB: 48, RB: 90, WR: 120, TE: 48, K: 32, DEF: 32 };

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
      return ((data ?? []) as PlayerRow[]).filter((r) => normalizePosition(r.position) === position);
    }),
  );
  const merged = batches.flat();
  merged.sort((a, b) => Number(b.proj_ppr ?? 0) - Number(a.proj_ppr ?? 0));
  return withPositionRanks(merged.map((r, i) => toBoardPlayer(r, i + 1)));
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
    await requireMember();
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
    await requireCommissioner();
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
  await requireCommissioner();
  const supabase = await db();
  await supabase.from("ranking_board_entries").delete().gte("overall_rank", 0);
  return { ok: true };
});

/* ---------------- Automatic team position rankings ---------------- */

/** Floor value for a rostered player who isn't ranked on the board at all. */
const UNRANKED_VALUE = 3;
/** How quickly value decays down a position's ranking. Higher = flatter curve. */
const VALUE_DECAY = 10;

/**
 * A player's strength value, purely from where he sits in his position's
 * ranking: the positional #1 is worth 100, elite tier falls off steeply, and
 * deep-round players are worth almost nothing. A rostered but unranked body
 * still counts a little.
 */
export function rankValue(positionRank: number | null | undefined): number {
  if (!positionRank || positionRank < 1) return UNRANKED_VALUE;
  return 100 * Math.exp(-(positionRank - 1) / VALUE_DECAY);
}

/**
 * How much each additional player at a group counts, best first: the top guy
 * counts fully, the second adds a quarter of his value, and it halves from
 * there. A weak backup adds almost nothing but can never drag a room down, and
 * stacking bodies can't inflate a group either.
 */
const DEPTH_WEIGHTS = [1, 0.25, 0.12, 0.06, 0.03];
function depthWeight(index: number): number {
  return DEPTH_WEIGHTS[index] ?? DEPTH_WEIGHTS[DEPTH_WEIGHTS.length - 1]! / 2 ** (index - DEPTH_WEIGHTS.length + 1);
}

/** Group strength: best player's value plus diminishing credit for the rest. */
export function groupScore(values: number[]): number {
  return [...values]
    .sort((a, b) => b - a)
    .reduce((sum, value, i) => sum + value * depthWeight(i), 0);
}

export interface AutoGroupRank {
  team_id: string;
  position_group: string;
  rank: number;
  /** Strength of the whole group (0-100+ scale, best player anchors it). */
  score: number;
  players: { name: string; rank: number; value: number }[];
}

/**
 * Team position strength from the commissioner's player board. Every rostered
 * QB/RB/WR/TE counts, anchored by the best player at the group with
 * diminishing credit for depth behind him — so a strong QB2 helps, a weak one
 * never hurts, and roster count alone can't inflate a room.
 */

export const autoTeamPositionRanks = createServerFn({ method: "POST" })
  .inputValidator((d: { leagueId: string }) => d)
  .handler(async ({ data }) => {
    await requireMember();
    const supabase = await db();

    const [{ data: teams }, { data: spots }, boardRes] = await Promise.all([
      supabase.from("teams_v2").select("id, name, abbr").eq("league_id", data.leagueId),
      supabase
        .from("roster_spots")
        .select(`team_id, nfl_players(${PLAYER_COLUMNS})`)
        .eq("league_id", data.leagueId),
      supabase
        .from("ranking_board_entries")
        .select("player_id, overall_rank, position, position_rank")
        .order("overall_rank"),
    ]);

    const boardRows = (boardRes.data ?? []) as {
      player_id: string;
      overall_rank: number;
      position: string;
      position_rank: number;
    }[];

    let positionRankByPlayer = new Map<string, number>(
      boardRows.map((r) => [r.player_id, r.position_rank]),
    );
    if (positionRankByPlayer.size === 0) {
      const fallback = await projectionBoard();
      positionRankByPlayer = new Map(fallback.map((p) => [p.player_id, p.position_rank]));
    }

    const teamRows = (teams ?? []) as { id: string; name: string; abbr: string }[];
    const rosterRows = (spots ?? []) as unknown as {
      team_id: string;
      nfl_players: PlayerRow | null;
    }[];

    const groups = ["QB", "RB", "WR", "TE"] as const;
    const byTeamGroup = new Map<string, { name: string; rank: number; value: number }[]>();
    for (const row of rosterRows) {
      const p = row.nfl_players;
      if (!p) continue;
      const group = normalizePosition(p.position);
      if (!(groups as readonly string[]).includes(group)) continue;
      const rank = positionRankByPlayer.get(p.id) ?? 0;
      const key = `${row.team_id}|${group}`;
      const list = byTeamGroup.get(key) ?? [];
      list.push({ name: p.full_name, rank, value: rankValue(rank) });
      byTeamGroup.set(key, list);
    }

    const results: AutoGroupRank[] = [];
    for (const group of groups) {
      const scored = teamRows.map((team) => {
        const list = (byTeamGroup.get(`${team.id}|${group}`) ?? []).sort((a, b) => b.value - a.value);
        const score =
          list.length > 0 ? list.reduce((sum, p) => sum + p.value, 0) / list.length : 0;
        return {
          team_id: team.id,
          position_group: group,
          score: Math.round(score * 10) / 10,
          players: list.map((p) => ({
            name: p.name,
            rank: p.rank,
            value: Math.round(p.value * 10) / 10,
          })),
          rank: 0,
        };
      });
      scored.sort((a, b) => b.score - a.score);
      scored.forEach((row, i) => results.push({ ...row, rank: i + 1 }));
    }

    return {
      teams: teamRows,
      entries: results,
      composite: compositeFromGroupScores(results),
      hasCustomBoard: boardRows.length > 0,
    };
  });
