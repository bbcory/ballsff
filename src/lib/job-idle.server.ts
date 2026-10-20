/**
 * Cheap guards that let scheduled refreshes skip work when nothing can change:
 * a sport with no games around today, or NFL between game windows.
 */
async function db() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

function dayKey(offsetDays: number) {
  const d = new Date(Date.now() + offsetDays * 86_400_000);
  return d.toLocaleDateString("en-CA", { timeZone: "America/New_York" });
}

/** True when the sport has no games yesterday, today or tomorrow (offseason, break). */
export async function sportIdle(sport: string): Promise<boolean> {
  const { count, error } = await (await db())
    .from("sport_games")
    .select("external_id", { count: "exact", head: true })
    .eq("sport", sport)
    .gte("game_date", dayKey(-1))
    .lte("game_date", dayKey(1));
  if (error) return false; // never skip on a failed check
  return !count;
}

/** True when an NFL game is live, about to start (30 min) or ended within ~5 hours. */
export async function nflWindowActive(season: number, week: number): Promise<boolean> {
  const now = Date.now();
  const { data, error } = await (await db())
    .from("nfl_games")
    .select("kickoff, status")
    .eq("season", season)
    .eq("week", week);
  if (error) return true;
  return (data ?? []).some((g) => {
    if (g.status === "in") return true;
    const k = g.kickoff ? Date.parse(g.kickoff) : NaN;
    return Number.isFinite(k) && k - now < 30 * 60_000 && now - k < 5 * 3600_000;
  });
}

/** True when `job` finished a run within the last `ms`. */
export async function ranWithin(job: string, ms: number): Promise<boolean> {
  const { data } = await (await db()).from("job_locks").select("last_run_at").eq("job", job).maybeSingle();
  return Boolean(data?.last_run_at && Date.now() - Date.parse(data.last_run_at) < ms);
}
