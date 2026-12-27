/**
 * Durable cache for the Lab's heavy pool/intel builds. Memory caches vanish on
 * every cold server instance, so the last build is kept in the database too:
 * fresh copies are served as-is, older same-week copies are served instantly
 * while a rebuild runs in the background.
 */
const inflight = new Map<string, Promise<unknown>>();
/** Copy kept in this server instance too, so repeat reads (every pick in a draft) skip the database. */
const memory = new Map<string, { value: unknown; builtAt: number }>();
const MEMORY_MAX = 60;
function remember(key: string, value: unknown, builtAt: number) {
  if (memory.size >= MEMORY_MAX) { const first = memory.keys().next().value; if (first !== undefined) memory.delete(first); }
  memory.set(key, { value, builtAt });
}

async function db() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as any;
}

export async function durableLab<T>(key: string, freshMs: number, staleMs: number, build: () => Promise<T>): Promise<T> {
  return (await durable(key, freshMs, staleMs, build, true)).value;
}

/** Same, and says whether an older copy was served while a new one builds (so the screen can ask again shortly). */
export async function durableLabMeta<T>(key: string, freshMs: number, staleMs: number, build: () => Promise<T>): Promise<{ value: T; rebuilding: boolean }> {
  return durable(key, freshMs, staleMs, build, true);
}

/**
 * Same durable stale-while-rebuild cache for feeds that don't depend on PFF
 * data (e.g. the Status injury board): fresh copies are served as-is, older
 * copies instantly while a rebuild runs, so cold servers never wait on ESPN.
 */
export async function durableFeed<T>(key: string, freshMs: number, staleMs: number, build: () => Promise<T>): Promise<T> {
  return (await durable(key, freshMs, staleMs, build, false)).value;
}

/** durableFeed that also says whether an older copy was served while a new one builds. */
export async function durableFeedMeta<T>(key: string, freshMs: number, staleMs: number, build: () => Promise<T>): Promise<{ value: T; rebuilding: boolean }> {
  return durable(key, freshMs, staleMs, build, false);
}

async function durable<T>(key: string, freshMs: number, staleMs: number, build: () => Promise<T>, checkSource: boolean): Promise<{ value: T; rebuilding: boolean }> {
  const run = () => {
    const cur = inflight.get(key) as Promise<T> | undefined;
    if (cur) return cur;
    const p = build()
      .then(async (v) => {
        remember(key, v, Date.now());
        const conn = await db();
        await conn.from("lab_cache").upsert({ key, payload: v, built_at: new Date().toISOString() }, { onConflict: "key" }).then(() => null, () => null);
        return v;
      })
      .finally(() => inflight.delete(key));
    inflight.set(key, p);
    return p;
  };
  const mem = memory.get(key);
  if (mem && Date.now() - mem.builtAt < freshMs) return { value: mem.value as T, rebuilding: false };
  try {
    const conn = await db();
    // Both reads at once (they were one after the other on every cache check).
    // Builds older than the latest source refresh (e.g. a PFF sync) are rebuilt.
    const [{ data }, { data: src }] = await Promise.all([
      conn.from("lab_cache").select("payload, built_at").eq("key", key).maybeSingle(),
      checkSource
        ? conn.from("pff_season_cache").select("updated_at").order("updated_at", { ascending: false }).limit(1).maybeSingle()
        : Promise.resolve({ data: null as { updated_at: string } | null }),
    ]);
    const srcAt = src?.updated_at ? new Date(src.updated_at).getTime() : 0;
    if (data?.payload && new Date(data.built_at).getTime() >= srcAt) {
      const age = Date.now() - new Date(data.built_at).getTime();
      remember(key, data.payload, new Date(data.built_at).getTime());
      if (age < freshMs) return { value: data.payload as T, rebuilding: false };
      if (age < staleMs) {
        // The rebuild must outlive this response. A bare promise is dropped by the worker once
        // the reply is sent, which left old copies in place until they aged out and the next
        // visitor waited for the whole build. waitUntil keeps it alive.
        // It starts just after the reply, never beside it (background.server runAfterReply).
        const { runAfterReply } = await import("./background.server");
        const again = async () => {
          const now = memory.get(key);
          if (!now || Date.now() - now.builtAt >= freshMs) await run();
        };
        if (!runAfterReply(again)) void run().catch(() => null);
        return { value: data.payload as T, rebuilding: true };
      }
    }
  } catch {
    /* cache unavailable — build directly */
  }
  return { value: await run(), rebuilding: false };
}

/** When a cached build was last saved (ms), or null if never. */
export async function labCacheBuiltAt(key: string): Promise<number | null> {
  const conn = await db();
  const { data } = await conn.from("lab_cache").select("built_at").eq("key", key).maybeSingle();
  return data?.built_at ? new Date(data.built_at).getTime() : null;
}

/** Build now and save, so the next visitor gets a fresh copy without waiting (background warm-up). */
export async function primeLab<T>(key: string, build: () => Promise<T>): Promise<void> {
  const value = await build();
  const conn = await db();
  await conn.from("lab_cache").upsert({ key, payload: value, built_at: new Date().toISOString() }, { onConflict: "key" });
}
