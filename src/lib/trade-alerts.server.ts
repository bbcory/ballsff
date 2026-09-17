/**
 * Reminder for trade offers that are about to run out of time.
 * Called from the scheduled refresh; each offer is only ever flagged once.
 */
async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

const WINDOW_HOURS = 12;

export async function sweepTradeExpiry() {
  const db = await admin();
  const now = Date.now();
  const cutoff = new Date(now + WINDOW_HOURS * 3_600_000).toISOString();

  const { data: trades } = await db
    .from("league_trades")
    .select("id, league_id, from_team_id, to_team_id, review_until")
    .eq("status", "pending")
    .not("review_until", "is", null)
    .lte("review_until", cutoff)
    .limit(100);

  const n = await import("./notify.server");
  let sent = 0;
  for (const t of trades ?? []) {
    const hoursLeft = (new Date(t.review_until as string).getTime() - now) / 3_600_000;
    if (hoursLeft <= 0) continue;
    await n
      .notifyTradeExpiring({
        leagueId: t.league_id as string,
        tradeId: t.id as string,
        fromTeamId: t.from_team_id as string,
        toTeamId: t.to_team_id as string,
        hoursLeft,
      })
      .catch(() => null);
    sent += 1;
  }
  return { checked: trades?.length ?? 0, sent };
}
