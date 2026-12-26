/**
 * BB Points v2 server work: the daily check-in streak, daily challenges
 * (checked against real records, never trusted from the phone), the weekly
 * challenge bonus, live-game watching, BB Level rewards, bonus packs and the
 * one-time relaunch gift. Server-only; every payout goes through predict_award
 * with a one-time ref so nothing pays twice (unique index in 0192).
 */
import { isShowcase } from "./showcase";
import {
  CHALLENGES, EARN, FIRST_LADDER, LIVE_WATCH_PER_DAY, VAULT_FLOORS, WEEKLY_BONUS_DAYS, dailyChallenges, easternDay, easternWeekStart, levelFor,
  levelProgressPoints, levelRewards, liveStreak, nextStreak, nextStreakBonus, periodStarts, streakBonus, streakPay, levelFreePacks, levelBoughtPacks, levelCheckinBonus, saversNeeded,
  type VaultFloor,
  type ChallengeKey, type PointsEvent,
} from "./points";
import { MILESTONES, milestoneRef, milestoneStatus, questStatus, type MilestoneKey, type PointsCounts } from "./points-goals";

export type { PointsEvent };

/* eslint-disable @typescript-eslint/no-explicit-any */

/** Accounts made before this get the relaunch gift (midnight Eastern, Nov 8 2026). */
export const RELAUNCH_CUTOFF = "2026-11-08T05:00:00Z";

export async function pointsAdmin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as any;
}

export async function alreadyPaid(db: any, userId: string, refType: string, refId: string) {
  const { data } = await db.from("predict_ledger").select("id").eq("user_id", userId).eq("ref_type", refType).eq("ref_id", refId).limit(1);
  return Boolean(data?.length);
}

/** Pays once per ref. A race that loses on the unique index pays nothing. */
export async function awardOnce(db: any, userId: string, amount: number, reason: string, refType: string, refId: string, capped = true): Promise<number> {
  // The promo videos' account earns nothing (showcase.ts).
  if (amount <= 0 || isShowcase(userId)) return 0;
  if (await alreadyPaid(db, userId, refType, refId)) return 0;
  const { data, error } = await db.rpc("predict_award", { _uid: userId, _amount: amount, _reason: reason, _ref_type: refType, _ref_id: refId, _overflow: false, _capped: capped });
  if (error) return 0;
  return Number(data ?? 0);
}

export interface Progress {
  streak: number;
  best_streak: number;
  last_day: string | null;
  level_paid: number;
  relaunch_paid: boolean;
  bonus_packs: number;
  vault_packs: Partial<Record<VaultFloor, number>>;
  /** Missed days that won't end the streak (0300). */
  streak_savers: number;
  /** False until 0300 is in: levels past 30 wait, so none of their rewards get lost. */
  grown: boolean;
}

/** Vault pack counts, cleaned. */
function vaultCounts(v: unknown): Record<VaultFloor, number> {
  const raw = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
  return Object.fromEntries(VAULT_FLOORS.map((f) => [f, Math.max(0, Math.floor(Number(raw[f] ?? 0)) || 0)])) as Record<VaultFloor, number>;
}

/** BB Points paid by level rewards so far (they don't count toward level progress). */
export async function levelPointsPaid(db: any, userId: string): Promise<number> {
  const { data } = await db.from("predict_ledger").select("amount").eq("user_id", userId).eq("ref_type", "points_level").limit(200);
  return ((data ?? []) as any[]).reduce((n, r) => n + Math.max(0, Number(r.amount ?? 0)), 0);
}

/** BB Points handed out by the site admin (they count toward levels only up to 30). */
export async function giftedPoints(db: any, userId: string): Promise<number> {
  const { data } = await db.from("predict_ledger").select("amount").eq("user_id", userId).eq("ref_type", "admin_adjust").gt("amount", 0).limit(500);
  return ((data ?? []) as any[]).reduce((n, r) => n + Number(r.amount ?? 0), 0);
}

