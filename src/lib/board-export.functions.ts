/**
 * Draft board export: the league's full draft board (the same order live
 * picks, autopick and mocks use — getEnrichedBoard over rankedNflDraftPool),
 * including players already drafted, so a member can save or share it.
 */
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { ExportBoardRow } from "./board-export";

const Input = z.object({
  leagueId: z.string().uuid(),
  limit: z.number().int().min(25).max(400),
});

export const exportDraftBoard = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => Input.parse(d))
  .handler(async ({ data, context }): Promise<{ rows: Omit<ExportBoardRow, "draftedBy">[]; ids: string[] }> => {
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const { data: member } = await db
      .from("league_members")
      .select("role")
      .eq("league_id", data.leagueId)
      .eq("user_id", context.userId)
      .eq("status", "active")
      .maybeSingle();
    if (!member) throw new Error("You are not in this league.");

    const { data: lg } = await db.from("leagues").select("sport").eq("id", data.leagueId).maybeSingle();
    const { isDailySport } = await import("./fantasy-sports");
    if (isDailySport(lg?.sport)) throw new Error("Board export is for football leagues for now.");

    const { getEnrichedBoard } = await import("./draft-board.server");
    const board = await getEnrichedBoard(data.leagueId, data.limit, true);
    return {
      ids: board.map((p) => p.id),
      rows: board.map((p, i) => ({
        rank: i + 1,
        name: p.name,
        position: p.position,
        nflTeam: p.nflTeam,
        age: p.age ?? null,
        bye: p.bye,
        tierLabel: p.tierLabel,
        dynastyValue: p.basis === "dynasty" ? p.dynastyValue ?? null : null,
        proj: p.proj,
        injury: p.injury,
      })),
    };
  });
