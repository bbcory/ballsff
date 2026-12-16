/**
 * Injury desk I/O (rules in injury-calls.ts). Calls live in site_settings `admin_injury_calls`
 * ({ calls: { [playerId]: { code, at, season, week } } }); the tag itself is written to
 * nfl_players.injury_status like any other status, so every screen and the projection model
 * read it the normal way. news.server.ts writeStatuses and the Sleeper player sync skip
 * called players; `settleExpiredCalls` hands them back when the fantasy week rolls.
 */
import { activeCalls, expiredCalls, tagAfterCall, type CallCode, type CallStore, type DeskPlayer, type InjuryCall } from "./injury-calls";

const KEY = "admin_injury_calls";
const POSITIONS = ["QB", "RB", "WR", "TE", "K"];

async function admin() {
  return (await import("@/integrations/supabase/client.server")).supabaseAdmin;
}
type Db = Awaited<ReturnType<typeof admin>>;

async function loadStore(db: Db): Promise<CallStore> {
  const { data } = await db.from("site_settings").select("value").eq("key", KEY).maybeSingle();
  return ((data?.value as { calls?: CallStore } | null)?.calls ?? {}) as CallStore;
}
async function saveStore(db: Db, calls: CallStore) {
  await db.from("site_settings").upsert({ key: KEY, value: { calls } as never, updated_at: new Date().toISOString() }, { onConflict: "key" });
}
async function thisWeek() {
  const { currentWeek } = await import("./lineup.server");
  const { season, week } = await currentWeek();
  return { season, week };
}

/** Calls in force right now. One small read; an empty store costs nothing more. */
export async function loadActiveCalls(db?: Db): Promise<CallStore> {
  const conn = db ?? (await admin());
  const store = await loadStore(conn);
  if (!Object.keys(store).length) return {};
  const { season, week } = await thisWeek();
  return activeCalls(store, season, week);
}

/** The same calls keyed by Sleeper's player id, for the player sync (so it never writes over one). */
export async function activeCallsByExternalId(): Promise<Map<string, string>> {
  const db = await admin();
  const calls = await loadActiveCalls(db);
  const ids = Object.keys(calls);
  const out = new Map<string, string>();
  if (!ids.length) return out;
  const { data } = await db.from("nfl_players").select("id, external_id").eq("external_source", "sleeper").in("id", ids.slice(0, 300));
  for (const r of data ?? []) if (r.external_id && calls[r.id]) out.set(String(r.external_id), calls[r.id]!.code);
  return out;
}

/**
 * Week rolled over: calls from an earlier week end, and each player's tag goes back to what the
 * normal sources say. Called from the news job. Safe to run every minute: with nothing expired it
 * is one read and no write, and after it runs once the expired calls are gone.
 */
export async function settleExpiredCalls(): Promise<number> {
  const db = await admin();
  const store = await loadStore(db);
  if (!Object.keys(store).length) return 0;
  const { season, week } = await thisWeek();
  const gone = expiredCalls(store, season, week);
  if (!gone.length) return 0;
  const news = await import("./news.server");
  const { report, headlines } = await news.currentStatusSources();
  const { data } = await db.from("nfl_players").select("id, injury_status").in("id", gone.slice(0, 300));
  const writes = new Map<string, string>();
  for (const row of data ?? []) {
    const next = tagAfterCall(store[row.id]!, row.injury_status ?? "", report[row.id], headlines[row.id]);
    if (next !== null) writes.set(row.id, next);
  }
  const kept: CallStore = {};
  for (const [id, c] of Object.entries(store)) if (!gone.includes(id)) kept[id] = c;
  // Drop the calls first, so the write below is no longer blocked by them.
  await saveStore(db, kept);
  if (!writes.size) return 0;
  const n = await news.writeStatusesFor(writes, "report");
  if (n > 0) await news.askForRebuild();
  return n;
}

type PlayerRow = { id: string; full_name: string | null; position: string | null; nfl_team: string | null; headshot_url: string | null; injury_status: string | null };
const COLS = "id, full_name, position, nfl_team, headshot_url, injury_status";
const toDesk = (r: PlayerRow, calls: CallStore): DeskPlayer => ({
  id: r.id,
  name: r.full_name ?? "Player",
  position: r.position ?? "",
  team: r.nfl_team ?? "",
  headshot: r.headshot_url,
  status: r.injury_status ?? "",
  call: calls[r.id] ? { code: calls[r.id]!.code, at: calls[r.id]!.at } : null,
});

