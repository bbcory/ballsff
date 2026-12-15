/**
 * Agent HQ reads (Site Admin → /admin/hq). Read-only, and only ever called from
 * agent-hq.functions.ts after the site-admin check. Six small reads of things
 * the app already stores; the rules that turn them into agents are pure
 * (agent-hq.ts). Counts and times only: no message text, no member data.
 *
 * Each read stands on its own: one that fails comes back as null so the screen
 * can say what it could not read instead of showing a false all-clear.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

import type { ErrorRow, JobRunRow } from "./agent-hq";

/** The site_settings rows the HQ reads (admin-only rows written by existing jobs). */
const SETTING_KEYS = ["scoring_check", "projection_check", "nfl_week_rollover", "health_alerts_sent"];

export interface HqRead {
  /** Server time of this read. */
  at: string;
  jobs: JobRunRow[] | null;
  /** The site_settings rows by key, as JSON text (their shapes belong to the jobs that write them). */
  settingsJson: string | null;
  errors: ErrorRow[] | null;
  lockedOut: Array<{ created_at: string }> | null;
  feedbackNew: number | null;
  /** False when the What's New read failed (then lastNoteAt means nothing). */
  noteRead: boolean;
  lastNoteAt: string | null;
}

/** A failed or thrown read becomes null. */
async function safe<T>(run: () => PromiseLike<{ data: T | null; error: unknown }>): Promise<T | null> {
  try {
    const { data, error } = await run();
    return error ? null : data;
  } catch {
    return null;
  }
}

export async function readAgentHq(): Promise<HqRead> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  // Untyped on purpose: job_locks and client_errors are read the same way by health-alerts.server and automation.server.
  const db = supabaseAdmin as unknown as SupabaseClient;
  const now = Date.now();
  const dayAgo = new Date(now - 24 * 3_600_000).toISOString();

  const [jobs, settings, errors, lockedOut, feedback, note] = await Promise.all([
    // About 45 rows: one per job that records its runs.
    safe<JobRunRow[]>(() => db.from("job_locks").select("job, last_run_at, last_duration_ms, last_result, locked_until").limit(500)),
    safe<Array<{ key: string; value: unknown }>>(() => db.from("site_settings").select("key, value").in("key", SETTING_KEYS)),
    // The same rows Health → App errors lists (most frequent 50 from the last day), without stacks.
    safe<ErrorRow[]>(() => db.from("client_errors").select("message, route, count, last_seen").gte("last_seen", dayAgo).order("count", { ascending: false }).limit(50)),
    safe<Array<{ created_at: string }>>(() => db.from("support_requests").select("created_at").eq("status", "open").order("created_at", { ascending: true }).limit(50)),
    (async () => {
      try {
        const { count, error } = await db.from("feedback_submissions").select("id", { count: "exact", head: true }).eq("status", "new");
        return error ? null : (count ?? 0);
      } catch {
        return null;
      }
    })(),
    (async () => {
      try {
        const { data, error } = await db.from("app_updates").select("published_at").eq("status", "published").not("published_at", "is", null).order("published_at", { ascending: false }).limit(1).maybeSingle();
        return error ? { ok: false, at: null } : { ok: true, at: ((data as { published_at: string | null } | null)?.published_at ?? null) };
      } catch {
        return { ok: false, at: null };
      }
    })(),
  ]);

  return {
    at: new Date(now).toISOString(),
    jobs,
    settingsJson: settings ? JSON.stringify(Object.fromEntries(settings.map((r) => [r.key, r.value]))) : null,
    errors: errors ? errors.map((e) => ({ message: String(e.message ?? "").slice(0, 160), route: String(e.route ?? ""), count: Number(e.count) || 0, last_seen: e.last_seen })) : null,
    lockedOut,
    feedbackNew: feedback,
    noteRead: note.ok,
    lastNoteAt: note.at,
  };
}
