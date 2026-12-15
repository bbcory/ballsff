/**
 * Shared protection for scheduled job endpoints.
 *
 * - requireJobToken: every cron-called write endpoint must present the private
 *   token stored in the private `job_config` table. The token never lives in
 *   code or env; the database is the single source of truth, so pg_cron jobs
 *   read it from the same table when building their request headers.
 * - runJob: database-backed lease so a slow run can never overlap itself.
 *   A crashed run's lease expires on its own, and each finished run records
 *   its duration and outcome for later inspection.
 */

let cachedToken: { value: string; at: number } | null = null;

async function jobToken(): Promise<string | null> {
  // Short cache so a rotated (replaced) token stops working within a minute.
  if (cachedToken && Date.now() - cachedToken.at < 60_000) return cachedToken.value;
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin
    .from("job_config")
    .select("value")
    .eq("key", "job_token")
    .maybeSingle();
  if (!data?.value) return null;
  cachedToken = { value: data.value as string, at: Date.now() };
  return cachedToken.value;
}

/** Compares two strings in time that doesn't depend on where they first differ. */
function sameSecret(a: string, b: string) {
  const enc = new TextEncoder();
  const x = enc.encode(a);
  const y = enc.encode(b);
  let diff = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) diff |= (x[i] ?? 0) ^ (y[i] ?? 0);
  return diff === 0;
}

/** Returns null when the caller is authorized, otherwise the error Response to send. */
export async function requireJobToken(request: Request): Promise<Response | null> {
  const expected = await jobToken();
  if (!expected) return new Response("Job auth not configured", { status: 500 });
  const presented = request.headers.get("x-job-token");
  if (!presented) return new Response("Unauthorized", { status: 401 });
  if (!sameSecret(presented, expected)) {
    // The token may have just been rotated: re-read it once before refusing.
    cachedToken = null;
    const fresh = await jobToken();
    if (!fresh || !sameSecret(presented, fresh)) return new Response("Unauthorized", { status: 401 });
  }
  return null;
}

type JobOutcome<T> =
  | { skipped: true }
  | { skipped: false; result: T; ms: number };

/**
 * Run `fn` under a lease named `job`. If another run still holds the lease,
 * returns { skipped: true } immediately instead of piling on.
 */
export async function runJob<T>(job: string, ttlMs: number, fn: () => Promise<T>): Promise<JobOutcome<T>> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: acquired, error } = await supabaseAdmin.rpc("acquire_job_lock", {
    p_job: job,
    p_ttl_ms: ttlMs,
  });
  if (error) throw new Error(`Unable to acquire job lease: ${error.message}`);
  if (!acquired) return { skipped: true };

  const started = Date.now();
  try {
    const result = await fn();
    const ms = Date.now() - started;
    try {
      await supabaseAdmin.rpc("finish_job_lock", { p_job: job, p_duration_ms: ms, p_result: "ok" });
    } catch {
      // Telemetry must never fail the job.
    }
    return { skipped: false, result, ms };
  } catch (error) {
    const ms = Date.now() - started;
    try {
      await supabaseAdmin.rpc("finish_job_lock", {
        p_job: job,
        p_duration_ms: ms,
        p_result: error instanceof Error ? error.message.slice(0, 400) : "failed",
      });
    } catch {
      // Telemetry must never fail the job.
    }
    throw error;
  }
}

/**
 * Runs a job endpoint's whole reply under a lease named `job`, so every run (even one that finds
 * nothing to do) leaves a run record for Health and the Agent HQ. A null name runs it unrecorded.
 */
export async function recorded(job: string | null, ttlMs: number, work: () => Promise<Response>): Promise<Response> {
  if (!job) return work();
  const out = await runJob(job, ttlMs, work);
  return out.skipped ? new Response(JSON.stringify({ ok: true, skipped: "running" }), { headers: { "Content-Type": "application/json" } }) : out.result;
}

/**
 * For older job endpoints whose scheduler may not send the token yet: a caller
 * with the token is trusted (and may pass options in the body); anyone else gets
 * a plain default run at most once a minute per endpoint (a lease that's never
 * released, so it simply expires), and their body options are ignored. Keeps
 * existing schedules working while stopping strangers from hammering heavy jobs.
 */
export async function guardPublicJob(request: Request, name: string): Promise<{ trusted: boolean; denied: Response | null }> {
  const presented = request.headers.get("x-job-token");
  if (presented) {
    const denied = await requireJobToken(request);
    return { trusted: !denied, denied };
  }
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: ok, error } = await supabaseAdmin.rpc("acquire_job_lock", { p_job: `public-gate:${name}`, p_ttl_ms: 50_000 });
  if (error || !ok) return { trusted: false, denied: new Response("Too many requests", { status: 429 }) };
  return { trusted: false, denied: null };
}
