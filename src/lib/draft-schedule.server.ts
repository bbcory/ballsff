/**
 * Scheduled drafts: reminders (24 h / 1 h / 10 min) and the optional automatic
 * start, checked every minute from the draft-clock job. Every notice is sent
 * once per draft time (notify.server once keys), so moving the time re-arms them.
 */
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { draftBegunFor, reminderDue } from "./draft-schedule";
export { draftBegunFor };

export async function sweepDraftSchedules(now = Date.now()) {
  const db = supabaseAdmin;
  const { data: rows } = await db
    .from("league_settings")
    .select("league_id, draft_json")
    .not("draft_json->>scheduled_at", "is", null)
    .limit(500);
  const due = (rows ?? [])
    .map((r) => ({ leagueId: r.league_id as string, draft: (r.draft_json ?? {}) as { scheduled_at?: string | null; auto_start?: boolean; rounds?: number; seconds_per_pick?: number } }))
    .filter((r) => r.draft.scheduled_at && reminderDue(Date.parse(r.draft.scheduled_at), now));
  if (!due.length) return { checked: rows?.length ?? 0, sent: 0, started: 0 };

  const ids = due.map((d) => d.leagueId);
  const [{ data: leagues }, { data: drafts }, { data: hoops }] = await Promise.all([
    db.from("leagues").select("id, sport, status").in("id", ids),
    db.from("drafts").select("league_id, status, kind, started_at").in("league_id", ids),
    db.from("hoops_leagues").select("league_id, status").in("league_id", ids),
  ]);
  const leagueById = new Map((leagues ?? []).map((l) => [l.id as string, l]));
  const draftBy = new Map((drafts ?? []).map((d) => [d.league_id as string, d]));
  const hoopsBy = new Map((hoops ?? []).map((h) => [h.league_id as string, h]));
  const n = await import("./notify.server");
  let sent = 0, started = 0;

  for (const d of due) {
    const lg = leagueById.get(d.leagueId);
    if (!lg) continue;
    const at = d.draft.scheduled_at!;
    const sport = (lg.sport as string) ?? "nfl";
    const dr = draftBy.get(d.leagueId);
    // Already drafting, or drafted for this draft time: nothing to remind about or start.
    // (An old finished draft from before this time doesn't count — that used to block the
    // auto-start and every reminder.)
    const begun = sport === "nfl"
      ? draftBegunFor(dr as { status?: string | null; kind?: string | null; started_at?: string | null } | undefined, at)
      : ["drafting", "complete", "in_season"].includes(String(hoopsBy.get(d.leagueId)?.status ?? ""));
    if (begun) continue;
    const kind = reminderDue(Date.parse(at), now)!;
    if (kind === "soon" && sport === "nfl") {
      // Build the draft room's player list ahead of time, so nobody waits on it at the start.
      await import("./engine.server").then((e) => e.warmDraftBoards(d.leagueId)).catch(() => null);
    }
    if (kind !== "start") {
      await n.notifyDraftReminder({ leagueId: d.leagueId, at, kind }).catch(() => null);
      sent++;
      continue;
    }
    if (sport !== "nfl" || !d.draft.auto_start) continue;
    if ((await startScheduledDraft(d.leagueId, at)).started) started++;
  }
  return { checked: rows?.length ?? 0, sent, started };
}


/** Start a scheduled draft once (claimed per draft time). Returns whether this call started it. */
async function startScheduledDraft(leagueId: string, at: string): Promise<{ started: boolean; error?: string }> {
  const n = await import("./notify.server");
  const claim = `draft-autostart:${leagueId}:${at}`;
  // Claim the start so the job and members' apps can't both start it.
  if (!(await n.once(claim))) return { started: false };
  try {
    const { getLeagueSettings, startDraft } = await import("./engine.server");
    const { minDraftRounds } = await import("./league-settings");
    const st = await getLeagueSettings(leagueId);
    // Same rounds the setup screen shows: never fewer than starters + bench (an older saved
    // round count below that made the start fail every time).
    const rounds = Math.max(minDraftRounds(st.slots), st.draft.rounds);
    await startDraft(leagueId, rounds, st.draft.seconds_per_pick);
    return { started: true };
  } catch (e) {
    const reason = e instanceof Error ? e.message : "Something went wrong.";
    console.error("draft auto-start", leagueId, reason);
    // Let the next check try again instead of giving up for good.
    await supabaseAdmin.from("notification_log").delete().eq("dedupe_key", claim).then(() => null, () => null);
    await n.notifyDraftAutoStartFailed({ leagueId, at, reason }).catch(() => null);
    return { started: false, error: reason };
  }
}

/**
 * Backup for the minute job: any member's app calls this when the draft time has come.
 * Starts the draft if it's set to start automatically, the time has come (within 30 min)
 * and it hasn't started. Safe to call often — the start is claimed once per draft time.
 */
export async function nudgeScheduledDraft(leagueId: string, now = Date.now()): Promise<{ started: boolean; error?: string }> {
  const db = supabaseAdmin;
  const [{ data: row }, { data: lg }, { data: dr }] = await Promise.all([
    db.from("league_settings").select("draft_json").eq("league_id", leagueId).maybeSingle(),
    db.from("leagues").select("sport").eq("id", leagueId).maybeSingle(),
    db.from("drafts").select("status, kind, started_at").eq("league_id", leagueId).maybeSingle(),
  ]);
  const draft = (row?.draft_json ?? {}) as { scheduled_at?: string | null; auto_start?: boolean };
  const at = draft.scheduled_at;
  if (!at || !draft.auto_start || (lg?.sport ?? "nfl") !== "nfl") return { started: false };
  if (reminderDue(Date.parse(at), now) !== "start") return { started: false };
  if (draftBegunFor(dr as { status?: string | null; kind?: string | null; started_at?: string | null } | null, at)) return { started: false };
  return startScheduledDraft(leagueId, at);
}
