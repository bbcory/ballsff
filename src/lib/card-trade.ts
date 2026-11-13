/**
 * Card trading rules (pure, tested in card-trade.test.ts).
 *
 *  - Spares: a person can own several copies of one Set Card (same print). Each print counts
 *    once — for Player Card XP (collection) and for Binder Value — so a stack of spares never
 *    inflates a level or a ranking.
 *  - Moments must be locked onto a Player Card to add XP. A locked card can't be traded or recycled.
 *  - Safeguards (level, account age, hold after a pull, trades a day, cards per side, both sides
 *    give something) are site settings, all off by default.
 *  - Fairness compares the two sides by Binder Value points (cardPoints) — a guide, never a block.
 */
import { cardPoints, type ValueCard } from "./binder-value";
import { collectionXp, type Finish } from "./packs";
import { tierFor, tierIndex, type CardTier } from "./cards";

/* --------------------------------------------------------------- settings */

export interface TradeSettings {
  /** Master switch: trading on for everyone. */
  enabled: boolean;
  /** BB Level needed to trade (0 = off). */
  minLevel: number;
  /** Account age in days needed to trade (0 = off). */
  minAccountDays: number;
  /** Hours a newly pulled or received card waits before it can be traded (0 = off). */
  holdHours: number;
  /** Offers one person can send in a day (0 = no limit). */
  maxPerDay: number;
  /** Cards allowed on each side of one trade (0 = up to HARD_MAX_CARDS). */
  maxCards: number;
  /** Both people must give at least one card (no one-sided gifts). */
  requireBothSides: boolean;
  /** Hours before an unanswered offer expires. */
  expireHours: number;
}

/** Most cards on one side of a trade, whatever the setting says (keeps screens and writes sane). */
export const HARD_MAX_CARDS = 20;

export const DEFAULT_TRADE_SETTINGS: TradeSettings = {
  enabled: true,
  minLevel: 0,
  minAccountDays: 0,
  holdHours: 0,
  maxPerDay: 0,
  maxCards: 0,
  requireBothSides: false,
  expireHours: 72,
};

const clampInt = (v: unknown, lo: number, hi: number, d: number) => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : d;
};

export function normalizeTradeSettings(raw: unknown): TradeSettings {
  const v = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const d = DEFAULT_TRADE_SETTINGS;
  return {
    enabled: typeof v["enabled"] === "boolean" ? (v["enabled"] as boolean) : d.enabled,
    minLevel: clampInt(v["minLevel"], 0, 30, d.minLevel),
    minAccountDays: clampInt(v["minAccountDays"], 0, 365, d.minAccountDays),
    holdHours: clampInt(v["holdHours"], 0, 24 * 30, d.holdHours),
    maxPerDay: clampInt(v["maxPerDay"], 0, 500, d.maxPerDay),
    maxCards: clampInt(v["maxCards"], 0, HARD_MAX_CARDS, d.maxCards),
    requireBothSides: typeof v["requireBothSides"] === "boolean" ? (v["requireBothSides"] as boolean) : d.requireBothSides,
    expireHours: clampInt(v["expireHours"], 1, 24 * 14, d.expireHours),
  };
}

export function cardsPerSide(s: TradeSettings): number {
  return s.maxCards > 0 ? Math.min(s.maxCards, HARD_MAX_CARDS) : HARD_MAX_CARDS;
}

/* ------------------------------------------------------------ copies */

export interface CopyLike {
  id: string;
  printId: string;
  finish: Finish;
  serial: number | null;
  locked?: boolean | undefined;
  source?: string | undefined;
}

/** Copies grouped by print, in the order the prints first appear. */
export function copiesByPrint<T extends CopyLike>(cards: T[]): Map<string, T[]> {
  const out = new Map<string, T[]>();
  for (const c of cards) (out.get(c.printId) ?? out.set(c.printId, []).get(c.printId)!).push(c);
  return out;
}

/** The copy that represents a print: locked first, then a claimed Moment, then the lowest serial. */
export function keeperCopy<T extends CopyLike>(copies: T[]): T {
  return [...copies].sort((a, b) =>
    Number(Boolean(b.locked)) - Number(Boolean(a.locked)) ||
    Number(b.source === "claim") - Number(a.source === "claim") ||
    (a.serial ?? 1e9) - (b.serial ?? 1e9),
  )[0]!;
}

