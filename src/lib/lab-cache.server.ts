/**
 * Durable cache for the Lab's heavy pool/intel builds. Memory caches vanish on
 * every cold server instance, so the last build is kept in the database too:
 * fresh copies are served as-is, older same-week copies are served instantly
 * while a rebuild runs in the background.
 */
const inflight = new Map<string, Promise<unknown>>();

async function db() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as any;
}

export async function durableLab<T>(key: string, freshMs: number, staleMs: number, build: () => Promise<T>): Promise<T> {
  const run = () => {
    const cur = inflight.get(key) as Promise<T> | undefined;
    if (cur) return cur;
    const p = build()
      .then(async (v) => {
        const conn = await db();
        await conn.from("lab_cache").upsert({ key, payload: v, built_at: new Date().toISOString() }, { onConflict: "key" }).then(() => null, () => null);
        return v;
      })
      .finally(() => inflight.delete(key));
    inflight.set(key, p);
    return p;
  };
  try {
    const conn = await db();
    const { data } = await conn.from("lab_cache").select("payload, built_at").eq("key", key).maybeSingle();
    if (data?.payload) {
      const age = Date.now() - new Date(data.built_at).getTime();
      if (age < freshMs) return data.payload as T;
      if (age < staleMs) {
        void run().catch(() => null);
        return data.payload as T;
      }
    }
  } catch {
    /* cache unavailable — build directly */
  }
  return run();
}
