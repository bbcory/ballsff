import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

type PhoneTiming = { screen: string; ms: number; path?: string; leagueId?: string | null };

/** Phone timings (tap → fresh numbers) for the Speed panel; see perf-client.ts. */
export const reportTimings = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { samples: PhoneTiming[] }) => ({
    samples: (Array.isArray(d?.samples) ? d.samples : [])
      .slice(0, 50)
      .filter((s) => typeof s?.screen === "string" && Number.isFinite(s?.ms) && s.ms >= 0 && s.ms < 120_000)
      .map((s) => ({ screen: s.screen.slice(0, 60), ms: Math.round(s.ms), path: typeof s.path === "string" ? s.path.slice(0, 20) : "fresh", leagueId: typeof s.leagueId === "string" && /^[0-9a-f-]{36}$/i.test(s.leagueId) ? s.leagueId : null })),
  }))
  .handler(async ({ data }) => {
    if (!data.samples.length) return { ok: true };
    const { recordPerf } = await import("./perf.server");
    recordPerf(data.samples.map((s) => ({ source: "phone" as const, screen: s.screen, ms: s.ms, path: s.path, leagueId: s.leagueId })));
    return { ok: true };
  });

/** Site admin: the Speed panel (last 24 h by screen). */
export const speedReport = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: isAdmin } = await supabaseAdmin.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (!isAdmin) throw new Error("Admins only.");
    const since = new Date(Date.now() - 24 * 3_600_000).toISOString();
    const rows: { source: string; screen: string; path: string | null; ms: number; build_ms: number | null; detail: { weight?: number } | null }[] = [];
    for (let page = 0; page < 10; page += 1) {
      const { data, error } = await (supabaseAdmin as any)
        .from("perf_samples")
        .select("source, screen, path, ms, build_ms, detail")
        .gte("at", since)
        .order("at", { ascending: false })
        .range(page * 1000, page * 1000 + 999);
      if (error) return { ready: false as const, rows: [] };
      rows.push(...(data ?? []));
      if ((data ?? []).length < 1000) break;
    }
    const { summarizeSpeed } = await import("./perf-summary");
    return { ready: true as const, rows: summarizeSpeed(rows) };
  });
