/**
 * The stopwatch behind Site Admin → Health → Speed (docs/fantasy-speed-plan.md,
 * Phase 0). Server timings come from the shared fantasy copies (fantasy-copy.server.ts);
 * phone timings ("tap to fresh numbers") come from perf.functions.ts. Writes go out
 * after the reply and never slow a screen. Before migration 0275 the table is
 * missing and every write is a quiet no-op.
 */
import { runInBackground } from "./background.server";

export interface PerfSample {
  source: "server" | "phone";
  screen: string;
  /** hit | stale | miss | nocache (server) · fresh | painted (phone). */
  path?: string | undefined;
  ms: number;
  buildMs?: number | undefined;
  leagueId?: string | null | undefined;
  detail?: Record<string, unknown> | undefined;
}

/** Instant answers are plentiful: keep 1 in this many. Slow paths are always kept. */
const HIT_SAMPLE = 5;

export function keepSample(s: Pick<PerfSample, "source" | "path">, roll = Math.random()): boolean {
  if (s.source === "phone") return true;
  if (s.path === "hit" || s.path === "stale") return roll < 1 / HIT_SAMPLE;
  return true;
}

async function write(rows: PerfSample[]) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const db = supabaseAdmin as any;
  await db
    .from("perf_samples")
    .insert(rows.map((r) => ({
      source: r.source,
      screen: r.screen.slice(0, 60),
      path: r.path?.slice(0, 20) ?? null,
      ms: Math.max(0, Math.round(r.ms)),
      build_ms: r.buildMs === undefined ? null : Math.max(0, Math.round(r.buildMs)),
      league_id: r.leagueId ?? null,
      detail: r.detail ?? null,
      // Hit samples stand for HIT_SAMPLE requests; the Speed panel weights by this.
      ...(r.source === "server" && (r.path === "hit" || r.path === "stale") ? { detail: { ...(r.detail ?? {}), weight: HIT_SAMPLE } } : {}),
    })))
    .then(() => null, () => null);
  // Keep two weeks.
  if (Math.random() < 0.002) {
    await db.from("perf_samples").delete().lt("at", new Date(Date.now() - 14 * 86_400_000).toISOString()).then(() => null, () => null);
  }
}

/** Record timings after the reply. */
export function recordPerf(samples: PerfSample | PerfSample[]) {
  const rows = (Array.isArray(samples) ? samples : [samples]).filter((s) => keepSample(s));
  if (!rows.length) return;
  if (!runInBackground(() => write(rows))) void write(rows).catch(() => null);
}
