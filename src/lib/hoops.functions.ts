import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const id = z.string().uuid();
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

export const getHoopsHubFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ leagueId: id, day: day.optional(), week: z.number().int().min(1).max(30).optional(), viewTeamId: id.optional() }).parse(d))
  .handler(async ({ data, context }) => {
    const { getHoopsHub } = await import("./hoops.server");
    return JSON.parse(JSON.stringify(await getHoopsHub(data.leagueId, context.userId, data)));
  });

export const startHoopsDraftFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ leagueId: id, rounds: z.number().int().optional(), seconds: z.number().int().optional() }).parse(d))
  .handler(async ({ data, context }) => {
    const { startHoopsDraft } = await import("./hoops.server");
    return startHoopsDraft(data.leagueId, context.userId, data);
  });

export const makeHoopsPickFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ leagueId: id, playerId: z.string().min(1) }).parse(d))
  .handler(async ({ data, context }) => {
    const { makeHoopsPick } = await import("./hoops.server");
    return makeHoopsPick(data.leagueId, context.userId, data.playerId);
  });

const slot = z.object({ slot: z.string(), index: z.number().int(), playerId: z.string().nullable() });

export const saveHoopsLineupFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ leagueId: id, teamId: id, day, slots: z.array(slot).max(40) }).parse(d))
  .handler(async ({ data, context }) => {
    const { saveHoopsLineup } = await import("./hoops.server");
    return saveHoopsLineup(data.leagueId, context.userId, data.teamId, data.day, data.slots);
  });

export const startActiveHoopsFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ leagueId: id, teamId: id, day }).parse(d))
  .handler(async ({ data, context }) => {
    const { startActiveHoops } = await import("./hoops.server");
    return startActiveHoops(data.leagueId, context.userId, data.teamId, data.day);
  });

export const startActiveHoopsWeekFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ leagueId: id, teamId: id, week: z.number().int().min(1).max(40) }).parse(d))
  .handler(async ({ data, context }) => {
    const { startActiveHoopsWeek } = await import("./hoops.server");
    return startActiveHoopsWeek(data.leagueId, context.userId, data.teamId, data.week);
  });

export const hoopsAddDropFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ leagueId: id, teamId: id, addId: z.string(), dropId: z.string().nullable() }).parse(d))
  .handler(async ({ data, context }) => {
    const { hoopsAddDrop } = await import("./hoops.server");
    return hoopsAddDrop(data.leagueId, context.userId, data.teamId, data.addId, data.dropId);
  });

export const proposeHoopsTradeFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z.object({ leagueId: id, fromTeam: id, toTeam: id, send: z.array(z.string()).max(10), receive: z.array(z.string()).max(10), sendPicks: z.array(id).max(12).default([]), receivePicks: z.array(id).max(12).default([]), note: z.string().max(300) }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const { proposeHoopsTrade } = await import("./hoops.server");
    return proposeHoopsTrade(data.leagueId, context.userId, data.fromTeam, data.toTeam, data.send, data.receive, data.note, data.sendPicks, data.receivePicks);
  });

export const respondHoopsTradeFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ leagueId: id, tradeId: id, action: z.enum(["accept", "reject", "cancel"]) }).parse(d))
  .handler(async ({ data, context }) => {
    const { respondHoopsTrade } = await import("./hoops.server");
    return respondHoopsTrade(data.leagueId, context.userId, data.tradeId, data.action);
  });

export const startHoopsRookieDraftFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ leagueId: id, seconds: z.number().int().optional() }).parse(d))
  .handler(async ({ data, context }) => {
    const { startHoopsRookieDraft } = await import("./hoops.server");
    return startHoopsRookieDraft(data.leagueId, context.userId, data.seconds);
  });

export const getHoopsProjectionsFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ leagueId: id, day }).parse(d))
  .handler(async ({ data, context }) => {
    const { getHoopsProjections } = await import("./hoops.server");
    return JSON.parse(JSON.stringify(await getHoopsProjections(data.leagueId, context.userId, data.day)));
  });

/** Every draft-room action for basketball leagues (same room as football). */
export const hoopsDraftActionFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string; action: import("./hoops.server").HoopsDraftAction }) => d)
  .handler(async ({ data, context }) => {
    const { hoopsDraftAction } = await import("./hoops.server");
    await hoopsDraftAction(data.leagueId, context.userId, data.action);
    return { ok: true };
  });

/* ------------------------------ Basketball planner ------------------------------ */

export const getHoopsWeekGridFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ leagueId: id, teamId: id, week: z.number().int().min(1).max(40).optional() }).parse(d))
  .handler(async ({ data, context }) => {
    const { getHoopsWeekGrid } = await import("./hoops.server");
    return getHoopsWeekGrid(data.leagueId, context.userId, data.teamId, data.week);
  });

export const setHoopsDayStartFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ leagueId: id, teamId: id, day, playerId: z.string().min(1).max(32), start: z.boolean() }).parse(d))
  .handler(async ({ data, context }) => {
    const { setHoopsDayStart } = await import("./hoops.server");
    return setHoopsDayStart(data.leagueId, context.userId, data.teamId, data.day, data.playerId, data.start);
  });

export const getHoopsStreamsFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ leagueId: id, teamId: id }).parse(d))
  .handler(async ({ data, context }) => {
    const { getHoopsStreams } = await import("./hoops.server");
    return getHoopsStreams(data.leagueId, context.userId, data.teamId);
  });

export const getHoopsTonightFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ leagueId: id }).parse(d))
  .handler(async ({ data, context }) => {
    const { getHoopsTonight } = await import("./hoops.server");
    return JSON.parse(JSON.stringify(await getHoopsTonight(data.leagueId, context.userId)));
  });

export const getHoopsLimitsFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ leagueId: id }).parse(d))
  .handler(async ({ data, context }) => {
    const { assertMember } = await import("./hoops.server");
    await assertMember(data.leagueId, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    // select * so a database without the starts-limit column (migration 0195) still answers.
    const [{ data: row }, { data: lg }] = await Promise.all([
      (supabaseAdmin as any).from("hoops_leagues").select("*").eq("league_id", data.leagueId).maybeSingle(),
      (supabaseAdmin as any).from("leagues").select("sport").eq("id", data.leagueId).maybeSingle(),
    ]);
    return {
      sport: (lg?.sport as string | null) ?? null,
      maxAdds: (row?.max_adds_week as number | null) ?? null,
      maxGames: (row?.max_games_week as number | null) ?? null,
      maxStarts: (row?.max_starts_week as number | null) ?? null,
    };
  });

export const saveHoopsLimitsFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ leagueId: id, maxAdds: z.number().int().min(0).max(50).nullable(), maxGames: z.number().int().min(1).max(200).nullable(), maxStarts: z.number().int().min(1).max(40).nullable().optional() }).parse(d))
  .handler(async ({ data, context }) => {
    const { saveHoopsLimits } = await import("./hoops.server");
    return saveHoopsLimits(data.leagueId, context.userId, data.maxAdds, data.maxGames, data.maxStarts);
  });