/** Your BB Level: lifetime earned minus level-reward points. */
export async function levelInfoFor(db: any, userId: string, lifetime?: number) {
  const [life, paid, gifted] = await Promise.all([lifetime ?? lifetimeEarned(db, userId).then((w) => w.lifetime), levelPointsPaid(db, userId), giftedPoints(db, userId)]);
  return levelFor(levelProgressPoints(life, paid, gifted));
}

async function lifetimeEarned(db: any, userId: string): Promise<{ balance: number; lifetime: number; today: number }> {
  const { data: w } = await db.rpc("predict_wallet", { _uid: userId });
  return { balance: Number(w?.balance ?? 0), lifetime: Number(w?.lifetime_earned ?? 0), today: Number(w?.daily_earned ?? 0) };
}

/** Your progress row, made on first visit with your current level marked paid (no back-pay). Null before 0192 is applied. */
export async function getProgress(db: any, userId: string, lifetime?: number): Promise<Progress | null> {
  const read = async () => {
    const { data, error } = await db.from("points_progress").select("*").eq("user_id", userId).maybeSingle();
    if (error) throw error;
    return data as Progress | null;
  };
  try {
    const row = await read();
    const clean = (r: any): Progress => ({ ...r, bonus_packs: Number(r.bonus_packs ?? 0), vault_packs: vaultCounts(r.vault_packs), streak_savers: Number(r.streak_savers ?? 0), grown: "streak_savers" in r });
    if (row) return clean(row);
    const level = (await levelInfoFor(db, userId, lifetime)).level;
    await db.from("points_progress").upsert({ user_id: userId, level_paid: level }, { onConflict: "user_id", ignoreDuplicates: true });
    const made = await read();
    return made ? clean(made) : null;
  } catch {
    return null;
  }
}

/** Every team you manage (owner or co-manager). */
export async function myTeamIds(db: any, userId: string): Promise<string[]> {
  const [{ data: owned }, { data: co }] = await Promise.all([
    db.from("teams_v2").select("id").eq("owner_user_id", userId),
    db.from("team_managers").select("team_id").eq("user_id", userId),
  ]);
  return [...new Set([...(owned ?? []).map((t: any) => String(t.id)), ...(co ?? []).map((t: any) => String(t.team_id))])];
}

/* ------------------------------------------------------------ streak */


async function dailyCheckin(db: any, userId: string, p: Progress, today: string, events: PointsEvent[]) {
  const next = nextStreak(p.last_day, p.streak, today, p.streak_savers);
  if (next == null) return p;
  const used = next > 1 ? (saversNeeded(p.last_day, today) ?? 0) : 0;
  // The conditional update is the gate: only one request a day gets past it.
  const { data: won } = await db.from("points_progress")
    .update({ streak: next, best_streak: Math.max(p.best_streak, next), last_day: today, updated_at: new Date().toISOString() })
    .eq("user_id", userId)
    .or(`last_day.is.null,last_day.lt.${today}`)
    .select("user_id");
  if (!won?.length) return p;
  if (used) {
    await db.rpc("points_savers", { _uid: userId, _delta: -used });
    events.push({ kind: "saver", amount: 0, label: used === 1 ? "A streak saver covered the day you missed" : `${used} streak savers covered the days you missed` });
  }
  const paid = await awardOnce(db, userId, streakPay(next) + levelCheckinBonus(p.level_paid), "daily_streak", "points_daily", today);
  if (paid) events.push({ kind: "streak", amount: paid, label: `Day ${next} check-in` });
  // A friend's invite pays both people after the new person's third check-in.
  await import("./growth.server").then((g) => g.maybeRewardReferral(userId)).catch(() => null);
  // Every 7th day of the streak also pays a pack with a guaranteed Chrome or better.
  if ((await import("./pack-rewards")).streakPackDue(next)) {
    await import("./pack-rewards.server").then((r) => r.grantPackReward(db, userId, "streak7", today)).catch(() => false);
  }
  const bonus = streakBonus(next);
  if (bonus) {
    const b = await awardOnce(db, userId, bonus, "streak_bonus", "points_streak", `${next}:${today}`, false);
    if (b) events.push({ kind: "streak_bonus", amount: b, label: `${next}-day streak` });
  }
  if (next % 30 === 0) await db.rpc("points_savers", { _uid: userId, _delta: 1 });
  return { ...p, streak: next, best_streak: Math.max(p.best_streak, next), last_day: today };
}

