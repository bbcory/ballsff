import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { db, requireMember, requireSiteAdmin } from "./session.server";

export interface NbaBoardRow {
  id: string;
  name: string;
  team: string | null;
  positions: string[];
  headshot: string | null;
  injury: string | null;
  age: number | null;
  proj: number;
  gp: number;
  engineRank: number;
  dynastyRank: number | null;
  boardRank: number | null;
}

/** Published basketball board + reference numbers. Readable by any signed-in member. */
const sportArg = z.object({ sport: z.enum(["nba", "nhl", "mlb", "ncaaf"]).default("nba") });
const boardTable = (sport: string) => (sport === "nba" ? "nba_rank_board" : "daily_rank_board");

export const getNbaRankBoard = createServerFn({ method: "POST" })
  .inputValidator((d) => sportArg.parse(d ?? {}))
  .handler(async ({ data }) => {
  await requireMember();
  const conn = (await db()) as never;
  const { loadPool, boardRanks } = await import("./hoops.server");
  const { nbaDynastyBoard, dailyDynastyBoard } = await import("./dynasty-rank.server");
  const { FANTASY_SPORTS } = await import("./fantasy-sports");
  const [pool, board, dyn] = await Promise.all([
    loadPool(conn, FANTASY_SPORTS[data.sport].defaultPoints as Record<string, number>, data.sport),
    boardRanks(conn, data.sport),
    data.sport === "nba" ? nbaDynastyBoard() : dailyDynastyBoard(data.sport),
  ]);
  const dynRank = new Map(dyn.map((r) => [r.id, r.dynastyRank]));
  const rows: NbaBoardRow[] = pool.slice(0, 400).map((p) => ({
    id: p.id,
    name: p.name,
    team: p.team,
    positions: p.positions,
    headshot: p.headshot,
    injury: p.injury,
    age: p.age,
    proj: p.proj,
    gp: p.gp,
    engineRank: p.rank,
    dynastyRank: dynRank.get(p.id) ?? null,
    boardRank: board.get(p.id) ?? null,
  }));
  // Board players outside the top 400 still show.
  for (const [id, rank] of board) if (!rows.some((r) => r.id === id)) {
    const p = pool.find((x) => x.id === id);
    if (p) rows.push({ id, name: p.name, team: p.team, positions: p.positions, headshot: p.headshot, injury: p.injury, age: p.age, proj: p.proj, gp: p.gp, engineRank: p.rank, dynastyRank: dynRank.get(id) ?? null, boardRank: rank });
  }
  return { rows, published: board.size > 0 };
});

/** Site admin only: save the full ordered board. */
export const saveNbaRankBoard = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ ids: z.array(z.string().min(1)).max(500), sport: z.enum(["nba", "nhl", "mlb", "ncaaf"]).default("nba") }).parse(d))
  .handler(async ({ data }) => {
    await requireSiteAdmin();
    const conn = (await db()) as any;
    const t = boardTable(data.sport);
    if (data.sport === "nba") await conn.from(t).delete().neq("player_id", "");
    else await conn.from(t).delete().eq("sport", data.sport);
    const rows = data.ids.map((id, i) => ({ player_id: id, rank: i + 1, updated_at: new Date().toISOString(), ...(data.sport === "nba" ? {} : { sport: data.sport }) }));
    if (rows.length) {
      const { error } = await conn.from(t).insert(rows);
      if (error) throw new Error(error.message);
    }
    return { ok: true, count: rows.length };
  });

/** Site admin only: clear the board (draft rooms fall back to the engine). */
export const resetNbaRankBoard = createServerFn({ method: "POST" })
  .inputValidator((d) => sportArg.parse(d ?? {}))
  .handler(async ({ data }) => {
  await requireSiteAdmin();
  const conn = (await db()) as any;
  if (data.sport === "nba") await conn.from("nba_rank_board").delete().neq("player_id", "");
  else await conn.from("daily_rank_board").delete().eq("sport", data.sport);
  return { ok: true };
});
