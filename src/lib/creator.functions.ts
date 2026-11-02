import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { type StreamSubmission } from "./creator";
import { graphicConfigSchema } from "@/components/creator/graphic-model";

export const getCreatorQueue = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { history?: boolean }) => ({ history: Boolean(input.history) }))
  .handler(async ({ data, context }): Promise<StreamSubmission[]> => {
    const { data: admin } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (!admin) throw new Error("Site admin only.");
    let query = context.supabase.from("stream_submissions").select("*");
    query = data.history ? query.neq("status", "pending").order("answered_at", { ascending: false }) : query.eq("status", "pending").order("is_app_user", { ascending: false }).order("ticket");
    const { data: rows, error } = await query.limit(100);
    if (error) throw new Error("Could not load submissions.");
    return (rows ?? []) as unknown as StreamSubmission[];
  });

export const reviewCreatorQuestion = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ id: z.string().uuid(), status: z.enum(["pending", "answered", "skipped"]), verdict: z.string().max(40).nullable(), note: z.string().max(500) }).parse(input))
  .handler(async ({ data, context }) => {
    const { data: admin } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (!admin) throw new Error("Site admin only.");
    const { error } = await context.supabase.from("stream_submissions").update({ status: data.status, verdict: data.verdict, creator_note: data.note, answered_at: data.status === "pending" ? null : new Date().toISOString() }).eq("id", data.id);
    if (error) throw new Error("Could not save this review.");
    return { ok: true };
  });

export const getCreatorLibrary = createServerFn({ method: "GET" }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const { data: admin } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
  if (!admin) throw new Error("Site admin only.");
  const { data, error } = await context.supabase.from("creator_content").select("*").order("created_at", { ascending: false }).limit(100);
  if (error) throw new Error("Could not load saved content.");
  return data ?? [];
});
export const saveCreatorContent = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ title: z.string().trim().min(1).max(100), config: z.union([graphicConfigSchema, z.object({ template: z.enum(["start_sit", "trade", "spotlight", "buy_sell", "waivers", "rankings", "graph"]), preset: z.enum(["ppr", "half", "std", "sf", "tep"]), ids: z.array(z.string().max(40)).max(12), headline: z.string().max(100), caption: z.string().max(280), metric: z.string().max(40), position: z.string().max(8), window: z.number().int().min(0).max(5), top: z.number().int().min(1).max(50), selected: z.string().nullable().optional() })]) }).parse(input))
  .handler(async ({ data, context }) => {
    const { data: admin } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (!admin) throw new Error("Site admin only.");
    const { error } = await context.supabase.from("creator_content").insert({ title: data.title, config: data.config });
    if (error) throw new Error("Could not save content.");
    return { ok: true };
  });
/** Age and experience for the Creator outlook's dynasty section (site admin only). */
export const getCreatorPlayerAge = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ id: z.string().min(1).max(40) }).parse(input))
  .handler(async ({ data, context }): Promise<{ age: number | null; yearsExp: number | null }> => {
    const { data: admin } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (!admin) throw new Error("Site admin only.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row } = await supabaseAdmin.from("nfl_players").select("age, years_exp").eq("id", data.id).maybeSingle();
    return { age: typeof row?.age === "number" ? row.age : null, yearsExp: typeof row?.years_exp === "number" ? row.years_exp : null };
  });