/** Spare copies (everything but the keeper), best to recycle first: highest serial, never locked. */
export function spareCopies<T extends CopyLike>(copies: T[]): T[] {
  if (copies.length < 2) return [];
  const keep = keeperCopy(copies);
  return copies.filter((c) => c !== keep && !c.locked).sort((a, b) => (b.serial ?? 1e9) - (a.serial ?? 1e9));
}

/** One card per print — for Binder Value and rankings. */
export function distinctForValue<T extends CopyLike>(cards: T[]): T[] {
  return [...copiesByPrint(cards).values()].map(keeperCopy);
}

/**
 * The cards that add to Player Cards: one per print, and a Moment only once it's locked.
 * `lockingLive` false (before the trading migration) keeps the old rule: Moments count as owned.
 */
export function distinctForCollection<T extends CopyLike>(cards: T[], lockingLive = true): T[] {
  return distinctForValue(cards).filter((c) => !lockingLive || c.finish !== "moment" || Boolean(c.locked));
}

/** Can this copy be offered right now? */
export function tradeBlockReason(
  c: { locked?: boolean | undefined; acquiredAt: string },
  s: TradeSettings,
  now = Date.now(),
): "locked" | "hold" | null {
  if (c.locked) return "locked";
  if (s.holdHours > 0) {
    const at = Date.parse(c.acquiredAt);
    if (Number.isFinite(at) && now - at < s.holdHours * 3_600_000) return "hold";
  }
  return null;
}

/** Hours left on the hold (rounded up), or 0. */
export function holdLeftHours(acquiredAt: string, s: TradeSettings, now = Date.now()): number {
  if (s.holdHours <= 0) return 0;
  const at = Date.parse(acquiredAt);
  if (!Number.isFinite(at)) return 0;
  return Math.max(0, Math.ceil((at + s.holdHours * 3_600_000 - now) / 3_600_000));
}

/* --------------------------------------------------------------- fairness */

export function sideValue(cards: ValueCard[]): number {
  return Math.round(cards.reduce((a, c) => a + cardPoints(c), 0) * 10) / 10;
}

export type FairnessLabel = "Even" | "Close" | "Leans" | "Lopsided";

/** How even a trade is. `give` = what you send, `get` = what you receive. */
export function fairness(give: ValueCard[], get: ValueCard[]) {
  const g = sideValue(give);
  const r = sideValue(get);
  const total = g + r;
  // -1 … 1: positive = you come out ahead.
  const lean = total > 0 ? (r - g) / total : 0;
  const a = Math.abs(lean);
  const label: FairnessLabel = a < 0.08 ? "Even" : a < 0.2 ? "Close" : a < 0.45 ? "Leans" : "Lopsided";
  const favors: "you" | "them" | null = label === "Even" ? null : lean > 0 ? "you" : "them";
  return { give: g, get: r, lean: Math.round(lean * 100) / 100, label, favors };
}

/* --------------------------------------------------------------- safeguards */

export type OfferProblem =
  | "TRADING_OFF"
  | "NO_CARDS"
  | "BOTH_SIDES"
  | "TOO_MANY_CARDS"
  | "LEVEL"
  | "ACCOUNT_AGE"
  | "DAILY_LIMIT"
  | "SELF";

export interface OfferContext {
  fromUser: string;
  toUser: string;
  give: number;
  get: number;
  fromLevel: number;
  toLevel: number;
  fromAccountDays: number;
  toAccountDays: number;
  sentToday: number;
}

/** First rule an offer breaks, or null. Card-level rules (locked, hold, owner) are checked per card. */
export function offerProblem(s: TradeSettings, o: OfferContext): OfferProblem | null {
  if (!s.enabled) return "TRADING_OFF";
  if (o.fromUser === o.toUser) return "SELF";
  if (o.give + o.get === 0) return "NO_CARDS";
  if (s.requireBothSides && (o.give === 0 || o.get === 0)) return "BOTH_SIDES";
  const max = cardsPerSide(s);
  if (o.give > max || o.get > max) return "TOO_MANY_CARDS";
  if (s.minLevel > 0 && (o.fromLevel < s.minLevel || o.toLevel < s.minLevel)) return "LEVEL";
  if (s.minAccountDays > 0 && (o.fromAccountDays < s.minAccountDays || o.toAccountDays < s.minAccountDays)) return "ACCOUNT_AGE";
  if (s.maxPerDay > 0 && o.sentToday >= s.maxPerDay) return "DAILY_LIMIT";
  return null;
}

