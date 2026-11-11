import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { type StreamSubmission } from "./creator";
import { tradePostSchema, gamePostSchema } from "./creator-config";
import { assertStudioAccess } from "./creator-access";
import { graphicConfigSchema } from "@/components/creator/graphic-model";

export const getCreatorQueue = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { history?: boolean }) => ({ history: Boolean(input.history) }))
  .handler(async ({ data, context }): Promise<StreamSubmission[]> => {
    const { data: allowed, error: accessError } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    assertStudioAccess(allowed, accessError);
    let query = context.supabase.from("stream_submissions").select("*");
    query = data.history ? query.neq("status", "pending").order("answered_at", { ascending: false }) : query.eq("status", "pending").order("is_app_user", { ascending: false }).order("ticket");
    const { data: rows, error } = await query.limit(100);
    if (error) throw new Error("Could not load submissions.");
    return (rows ?? []) as unknown as StreamSubmission[];
  });

export const reviewCreatorQuestion = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ id: z.string().uuid(), status: z.enum(["pending", "answered", "skipped"]), verdict: z.string().max(40).nullable(), note: z.string().max(500), alsoIds: z.array(z.string().uuid()).max(30).optional() }).parse(input))
  .handler(async ({ data, context }) => {
    const { data: allowed, error: accessError } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    assertStudioAccess(allowed, accessError);
    // The same question asked again by other viewers gets the same call (live desk folds repeats together).
    const ids = [data.id, ...(data.alsoIds ?? []).filter((x) => x !== data.id)];
    const { error } = await context.supabase.from("stream_submissions").update({ status: data.status, verdict: data.verdict, creator_note: data.note, answered_at: data.status === "pending" ? null : new Date().toISOString() }).in("id", ids);
    if (error) throw new Error("Could not save this review.");
    return { ok: true };
  });

export const getCreatorLibrary = createServerFn({ method: "GET" }).middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ search: z.string().trim().max(60).optional(), limit: z.number().int().min(1).max(500).optional() }).optional().parse(input) ?? {})
  .handler(async ({ data: options, context }) => {
  const { data: allowed, error: accessError } = await context.supabase.rpc("can_access_creator_studio");
  assertStudioAccess(allowed, accessError);
  const { data: admin, error: roleError } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
  if (roleError) throw new Error("Could not check library access.");
  let query = context.supabase.from("creator_content").select("*");
  query = admin ? query.or(`owner_id.eq.${context.userId},owner_id.is.null`) : query.eq("owner_id", context.userId);
  // Title search: strip the characters PostgREST filters treat specially.
  const term = options.search?.replace(/[%_,()*\\]/g, " ").trim();
  if (term) query = query.ilike("title", `%${term}%`);
  const { data, error } = await query.order("created_at", { ascending: false }).limit(options.limit ?? 100);
  if (error) throw new Error("Could not load saved content.");
  return data ?? [];
});
const creatorContentInput = z.object({ title: z.string().trim().min(1).max(100), config: z.union([tradePostSchema, gamePostSchema, graphicConfigSchema, z.object({ template: z.enum(["start_sit", "trade", "spotlight", "buy_sell", "waivers", "rankings", "graph"]), preset: z.enum(["ppr", "half", "std", "sf", "tep"]), ids: z.array(z.string().max(40)).max(12), headline: z.string().max(100), caption: z.string().max(280), metric: z.string().max(40), position: z.string().max(8), window: z.number().int().min(0).max(5), top: z.number().int().min(1).max(50), selected: z.string().nullable().optional() })]) });
export const saveCreatorContent = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => creatorContentInput.parse(input))
  .handler(async ({ data, context }) => {
    const { data: allowed, error: accessError } = await context.supabase.rpc("can_access_creator_studio");
    assertStudioAccess(allowed, accessError);
    const { data: row, error } = await context.supabase.from("creator_content").insert({ title: data.title, config: data.config, owner_id: context.userId }).select("id").single();
    if (error) throw new Error("Could not save content.");
    return { ok: true, id: row?.id as string | undefined };
  });
/** Save over an existing post instead of making a copy. Only the post's owner (or the site admin, for older unowned posts) can update it. */
export const updateCreatorContent = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => creatorContentInput.extend({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { data: allowed, error: accessError } = await context.supabase.rpc("can_access_creator_studio");
    assertStudioAccess(allowed, accessError);
    const { data: admin, error: roleError } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (roleError) throw new Error("Could not check save access.");
    // Creators have no update policy on creator_content; ownership is checked here before the service-role write.
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    let query = supabaseAdmin.from("creator_content").update({ title: data.title, config: data.config }).eq("id", data.id);
    query = admin ? query.or(`owner_id.eq.${context.userId},owner_id.is.null`) : query.eq("owner_id", context.userId);
    const { data: rows, error } = await query.select("id");
    if (error) throw new Error("Could not save content.");
    if (!rows?.length) throw new Error("This post isn't yours to change. Save it as a copy instead.");
    return { ok: true, id: data.id };
  });
