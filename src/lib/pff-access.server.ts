/**
 * Site Admin switch for where PFF data is used. On (default): PFF feeds public
 * projections and public Lab stats, as before. Off: PFF stays in admin-only
 * tools (Trade Lab) and is left out of public projections, the public Lab
 * intel sent to browsers, and the Trends/Graphs PFF stats.
 */
export const PFF_PUBLIC_KEY = "pff_public";

let memo: { at: number; on: boolean } | null = null;

export async function pffPublic(): Promise<boolean> {
  if (memo && Date.now() - memo.at < 60_000) return memo.on;
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin.from("site_settings").select("value").eq("key", PFF_PUBLIC_KEY).maybeSingle();
  const value = (data?.value ?? null) as { enabled?: boolean } | null;
  const on = value?.enabled !== false;
  memo = { at: Date.now(), on };
  return on;
}

export function clearPffPublicMemo() {
  memo = null;
}
