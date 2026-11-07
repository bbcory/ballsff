import { createServerFn } from "@tanstack/react-start";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { assertStudioAccess } from "./creator-access";

/** Most recent takes kept per creator; matches the device history cap. */
const TAKE_LIMIT = 300;
const toneSchema = z.enum(["analyst", "hype", "blunt", "funny"]);
type WriterRow = { tone: z.infer<typeof toneSchema>; phrases: string[]; banned: string[]; takes: string[] };
const EMPTY: WriterRow = { tone: "analyst", phrases: [], banned: [], takes: [] };

// creator_writer is newer than the generated database types; RLS limits every query to the caller's own row.
const loose = (client: unknown) => client as SupabaseClient;

async function readRow(client: SupabaseClient, userId: string): Promise<{ row: WriterRow; available: boolean }> {
  const { data, error } = await client.from("creator_writer").select("tone, phrases, banned, takes").eq("user_id", userId).maybeSingle();
  if (error) return { row: EMPTY, available: false };
  const parsed = toneSchema.safeParse(data?.tone);
  return { row: data ? { tone: parsed.success ? parsed.data : "analyst", phrases: data.phrases ?? [], banned: data.banned ?? [], takes: data.takes ?? [] } : EMPTY, available: true };
}

/** The caller's writer settings and used takes. `available: false` = table not set up yet; the app falls back to device history. */
export const getCreatorWriter = createServerFn({ method: "GET" }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const { data: allowed, error: accessError } = await context.supabase.rpc("can_access_creator_studio");
  assertStudioAccess(allowed, accessError);
  const { row, available } = await readRow(loose(context.supabase), context.userId);
  return { profile: { tone: row.tone, phrases: row.phrases, banned: row.banned }, takes: row.takes, available };
});

export const saveCreatorWriter = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({
    tone: toneSchema,
    phrases: z.array(z.string().trim().min(1).max(80)).max(10),
    banned: z.array(z.string().trim().min(2).max(40)).max(20),
  }).parse(input))
  .handler(async ({ data, context }) => {
    const { data: allowed, error: accessError } = await context.supabase.rpc("can_access_creator_studio");
    assertStudioAccess(allowed, accessError);
    const { error } = await loose(context.supabase).from("creator_writer").upsert({ user_id: context.userId, tone: data.tone, phrases: data.phrases, banned: data.banned, updated_at: new Date().toISOString() }, { onConflict: "user_id" });
    if (error) throw new Error("Couldn't save your writing style. Try again after the next Publish.");
    return { ok: true };
  });

/** Add takes the creator saved, downloaded or posted, so they never come back on any device. */
export const rememberCreatorTakes = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ takes: z.array(z.string().trim().min(1).max(320)).min(1).max(10) }).parse(input))
  .handler(async ({ data, context }) => {
    const { data: allowed, error: accessError } = await context.supabase.rpc("can_access_creator_studio");
    assertStudioAccess(allowed, accessError);
    const client = loose(context.supabase);
    const { row, available } = await readRow(client, context.userId);
    if (!available) return { ok: false };
    const takes = [...new Set([...row.takes, ...data.takes])].slice(-TAKE_LIMIT);
    const { error } = await client.from("creator_writer").upsert({ user_id: context.userId, tone: row.tone, phrases: row.phrases, banned: row.banned, takes, updated_at: new Date().toISOString() }, { onConflict: "user_id" });
    return { ok: !error };
  });
