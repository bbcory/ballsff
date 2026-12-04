/**
 * ESPN "fresh copy" reads, tested before they're switched on.
 *
 * Another developer measured ESPN's API edge handing out an already-expired
 * copy one extra time while it refreshes, so a request can get whatever the
 * previous request for that exact URL got. Adding a never-repeated `_=`
 * parameter (ESPN ignores it) asks for a copy nobody has cached.
 *
 * Off by default (site_settings `espn_fresh_reads`). While off, the app runs a
 * side-by-side test on live games — at most one sample every 15 s app-wide:
 * the normal URL and the fresh URL are fetched at the same moment and compared
 * by how many plays each returns. Results land in `espn_fresh_test` and show
 * on Site Admin, where the switch lives. Pure comparison in espn-fresh.ts.
 */
import type { Json } from "@/integrations/supabase/types";

import { addFresh, compareSample, emptyFreshTest, recordSample, type FreshEndpoint, type FreshTest } from "./espn-fresh";

export const ESPN_FRESH_KEY = "espn_fresh_reads";
export const ESPN_FRESH_TEST_KEY = "espn_fresh_test";

let memo: { at: number; on: boolean } | null = null;

/** Whether live ESPN reads ask for a fresh copy (memo 60 s per instance). */
export async function espnFreshOn(): Promise<boolean> {
  if (memo && Date.now() - memo.at < 60_000) return memo.on;
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data } = await supabaseAdmin.from("site_settings").select("value").eq("key", ESPN_FRESH_KEY).maybeSingle();
    const on = (data?.value as { enabled?: boolean } | null)?.enabled === true;
    memo = { at: Date.now(), on };
    return on;
  } catch {
    memo = { at: Date.now(), on: false };
    return false;
  }
}

export function clearEspnFreshMemo() {
  memo = null;
}

const ESPN_API = /^(site\.api|site\.web\.api|sports\.core\.api)\.espn\.com$/;

export function isEspnApiUrl(url: string) {
  try {
    return ESPN_API.test(new URL(url).host);
  } catch {
    return false;
  }
}

async function readCount(url: string, count: (json: unknown) => number): Promise<number | null> {
  try {
    const res = await fetch(url, {
      signal: AbortSignal.timeout(6_000),
      headers: { accept: "application/json", "user-agent": "curl/8.5.0", "accept-language": "en-US,en;q=0.9" },
    });
    if (!res.ok) return null;
    return count(await res.json());
  } catch {
    return null;
  }
}

/**
 * One side-by-side sample for a live game's ESPN read. Never throws, never
 * blocks the caller's read (run it in the background), skipped while the
 * switch is on (there's nothing left to compare against).
 */
export async function sampleEspnFresh(endpoint: FreshEndpoint, url: string, count: (json: unknown) => number) {
  try {
    if (await espnFreshOn()) return;
    const { claimRefresh } = await import("./shared-refresh.server");
    if (!await claimRefresh("espn-fresh-test", 15_000)) return;
    const [plain, fresh] = await Promise.all([readCount(url, count), readCount(addFresh(url), count)]);
    const sample = compareSample(plain, fresh);
    if (!sample) return;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data } = await supabaseAdmin.from("site_settings").select("value").eq("key", ESPN_FRESH_TEST_KEY).maybeSingle();
    const current = (data?.value as unknown as FreshTest | null) ?? emptyFreshTest(new Date().toISOString());
    await supabaseAdmin.from("site_settings").upsert(
      { key: ESPN_FRESH_TEST_KEY, value: recordSample(current, endpoint, sample, new Date().toISOString()) as unknown as NonNullable<Json>, updated_at: new Date().toISOString() },
      { onConflict: "key" },
    );
  } catch (err) {
    console.warn("[espn-fresh] sample failed", err instanceof Error ? err.message : err);
  }
}
