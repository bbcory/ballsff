/**
 * Pack boxes — pure rules (tested in tests/pack-boxes.test.ts).
 *
 * A box is a bundle of Regular packs bought at once for less than the packs
 * would cost one at a time. Buying one (pack_box_buy) spends the BB Points and
 * creates the box's packs as pack_gifts rows tagged with the box, so each pack
 * opens through the same once-only path as a gift pack: no daily pack limit,
 * no boosts, and it never moves the Holo+ / Gold Foil+ guarantees. One pack in
 * every box is the "box hit": its best card is at least the box's hit finish.
 */
import { FINISH_LABEL, FINISH_ODDS, PACK_SET_CARDS, boostedOdds, isGiftFloor, PACK_KINDS, type Finish, type GiftFloor, type PackKind } from "./packs";

export const BOX_SIZES = [10, 20] as const;
export type BoxSize = (typeof BOX_SIZES)[number];

export interface BoxSizeSettings {
  enabled: boolean;
  prices: Record<PackKind, number>;
  /** Guaranteed finish (or better) on one pack in the box. */
  hit: GiftFloor;
}

export interface BoxSettings {
  enabled: boolean;
  /** Boxes a person can buy per day (any size). */
  perDay: number;
  sizes: Record<BoxSize, BoxSizeSettings>;
}

export const DEFAULT_BOX_SETTINGS: BoxSettings = {
  enabled: true,
  perDay: 2,
  sizes: {
    10: { enabled: true, prices: { nba: 1000, nfl_off: 1000, nfl_def: 700 }, hit: "glass" },
    20: { enabled: true, prices: { nba: 1800, nfl_off: 1800, nfl_def: 1250 }, hit: "goldfoil" },
  },
};

const obj = (v: unknown): Record<string, unknown> => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const int = (v: unknown, lo: number, hi: number, d: number) => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d;
};

export function normalizeBoxSettings(raw: unknown): BoxSettings {
  const v = obj(raw);
  const sizes = obj(v["sizes"]);
  const one = (size: BoxSize): BoxSizeSettings => {
    const d = DEFAULT_BOX_SETTINGS.sizes[size];
    const s = obj(sizes[String(size)]);
    const p = obj(s["prices"]);
    const prices = Object.fromEntries(PACK_KINDS.map((k) => [k, int(p[k], 1, 1_000_000, d.prices[k])])) as Record<PackKind, number>;
    const hit = typeof s["hit"] === "string" && isGiftFloor(s["hit"]) ? (s["hit"] as GiftFloor) : d.hit;
    return { enabled: typeof s["enabled"] === "boolean" ? (s["enabled"] as boolean) : d.enabled, prices, hit };
  };
  return {
    enabled: typeof v["enabled"] === "boolean" ? (v["enabled"] as boolean) : DEFAULT_BOX_SETTINGS.enabled,
    perDay: int(v["perDay"], 0, 50, DEFAULT_BOX_SETTINGS.perDay),
    sizes: { 10: one(10), 20: one(20) },
  };
}

export function isBoxSize(n: unknown): n is BoxSize {
  return (BOX_SIZES as readonly number[]).includes(Number(n));
}

/** Percent saved against buying the packs one at a time (whole number, never below 0). */
export function boxSavings(boxPrice: number, size: number, packPrice: number) {
  const full = size * packPrice;
  return full > 0 ? Math.max(0, Math.round((1 - boxPrice / full) * 100)) : 0;
}

/** Price per pack inside the box, rounded. */
export function perPack(boxPrice: number, size: number) {
  return Math.round(boxPrice / Math.max(1, size));
}

/** Which pack (0-based) carries the box hit. */
export function hitIndex(size: number, rng: () => number = Math.random) {
  return Math.min(size - 1, Math.floor(rng() * size));
}

/** Boxes left to buy today; 0 perDay means boxes are capped at 0. Unlimited accounts get 99. */
export function boxesLeft(s: BoxSettings, boughtToday: number, unlimited = false) {
  if (!s.enabled) return 0;
  if (unlimited) return 99;
  return Math.max(0, s.perDay - boughtToday);
}

export function hitLabel(hit: GiftFloor) {
  return `${FINISH_LABEL[hit]} or better`;
}

/**
 * Odds preview for a gift box: for each rarer finish, the chance per card at this odds
 * boost, and the chance the whole box (size × 3 cards) has at least one. Normal odds alongside.
 */
export function giftOddsRows(luck: number, size: number): Array<{ finish: Finish; perCard: number; normalPerCard: number; inBox: number }> {
  const odds = boostedOdds(luck);
  const cards = Math.max(1, Math.round(size)) * PACK_SET_CARDS;
  return (["holo", "refractor", "ice", "glass", "nebula", "goldfoil", "molten", "super", "black"] as Finish[]).map((finish) => ({
    finish,
    perCard: odds[finish],
    normalPerCard: FINISH_ODDS[finish],
    inBox: 1 - Math.pow(1 - odds[finish], cards),
  }));
}

/** "1 in 25" style, or "Every card" at certainty. */
export function oneIn(p: number): string {
  if (p >= 0.995) return "Almost every card";
  if (p <= 0) return "Never";
  const n = 1 / p;
  return `1 in ${n < 10 ? n.toFixed(1).replace(/\.0$/, "") : Math.round(n).toLocaleString()}`;
}