async function relaunchGift(db: any, userId: string, p: Progress, events: PointsEvent[]) {
  if (p.relaunch_paid) return;
  const { data: won } = await db.from("points_progress").update({ relaunch_paid: true }).eq("user_id", userId).eq("relaunch_paid", false).select("user_id");
  if (!won?.length) return;
  const { data: prof } = await db.from("profiles").select("created_at").eq("user_id", userId).maybeSingle();
  const made = Date.parse(String(prof?.created_at ?? ""));
  if (!Number.isFinite(made) || made >= Date.parse(RELAUNCH_CUTOFF)) return;
  const paid = await awardOnce(db, userId, EARN.relaunch, "relaunch_gift", "points_relaunch", "v2", false);
  if (paid) events.push({ kind: "relaunch", amount: paid, label: "BB Points relaunch gift" });
}

/* -------------------------------------------------------- challenges */

export interface ChallengeStatus { key: ChallengeKey; label: string; how: string; to: string; done: boolean; paid: boolean }

async function challengeEvidence(db: any, userId: string, keys: ChallengeKey[], teamIds: string[], sinceIso: string, today: string) {
  const done = new Map<ChallengeKey, boolean>();
  const need = new Set(keys);
  const jobs: Promise<void>[] = [];
  const count = async (q: any) => { const { count: c } = await q; return Number(c ?? 0); };
  if (need.has("open_pack")) jobs.push(count(db.from("pack_opens").select("id", { count: "exact", head: true }).eq("user_id", userId).gte("created_at", sinceIso)).then((n) => { done.set("open_pack", n > 0); }));
  if (need.has("watch_live") || need.has("watch_two")) {
    jobs.push(count(db.from("predict_ledger").select("id", { count: "exact", head: true }).eq("user_id", userId).eq("ref_type", "live_watch").like("ref_id", `${today}:%`)).then((n) => { done.set("watch_live", n >= 1); done.set("watch_two", n >= 2); }));
  }
  if (need.has("league_chat")) jobs.push(count(db.from("chat_messages").select("id", { count: "exact", head: true }).eq("user_id", userId).not("league_id", "is", null).gte("created_at", sinceIso)).then((n) => { done.set("league_chat", n > 0); }));
  if (need.has("matchup_talk")) jobs.push(count(db.from("matchup_messages").select("id", { count: "exact", head: true }).eq("user_id", userId).gte("created_at", sinceIso)).then((n) => { done.set("matchup_talk", n > 0); }));
  if (need.has("games_daily")) jobs.push(count(db.from("games_runs").select("id", { count: "exact", head: true }).eq("user_id", userId).eq("mode", "daily").eq("status", "done").eq("day", today)).then((n) => { done.set("games_daily", n > 0); }));
  if (need.has("games_season60")) jobs.push(count(db.from("games_runs").select("id", { count: "exact", head: true }).eq("user_id", userId).eq("game", "perfect").eq("status", "done").gte("score", 0.73).gte("finished_at", sinceIso)).then((n) => { done.set("games_season60", n > 0); }));
  if (need.has("games_higher8")) jobs.push(count(db.from("games_runs").select("id", { count: "exact", head: true }).eq("user_id", userId).eq("game", "higher").eq("status", "done").gte("score", 8).gte("finished_at", sinceIso)).then((n) => { done.set("games_higher8", n > 0); }));
  if (need.has("games_grid9")) jobs.push(count(db.from("games_runs").select("id", { count: "exact", head: true }).eq("user_id", userId).eq("game", "grid").eq("status", "done").gte("score", 9).gte("finished_at", sinceIso)).then((n) => { done.set("games_grid9", n > 0); }));
  if (teamIds.length) {
    if (need.has("roster_move")) jobs.push(count(db.from("league_transactions").select("id", { count: "exact", head: true }).in("team_id", teamIds).gte("created_at", sinceIso)).then((n) => { done.set("roster_move", n > 0); }));
    if (need.has("trade_offer")) jobs.push(count(db.from("league_trades").select("id", { count: "exact", head: true }).in("from_team_id", teamIds).gte("created_at", sinceIso)).then((n) => { done.set("trade_offer", n > 0); }));
  }
  await Promise.all(jobs.map((j) => j.catch(() => undefined)));
  return done;
}

