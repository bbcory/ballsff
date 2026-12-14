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
import { rebuildCopy, signalLeague } from "./fantasy-copy.server";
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

/** Is the fastLive speed switch on for everyone? One settings read a minute per server. */
let fastLiveMemo: { at: number; on: boolean } | null = null;
async function fastLiveForEveryone(): Promise<boolean> {
  const now = Date.now();
  if (fastLiveMemo && now - fastLiveMemo.at < 60_000) return fastLiveMemo.on;
  let on = false;
  try {
    const { readSpeedModes } = await import("./speed-switches.functions");
    on = (await readSpeedModes()).fastLive === "everyone";
  } catch {
    on = false;
  }
  fastLiveMemo = { at: now, on };
  return on;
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
  // Faster live updates on for everyone (speed switch fastLive): tell a league's open screens ONCE,
  // when every one of its copies in this batch is rebuilt, instead of after the first copy. Screens
  // then re-read straight away (0.4 s, not 1.5 s) and never catch a half-updated matchup.
  const batchSignal = await fastLiveForEveryone();
  const left = new Map<string, number>();
  const touched = new Set<string>();
  if (batchSignal) for (const r of picked) left.set(r.league_id, (left.get(r.league_id) ?? 0) + 1);
  const doneOne = (leagueId: string, built: boolean) => {
    if (!batchSignal) return;
    if (built) touched.add(leagueId);
    const n = (left.get(leagueId) ?? 1) - 1;
    left.set(leagueId, n);
    if (n <= 0 && touched.has(leagueId)) { touched.delete(leagueId); void signalLeague(leagueId, { force: true }).catch(() => null); }
  };
  let next = 0;
  let rebuilt = 0;
  const worker = async () => {
    while (next < picked.length && Date.now() - started < budget) {
      const row = picked[next++]!;
      let built = false;
      try {
        const spec = await specFromRow(row);
        if (spec) {
          await rebuildCopy(spec, { fromRead: false, signal: !batchSignal });
          rebuilt += 1;
          built = true;
        }
      } catch {
        // One copy failing never stops the rest.
      }
      doneOne(row.league_id, built);
    }
  };
  await Promise.all(Array.from({ length: CONCURRENCY }, worker));
  // Out of time with some of a league's copies still to do: tell its screens about the ones that were rebuilt.
  if (batchSignal) await Promise.all([...touched].map((id) => signalLeague(id, { force: true }).catch(() => null)));
  return { rebuilt, considered: picked.length };
}
