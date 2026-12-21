/**
 * The Rebuild launch switch — server I/O. One site_settings row, `rebuild_public`:
 * `{ enabled, since }`. Read through the service connection because site_settings
 * only lets the public read an allowlist of keys and this one isn't on it.
 */
import { supabaseAdmin } from "@/integrations/supabase/client.server";

const KEY = "rebuild_public";

export interface RebuildPublic {
  enabled: boolean;
  /** When it went live (ISO), or null. */
  since: string | null;
}

let cache: { at: number; value: RebuildPublic } | null = null;
/** Seconds a read is reused on this worker: every Games visit asks. */
const KEEP_MS = 30_000;

export async function readRebuildPublic(fresh = false): Promise<RebuildPublic> {
  if (!fresh && cache && Date.now() - cache.at < KEEP_MS) return cache.value;
  const { data } = await supabaseAdmin.from("site_settings").select("value").eq("key", KEY).maybeSingle();
  const v = (data?.value ?? {}) as { enabled?: unknown; since?: unknown };
  const value: RebuildPublic = { enabled: v.enabled === true, since: typeof v.since === "string" ? v.since : null };
  cache = { at: Date.now(), value };
  return value;
}

export async function writeRebuildPublic(enabled: boolean): Promise<RebuildPublic> {
  const prev = await readRebuildPublic(true);
  const value: RebuildPublic = { enabled, since: enabled ? (prev.enabled && prev.since ? prev.since : new Date().toISOString()) : prev.since };
  const { error } = await supabaseAdmin.from("site_settings").upsert({ key: KEY, value: value as never, updated_at: new Date().toISOString() }, { onConflict: "key" });
  if (error) throw new Error(`Couldn't save: ${error.message}`);
  cache = { at: Date.now(), value };
  return value;
}