/** Today's challenges, paying any that are newly done, the all-3 sweep and the weekly bonus. */
async function challengeState(db: any, userId: string, today: string, events: PointsEvent[]) {
  const teamIds = await myTeamIds(db, userId);
  const keys = dailyChallenges(userId, today, teamIds.length > 0);
  const since = new Date(periodStarts().day).toISOString();
  const [evidence, { data: paidRows }] = await Promise.all([
    challengeEvidence(db, userId, keys, teamIds, since, today),
    db.from("predict_ledger").select("ref_type, ref_id").eq("user_id", userId).in("ref_type", ["points_challenge", "points_sweep"]).like("ref_id", `${today}%`),
  ]);
  const paid = new Set(((paidRows ?? []) as any[]).map((r) => `${r.ref_type}:${r.ref_id}`));
  const list: ChallengeStatus[] = [];
  for (const k of keys) {
    const c = CHALLENGES[k];
    const done = Boolean(evidence.get(k));
    let isPaid = paid.has(`points_challenge:${today}:${k}`);
    if (done && !isPaid) {
      const amt = await awardOnce(db, userId, EARN.challenge, "challenge", "points_challenge", `${today}:${k}`);
      isPaid = true;
      if (amt) events.push({ kind: "challenge", amount: amt, label: c.label });
    }
    list.push({ key: k, label: c.label, how: c.how, to: c.to, done, paid: isPaid });
  }
  let sweepPaid = paid.has(`points_sweep:${today}`);
  if (list.length && list.every((c) => c.done) && !sweepPaid) {
    const amt = await awardOnce(db, userId, EARN.challengeSweep, "challenge_sweep", "points_sweep", today);
    sweepPaid = true;
    if (amt) events.push({ kind: "sweep", amount: amt, label: "All challenges done" });
  }

  // Weekly bonus: sweeps on WEEKLY_BONUS_DAYS days of this fantasy week.
  const week = easternWeekStart();
  const { data: sweeps } = await db.from("predict_ledger").select("ref_id").eq("user_id", userId).eq("ref_type", "points_sweep").gte("ref_id", week);
  const sweepDays = new Set(((sweeps ?? []) as any[]).map((r) => String(r.ref_id)).filter((d) => d >= week && d <= today)).size;
  let weeklyPaid = await alreadyPaid(db, userId, "points_weekly", week);
  if (sweepDays >= WEEKLY_BONUS_DAYS && !weeklyPaid) {
    const amt = await awardOnce(db, userId, EARN.weeklyBonus, "weekly_bonus", "points_weekly", week, false);
    weeklyPaid = true;
    if (amt) events.push({ kind: "weekly", amount: amt, label: "Weekly challenge bonus" });
  }
  return { list, sweepPaid, weekly: { days: sweepDays, need: WEEKLY_BONUS_DAYS, paid: weeklyPaid } };
}

/* ------------------------------------------------------------- level */

