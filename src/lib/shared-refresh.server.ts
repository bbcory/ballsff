/**
 * Durable cadence claim shared by every server instance and scheduled collector.
 *
 * Each server instance also remembers when it last saw a key claimed (by
 * itself or found already taken), so heartbeats from many viewers on the same
 * instance don't each write to the same database row every second.
 */
const recent = new Map<string, number>();
const MAX_KEYS = 2_000;

export async function claimRefresh(key: string, intervalMs: number): Promise<boolean> {
  const interval = Math.max(1000, Math.min(900000, intervalMs));
  const now = Date.now();
  const last = recent.get(key);
  if (last !== undefined && now - last < interval) return false;
  if (recent.size > MAX_KEYS) recent.clear();
  recent.set(key, now);

  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin.rpc("claim_live_refresh", { p_key: key, p_interval_ms: interval });
  if (error) { console.warn("[refresh] shared claim unavailable"); return false; }
  return data === true;
}