export function offerProblemText(p: OfferProblem, s: TradeSettings): string {
  switch (p) {
    case "TRADING_OFF": return "Trading is paused right now.";
    case "SELF": return "You can't trade with yourself.";
    case "NO_CARDS": return "Add at least one card.";
    case "BOTH_SIDES": return "Both sides need to give at least one card.";
    case "TOO_MANY_CARDS": return `Up to ${cardsPerSide(s)} cards on each side.`;
    case "LEVEL": return `Both people need to be BB Level ${s.minLevel} or higher to trade.`;
    case "ACCOUNT_AGE": return `Accounts need to be at least ${s.minAccountDays} day${s.minAccountDays === 1 ? "" : "s"} old to trade.`;
    case "DAILY_LIMIT": return `You can send ${s.maxPerDay} offer${s.maxPerDay === 1 ? "" : "s"} a day. Try again tomorrow.`;
  }
}

/* ---------------------------------------------------------------- matches */

export interface Want {
  sport: string;
  athleteId: string;
  /** A specific card, or null for any card of the player. */
  printId: string | null;
}

export interface OfferedCard {
  id: string;
  printId: string;
  sport: string;
  athleteId: string;
  ownerId: string;
}

export function wantMatches(w: Want, c: { printId: string; sport: string; athleteId: string }): boolean {
  if (w.printId) return w.printId === c.printId;
  return w.sport === c.sport && w.athleteId === c.athleteId;
}

/**
 * Trade matches for one person:
 *  - `forYou`: cards on other people's blocks that are on your wishlist
 *  - `forThem`: cards on your block that are on someone's wishlist (who wants them)
 * Each list is capped and ordered so exact-card wants come first.
 */
export function findMatches(
  me: string,
  myWants: Want[],
  othersBlock: OfferedCard[],
  myBlock: OfferedCard[],
  othersWants: Array<Want & { userId: string }>,
  cap = 24,
) {
  const forYou: Array<{ card: OfferedCard; exact: boolean }> = [];
  for (const c of othersBlock) {
    if (c.ownerId === me) continue;
    const hit = myWants.find((w) => wantMatches(w, c));
    if (hit) forYou.push({ card: c, exact: Boolean(hit.printId) });
  }
  const forThem: Array<{ card: OfferedCard; userId: string; exact: boolean }> = [];
  for (const c of myBlock) {
    for (const w of othersWants) {
      if (w.userId === me || !wantMatches(w, c)) continue;
      forThem.push({ card: c, userId: w.userId, exact: Boolean(w.printId) });
    }
  }
  const byExact = <T extends { exact: boolean }>(a: T, b: T) => Number(b.exact) - Number(a.exact);
  return { forYou: forYou.sort(byExact).slice(0, cap), forThem: forThem.sort(byExact).slice(0, cap) };
}

/* ---------------------------------------------------------------- statuses */

export type TradeStatus = "pending" | "accepted" | "declined" | "cancelled" | "countered" | "expired" | "void" | "reversed";

export const TRADE_STATUS_LABEL: Record<TradeStatus, string> = {
  pending: "Waiting",
  accepted: "Done",
  declined: "Declined",
  cancelled: "Cancelled",
  countered: "Countered",
  expired: "Expired",
  void: "No longer valid",
  reversed: "Reversed by admin",
};

/** "in 2d", "in 5h", "in 20m", or "expired". */
export function expiresIn(expiresAt: string | null, now = Date.now()): string {
  if (!expiresAt) return "";
  const ms = Date.parse(expiresAt) - now;
  if (!Number.isFinite(ms)) return "";
  if (ms <= 0) return "expired";
  const h = ms / 3_600_000;
  if (h >= 48) return `in ${Math.floor(h / 24)}d`;
  if (h >= 1) return `in ${Math.floor(h)}h`;
  return `in ${Math.max(1, Math.floor(ms / 60_000))}m`;
}

