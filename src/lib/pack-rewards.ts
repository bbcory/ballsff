/**
 * Packs as rewards (pure): what earns a pack and how often. A "bonus" pack is one more
 * free Regular pack; a "vault" pack is a free pack whose best card is at least `floor`.
 * Granting is in pack-rewards.server.ts (once per ref, via pack_reward_grant).
 */
import type { VaultFloor } from "./points";

export type PackRewardKey = "streak7" | "fantasyWin" | "fantasyPlayoffWin" | "fantasyTitle" | "livePicks" | "gamesSweep" | "questSweep";

export interface PackReward {
  key: PackRewardKey;
  kind: "bonus" | "vault";
  floor?: VaultFloor;
  /** Shown in the "Earn packs" list. */
  title: string;
  how: string;
  /** Notification line. */
  earned: string;
  to: string;
}

/** Check-in days between streak packs. */
export const STREAK_PACK_EVERY = 7;
/** Live Picks won in a row for a pack (one a day). */
export const PICKS_FOR_PACK = 5;

export const PACK_REWARDS: Record<PackRewardKey, PackReward> = {
  streak7: { key: "streak7", kind: "vault", floor: "holo", title: "7-day streak", how: `Check in ${STREAK_PACK_EVERY} days in a row. Every ${STREAK_PACK_EVERY}th day pays a pack with a guaranteed Chrome or better.`, earned: "7-day streak: a pack with a guaranteed Chrome or better is waiting.", to: "/points" },
  fantasyWin: { key: "fantasyWin", kind: "bonus", title: "Win your matchup", how: "Win a fantasy matchup. One pack a week, paid the week after.", earned: "You won your matchup. A free pack is waiting.", to: "/matchups" },
  fantasyPlayoffWin: { key: "fantasyPlayoffWin", kind: "vault", floor: "holo", title: "Playoff win", how: "Win a fantasy playoff game: a pack with a guaranteed Chrome or better.", earned: "Playoff win: a pack with a guaranteed Chrome or better is waiting.", to: "/matchups" },
  fantasyTitle: { key: "fantasyTitle", kind: "vault", floor: "goldfoil", title: "League champion", how: "Win your league: a pack with a guaranteed Gold or better.", earned: "League champion: a pack with a guaranteed Gold or better is waiting.", to: "/matchups" },
  livePicks: { key: "livePicks", kind: "bonus", title: "Live Picks run", how: `Get ${PICKS_FOR_PACK} Live Picks right in a row. One pack a day.`, earned: `${PICKS_FOR_PACK} Live Picks in a row. A free pack is waiting.`, to: "/live" },
  gamesSweep: { key: "gamesSweep", kind: "bonus", title: "Sweep the daily Games", how: "Finish every daily game in a sport. One pack a day.", earned: "Every daily game done. A free pack is waiting.", to: "/games" },
  questSweep: { key: "questSweep", kind: "vault", floor: "holo", title: "All 4 weekly quests", how: "Finish every quest in a week (Tuesday to Monday): a pack with a guaranteed Chrome or better.", earned: "All 4 weekly quests done: a pack with a guaranteed Chrome or better is waiting.", to: "/points" },
};

/** Order shown to players. */
export const PACK_REWARD_LIST: PackReward[] = [PACK_REWARDS.streak7, PACK_REWARDS.fantasyWin, PACK_REWARDS.livePicks, PACK_REWARDS.gamesSweep, PACK_REWARDS.questSweep, PACK_REWARDS.fantasyPlayoffWin, PACK_REWARDS.fantasyTitle];

export function streakPackDue(streakDay: number): boolean {
  return streakDay > 0 && streakDay % STREAK_PACK_EVERY === 0;
}

export function picksPackDue(streak: number): boolean {
  return streak > 0 && streak % PICKS_FOR_PACK === 0;
}

/** Days until the next streak pack (0 = today's check-in paid one). */
export function daysToStreakPack(streakDay: number): number {
  const left = STREAK_PACK_EVERY - (streakDay % STREAK_PACK_EVERY);
  return left === STREAK_PACK_EVERY && streakDay > 0 ? 0 : left;
}