/** Everyone with a tag right now (most relevant first) plus every player with a call in force. */
export async function injuryDesk(): Promise<{ season: number; week: number; called: DeskPlayer[]; listed: DeskPlayer[] }> {
  const db = await admin();
  const { season, week } = await thisWeek();
  const calls = activeCalls(await loadStore(db), season, week);
  const [{ data: tagged }, { data: mine }] = await Promise.all([
    db.from("nfl_players").select(COLS).eq("is_fantasy", true).eq("is_active", true).in("position", POSITIONS)
      .not("injury_status", "is", null).neq("injury_status", "").not("nfl_team", "is", null).neq("nfl_team", "FA")
      .order("search_rank", { ascending: true, nullsFirst: false }).order("id", { ascending: true }).limit(500),
    Object.keys(calls).length ? db.from("nfl_players").select(COLS).in("id", Object.keys(calls).slice(0, 300)) : Promise.resolve({ data: [] as PlayerRow[] }),
  ]);
  const called = ((mine ?? []) as PlayerRow[]).map((r) => toDesk(r, calls)).sort((a, b) => Date.parse(b.call?.at ?? "") - Date.parse(a.call?.at ?? ""));
  const listed = ((tagged ?? []) as PlayerRow[]).filter((r) => !calls[r.id]).map((r) => toDesk(r, calls));
  return { season, week, called, listed };
}

/** Find any player by name (healthy ones too: the news may be about someone not on the report). */
export async function searchDeskPlayers(q: string): Promise<DeskPlayer[]> {
  const { namePattern } = await import("./name-search");
  const pattern = namePattern(q);
  if (!pattern) return [];
  const db = await admin();
  const calls = await loadActiveCalls(db);
  const { data } = await db.from("nfl_players").select(COLS).eq("is_fantasy", true).eq("is_active", true).in("position", POSITIONS)
    .filter("full_name", "imatch", pattern).order("search_rank", { ascending: true, nullsFirst: false }).order("id", { ascending: true }).limit(12);
  return ((data ?? []) as PlayerRow[]).map((r) => toDesk(r, calls));
}

/** One player's tag and the admin's call in force on him (player card admin row). */
export async function playerCall(playerId: string): Promise<{ status: string; call: { code: CallCode; at: string } | null; week: number }> {
  const db = await admin();
  const { week } = await thisWeek();
  const [calls, { data: row }] = await Promise.all([loadActiveCalls(db), db.from("nfl_players").select(COLS).eq("id", playerId).maybeSingle()]);
  if (!row) throw new Error("Player not found.");
  const desk = toDesk(row as PlayerRow, calls);
  return { status: desk.status, call: desk.call, week };
}

/**
 * Make a call (code) or hand the player back to the automatic sources (null).
 * The tag is written now, so he shows correctly everywhere at once; the projection rebuild
 * (which moves his work to teammates) is asked for and runs within about a minute.
 */
export async function setInjuryCall(playerId: string, code: CallCode | null): Promise<{ status: string; call: InjuryCall | null }> {
  const db = await admin();
  const { season, week } = await thisWeek();
  const store = await loadStore(db);
  const news = await import("./news.server");
  const { data: row } = await db.from("nfl_players").select("id, injury_status").eq("id", playerId).maybeSingle();
  if (!row) throw new Error("Player not found.");
  let status = row.injury_status ?? "";
  let call: InjuryCall | null = null;

  if (code === null) {
    const had = store[playerId];
    delete store[playerId];
    await saveStore(db, store);
    if (had) {
      const { report, headlines } = await news.currentStatusSources();
      const next = tagAfterCall(had, status, report[playerId], headlines[playerId]);
      if (next !== null) {
        await news.writeStatusesFor(new Map([[playerId, next]]), "report");
        status = next;
      }
    }
  } else {
    call = { code, at: new Date().toISOString(), season, week };
    store[playerId] = call;
    await saveStore(db, store);
    await news.writeStatusesFor(new Map([[playerId, code]]), "admin");
    status = code;
  }
  await news.askForRebuild();
  return { status, call };
}
