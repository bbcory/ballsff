/**
 * Coins for logging Stubs. Attendance can't be verified, so rewards are small
 * and capped: one rewarded game per day, ten per rolling week, recent games
 * only, and each real game can only ever pay once (re-logging after a delete
 * pays nothing). Deleting a rewarded stub takes the coins back.
 */
const BASE = 15;
const LIVE_BONUS = 10;
const MAX_AGE_DAYS = 120;

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

export function stubKey(s: { sport: string; game_id: string | null; game_date: string; home_team: string; away_team: string }) {
  return `${s.sport}:${s.game_id || `${s.game_date}|${s.home_team}|${s.away_team}`.toLowerCase()}`.slice(0, 200);
}

export async function awardStub(
  uid: string,
  s: { sport: string; game_id: string | null; game_date: string; home_team: string; away_team: string; status: string },
): Promise<{ coins: number; reason: string }> {
  const db = await admin();
  const ageDays = (Date.now() - new Date(`${s.game_date}T12:00:00Z`).getTime()) / 86_400_000;
  if (ageDays > MAX_AGE_DAYS) return { coins: 0, reason: "old" };
  const key = stubKey(s);
  const { count: already } = await db.from("predict_ledger").select("id", { count: "exact", head: true })
    .eq("user_id", uid).eq("reason", "stub_log").eq("ref_id", key);
  if ((already ?? 0) > 0) return { coins: 0, reason: "repeat" };
  const dayAgo = new Date(Date.now() - 86_400_000).toISOString();
  const weekAgo = new Date(Date.now() - 7 * 86_400_000).toISOString();
  const [{ count: today }, { count: week }] = await Promise.all([
    db.from("predict_ledger").select("id", { count: "exact", head: true }).eq("user_id", uid).eq("reason", "stub_log").gte("created_at", dayAgo),
    db.from("predict_ledger").select("id", { count: "exact", head: true }).eq("user_id", uid).eq("reason", "stub_log").gte("created_at", weekAgo),
  ]);
  if ((today ?? 0) >= 1) return { coins: 0, reason: "daily_cap" };
  if ((week ?? 0) >= 10) return { coins: 0, reason: "weekly_cap" };
  const live = s.status === "in" && Math.abs(ageDays) <= 1;
  const amount = BASE + (live ? LIVE_BONUS : 0);
  await db.rpc("predict_wallet", { _uid: uid });
  const { data } = await db.rpc("predict_award", {
    _uid: uid, _amount: amount, _reason: "stub_log", _ref_type: "stub", _ref_id: key, _overflow: false, _capped: false,
  });
  return { coins: Number(data ?? 0), reason: live ? "live" : "logged" };
}

export async function reverseStub(
  uid: string,
  s: { sport: string; game_id: string | null; game_date: string; home_team: string; away_team: string },
) {
  const db = await admin();
  const key = stubKey(s);
  const { data: paid } = await db.from("predict_ledger").select("amount").eq("user_id", uid).eq("reason", "stub_log").eq("ref_id", key).limit(1);
  const amount = Number(paid?.[0]?.amount ?? 0);
  if (amount <= 0) return;
  const { count: undone } = await db.from("predict_ledger").select("id", { count: "exact", head: true })
    .eq("user_id", uid).eq("reason", "stub_removed").eq("ref_id", key);
  if ((undone ?? 0) > 0) return;
  await db.rpc("predict_spend", { _uid: uid, _amount: amount, _reason: "stub_removed", _ref_type: "stub", _ref_id: key });
}
