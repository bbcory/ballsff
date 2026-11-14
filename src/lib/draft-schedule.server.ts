/**
 * Scheduled drafts: reminders (24 h / 1 h / 10 min) and the optional automatic
 * start, checked every minute from the draft-clock job. Every notice is sent
 * once per draft time (notify.server once keys), so moving the time re-arms them.
 */
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { reminderDue } from "./draft-schedule";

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
    db.from("drafts").select("league_id, status, kind").in("league_id", ids),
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
    // Already drafting or drafted: nothing to remind about.
    const begun = sport === "nfl"
      ? (dr && ["live", "paused", "complete"].includes(String(dr.status)) && dr.kind !== "rookie") || lg.status === "in_season"
      : ["drafting", "complete", "in_season"].includes(String(hoopsBy.get(d.leagueId)?.status ?? ""));
    if (begun) continue;
    const kind = reminderDue(Date.parse(at), now)!;
    if (kind !== "start") {
      await n.notifyDraftReminder({ leagueId: d.leagueId, at, kind }).catch(() => null);
      sent++;
      continue;
    }
    if (sport !== "nfl" || !d.draft.auto_start) continue;
    // Claim the start so two overlapping runs can't both start it.
    if (!(await n.once(`draft-autostart:${d.leagueId}:${at}`))) continue;
    try {
      const { getLeagueSettings, startDraft } = await import("./engine.server");
      const st = await getLeagueSettings(d.leagueId);
      await startDraft(d.leagueId, st.draft.rounds, st.draft.seconds_per_pick);
      await n.notifyDraftState({ leagueId: d.leagueId, state: "live" }).catch(() => null);
      started++;
    } catch (e) {
      await n.notifyDraftAutoStartFailed({ leagueId: d.leagueId, at, reason: e instanceof Error ? e.message : "Something went wrong." }).catch(() => null);
    }
  }
  return { checked: rows?.length ?? 0, sent, started };
}