/** Pays every level reached since the last payout: points, bonus packs, Vault packs, Set Points and level items. */
export async function syncLevel(db: any, userId: string, events: PointsEvent[] = []) {
  for (let guard = 0; guard < 4; guard++) {
    const p = await getProgress(db, userId);
    if (!p) return events;
    const reached = (await levelInfoFor(db, userId)).level;
    const now = p.grown ? reached : Math.min(FIRST_LADDER, reached);
    if (now <= p.level_paid) return events;
    const { data: won } = await db.from("points_progress").update({ level_paid: now, updated_at: new Date().toISOString() }).eq("user_id", userId).eq("level_paid", p.level_paid).select("user_id");
    if (!won?.length) return events;
    for (let n = p.level_paid + 1; n <= now; n++) {
      const rewards = levelRewards(n);
      let pts = 0;
      for (const r of rewards) {
        try {
          if (r.type === "points") pts += await awardOnce(db, userId, r.amount, "level_reward", "points_level", String(n), false);
          else if (r.type === "packs") await db.rpc("points_bonus_packs", { _uid: userId, _delta: r.count });
          else if (r.type === "vault") await db.rpc("points_vault", { _uid: userId, _floor: r.floor, _delta: r.count });
          else if (r.type === "set_points") await db.rpc("points_add_set_points", { _uid: userId, _n: r.amount });
          else if (r.type === "savers") await db.rpc("points_savers", { _uid: userId, _delta: r.count });
          else if (r.type === "item") await db.from("user_inventory").upsert({ user_id: userId, item_id: r.itemId, qty: 1 }, { onConflict: "user_id,item_id", ignoreDuplicates: true });
        } catch (e) {
          console.error("[points] level reward", n, r.type, e);
        }
      }
      events.push({ kind: "level", amount: pts, label: `Level ${n}`, level: n, rewards });
    }
  }
  return events;
}

/** Extra daily pack allowances from level, saved bonus packs and Vault packs opened today (used by pack limits). */
export async function levelPackAllowance(db: any, userId: string): Promise<{ free: number; bought: number; bonus: number; vaultToday: number }> {
  try {
    const [info, p, { count }] = await Promise.all([
      levelInfoFor(db, userId),
      getProgress(db, userId),
      db.from("points_vault_opens").select("id", { count: "exact", head: true }).eq("user_id", userId).eq("day", easternDay()),
    ]);
    return { free: levelFreePacks(info.level), bought: levelBoughtPacks(info.level), bonus: p?.bonus_packs ?? 0, vaultToday: Number(count ?? 0) };
  } catch {
    return { free: 0, bought: 0, bonus: 0, vaultToday: 0 };
  }
}

/** Takes one Vault pack of a floor; false when you have none. */
export async function takeVaultPack(db: any, userId: string, floor: VaultFloor): Promise<boolean> {
  const { data, error } = await db.rpc("points_vault", { _uid: userId, _floor: floor, _delta: -1 });
  return !error && Number(data ?? -1) >= 0;
}

export async function returnVaultPack(db: any, userId: string, floor: VaultFloor) {
  await db.rpc("points_vault", { _uid: userId, _floor: floor, _delta: 1 });
}

export async function logVaultOpen(db: any, userId: string, floor: VaultFloor, packId: string | null) {
  await db.from("points_vault_opens").insert({ user_id: userId, day: easternDay(), floor, pack_id: packId });
}

/** Uses one bonus pack after a free pack past the daily allowance was opened. */
export async function useBonusPack(db: any, userId: string) {
  try {
    await db.rpc("points_bonus_packs", { _uid: userId, _delta: -1 });
  } catch { /* best effort */ }
}

/* -------------------------------------------------------- live watch */