/** Friendly text for errors raised by the trading SQL functions. */
export function tradeErrorText(msg: string): string | null {
  const map: Array<[RegExp, string]> = [
    [/TRADE_NOT_FOUND/, "That trade doesn't exist anymore."],
    [/NOT_YOUR_TRADE/, "Only the person it was sent to can accept it."],
    [/TRADE_CLOSED/, "This trade was already answered."],
    [/TRADE_EXPIRED/, "This offer expired."],
    [/CARD_GONE/, "One of the cards in this trade no longer exists (it was recycled)."],
    [/CARD_MOVED_SINCE/, "A card has changed hands since, so this trade can't be reversed."],
    [/CARD_MOVED/, "One of the cards has already changed hands, so this trade can't go through."],
    [/CARD_LOCKED/, "One of the cards is locked onto a Player Card."],
    [/CARD_NOT_YOURS/, "That card isn't yours."],
    [/LAST_COPY/, "That's your only copy. Only spares can be recycled."],
    [/COPY_ALREADY_LOCKED/, "You already locked a copy of this Moment onto his card."],
    [/ALREADY_LOCKED/, "That Moment is already locked in."],
    [/NOT_A_MOMENT/, "Only Moment cards get locked onto a Player Card."],
    [/NEED_PLAYER_CARD/, "Get this player's Player Card first, then lock the Moment onto it."],
    [/TRADE_NOT_ACCEPTED/, "Only finished trades can be reversed."],
  ];
  for (const [re, text] of map) if (re.test(msg)) return text;
  return null;
}

/* ------------------------------------------------------------ tier impact */

export interface CollectCard extends CopyLike {
  sport: string;
  athleteId: string;
  setId: string;
  bbScore: number;
  stamps: unknown[];
  cardType?: string | null | undefined;
  partnerId?: string | null | undefined;
  partnerBbScore?: number | undefined;
}

/** Collection XP per "sport:athlete" (same rules as the server: one per print, Moments only locked, Duos count twice). */
export function collectionMap(cards: CollectCard[]): Map<string, number> {
  const by = new Map<string, OwnedForXp[]>();
  const push = (k: string, c: OwnedForXp) => (by.get(k) ?? by.set(k, []).get(k)!).push(c);
  for (const c of distinctForCollection(cards)) {
    const item = { setId: c.setId, finish: c.finish, bbScore: c.bbScore, stamps: c.stamps.length };
    push(`${c.sport}:${c.athleteId}`, item);
    if (c.cardType === "duo" && c.partnerId) push(`${c.sport}:${c.partnerId}`, { ...item, bbScore: c.partnerBbScore || c.bbScore });
  }
  const out = new Map<string, number>();
  for (const [k, list] of by) out.set(k, collectionXp(list).xp);
  return out;
}

type OwnedForXp = { setId: string; finish: Finish; bbScore: number; stamps: number };

export interface TierShift {
  athleteId: string;
  sport: string;
  name: string;
  from: CardTier;
  to: CardTier;
  xpBefore: number;
  xpAfter: number;
}

/**
 * What a trade does to your Player Cards: cards leaving (`removeIds`) and arriving (`add`).
 * Returns only Player Cards whose tier changes, drops first.
 */
export function tierImpact(
  playerCards: Array<{ sport: string; athleteId: string; name: string; gameXp: number }>,
  owned: CollectCard[],
  removeIds: string[],
  add: CollectCard[],
): TierShift[] {
  const gone = new Set(removeIds);
  const before = collectionMap(owned);
  const after = collectionMap([...owned.filter((c) => !gone.has(c.id)), ...add.map((c) => ({ ...c, locked: false }))]);
  const out: TierShift[] = [];
  for (const p of playerCards) {
    const k = `${p.sport}:${p.athleteId}`;
    const xb = Math.round((p.gameXp + (before.get(k) ?? 0)) * 10) / 10;
    const xa = Math.round((p.gameXp + (after.get(k) ?? 0)) * 10) / 10;
    const from = tierFor(xb);
    const to = tierFor(xa);
    if (from !== to) out.push({ athleteId: p.athleteId, sport: p.sport, name: p.name, from, to, xpBefore: xb, xpAfter: xa });
  }
  return out.sort((a, b) => (tierIndex(a.to) - tierIndex(a.from)) - (tierIndex(b.to) - tierIndex(b.from)));
}
