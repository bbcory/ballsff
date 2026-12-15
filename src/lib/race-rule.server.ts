/**
 * Race to the 1.01: does the "recorded a stat" rule (rookie-order recordedStat) apply to every week of the
 * season, or only from Week 14 of 2026 on (STAT_RULE_FROM)? Dec 15, 2026, Cory: players on injured reserve
 * with an empty stat line were filling best-lineup spots in earlier weeks ("them being on IR made them
 * eligible… that makes no sense"). Because turning it on can change the 1.01 after the season reveal, it is
 * a site switch in site_settings `race_stat_rule`:
 *   "admin"    – the site admin sees the race with the rule on every week; everyone else and the official
 *                order (draft order, reveal) keep the old rule. Default.
 *   "everyone" – the rule applies to every week for everyone, including the draft order.
 *   "off"      – old behaviour for everyone.
 */
export type RaceRuleMode = "admin" | "everyone" | "off";
const KEY = "race_stat_rule";

let memo: { at: number; mode: RaceRuleMode } | null = null;

export async function raceRuleMode(): Promise<RaceRuleMode> {
  if (memo && Date.now() - memo.at < 30_000) return memo.mode;
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data } = await (supabaseAdmin as any).from("site_settings").select("value").eq("key", KEY).maybeSingle();
  const v = (data?.value as { mode?: string } | null)?.mode;
  const mode: RaceRuleMode = v === "everyone" || v === "off" ? v : "admin";
  memo = { at: Date.now(), mode };
  return mode;
}

export async function setRaceRuleMode(mode: RaceRuleMode) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { error } = await (supabaseAdmin as any).from("site_settings").upsert({ key: KEY, value: { mode }, updated_at: new Date().toISOString() }, { onConflict: "key" });
  if (error) throw new Error(`Couldn't save: ${error.message}`);
  memo = { at: Date.now(), mode };
}

/** The official numbers (draft order, reveal, everyone's race screen) use the rule on every week? */
export async function officialAllWeeks() {
  return (await raceRuleMode()) === "everyone";
}

/** Does this viewer see the race with the rule on every week? */
export async function viewerAllWeeks(isSiteAdmin: boolean) {
  const mode = await raceRuleMode();
  return mode === "everyone" || (mode === "admin" && isSiteAdmin);
}
