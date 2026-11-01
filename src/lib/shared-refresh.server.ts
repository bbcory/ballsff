/** Durable cadence claim shared by every server instance and scheduled collector. */
export async function claimRefresh(key: string, intervalMs: number): Promise<boolean> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin.rpc("claim_live_refresh", { p_key: key, p_interval_ms: Math.max(1000, Math.min(900000, intervalMs)) });
  if (error) { console.warn("[refresh] shared claim unavailable"); return false; }
  return data === true;
}