/** Record Watch I/O: live totals + league history → alerts and the War Room card. */
import type { WatchItem } from "./record-watch";

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

/** Past games and franchise names; history only changes weekly, so cache it. */
export async function historyFor(leagueId: string) {
  const { durableLab } = await import("./lab-cache.server");
  return durableLab(`record-watch-lore:v1:${leagueId}`, 30 * 60_000, 12 * 3600_000, async () => {
    const { gather } = await import("./league-lore.server");
    const raw = await gather(leagueId);
    return { games: raw.games, names: Object.fromEntries(raw.teams.map((t) => [t.id, t.name])) as Record<string, string> };
  });
}

export async function liveRecordWatch(leagueId: string): Promise<{ season: number; week: number; items: WatchItem[] }> {
  const db = await admin();
  const { data: league } = await db.from("leagues").select("sport").eq("id", leagueId).maybeSingle();
  const { currentWeek, getScoreboard } = await import("./lineup.server");
  const { season, week } = await currentWeek();
  if ((league?.sport ?? "nfl") !== "nfl") return { season, week, items: [] };

  const [board, hist] = await Promise.all([getScoreboard(leagueId, week), historyFor(leagueId)]);
  const oppOf = new Map<string, string>();
  for (const g of board.games) {
    oppOf.set(g.home.id, g.away.id);
    oppOf.set(g.away.id, g.home.id);
  }
  const names = new Map(board.teams.map((t) => [t.id, t.name]));
  const live = board.teamTotals
    .filter((t) => t.started)
    .map((t) => ({
      id: t.id,
      name: names.get(t.id) ?? hist.names[t.id] ?? "A team",
      actual: t.actual,
      liveProjected: t.liveProjected,
      remaining: t.yetToPlay + t.inPlay,
      oppId: oppOf.get(t.id) ?? null,
    }));
  const { recordWatch } = await import("./record-watch");
  const items = recordWatch(hist.games, live, (id) => hist.names[id] ?? names.get(id) ?? "A former team");
  return { season, week, items };
}

/** Scheduled pass over NFL leagues while games are live. */
export async function runRecordWatch(budgetMs = 90_000) {
  const started = Date.now();
  const { currentWeek } = await import("./lineup.server");
  const { anyGameLive } = await import("./nfl-live.server");
  const { season, week } = await currentWeek();
  if (!(await anyGameLive(season, week).catch(() => false))) return { skipped: "no games live" };

  const db = await admin();
  const { data: leagues } = await db.from("leagues").select("id, sport");
  const { notifyRecordWatch } = await import("./notify.server");
  let checked = 0, sent = 0, failed = 0;
  for (const l of leagues ?? []) {
    if ((l.sport ?? "nfl") !== "nfl") continue;
    if (Date.now() - started > budgetMs) break;
    try {
      const res = await liveRecordWatch(l.id);
      checked++;
      for (const item of res.items) {
        await notifyRecordWatch({ leagueId: l.id, season: res.season, week: res.week, key: item.key, teamIds: item.notify, title: item.title, body: item.body });
        sent++;
      }
    } catch {
      failed++;
    }
  }
  return { checked, items: sent, failed };
}
