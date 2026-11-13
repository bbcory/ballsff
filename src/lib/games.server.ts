/**
 * Games server work: loads the same static pack the phone plays from, replays
 * and scores every submitted run (lib/games/verify.ts), keeps the Games streak,
 * badges and recent spins, and pays BB Points through awardOnce so nothing pays
 * twice. Server-only.
 */
import { getRequest } from "@tanstack/react-start/server";

import { indexPack, PACK_VERSION, type GamesPack, type PackIndex } from "./games/pack";
import type { GameKey, GameSport } from "./games/sports";
import { DAILY_GAMES } from "./games/sports";
import { GAMES_EARN, GAMES_REF, UNLIMITED_PAID_PER_DAY, dailyIsGood, nextStreak, streakBadges, streakPayouts } from "./games/rewards";
import type { Scored } from "./games/verify";

/* eslint-disable @typescript-eslint/no-explicit-any */

export async function gamesAdmin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as any;
}

const packs = new Map<GameSport, Promise<PackIndex>>();

/** The sport's pack, read from this app's own static files (cached per server instance). */
/** Packs kept in memory per worker: the biggest take ~65 MB once rated, and Workers have 128 MB, so one at a time. */
const MAX_PACKS = 1;

export function serverPack(sport: GameSport): Promise<PackIndex> {
  const hit = packs.get(sport);
  if (hit) {
    // Most recently used goes last.
    packs.delete(sport);
    packs.set(sport, hit);
    return hit;
  }
  const req = getRequest();
  const origin = req?.url ? new URL(req.url).origin : "https://bbsports.app";
  const p = fetch(`${origin}/games-data/${sport}.v${PACK_VERSION}.json`)
    .then((r) => {
      if (!r.ok) throw new Error(`Games data didn't load (${r.status}).`);
      return r.json() as Promise<GamesPack>;
    })
    .then((pack) => {
      const index = indexPack(pack);
      // The indexed column store holds every number; drop the parsed row arrays.
      pack.rows = [];
      return index;
    });
  packs.set(sport, p);
  while (packs.size > MAX_PACKS) {
    const oldest = packs.keys().next().value;
    if (oldest === undefined) break;
    packs.delete(oldest);
  }
  p.catch(() => packs.delete(sport));
  return p;
}

export function easternToday(now = Date.now()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" }).format(new Date(now));
}

/** A fresh 32-bit seed from the server's crypto (Unlimited runs). */
export function cryptoSeed(): number {
  const a = new Uint32Array(1);
  crypto.getRandomValues(a);
  return (a[0] ?? 1) >>> 0;
}

export interface GamesProgressRow {
  user_id: string;
  streak: number;
  best_streak: number;
  last_day: string | null;
  perfect: Record<string, string>;
  badges: string[];
  duel_wins: number;
  recent: Record<string, number[]>;
  sound: boolean;
}

export async function getProgress(db: any, userId: string): Promise<GamesProgressRow> {
  const { data } = await db.from("games_progress").select("*").eq("user_id", userId).maybeSingle();
  if (data) return data as GamesProgressRow;
  const fresh: GamesProgressRow = { user_id: userId, streak: 0, best_streak: 0, last_day: null, perfect: {}, badges: [], duel_wins: 0, recent: {}, sound: true };
  await db.from("games_progress").upsert(fresh, { onConflict: "user_id", ignoreDuplicates: true });
  return fresh;
}

export interface PaidLine {
  label: string;
  amount: number;
}

async function pay(db: any, userId: string, amount: number, label: string, refType: string, refId: string, capped = true): Promise<number> {
  const { awardOnce } = await import("./points.server");
  return awardOnce(db, userId, amount, label, refType, refId, capped);
}

/**
 * After a run is stored: streak, badges, perfect seasons and every payout it
 * earned. Each payout has its own one-time ref, so a retried request is safe.
 */
