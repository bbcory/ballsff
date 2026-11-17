/**
 * Card Pay (pure, tested in tests/card-pay.test.ts): every Player Card you own
 * earns BB Points from each of its player's real games, and the card's tier
 * multiplies it — Bronze 1x up to Eclipse 5x. Nothing here is random.
 *
 * - Base pay comes from that game's BB Score: about BB/3 for an NFL game and
 *   BB/12 for an NBA game (NBA plays 3–4 times a week, so a week comes out
 *   about even, the same balance the XP uses). Games under BB Score 30 earn 0.
 * - The big-game bonus (15/20/30 at BB Score 85/90/95) is added before the
 *   multiplier, so it climbs with the tier too.
 * - Each person can earn at most `cap` points a day (Eastern day) from cards.
 *   Card Pay doesn't count toward the 600-a-day general earning cap: it has its own.
 * - The site admin can switch it off, scale every pay up or down, or change
 *   the cap (site_settings `card_pay`), without a code change.
 *
 * BB Points have no cash value.
 */
import { cardPayback } from "./points";
import { CARD_TIERS, tierIndex, type CardSport, type CardTier } from "./cards";

/** Tier multiplier on every game's pay. Keys are the stored tier keys; names are Bronze → Eclipse. */
export const CARD_PAY_MULT: Record<CardTier, number> = {
  base: 1,
  bronze: 1.25,
  silver: 1.5,
  gold: 2,
  platinum: 2.5,
  diamond: 3,
  legend: 4,
  goat: 5,
};

/** Games under this BB Score earn nothing. */
export const CARD_PAY_MIN_SCORE = 30;

/** BB Score is divided by this to get the base pay for one game. */
export const CARD_PAY_DIVISOR: Record<CardSport, number> = { nfl: 3, nba: 12 };

export interface CardPaySettings {
  /** Cards earn at all. */
  on: boolean;
  /** Every pay is multiplied by this (1 = the published table). 0.25–4. */
  scale: number;
  /** Most points one person can earn from cards in one Eastern day. 100–10,000. */
  cap: number;
}

export const DEFAULT_CARD_PAY: CardPaySettings = { on: true, scale: 1, cap: 1000 };

/** Settings from site_settings, anything missing or out of range set back to the default. */
export function normalizeCardPay(raw: unknown): CardPaySettings {
  const v = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const scale = Number(v["scale"]);
  const cap = Math.round(Number(v["cap"]));
  return {
    on: typeof v["on"] === "boolean" ? v["on"] : DEFAULT_CARD_PAY.on,
    scale: Number.isFinite(scale) && scale > 0 ? Math.min(4, Math.max(0.25, Math.round(scale * 100) / 100)) : DEFAULT_CARD_PAY.scale,
    cap: Number.isFinite(cap) && cap > 0 ? Math.min(10_000, Math.max(100, cap)) : DEFAULT_CARD_PAY.cap,
  };
}

export interface GamePay {
  /** Points from the BB Score alone (before the tier). */
  base: number;
  /** Big-game bonus (before the tier). */
  bonus: number;
  /** Tier multiplier used. */
  mult: number;
  /** What the game pays, rounded. */
  total: number;
}

/** What one game pays a card of this tier. */
export function cardGamePay(sport: CardSport, bbScore: number, tier: CardTier, settings: CardPaySettings = DEFAULT_CARD_PAY): GamePay {
  const mult = CARD_PAY_MULT[tier] ?? 1;
  const bb = Number.isFinite(bbScore) ? bbScore : 0;
  if (!settings.on || bb < CARD_PAY_MIN_SCORE) return { base: 0, bonus: 0, mult, total: 0 };
  const base = bb / CARD_PAY_DIVISOR[sport];
  const bonus = cardPayback(bb);
  const total = Math.max(0, Math.round((base + bonus) * mult * settings.scale));
  return { base: Math.round(base * settings.scale), bonus: Math.round(bonus * settings.scale), mult, total };
}

/** How much of `amount` still fits under today's cap after `paidToday`. */
export function underCap(amount: number, paidToday: number, cap: number): number {
  return Math.max(0, Math.min(Math.round(amount), Math.round(cap - paidToday)));
}

/** A star's (BB Score 65) game at each tier, for the guide and the What's New copy. */
export function payTable(sport: CardSport, bbScore = 65, settings: CardPaySettings = DEFAULT_CARD_PAY): Array<{ tier: CardTier; mult: number; pay: number }> {
  return CARD_TIERS.map((tier) => ({ tier, mult: CARD_PAY_MULT[tier], pay: cardGamePay(sport, bbScore, tier, settings).total }));
}

/** "1x", "1.25x", "5x". */
export function multLabel(tier: CardTier): string {
  return `${CARD_PAY_MULT[tier]}x`;
}

/* ------------------------------------------------------------- tier perks */

/**
 * Player-pack luck for the card's owner: Emerald and up make every finish above
 * Base likelier in that player's own Player packs (same "luck" as an admin
 * boost, so the published odds math applies). 1 = normal.
 */
export const PLAYER_PACK_LUCK: Record<CardTier, number> = {
  base: 1,
  bronze: 1,
  silver: 1,
  gold: 1.15,
  platinum: 1.3,
  diamond: 1.5,
  legend: 1.75,
  goat: 2,
};

export interface TierPerk {
  tier: CardTier;
  /** Short lines for the card sheet and the guide. */
  lines: string[];
}

/** Everything a tier gives, for the card sheet's "Perks" list and the guide. */
export function tierPerks(tier: CardTier): TierPerk {
  const lines = [`Earns ${multLabel(tier)} BB Points every game`];
  const luck = PLAYER_PACK_LUCK[tier];
  if (luck > 1) lines.push(`${Math.round((luck - 1) * 100)}% better foil odds in his Player packs`);
  if (tierIndex(tier) >= tierIndex("legend")) lines.push(tier === "goat" ? "Eclipse profile frame and title" : "Diamond profile frame and title");
  return { tier, lines };
}

/** Profile items a tier unlocks (shop_items rows with active = false, granted into user_inventory). */
export const CARD_TIER_ITEMS: Partial<Record<CardTier, string[]>> = {
  legend: ["frame_card_diamond", "title_card_diamond"],
  goat: ["frame_card_eclipse", "title_card_eclipse"],
};

/** Every item owed for the tiers someone's cards have reached (an Eclipse card also unlocks the Diamond items). */
export function itemsForTiers(tiers: readonly CardTier[]): string[] {
  const top = tiers.reduce((m, t) => Math.max(m, tierIndex(t)), -1);
  return CARD_TIERS.filter((t) => tierIndex(t) <= top).flatMap((t) => CARD_TIER_ITEMS[t] ?? []);
}

/** The next tier's multiplier, or null at the top. */
export function nextMult(tier: CardTier): { tier: CardTier; mult: number } | null {
  const next = CARD_TIERS[tierIndex(tier) + 1];
  return next ? { tier: next, mult: CARD_PAY_MULT[next] } : null;
}

/* ---------------------------------------------------------- Eastern days */

/** The Eastern-time calendar day ("YYYY-MM-DD") for a moment. */
export function etDay(d: Date): string {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(d);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

/** The Eastern-time hour (0–23) for a moment. */
export function etHour(d: Date): number {
  const h = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", hour: "numeric", hourCycle: "h23" }).format(d);
  return Number(h) % 24;
}

/** The day before an Eastern day ("YYYY-MM-DD"). */
export function dayBefore(day: string): string {
  const t = Date.parse(`${day}T12:00:00Z`) - 86_400_000;
  return new Date(t).toISOString().slice(0, 10);
}
