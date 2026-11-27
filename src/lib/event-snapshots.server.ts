/**
 * Durable copies of provider reads for the event sports (NASCAR, F1, golf,
 * tennis) and UFC detail. Cloudflare runs many server instances; without a
 * shared copy each one polls the provider on its own, so a busy race day
 * multiplies upstream load by the number of instances.
 *
 * Read order: this instance's memory → stored copy (if fresh) → one shared
 * refresh claimed in live_refresh_claims → provider. Instances that lose the
 * claim serve the stored copy. A failed or empty provider read never replaces
 * a good copy; it only bumps fetched_at so feed health can see the miss.
 */
import { claimRefresh } from "./shared-refresh.server";

export interface SnapshotMeta {
  sport: string;
  kind: "board" | "detail" | "standings" | "profile" | "card" | "day";
  competition?: string;
  /** "in" when anything in the payload is live; drives live badges. */
  state?: string;
  liveCount?: number;
  /** Row count used by feed health (0 = provider answered with nothing). */
  rows?: number;
}

const memory = new Map<string, { at: number; value: unknown }>();
const inflight = new Map<string, Promise<unknown>>();

async function db() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as any;
}

function remember(key: string, value: unknown, at = Date.now()) {
  memory.set(key, { at, value });
  if (memory.size > 400) memory.delete(memory.keys().next().value as string);
}

/**
 * `build` returns the payload plus its meta, or null when the provider gave
 * nothing usable. `freshness` is how old a stored copy may be before one
 * instance refreshes it (or a function of the stored copy, so finished
 * events refresh rarely and live ones every few seconds).
 */
export async function durableEvent<T>(
  key: string,
  freshness: number | ((stored: T | null) => number),
  build: () => Promise<{ value: T; meta: SnapshotMeta } | null>,
): Promise<T | null> {
  const freshOf = (v: T | null) => (typeof freshness === "number" ? freshness : freshness(v));
  const mem = memory.get(key);
  if (mem && Date.now() - mem.at < Math.min(freshOf(mem.value as T), 2_000)) return mem.value as T;

  const conn = await db();
  const { data: row } = await conn
    .from("event_snapshots")
    .select("payload, ok_at")
    .eq("key", key)
    .maybeSingle()
    .then((r: { data: unknown }) => r, () => ({ data: null }));
  const stored = row as { payload: T | null; ok_at: string | null } | null;
  const storedAt = stored?.ok_at ? new Date(stored.ok_at).getTime() : 0;
  const freshMs = freshOf(stored?.payload ?? null);
  if (stored?.payload != null && Date.now() - storedAt < freshMs) {
    remember(key, stored.payload, storedAt);
    return stored.payload;
  }

  // Someone else is refreshing (or did a moment ago): serve what is stored.
  const claimed = await claimRefresh(`event:${key}`, Math.max(1_000, freshMs)).catch(() => false);
  if (!claimed && stored?.payload != null) {
    remember(key, stored.payload, storedAt);
    return stored.payload;
  }

  const running = inflight.get(key) as Promise<T | null> | undefined;
  if (running) return running;
  const p = (async () => {
    const built = await build().catch((e: unknown) => {
      console.warn("[events] build failed", key, e instanceof Error ? e.message : e);
      return null;
    });
    const now = new Date().toISOString();
    if (built && built.value != null) {
      const m = built.meta;
      await conn
        .from("event_snapshots")
        .upsert(
          {
            key,
            sport: m.sport,
            kind: m.kind,
            competition: m.competition ?? "",
            state: m.state ?? "",
            live_count: m.liveCount ?? 0,
            rows: m.rows ?? 0,
            payload: built.value,
            fetched_at: now,
            ok_at: now,
          },
          { onConflict: "key" },
        )
        .then(() => null, () => null);
      remember(key, built.value);
      return built.value;
    }
    // Provider miss: keep the good copy, record the attempt for feed health.
    if (stored) await conn.from("event_snapshots").update({ fetched_at: now }).eq("key", key).then(() => null, () => null);
    return stored?.payload ?? null;
  })().finally(() => inflight.delete(key));
  inflight.set(key, p);
  return p;
}

/** Live event counts per sport from stored boards refreshed in the last 10 minutes. */
export async function liveEventCounts(): Promise<Record<string, number>> {
  const conn = await db();
  const since = new Date(Date.now() - 10 * 60_000).toISOString();
  const { data } = await conn
    .from("event_snapshots")
    .select("sport, live_count")
    .eq("kind", "board")
    .gt("live_count", 0)
    .gte("ok_at", since)
    .limit(200)
    .then((r: { data: unknown }) => r, () => ({ data: [] }));
  const out: Record<string, number> = {};
  for (const r of (data ?? []) as Array<{ sport: string; live_count: number }>) out[r.sport] = (out[r.sport] ?? 0) + r.live_count;
  return out;
}

/**
 * Feeds that answered with nothing while something should be live: a stored
 * snapshot whose last good copy is older than `staleMs` although we kept
 * asking. Used by the health job and the admin feed card.
 */
export async function staleFeeds(staleMs = 3 * 60_000) {
  const conn = await db();
  const { data } = await conn
    .from("event_snapshots")
    .select("key, sport, kind, state, ok_at, fetched_at")
    .eq("state", "in")
    .order("fetched_at", { ascending: false })
    .limit(200)
    .then((r: { data: unknown }) => r, () => ({ data: [] }));
  const now = Date.now();
  const stalled = ((data ?? []) as Array<{ key: string; sport: string; kind: string; ok_at: string | null; fetched_at: string }>).filter((r) => {
    const ok = r.ok_at ? new Date(r.ok_at).getTime() : 0;
    const asked = new Date(r.fetched_at).getTime();
    return now - asked < 5 * 60_000 && asked - ok > staleMs;
  });
  if (!stalled.length) return stalled;
  // A detail whose event finished or left its board isn't a broken feed: the event just
  // stopped being live. Mark it finished so nothing keeps counting it.
  const { detailParts, isRealStall } = await import("./event-feed-health");
  const boardKeys = [...new Set(stalled.map((r) => detailParts(r.key)?.board).filter((k): k is string => Boolean(k)))];
  const boards = new Map<string, Array<{ id: string; state: string; start?: string; end?: string }>>();
  if (boardKeys.length) {
    const { data: rows } = await conn
      .from("event_snapshots")
      .select("key, payload")
      .in("key", boardKeys)
      .then((r: { data: unknown }) => r, () => ({ data: [] }));
    for (const b of (rows ?? []) as Array<{ key: string; payload: unknown }>) if (Array.isArray(b.payload)) boards.set(b.key, b.payload as never);
  }
  const real = stalled.filter((r) => isRealStall(r.key, boards, now));
  const ended = stalled.filter((r) => !real.includes(r)).map((r) => r.key);
  if (ended.length) await conn.from("event_snapshots").update({ state: "post", live_count: 0 }).in("key", ended).then(() => null, () => null);
  return real;
}
