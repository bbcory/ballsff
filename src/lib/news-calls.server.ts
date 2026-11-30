/**
 * Two things the news settles before the official sources do (pure readers in injury-news.ts):
 *  - a return week ("won't play until at least Week 14") keeps a player at zero for every week
 *    before it, whatever his injury tag says;
 *  - a quarterback his team named the starter is projected as the starter for the next game or
 *    two, until the depth chart and the outside number catch up.
 * Both live in site_settings `news_calls` and are applied when a week's projection inputs are
 * gathered (projection.server gatherWeekInputs). Only items about ONE player whose name is unique
 * among active players count, matched by the news feed's player ids.
 */
import type { ReturnHold, StarterCall } from "./injury-news";

type Db = any;

const KEY = "news_calls";
const LIVE_WINDOW_MS = 6 * 3600_000;
const BACKFILL_HOLD_DAYS = 21;
const BACKFILL_STARTER_DAYS = 4;

export interface NewsCalls {
  /** player id → absence read from the news. */
  holds: Record<string, ReturnHold>;
  /** team code → quarterback named the starter. */
  starters: Record<string, StarterCall>;
  /** Set once the stored news has been read for calls made before this shipped. */
  backfilled?: string;
}

let memo: { at: number; calls: NewsCalls } | null = null;

async function admin(): Promise<Db> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as Db;
}

export async function loadNewsCalls(fresh = false): Promise<NewsCalls> {
  if (!fresh && memo && Date.now() - memo.at < 60_000) return memo.calls;
  const db = await admin();
  const { data } = await db.from("site_settings").select("value").eq("key", KEY).maybeSingle();
  const v = (data?.value ?? {}) as Partial<NewsCalls>;
  const calls: NewsCalls = { holds: v.holds ?? {}, starters: v.starters ?? {}, ...(v.backfilled ? { backfilled: v.backfilled } : {}) };
  memo = { at: Date.now(), calls };
  return calls;
}

export interface CallItem { headline: string; summary?: string | null; playerIds: string[]; publishedAt: string; source?: string }

/**
 * Read new items (and, the first time, recent stored news) for return weeks and named starters.
 * Returns how many calls changed; the caller rebuilds projections when it is above zero.
 */
export async function applyNewsCalls(
  db: Db,
  items: CallItem[],
  uniqueName: Map<string, string>,
  normalize: (text: string) => string,
): Promise<number> {
  const { returnWeekFromText, namedStarterFromText, statusFromHeadline, STARTER_CALL_DAYS } = await import("./injury-news");
  const { currentWeek } = await import("./lineup.server");
  const { canonicalTeamCode } = await import("./nfl-team-codes");
  const { season, week } = await currentWeek();
  const now = Date.now();
  const calls = await loadNewsCalls(true);
  const before = JSON.stringify({ h: calls.holds, s: calls.starters });
  const firstRun = !calls.backfilled;

  let pool: Array<CallItem & { live: boolean }> = items
    .filter((i) => i.source !== "espn_injury" && now - Date.parse(i.publishedAt) <= LIVE_WINDOW_MS)
    .map((i) => ({ ...i, live: true }));

  // First run: the calls that were made before this existed (Aiyuk's "Week 14" was days old).
  if (!calls.backfilled) {
    const since = (days: number) => new Date(now - days * 86_400_000).toISOString();
    const read = async (days: number, or: string) => {
      const { data } = await db.from("news_items").select("headline, summary, player_ids, published_at").gte("published_at", since(days)).or(or).order("published_at", { ascending: false }).limit(1000);
      return ((data ?? []) as Array<{ headline: string; summary: string | null; player_ids: string[] | null; published_at: string }>).map((r) => ({
        headline: r.headline, summary: r.summary, playerIds: r.player_ids ?? [], publishedAt: r.published_at, live: false,
      }));
    };
    const [weeks, games, starts] = await Promise.all([
      read(BACKFILL_HOLD_DAYS, "headline.ilike.%week %,summary.ilike.%week %").catch(() => []),
      read(BACKFILL_HOLD_DAYS, "headline.ilike.%at least%,summary.ilike.%at least%").catch(() => []),
      read(BACKFILL_STARTER_DAYS, "headline.ilike.%start%,summary.ilike.%start%").catch(() => []),
    ]);
    pool = [...weeks, ...games, ...starts, ...pool];
    calls.backfilled = new Date(now).toISOString();
  }

  const single = pool
    .filter((i) => i.playerIds.length === 1 && Number.isFinite(Date.parse(i.publishedAt)))
    .sort((a, b) => Date.parse(a.publishedAt) - Date.parse(b.publishedAt));
  const ids = [...new Set(single.map((i) => i.playerIds[0]!))];
  const info = new Map<string, { position: string; team: string }>();
  for (let i = 0; i < ids.length; i += 300) {
    const { data } = await db.from("nfl_players").select("id, position, nfl_team").in("id", ids.slice(i, i + 300));
    for (const r of (data ?? []) as Array<{ id: string; position: string | null; nfl_team: string | null }>) {
      info.set(r.id, { position: String(r.position ?? "").toUpperCase(), team: canonicalTeamCode(r.nfl_team ?? "") ?? "" });
    }
  }

  for (const item of single) {
    const id = item.playerIds[0]!;
    const name = uniqueName.get(id);
    const who = info.get(id);
    const text = `${item.headline}. ${item.summary ?? ""}`;
    if (!name || !who || !normalize(text).includes(name)) continue;
    const at = Date.parse(item.publishedAt);
    const iso = new Date(at).toISOString();
    // The NFL week the news came out in, for "at least three games" counts.
    const weekThen = Math.max(1, week - Math.floor((now - at) / (7 * 86_400_000)));

    const until = returnWeekFromText(text, weekThen);
    const held = calls.holds[id];
    if (until != null && until > week && (!held || Date.parse(held.at) <= at)) {
      calls.holds[id] = { until, season, at: iso, headline: item.headline.slice(0, 200) };
    } else if (held && Date.parse(held.at) < at && statusFromHeadline(item.headline) === "") {
      // Newer news says he's playing: the hold is over.
      delete calls.holds[id];
    }

    if (who.position === "QB" && who.team && namedStarterFromText(text)) {
      const cur = calls.starters[who.team];
      if (!cur || Date.parse(cur.at) <= at) calls.starters[who.team] = { id, at: iso, headline: item.headline.slice(0, 200) };
    }
  }

  // Housekeeping: a hold ends at its week; a starter call stands on its own for about ten days.
  for (const [id, h] of Object.entries(calls.holds)) if (h.season !== season || h.until <= week) delete calls.holds[id];
  for (const [team, s] of Object.entries(calls.starters)) if (now - Date.parse(s.at) > (STARTER_CALL_DAYS + 2) * 86_400_000) delete calls.starters[team];

  const after = JSON.stringify({ h: calls.holds, s: calls.starters });
  const changed = after !== before;
  if (changed || firstRun) {
    await db.from("site_settings").upsert({ key: KEY, value: calls, updated_at: new Date().toISOString() }, { onConflict: "key" });
    memo = { at: Date.now(), calls };
  }
  if (!changed) return 0;
  const b = JSON.parse(before) as { h: Record<string, unknown>; s: Record<string, unknown> };
  const diff = (x: Record<string, unknown>, y: Record<string, unknown>) => [...new Set([...Object.keys(x), ...Object.keys(y)])].filter((k) => JSON.stringify(x[k]) !== JSON.stringify(y[k])).length;
  return diff(b.h, calls.holds) + diff(b.s, calls.starters);
}
