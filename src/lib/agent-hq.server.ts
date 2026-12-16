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

import { HQ_AGENTS, type ErrorRow, type JobRunRow } from "./agent-hq";

/** The site_settings rows the HQ reads: existing jobs' check rows, the handled list, the fix log and each agent's report. */
const SETTING_KEYS = ["scoring_check", "projection_check", "nfl_week_rollover", "health_alerts_sent", "agent_acks", "agent_fixes", ...HQ_AGENTS.map((a) => `agent_report:${a.id}`)];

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
  const dayAgo = now - 24 * 3_600_000;
  const weekAgo = new Date(now - 8 * 24 * 3_600_000).toISOString();

  const [jobs, settings, errors, lockedOut, feedback, note] = await Promise.all([
    // About 45 rows: one per job that records its runs.
    safe<JobRunRow[]>(() => db.from("job_locks").select("job, last_run_at, last_duration_ms, last_result, locked_until").limit(500)),
    safe<Array<{ key: string; value: unknown }>>(() => db.from("site_settings").select("key, value").in("key", SETTING_KEYS)),
    // Eight days of app errors (a few hundred rows at most): the last day's are the ones Health → App errors lists.
    safe<ErrorRow[]>(() => db.from("client_errors").select("message, route, count, last_seen, first_seen, stack, user_agent").gte("last_seen", weekAgo).order("last_seen", { ascending: false }).limit(400)),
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
    // Stacks and devices travel only for the last day's rows (they feed the evidence packs).
    errors: errors ? errors.map((e) => {
      const recent = Date.parse(e.last_seen) >= dayAgo;
      return { message: String(e.message ?? "").slice(0, 300), route: String(e.route ?? ""), count: Number(e.count) || 0, last_seen: e.last_seen, first_seen: e.first_seen ?? null, stack: recent && e.stack ? String(e.stack).slice(0, 1800) : null, user_agent: recent && e.user_agent ? String(e.user_agent).slice(0, 200) : null };
    }) : null,
    lockedOut,
    feedbackNew: feedback,
    noteRead: note.ok,
    lastNoteAt: note.at,
  };
}

/** Site admin marks a flag handled (or takes the mark back). Kept in site_settings agent_acks. */
export async function setAgentAck(key: string, on: boolean): Promise<{ ok: true }> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const db = supabaseAdmin as unknown as SupabaseClient;
  const { nextAcks } = await import("./agent-hq");
  const { data } = await db.from("site_settings").select("value").eq("key", "agent_acks").maybeSingle();
  const now = Date.now();
  const acks = nextAcks((data?.value ?? {}) as Record<string, string>, key, on, now);
  const { error } = await db.from("site_settings").upsert({ key: "agent_acks", value: acks, updated_at: new Date(now).toISOString() }, { onConflict: "key" });
  if (error) throw new Error(error.message);
  return { ok: true };
}

/** Several flags marked handled in one write (the GM's Assistant filing a batch): one read, one write. */
export async function setAgentAcks(keys: string[]): Promise<void> {
  if (!keys.length) return;
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const db = supabaseAdmin as unknown as SupabaseClient;
  const { nextAcks } = await import("./agent-hq");
  const { data } = await db.from("site_settings").select("value").eq("key", "agent_acks").maybeSingle();
  const now = Date.now();
  let acks = (data?.value ?? {}) as Record<string, string>;
  for (const k of keys) acks = nextAcks(acks, k, true, now);
  const { error } = await db.from("site_settings").upsert({ key: "agent_acks", value: acks, updated_at: new Date(now).toISOString() }, { onConflict: "key" });
  if (error) throw new Error(error.message);
}

/* Viewers (Dec 15, 2026): who besides the site admin may watch, and the stripped state they are sent. */

export async function readHqSharing() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const db = supabaseAdmin as unknown as SupabaseClient;
  const { readSharing, HQ_SHARING_KEY } = await import("./agent-hq");
  const { data } = await db.from("site_settings").select("value").eq("key", HQ_SHARING_KEY).maybeSingle();
  return readSharing(data?.value);
}

/** Saves the sharing setting. `usernames` are looked up here; returns the people it found and any it didn't. */
export async function saveHqSharing(mode: "off" | "everyone" | "list", usernames: string[]) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const db = supabaseAdmin as unknown as SupabaseClient;
  const { HQ_SHARING_KEY } = await import("./agent-hq");
  const wanted = [...new Set(usernames.map((u) => u.trim().replace(/^@/, "").toLowerCase()).filter(Boolean))].slice(0, 100);
  let found: { id: string; username: string }[] = [];
  if (wanted.length) {
    const { data } = await db.from("profiles").select("id, username").in("username", wanted);
    found = ((data ?? []) as { id: string; username: string | null }[]).filter((p) => p.username).map((p) => ({ id: p.id, username: p.username! }));
  }
  const missing = wanted.filter((u) => !found.some((f) => f.username.toLowerCase() === u));
  const value = { mode, users: found.map((f) => f.id), usernames: found.map((f) => f.username) };
  const { error } = await db.from("site_settings").upsert({ key: HQ_SHARING_KEY, value, updated_at: new Date().toISOString() }, { onConflict: "key" });
  if (error) throw new Error(error.message);
  return { mode, usernames: found.map((f) => f.username), missing };
}

/** The HQ as a viewer sees it: built here from the full read, then stripped (agent-hq viewerHq). */
export async function readAgentHqForViewer() {
  const d = await readAgentHq();
  const { buildHq, viewerHq } = await import("./agent-hq");
  let settings: Record<string, unknown> | null = null;
  try { settings = d.settingsJson ? (JSON.parse(d.settingsJson) as Record<string, unknown>) : null; } catch { settings = null; }
  const full = buildHq({ jobs: d.jobs, settings, errors: d.errors, speed: undefined, lockedOut: d.lockedOut, feedbackNew: d.feedbackNew, lastNoteAt: d.noteRead ? d.lastNoteAt : undefined }, Date.parse(d.at));
  return viewerHq(full);
}

/** For the site admin's sharing sheet: the mode and the usernames saved with it. */
export async function readHqSharingForAdmin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const db = supabaseAdmin as unknown as SupabaseClient;
  const { readSharing, HQ_SHARING_KEY } = await import("./agent-hq");
  const { data } = await db.from("site_settings").select("value").eq("key", HQ_SHARING_KEY).maybeSingle();
  const v = (data?.value ?? {}) as { usernames?: unknown };
  return { mode: readSharing(data?.value).mode, usernames: Array.isArray(v.usernames) ? v.usernames.filter((u): u is string => typeof u === "string") : [] };
}
