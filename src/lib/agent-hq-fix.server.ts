/**
 * The GM's Assistant doing what the site admin ticked (Agent HQ, Dec 16, 2026). Called only from fixAgentFlags after the
 * site-admin check. The screen sends flag keys and nothing else: this re-reads the HQ, rebuilds the assistant's plans
 * with the same rules (agent-assistant.ts via buildHq) and only acts on keys that still have a safe plan right now.
 * A flag that cleared or changed since the screen last refreshed is skipped and said so; one that is yours is never
 * touched. The three actions are the ones the HQ already makes (agent-hq-checks.server): a job run by hand through its
 * own endpoint and lease, clearing saved fantasy copies for a My Team vs Lab finding, and marking handled.
 */
import { buildHq, HQ_JOBS } from "./agent-hq";
import { fixSummary, type HqFix } from "./agent-assistant";

export interface FixResult { key: string; ok: boolean; text: string }

/** At most this many keys in one go; reruns start together, each job behind its own lease. */
const MAX = 40;

export async function fixFlags(keys: string[]): Promise<{ results: FixResult[]; summary: string }> {
  const want = [...new Set(keys.filter((k) => typeof k === "string" && k))].slice(0, MAX);
  if (!want.length) return { results: [], summary: "Nothing was picked." };

  const { readAgentHq, setAgentAcks } = await import("./agent-hq.server");
  const read = await readAgentHq();
  let settings: Record<string, unknown> | null = null;
  try { settings = read.settingsJson ? (JSON.parse(read.settingsJson) as Record<string, unknown>) : null; } catch { settings = null; }
  const now = Date.parse(read.at);
  const state = buildHq({ jobs: read.jobs, settings, errors: read.errors, speed: null, lockedOut: read.lockedOut, feedbackNew: read.feedbackNew, lastNoteAt: read.noteRead ? read.lastNoteAt : undefined }, now);
  const plans = new Map<string, HqFix>(state.fixes.map((f) => [f.key, f]));

  const results: FixResult[] = [];
  const reruns: HqFix[] = [], files: HqFix[] = [];
  let copies: HqFix | null = null;
  for (const key of want) {
    const p = plans.get(key);
    if (!p) { results.push({ key, ok: false, text: "that one has already cleared or changed" }); continue; }
    if (!p.kind) { results.push({ key, ok: false, text: `${p.title}: that one is yours` }); continue; }
    if (p.kind === "rerun") reruns.push(p);
    else if (p.kind === "copies") copies = copies ?? p;
    else files.push(p);
  }

  const checks = await import("./agent-hq-checks.server");
  const at = new Date().toISOString();
  const log: Array<{ key: string; at: string; agent: string; ok: boolean; text: string }> = [];

  /* reruns: through each job's own endpoint, the way the scheduler calls it (its lease stops a second copy) */
  if (reruns.length) {
    const { getRequest } = await import("@tanstack/react-start/server");
    const origin = new URL((getRequest() as unknown as Request).url).origin;
    const outs = await Promise.all(reruns.map((p) => checks.callHook(origin, p.job ?? "", now).catch(() => ({ ok: false, text: "couldn't reach the job" }))));
    reruns.forEach((p, i) => {
      const o = outs[i]!, label = HQ_JOBS.find((d) => d.job === p.job)?.label ?? p.job ?? "the job";
      results.push({ key: p.key, ok: o.ok, text: `${label}: ${o.text}` });
      log.push({ key: `assistant:rerun:${p.job}:${now}`, at, agent: "assistant", ok: o.ok, text: `ran ${label} again for you (${o.text})` });
    });
  }

  if (copies) {
    const o = await checks.clearProjectionCopies().catch(() => ({ ok: false, leagues: 0, text: "couldn't clear the saved copies" }));
    results.push({ key: copies.key, ok: o.leagues > 0, text: o.text });
    log.push({ key: `assistant:copies:${now}`, at, agent: "assistant", ok: o.ok, text: o.text });
  }

  if (files.length) {
    try {
      await setAgentAcks(files.map((p) => p.key));
      for (const p of files) results.push({ key: p.key, ok: true, text: `filed: ${p.title}` });
      log.push({ key: `assistant:file:${now}`, at, agent: "assistant", ok: true, text: `filed ${files.length === 1 ? `“${files[0]!.title}”` : `${files.length} flags that needed nothing changed`}` });
    } catch {
      for (const p of files) results.push({ key: p.key, ok: false, text: `couldn't file: ${p.title}` });
    }
  }

  await checks.logFixes(log).catch(() => null);
  return { results, summary: fixSummary(results) };
}