/** 10 points for following a game that's live right now, up to 3 games a day. */
export async function claimLiveWatchFor(db: any, userId: string, sport: string, gameId: string, competition: string) {
  const today = easternDay();
  const { getSportGameRow } = await import("./sports-scores.server");
  const game = await getSportGameRow(sport as never, gameId, competition).catch(() => null);
  if (!game || (game as any).status !== "in") return { amount: 0, reason: "not_live" as const };
  // The minutes are timed on the server from when the page first said "watching", not by the phone.
  const { LIVE_WATCH_MINUTES } = await import("./points");
  const { data: start, error: startErr } = await db.from("live_watch_starts").select("started_at").eq("user_id", userId).eq("game_id", `${sport}:${gameId}`).maybeSingle();
  if (!startErr) {
    if (!start) return { amount: 0, reason: "not_started" as const };
    if (Date.now() - new Date(start.started_at).getTime() < LIVE_WATCH_MINUTES * 60_000 - 20_000) return { amount: 0, reason: "too_soon" as const };
  }
  // One claim at a time per person, so fast repeated calls can't slip past the daily count.
  const { takeRate } = await import("./rate-limit.server");
  if (!(await takeRate(`live-watch-claim:${userId}`, 5, 1))) return { amount: 0, reason: "limit" as const };
  const { count } = await db.from("predict_ledger").select("id", { count: "exact", head: true }).eq("user_id", userId).eq("ref_type", "live_watch").like("ref_id", `${today}:%`);
  if (Number(count ?? 0) >= LIVE_WATCH_PER_DAY) return { amount: 0, reason: "limit" as const };
  const amount = await awardOnce(db, userId, EARN.liveWatch, "live_watch", "live_watch", `${today}:${sport}:${gameId}`.slice(0, 120));
  return { amount, reason: "ok" as const };
}

/** The live game page opened: remember when (the first time today) so the claim can be timed. */
export async function startLiveWatchFor(db: any, userId: string, sport: string, gameId: string) {
  await db.from("live_watch_starts").upsert({ user_id: userId, game_id: `${sport}:${gameId}`, started_at: new Date().toISOString() }, { onConflict: "user_id,game_id", ignoreDuplicates: true });
}

/* ------------------------------------------------ quests, milestones */

/** Everything they're checked against, or null before 0300 is applied. */
async function pointsCounts(db: any, userId: string): Promise<PointsCounts | null> {
  const { data, error } = await db.rpc("points_counts", { _uid: userId, _week: easternWeekStart(), _since: new Date(periodStarts().week).toISOString() });
  return error || !data ? null : (data as PointsCounts);
}

/** This week's quests, paying any that are newly done and the one for all four. */
async function questState(db: any, userId: string, events: PointsEvent[]) {
  const c = await pointsCounts(db, userId);
  if (!c) return null;
  const week = easternWeekStart();
  const { list, sweepPaid } = questStatus(c, week);
  for (const q of list) {
    if (!q.done || q.paid) continue;
    const got = await awardOnce(db, userId, EARN.quest, "weekly_quest", "points_quest", `${week}:${q.key}`, false);
    q.paid = true;
    if (got) events.push({ kind: "quest", amount: got, label: q.label });
  }
  let sweep = sweepPaid;
  if (!sweep && list.every((q) => q.done)) {
    const got = await awardOnce(db, userId, EARN.questSweep, "quest_sweep", "points_quests", week, false);
    sweep = true;
    if (got) {
      await import("./pack-rewards.server").then((r) => r.grantPackReward(db, userId, "questSweep", week)).catch(() => false);
      events.push({ kind: "quest_sweep", amount: got, label: "All 4 weekly quests, and a pack" });
    }
  }
  return { counts: c, list, sweepPaid: sweep };
}

/** Collects every milestone step reached: one milestone, or all of them. */
export async function collectMilestones(db: any, userId: string, only?: MilestoneKey) {
  const [c, p] = await Promise.all([pointsCounts(db, userId), getProgress(db, userId)]);
  const events: PointsEvent[] = [];
  let amount = 0;
  if (c && p)
    for (const s of milestoneStatus(c, p.best_streak)) {
      if (only && s.key !== only) continue;
      const m = MILESTONES.find((x) => x.key === s.key)!;
      for (const i of s.waiting) amount += await awardOnce(db, userId, m.steps[i]![1], "milestone", "points_milestone", milestoneRef(s.key, i), false);
    }
  if (amount) await syncLevel(db, userId, events);
  return { amount, events };
}