export async function settleRun(
  db: any,
  userId: string,
  run: { id: string; sport: GameSport; game: GameKey; mode: "daily" | "unlimited"; day: string },
  scored: Scored,
): Promise<{ paid: PaidLine[]; streak: number; newBadges: string[]; perfectFirst: boolean }> {
  const paid: PaidLine[] = [];
  const add = (label: string, amount: number) => {
    if (amount > 0) paid.push({ label, amount });
  };
  const progress = await getProgress(db, userId);
  const badges = new Set(progress.badges ?? []);
  const before = new Set(badges);
  let streak = progress.streak ?? 0;
  let lastDay = progress.last_day;
  const perfect = { ...(progress.perfect ?? {}) };
  let perfectFirst = false;

  if (run.mode === "daily") {
    const next = nextStreak(lastDay, run.day, streak);
    for (const s of streakPayouts(streak, next)) add(s.amount === GAMES_EARN.streak7 ? "7-day Games streak" : "30-day Games streak", await pay(db, userId, s.amount, "games_streak", s.ref, s.id, false));
    streak = next;
    lastDay = run.day;
    for (const b of streakBadges(streak)) badges.add(b);
    add("Daily game", await pay(db, userId, GAMES_EARN.daily, "games_daily", GAMES_REF.daily, `${run.day}:${run.sport}:${run.game}`));
    if (dailyIsGood(run.game, scored.score, scored.detail)) add("Nailed the daily", await pay(db, userId, GAMES_EARN.dailyGood, "games_daily_good", GAMES_REF.dailyGood, `${run.day}:${run.sport}:${run.game}`));
    // Every daily in this sport today → sweep bonus.
    const { data: today } = await db.from("games_runs").select("game").eq("user_id", userId).eq("sport", run.sport).eq("mode", "daily").eq("status", "done").eq("day", run.day);
    const doneGames = new Set(((today ?? []) as Array<{ game: string }>).map((r) => r.game));
    if (DAILY_GAMES.every((g) => doneGames.has(g))) {
      add("Every daily today", await pay(db, userId, GAMES_EARN.sweep, "games_sweep", GAMES_REF.sweep, `${run.day}:${run.sport}`));
      // Sweeping the dailies also earns a free pack (one a day).
      await import("./pack-rewards.server").then((r) => r.grantPackReward(db, userId, "gamesSweep", run.day)).catch(() => null);
    }
    // Top 10 today when it lands.
    const { count } = await db
      .from("games_runs")
      .select("id", { count: "exact", head: true })
      .eq("game", run.game)
      .eq("sport", run.sport)
      .eq("mode", "daily")
      .eq("day", run.day)
      .eq("status", "done")
      .gt("score", scored.score);
    if (Number(count ?? 0) < 10) add("Top 10 today", await pay(db, userId, GAMES_EARN.top10, "games_top10", GAMES_REF.top10, run.day));
  } else {
    const { count } = await db.from("games_runs").select("id", { count: "exact", head: true }).eq("user_id", userId).eq("mode", "unlimited").eq("status", "done").eq("day", run.day);
    if (Number(count ?? 0) <= UNLIMITED_PAID_PER_DAY) add("Unlimited run", await pay(db, userId, GAMES_EARN.unlimited, "games_unlimited", GAMES_REF.unlimited, run.id));
  }

  if (run.game === "perfect" && scored.detail["perfect"] === true) {
    badges.add(`perfect-${run.sport}`);
    if (!perfect[run.sport]) {
      perfect[run.sport] = run.day;
      perfectFirst = true;
      add("First perfect season", await pay(db, userId, GAMES_EARN.perfect, "games_perfect", GAMES_REF.perfect, run.sport, false));
      try {
        await db.rpc("points_bonus_packs", { _uid: userId, _delta: 1 });
        paid.push({ label: "Bonus pack", amount: 0 });
      } catch {
        /* the pack is a bonus; the points already paid */
      }
    }
  }
  if (run.game === "grid" && Number(scored.detail["correct"] ?? 0) === 9) badges.add("flawless-grid");
  if (run.game === "mystery" && scored.detail["solved"] === true && Number(scored.detail["guesses"] ?? 9) === 1) badges.add("first-guess");

  await db
    .from("games_progress")
    .update({ streak, best_streak: Math.max(progress.best_streak ?? 0, streak), last_day: lastDay, perfect, badges: [...badges], updated_at: new Date().toISOString() })
    .eq("user_id", userId);
  return { paid, streak, newBadges: [...badges].filter((b) => !before.has(b)), perfectFirst };
}

/** Remember the team-seasons a Perfect Season run dealt (keeps Unlimited fresh). */
export async function rememberSpins(db: any, userId: string, sport: GameSport, dealt: number[]) {
  const progress = await getProgress(db, userId);
  const recent = { ...(progress.recent ?? {}) };
  const list = [...dealt, ...(recent[sport] ?? [])].filter((v, i, a) => a.indexOf(v) === i).slice(0, 50);
  recent[sport] = list;
  await db.from("games_progress").update({ recent }).eq("user_id", userId);
}

/** Display names for a set of users. */
export async function namesFor(db: any, ids: string[]): Promise<Map<string, { name: string; username: string }>> {
  const out = new Map<string, { name: string; username: string }>();
  if (!ids.length) return out;
  const { data } = await db.from("profiles").select("user_id, display_name, username").in("user_id", ids.slice(0, 500));
  for (const r of (data ?? []) as any[]) out.set(String(r.user_id), { name: String(r.display_name || r.username || "Player"), username: String(r.username ?? "") });
  return out;
}

/** Mutual follows (the app's friends). */
export async function friendIds(db: any, userId: string): Promise<string[]> {
  const [{ data: out }, { data: inc }] = await Promise.all([
    db.from("user_follows").select("followed_id").eq("follower_id", userId),
    db.from("user_follows").select("follower_id").eq("followed_id", userId),
  ]);
  const followers = new Set(((inc ?? []) as any[]).map((r) => String(r.follower_id)));
  return ((out ?? []) as any[]).map((r) => String(r.followed_id)).filter((id) => followers.has(id));
}

export async function leagueIdsOf(db: any, userId: string): Promise<Array<{ id: string; name: string }>> {
  const { data } = await db.from("league_members").select("league_id").eq("user_id", userId).limit(30);
  const ids = ((data ?? []) as any[]).map((r) => String(r.league_id));
  if (!ids.length) return [];
  const { data: leagues } = await db.from("leagues").select("id, name").in("id", ids);
  return ((leagues ?? []) as any[]).map((l) => ({ id: String(l.id), name: String(l.name ?? "League") }));
}

export async function leagueMemberIds(db: any, leagueId: string): Promise<string[]> {
  const { data } = await db.from("league_members").select("user_id").eq("league_id", leagueId).limit(100);
  return ((data ?? []) as any[]).map((r) => String(r.user_id));
}
