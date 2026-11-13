/**
 * Grants a reward pack once per reference (pack_reward_grant, 0236) and tells the person.
 * Best effort: a reward that can't be granted (migration not applied yet) never breaks
 * the thing that earned it.
 */
import { PACK_REWARDS, type PackRewardKey } from "./pack-rewards";

/* eslint-disable @typescript-eslint/no-explicit-any */

export async function grantPackReward(db: any, userId: string, key: PackRewardKey, refId: string): Promise<boolean> {
  const r = PACK_REWARDS[key];
  try {
    const { data, error } = await db.rpc("pack_reward_grant", { _uid: userId, _ref: `${key}:${refId}`, _source: key, _kind: r.kind, _floor: r.floor ?? null });
    if (error || !data) return false;
    const n = await import("./notify.server");
    await n.notify([userId], "cards", { title: "You earned a pack", body: r.earned, path: "/cards?view=packs" }).catch(() => null);
    return true;
  } catch {
    return false;
  }
}

/** Reward packs earned lately, newest first (for the Packs page). */
export async function recentPackRewards(db: any, userId: string, limit = 6) {
  const { data, error } = await db.from("pack_reward_log").select("source, kind, floor, created_at").eq("user_id", userId).order("created_at", { ascending: false }).limit(limit);
  if (error) return [];
  return ((data ?? []) as any[]).map((r) => ({ source: String(r.source), kind: String(r.kind), floor: r.floor ? String(r.floor) : null, at: String(r.created_at) }));
}
