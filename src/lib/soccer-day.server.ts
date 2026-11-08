/**
 * Soccer across every competition: the "All" day view on the Scores tab and
 * the once-a-minute refresh that keeps every league's live matches fresh
 * (the general score job only covers the default league).
 */
import { SOCCER_COMPETITIONS } from "./soccer-competitions";
import { easternDayKey } from "./sports-config";
import { listGames, syncPlays, syncScoreboard, type SportGame } from "./sports-scores.server";

const IDS = SOCCER_COMPETITIONS.map((c) => c.id);
/** Board order inside a state group: big leagues first, then the rest as listed. */
const RANK = new Map(IDS.map((id, i) => [id, i]));

async function pooled<T, R>(items: T[], size: number, run: (item: T) => Promise<R>): Promise<R[]> {
  const out: R[] = [];
  for (let i = 0; i < items.length; i += size) out.push(...(await Promise.all(items.slice(i, i + size).map(run))));
  return out;
}

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

/** Every competition's stored matches for one day, live first, then by kick-off. */
async function listAll(date: string): Promise<SportGame[]> {
  const lists = await pooled(IDS, 8, (id) => listGames("soccer", date, id).catch(() => [] as SportGame[]));
  const order = { in: 0, pre: 1, post: 2 } as const;
  return lists.flat().sort((a, b) => {
    const s = order[a.status] - order[b.status];
    if (s !== 0) return s;
    if (a.status === "post") return (b.startTime ?? "").localeCompare(a.startTime ?? "");
    const t = (a.startTime ?? "").localeCompare(b.startTime ?? "");
    if (t !== 0) return t;
    return (RANK.get(a.competition) ?? 99) - (RANK.get(b.competition) ?? 99);
  });
}

/** Pull every competition's scoreboard for a day (each one gated per league). */
async function syncAll(date: string, only?: string[]) {
  const ids = only ?? IDS;
  const results = await pooled(ids, 6, (id) => syncScoreboard("soccer", date, id).catch(() => ({ ok: false, games: 0 })));
  return results.reduce((n, r) => n + (r?.games ?? 0), 0);
}

function shiftDay(date: string, delta: number) {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + delta);
  return d.toISOString().slice(0, 10);
}

/** Same shape as getScoreboard, for competition "all". */
export async function getSoccerDay(requested: string, force = false) {
  const date = requested || easternDayKey();
  const { claimRefresh } = await import("./shared-refresh.server");
  let games = await listAll(date);
  const live = games.some((g) => g.status === "in");
  const newest = games.reduce((m, g) => Math.max(m, new Date(g.updatedAt).getTime()), 0);
  const stale = Date.now() - newest > (live ? 15_000 : 5 * 60_000);
  if (games.length === 0 || stale || force) {
    // One reader per day per cadence pulls all leagues; the rest read what's stored.
    if (await claimRefresh(`soccer-day:${date}`, live ? 15_000 : games.length === 0 ? 60_000 : 5 * 60_000)) {
      await syncAll(date);
      games = await listAll(date);
    }
  }
  const days = Array.from({ length: 7 }, (_, i) => shiftDay(date, i - 2));
  return {
    sport: "soccer" as const,
    competition: "all",
    date,
    seasonOver: false,
    days,
    live: games.some((g) => g.status === "in"),
    games,
  };
}

/**
 * Minute job: every league with a live or about-to-start match today gets a
 * fresh scoreboard and play feed; all leagues get a full pass every 10 min.
 */
export async function refreshSoccerToday() {
  const { claimRefresh } = await import("./shared-refresh.server");
  const today = easternDayKey();
  const yesterday = easternDayKey(new Date(), -1);
  let synced = 0;
  if (await claimRefresh(`soccer-today-full:${today}`, 10 * 60_000)) synced += await syncAll(today);

  const db = await admin();
  const soon = new Date(Date.now() + 20 * 60_000).toISOString();
  const { data } = await db
    .from("sport_games")
    .select("external_id, competition, status, start_time, game_date")
    .eq("sport", "soccer")
    .in("game_date", [yesterday, today])
    .neq("status", "post");
  const rows = (data ?? []) as Array<{ external_id: string; competition: string; status: string; start_time: string | null; game_date: string }>;
  const hot = rows.filter((r) => r.status === "in" || (r.start_time != null && r.start_time <= soon));
  const leagues = [...new Set(hot.map((r) => `${r.game_date}|${r.competition}`))];
  for (const key of leagues) {
    const [date, competition] = key.split("|") as [string, string];
    const r = await syncScoreboard("soccer", date, competition).catch(() => ({ ok: false, games: 0 }));
    synced += r?.games ?? 0;
  }
  const live = hot.filter((r) => r.status === "in").slice(0, 24);
  await pooled(live, 3, (r) => syncPlays("soccer", r.external_id, r.competition).catch(() => null));
  return { synced, leagues: leagues.length, live: live.length };
}