/** This week's top earners and the highest levels. Members only; anyone whose stats are private stays off it. */
export async function pointsBoardFor(db: any, me: string) {
  const { data, error } = await db.rpc("points_board", { _since: new Date(periodStarts().week).toISOString() });
  if (error) return null;
  const rows = ((data ?? []) as any[]).map((r) => ({ id: String(r.user_id), earned: Number(r.earned ?? 0), week: Number(r.week ?? 0) }));
  const { data: profs } = await db.from("profiles").select("user_id, display_name, username, avatar_path, stats_visibility").in("user_id", rows.map((r) => r.id));
  const by = new Map(((profs ?? []) as any[]).map((p) => [String(p.user_id), p]));
  const open = rows.filter((r) => r.id === me || (by.has(r.id) && (by.get(r.id).stats_visibility ?? "public") === "public"));
  const line = (r: (typeof rows)[number], place: number) => {
    const p = by.get(r.id);
    const lv = levelFor(r.earned);
    return { place, name: String(p?.display_name || p?.username || "Member"), username: p?.username ? String(p.username) : null, avatar: p?.avatar_path ? String(p.avatar_path) : null, level: lv.level, tier: lv.tier, week: r.week, you: r.id === me };
  };
  const cut = (list: ReturnType<typeof line>[]) => ({ rows: list.slice(0, 25), you: list.find((x) => x.you && x.place > 25) ?? null });
  return {
    week: cut(open.filter((r) => r.week > 0).map((r, i) => line(r, i + 1))),
    level: cut([...open].sort((a, b) => b.earned - a.earned).map((r, i) => line(r, i + 1))),
  };
}

/* --------------------------------------------------------------- sync */

/** Everything that pays on opening the app: check-in, relaunch gift, challenges, level rewards. */
export async function syncPoints(db: any, userId: string) {
  const events: PointsEvent[] = [];
  const today = easternDay();
  let p = await getProgress(db, userId);
  if (p) p = await dailyCheckin(db, userId, p, today, events);
  // The relaunch gift and the challenge checks don't depend on each other: run them together.
  // Quests come after: finishing a challenge can finish one.
  const [, challenges] = await Promise.all([
    p ? relaunchGift(db, userId, p, events) : Promise.resolve(null),
    challengeState(db, userId, today, events),
  ]);
  const quests = await questState(db, userId, events).catch(() => null);
  await syncLevel(db, userId, events);
  return { events, challenges, quests, progress: p ? await getProgress(db, userId) : null, today };
}

/** The whole BB Points screen. */
export async function pointsHub(db: any, userId: string) {
  const sync = await syncPoints(db, userId);
  const [{ balance, lifetime, today: todayEarned }, { data: ledger }] = await Promise.all([
    lifetimeEarned(db, userId),
    db.from("predict_ledger").select("id, amount, reason, created_at").eq("user_id", userId).order("created_at", { ascending: false }).limit(150),
  ]);
  const p = sync.progress;
  const streak = p ? liveStreak(p.last_day, p.streak, sync.today) : 0;
  const { week } = periodStarts();
  const history = ((ledger ?? []) as any[]).map((r) => ({ id: String(r.id), amount: Number(r.amount), reason: String(r.reason), at: String(r.created_at) }));
  const weekEarned = history.reduce((n, h) => (h.amount > 0 && Date.parse(h.at) >= week ? n + h.amount : n), 0);
  return {
    balance,
    todayEarned,
    weekEarned,
    level: await levelInfoFor(db, userId, lifetime),
    vaultPacks: p?.vault_packs ? vaultCounts(p.vault_packs) : vaultCounts({}),
    streak: { current: streak, best: p?.best_streak ?? 0, checkedIn: p?.last_day === sync.today, next: nextStreakBonus(streak) },
    bonusPacks: p?.bonus_packs ?? 0,
    challenges: sync.challenges.list,
    sweepPaid: sync.challenges.sweepPaid,
    weekly: sync.challenges.weekly,
    savers: p?.streak_savers ?? 0,
    checkinBonus: levelCheckinBonus(p?.level_paid ?? 1),
    /** Null until migration 0300 is in. */
    quests: sync.quests ? { list: sync.quests.list, sweepPaid: sync.quests.sweepPaid } : null,
    milestones: sync.quests ? milestoneStatus(sync.quests.counts, p?.best_streak ?? 0) : null,
    events: sync.events,
    history,
    ready: Boolean(p),
  };
}
