/**
 * Live Picks I/O: settles open calls from sport_games (run by refresh-scores
 * every minute) and pays BB Points for correct calls and streaks. Free to
 * play: nothing is staked, nothing is deducted. Fails soft before 0199.
 */
import { pagedQuery } from "@/lib/paged-read";
import { picksPackDue } from "./pack-rewards";
import { easternDay } from "./points";
import { currentStreak, PICK_POINTS, settlePick, streakBonusAt, type OpenPick, type PickKind, type PickStatus } from "./live-picks";

type Db = any;

async function admin(): Promise<Db> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as Db;
}

interface PickRow extends OpenPick {
  id: string;
  user_id: string;
  sport: string;
  competition: string;
  external_game_id: string;
  label: string;
}

export async function settleLivePicks(now: Date = new Date()) {
  const db = await admin();
  const { data, error } = await pagedQuery(db
    .from("live_picks")
    .select("id, user_id, sport, competition, external_game_id, kind, side, base_home, base_away, created_at, label")
    .eq("status", "open")
    .order("created_at"), 3000);
  if (error || !data?.length) return { settled: 0, paid: 0 };
  const picks = data as PickRow[];

  const ids = [...new Set(picks.map((p) => p.external_game_id))];
  const { toGame } = await import("./sports-scores.server");
  const games = new Map<string, ReturnType<typeof toGame>>();
  for (let i = 0; i < ids.length; i += 150) {
    const { data: rows } = await db.from("sport_games").select("*").in("external_id", ids.slice(i, i + 150));
    for (const r of (rows ?? []) as Record<string, unknown>[]) {
      const g = toGame(r);
      games.set(`${g.sport}:${g.externalId}`, g);
    }
  }

  const done: Array<PickRow & { status: Exclude<PickStatus, "open"> }> = [];
  for (const p of picks) {
    const g = games.get(`${p.sport}:${p.external_game_id}`) ?? null;
    const r = settlePick(p, g, now);
    if (r) done.push({ ...p, status: r.status });
  }
  if (!done.length) return { settled: 0, paid: 0 };

  const { awardOnce } = await import("./points.server");
  const settledAt = now.toISOString();
  let paid = 0;

  // Per person, in call order, so streak bonuses land on the right call.
  const byUser = new Map<string, typeof done>();
  for (const p of done) byUser.set(p.user_id, [...(byUser.get(p.user_id) ?? []), p]);
  for (const [userId, list] of byUser) {
    const { data: prior } = await db
      .from("live_picks")
      .select("status")
      .eq("user_id", userId)
      .neq("status", "open")
      .order("settled_at", { ascending: false })
      .limit(60);
    let streak = currentStreak(((prior ?? []) as Array<{ status: PickStatus }>).map((r) => r.status));
    for (const p of list) {
      // Claim the row first: only the request that flips it from open pays it.
      const points = p.status === "won" ? PICK_POINTS[p.kind as PickKind] : 0;
      const { data: claimed } = await db
        .from("live_picks")
        .update({ status: p.status, points, settled_at: settledAt })
        .eq("id", p.id)
        .eq("status", "open")
        .select("id");
      if (!claimed?.length) continue;
      if (p.status === "won") {
        const got = await awardOnce(db, userId, points, `Live Pick: ${p.label}`.slice(0, 80), "live_pick", p.id);
        paid += got;
        // The everyday earning cap can trim a payout; the row shows what was actually paid.
        if (got !== points) await db.from("live_picks").update({ points: got }).eq("id", p.id);
        streak += 1;
        // Every 5 in a row also earns a free pack (one a day).
        if (picksPackDue(streak)) await import("./pack-rewards.server").then((r) => r.grantPackReward(db, userId, "livePicks", easternDay())).catch(() => null);
        const bonus = streakBonusAt(streak);
        if (bonus) {
          const got = await awardOnce(db, userId, bonus, `Live Picks: ${streak} in a row`, "live_pick_streak", p.id);
          paid += got;
          if (got > 0) {
            const n = await import("./notify.server");
            if (await n.once(`live-pick-streak:${p.id}`)) await n.notify([userId], "live_picks", { title: `${streak} Live Picks in a row`, body: `+${got} BB Points for the streak. Keep it going.`, path: "/live" }).catch(() => null);
          }
        }
      } else if (p.status === "lost") {
        streak = 0;
      }
    }
  }
  return { settled: done.length, paid };
}
