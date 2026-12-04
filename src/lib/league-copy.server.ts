/**
 * Saved copies of heavy league-wide screens (Dynasty HQ, team strength). Dec 3, 2026,
 * Cory: "it's redoing the projections and stuff every time".
 *
 * A copy is tied to the league's data version (league_data_versions, bumped by triggers on
 * rosters, lineups, schedule, settings, teams, taxi squads, pick assets and dynasty seasons).
 *  - Same version and younger than `maxAgeMs`: served as is. Nothing is rebuilt.
 *  - The league changed, or the copy is older than that (player values, projections and the
 *    mock move on their own during the day): the saved copy is served at once and a new one
 *    is built after the reply, with `refreshing: true` so the screen asks again in a few seconds.
 *  - No copy yet (or older than a week): built while the caller waits, once.
 * One rebuild per copy at a time across servers (a short "building" mark) and per server.
 * Copies hold league-wide data only: per-person bits (my team, "mine" flags) go on after.
 */
import { runInBackground } from "./background.server";
import { decideLeagueCopy } from "./league-copy";

async function db() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as any;
}

interface Stored<T> { v: number; data: T }
const inflight = new Map<string, Promise<unknown>>();
const BUILD_MARK_MS = 90_000;

async function leagueVersion(leagueId: string): Promise<number | null> {
  const conn = await db();
  const { data, error } = await conn.from("league_data_versions").select("version").eq("league_id", leagueId).maybeSingle();
  return error ? null : Number(data?.version ?? 0);
}

function build<T>(key: string, leagueId: string, make: () => Promise<T>): Promise<T> {
  const cur = inflight.get(key) as Promise<T> | undefined;
  if (cur) return cur;
  const job = (async () => {
    // The version is read BEFORE building: a change during the build marks this copy old next time.
    const v = (await leagueVersion(leagueId).catch(() => null)) ?? -1;
    const data = await make();
    const conn = await db();
    const payload: Stored<T> = { v, data };
    await conn.from("lab_cache").upsert({ key, payload, built_at: new Date().toISOString() }, { onConflict: "key" }).then(() => null, () => null);
    return data;
  })().finally(() => inflight.delete(key));
  inflight.set(key, job);
  return job;
}

export async function leagueCopy<T>(opts: { key: string; leagueId: string; build: () => Promise<T>; maxAgeMs?: number }): Promise<{ value: T; refreshing: boolean }> {
  const maxAge = opts.maxAgeMs ?? 3 * 3_600_000;
  const markKey = `${opts.key}:building`;
  let row: { payload: Stored<T>; built_at: string } | null = null;
  let version: number | null = null;
  let mark: string | null = null;
  try {
    const conn = await db();
    const [c, v, m] = await Promise.all([
      conn.from("lab_cache").select("payload, built_at").eq("key", opts.key).maybeSingle(),
      leagueVersion(opts.leagueId).catch(() => null),
      conn.from("lab_cache").select("built_at").eq("key", markKey).maybeSingle(),
    ]);
    row = c.data?.payload ? c.data : null;
    version = v;
    mark = m.data?.built_at ?? null;
  } catch {
    /* cache unavailable: build directly */
  }
  const decision = decideLeagueCopy(row ? { v: Number(row.payload.v), builtAt: Date.parse(row.built_at) } : null, version, Date.now(), maxAge);
  if (row && decision === "serve") return { value: row.payload.data, refreshing: false };
  if (row && decision === "serve-rebuild") {
    {
      const building = (mark && Date.now() - Date.parse(mark) < BUILD_MARK_MS) || inflight.has(opts.key);
      if (!building) {
        const work = async () => {
          const conn = await db();
          await conn.from("lab_cache").upsert({ key: markKey, payload: {}, built_at: new Date().toISOString() }, { onConflict: "key" }).then(() => null, () => null);
          await build(opts.key, opts.leagueId, opts.build);
        };
        if (!runInBackground(work)) void work().catch(() => null);
      }
      return { value: row.payload.data, refreshing: true };
    }
  }
  return { value: await build(opts.key, opts.leagueId, opts.build), refreshing: false };
}
