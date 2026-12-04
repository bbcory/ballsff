/**
 * Prospects, phase 4 (server): each person's watchlist and own board, the stock tracker and
 * the daily watchlist alerts. Rules are pure in prospect-tools.ts.
 *
 * A person's list is one lab_cache row, `prospect-user:<user id>` (service role only, never
 * trimmed by cleanup), so this works without a table. Only the owner's id ever reads it.
 */
import { alertMessage, boardKey, cleanUser, setBoard, setWatch, stockView, watchAlerts, type ProspectUser, type Standing, type StockItem, type StockView } from "./prospect-tools";
import { PROSPECT_SPORTS, rankDay, type ProspectSport, type RankPoint } from "./prospects";

/* eslint-disable @typescript-eslint/no-explicit-any */
async function db() {
  return (await import("@/integrations/supabase/client.server")).supabaseAdmin as any;
}
const PREFIX = "prospect-user:";

async function getUser(conn: any, userId: string): Promise<ProspectUser> {
  const { data } = await conn.from("lab_cache").select("payload").eq("key", PREFIX + userId).maybeSingle();
  return cleanUser(data?.payload);
}
async function saveUser(conn: any, userId: string, u: ProspectUser) {
  const { error } = await conn.from("lab_cache").upsert({ key: PREFIX + userId, payload: u, built_at: new Date().toISOString() }, { onConflict: "key" });
  if (error) throw new Error("Couldn't save that. Try again.");
}

/** His watchlist (every sport) and his own order for one class. */
export async function myProspects(userId: string, sport: ProspectSport, year: number) {
  const u = await getUser(await db(), userId);
  return { watch: u.watch, board: u.boards[boardKey(sport, year)] ?? [] };
}
export async function watchProspect(userId: string, id: string, on: boolean) {
  const conn = await db();
  if (on) {
    const { data } = await conn.from("prospects").select("id").eq("id", id).maybeSingle();
    if (!data) throw new Error("That prospect isn't in a class.");
  }
  const u = setWatch(await getUser(conn, userId), id, on);
  await saveUser(conn, userId, u);
  return { watch: u.watch };
}
export async function saveMyBoard(userId: string, sport: ProspectSport, year: number, ids: string[]) {
  const conn = await db();
  const u = setBoard(await getUser(conn, userId), boardKey(sport, year), ids);
  await saveUser(conn, userId, u);
  return { board: u.boards[boardKey(sport, year)] ?? [] };
}

/** The class's movers over a week and a month, from the ranks saved each day. Saved copy, 30 min. */
export async function prospectStock(sport: ProspectSport): Promise<StockView & { sport: ProspectSport; year: number }> {
  const { draftYear } = await import("./real-mock");
  const { durableLab } = await import("./lab-cache.server");
  const year = draftYear(sport);
  return durableLab(`prospects:stock:v1:${sport}:${year}`, 30 * 60_000, 12 * 3_600_000, async () => {
    const conn = await db();
    const { data } = await conn.from("prospects").select("id, name, position, school").eq("sport", sport).eq("draft_year", year).eq("on_board", true).limit(1000);
    const rows = (data ?? []) as { id: string; name: string; position: string; school: string }[];
    const since = new Date(Date.now() - 46 * 86_400_000).toISOString().slice(0, 10);
    const hist = new Map<string, RankPoint[]>();
    const { pageAll } = await import("./paged-read");
    const ids = rows.map((r) => r.id);
    for (let i = 0; i < ids.length; i += 200) {
      const part = await pageAll<any>((from, to) => conn.from("prospect_rank_history").select("prospect_id, day, board_rank, mock_pick").in("prospect_id", ids.slice(i, i + 200)).gte("day", since).order("prospect_id").order("day").range(from, to)).catch(() => [] as any[]);
      for (const h of part) (hist.get(h.prospect_id) ?? hist.set(h.prospect_id, []).get(h.prospect_id)!).push({ day: h.day, rank: h.board_rank, pick: h.mock_pick });
    }
    const items: StockItem[] = rows.map((r) => ({ id: r.id, name: r.name, pos: r.position, school: r.school, history: hist.get(r.id) ?? [] }));
    return { sport, year, ...stockView(items, rankDay()) };
  });
}

/**
 * Once a day, after ranks are saved: tell each person what moved on his watchlist (one
 * notification, category player_news), and write down where everyone stands now.
 */
export async function runWatchAlerts(): Promise<{ people: number; alerted: number }> {
  const conn = await db();
  const { draftYear } = await import("./real-mock");
  const { mockMap } = await import("./prospects.server");
  const now = new Map<string, Standing>();
  for (const sport of PROSPECT_SPORTS) {
    const year = draftYear(sport);
    const [{ data }, mock] = await Promise.all([
      conn.from("prospects").select("id, espn_id, name, position, board_rank").eq("sport", sport).eq("draft_year", year).eq("on_board", true).limit(1000),
      mockMap(sport, year).catch(() => null),
    ]);
    for (const r of (data ?? []) as any[]) now.set(r.id, { name: r.name, pos: r.position, rank: r.board_rank ?? null, pick: mock?.map.get(String(r.espn_id))?.overall ?? null });
  }
  if (now.size === 0) return { people: 0, alerted: 0 };
  const { pageAll } = await import("./paged-read");
  const people = await pageAll<{ key: string; payload: unknown }>((from, to) => conn.from("lab_cache").select("key, payload").like("key", `${PREFIX}%`).order("key").range(from, to)).catch(() => []);
  const { notify } = await import("./notify.server");
  let alerted = 0;
  for (const p of people) {
    const userId = p.key.slice(PREFIX.length);
    const u = cleanUser(p.payload);
    if (!u.watch.length) continue;
    const r = watchAlerts(u, now);
    if (JSON.stringify(r.seen) !== JSON.stringify(u.seen)) await saveUser(conn, userId, { ...u, seen: r.seen }).catch(() => undefined);
    const msg = alertMessage(r.alerts);
    if (msg) { await notify([userId], "player_news", msg).catch(() => undefined); alerted++; }
  }
  return { people: people.length, alerted };
}