/** Age and experience for the Creator outlook's dynasty section (site admin only). */
export const getCreatorPlayerAge = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ id: z.string().min(1).max(40) }).parse(input))
  .handler(async ({ data, context }): Promise<{ age: number | null; yearsExp: number | null }> => {
    const { data: allowed, error: accessError } = await context.supabase.rpc("can_access_creator_studio");
    assertStudioAccess(allowed, accessError);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row } = await supabaseAdmin.from("nfl_players").select("age, years_exp").eq("id", data.id).maybeSingle();
    return { age: typeof row?.age === "number" ? row.age : null, yearsExp: typeof row?.years_exp === "number" ? row.years_exp : null };
  });

/** Current-season game choices and the selected event's own box score, not a Lab snapshot. */
export const getCreatorGame = createServerFn({ method: "GET" }).middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ gameId: z.string().min(1).max(40), season: z.number().int().min(2000).max(2100) }).parse(input))
  .handler(async ({ data, context }) => {
    const { data: allowed, error: accessError } = await context.supabase.rpc("can_access_creator_studio");
    assertStudioAccess(allowed, accessError);
    const { data: games, error } = await context.supabase.from("nfl_games").select("external_id,season,week,home_team,away_team,kickoff,status").eq("season", data.season).in("status", ["in", "post"]).order("kickoff", { ascending: false }).limit(100);
    if (error) throw new Error("Could not load games.");
    const choices = games ?? [];
    const game = data.gameId === "latest" ? choices.find((g) => g.status === "post") ?? choices[0] : choices.find((g) => g.external_id === data.gameId);
    if (!game) return { games: choices, game: null, tables: [] };
    const { getBoxScore } = await import("./sports-scores.server");
    const box = await getBoxScore("nfl", game.external_id);
    return { games: choices, game, tables: box.tables };
  });

export const getCreatorAccess = createServerFn({ method: "GET" }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const { data, error } = await context.supabase.rpc("can_access_creator_studio");
  if (error) throw new Error("Could not check Studio access.");
  return Boolean(data);
});
export const announceCreatorAccess = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const { data: allowed, error } = await context.supabase.rpc("can_access_creator_studio");
  assertStudioAccess(allowed, error);
  const { notifyCreatorAccess } = await import("./notify.server");
  await notifyCreatorAccess(context.userId);
  return { ok: true };
});
export const getCreatorTeam = createServerFn({ method: "GET" }).middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ search: z.string().trim().max(100) }).parse(input))
  .handler(async ({ data, context }) => {
    const { data: admin, error: authError } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (authError || !admin) throw new Error("Site administrator required.");
    const { data: members, error } = await context.supabase.rpc("creator_team_directory", { search_text: data.search });
    if (error) throw new Error("Could not load Studio team.");
    return members ?? [];
  });
export const changeCreatorAccess = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ userId: z.string().uuid(), grant: z.boolean() }).parse(input))
  .handler(async ({ data, context }) => {
    const { data: admin, error: authError } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (authError || !admin) throw new Error("Site administrator required.");
    const { error } = await context.supabase.rpc("set_creator_access", { target_user: data.userId, grant_access: data.grant });
    if (error) throw new Error("Could not change Studio access.");
    if (data.grant) {
      const { notifyCreatorAccess } = await import("./notify.server");
      await notifyCreatorAccess(data.userId).catch(() => console.error("Creator access announcement could not be sent."));
    }
    return { ok: true };
  });

/** Go live / end the stream: the Ask page shows "Live now" and the on-air timer starts (site_settings public_stream_live, readable by anyone). */
export const setStreamLive = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ on: z.boolean(), title: z.string().trim().max(60).optional() }).parse(input))
  .handler(async ({ data, context }) => {
    const { data: allowed, error: accessError } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    assertStudioAccess(allowed, accessError);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const value = { on: data.on, since: data.on ? new Date().toISOString() : null, title: data.title ?? "" };
    const { error } = await supabaseAdmin.from("site_settings").upsert({ key: "public_stream_live", value: value as never, updated_at: new Date().toISOString() } as never, { onConflict: "key" });
    if (error) throw new Error("Could not update the live status.");
    return value;
  });
