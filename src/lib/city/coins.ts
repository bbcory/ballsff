/**
 * City · BB Coins, kept on this phone (a new phone starts at zero). Coins come only from today's three (today.ts): each pays once a day, a win
 * counts only in the day's first game, and nothing is ever taken off here. Never money, never luck.
 * Whoever sees a thing happen says it: `didToday("saw:lou")`, `didToday("played:cage", true)`.
 */
import { phone } from "@/lib/park/kept";
import { doneToday, todayIn } from "./today";

const KEY = "bb.city.coins";
/** The page hears this when something was paid. */
export const COINS_PAID = "bb-coins";

export interface Purse {
  coins: number;
  /** The day the rest is for (today.ts dayOf). */
  day: number;
  did: string[];
  won: boolean;
}

/** What is on the phone, as it stands on this date: yesterday's things are gone, the coins are not. */
export function purse(date: Date = new Date(), store = phone()): Purse {
  const day = todayIn(date).day;
  let k: Partial<Purse> | null = null;
  try {
    k = JSON.parse(store?.getItem(KEY) ?? "null") as Partial<Purse> | null;
  } catch {
    // (Nonsense on the phone is an empty purse.)
  }
  const coins = typeof k?.coins === "number" && k.coins > 0 ? Math.floor(k.coins) : 0;
  return k?.day === day && Array.isArray(k.did) ? { coins, day, did: k.did, won: k.won === true } : { coins, day, did: [], won: false };
}

/** The coins this just paid: 0 when it isn't on today's board, was done already, or the phone keeps nothing. */
export function didToday(what: string, won = false, date: Date = new Date(), store = phone()): number {
  const board = todayIn(date);
  const had = purse(date, store);
  if (!store || had.did.includes(what) || !board.things.some((x) => x.id === what)) return 0;
  const now = { ...had, did: [...had.did, what], won: had.won || (won && what.startsWith("played:")) };
  const gained = doneToday(board, now.did, now.won).coins - doneToday(board, had.did, had.won).coins;
  try {
    store.setItem(KEY, JSON.stringify({ ...now, coins: had.coins + gained }));
  } catch {
    return 0;
  }
  if (typeof window !== "undefined") window.dispatchEvent(new Event(COINS_PAID));
  return gained;
}
