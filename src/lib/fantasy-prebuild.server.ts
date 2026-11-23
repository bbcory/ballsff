/**
 * Keeps shared fantasy copies (fantasy-copy.server.ts) ready during games
 * (docs/fantasy-speed-plan.md, Phase 2). Scope, as decided: every copy someone
 * opened in the last day; anything not opened within the day is left alone.
 *
 * Two kinds of run, both after a live pull and never on a screen's request:
 * - targeted: right after a points pull, the copies showing a player whose
 *   stats just changed (found through the copy's player list);
 * - sweep: every ~30 s (football) / ~20 s (daily sports), the copies of the
 *   week in progress built during games or more than a minute ago, so game
 *   clocks and live projections keep moving even when nobody scores.
 *
 * Each run has a time budget and does the most recently opened copies first.
 */
import { isDailySport } from "./fantasy-sports";
import { OPENED_WITHIN_MS, pickCopies, type Row } from "./fantasy-prebuild";
import { rebuildCopy } from "./fantasy-copy.server";
import { leagueSportCached, specFromRow } from "./fantasy-copy-builders.server";

/** Most copies one run will consider. */
const ROW_LIMIT = 400;
/** Copies rebuilt side by side. */
const CONCURRENCY = 3;
async function conn() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as any;
}

async function weekInProgress(leagueId: string, sport: string): Promise<number | undefined> {
  try {
    if (isDailySport(sport)) return (await (await import("./hoops.server")).getHoopsWeekInfo(leagueId)).week;
    return (await (await import("./lineup.server")).leagueNow(leagueId)).week;
  } catch {
    return undefined;
  }
}

/**
 * Rebuild opened copies for one sport group. `changedPlayers` = a targeted run
 * (only copies showing those players); without it, a sweep.
 */
export async function refreshCopies(opts: { group: "nfl" | "daily"; changedPlayers?: string[]; budgetMs?: number }) {
  const started = Date.now();
  const budget = opts.budgetMs ?? 15_000;
  const targeted = Boolean(opts.changedPlayers);
  if (targeted && !opts.changedPlayers!.length) return { rebuilt: 0 };
  const db = await conn();
  let q = db
    .from("fantasy_copies")
    .select("key, league_id, kind, team_id, week, built_at, live")
    .gte("read_at", new Date(started - OPENED_WITHIN_MS).toISOString())
    .order("read_at", { ascending: false })
    .limit(ROW_LIMIT);
  if (targeted) q = q.overlaps("player_ids", opts.changedPlayers!.slice(0, 1_000));
  const { data, error } = await q;
  // Now and then, drop copies nobody has opened in a week.
  if (Math.random() < 0.01) {
    await db.from("fantasy_copies").delete().lt("read_at", new Date(started - 7 * 86_400_000).toISOString()).then(() => null, () => null);
  }
  if (error || !data?.length) return { rebuilt: 0 };
  const rows = data as Row[];

  const leagues = [...new Set(rows.map((r) => r.league_id))];
  const sports = new Map<string, string>();
  await Promise.all(leagues.map(async (id) => sports.set(id, await leagueSportCached(id).catch(() => ""))));
  const weeks = new Map<string, number | undefined>();
  await Promise.all(leagues.map(async (id) => weeks.set(id, await weekInProgress(id, sports.get(id) ?? "nfl"))));

  const picked = pickCopies(rows, { group: opts.group, targeted, now: started, sportOf: (id) => sports.get(id) || undefined, currentWeekOf: (id) => weeks.get(id) });
  let next = 0;
  let rebuilt = 0;
  const worker = async () => {
    while (next < picked.length && Date.now() - started < budget) {
      const row = picked[next++]!;
      try {
        const spec = await specFromRow(row);
        if (spec) {
          await rebuildCopy(spec, { fromRead: false });
          rebuilt += 1;
        }
      } catch {
        // One copy failing never stops the rest.
      }
    }
  };
  await Promise.all(Array.from({ length: CONCURRENCY }, worker));
  return { rebuilt, considered: picked.length };
}
