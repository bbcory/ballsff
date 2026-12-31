/**
 * City · BB Coins and what they bought, kept on this phone (a new phone starts at zero). Coins come only from today's three (today.ts): each pays
 * once a day, a win counts only in the day's first game, and coins leave only for a thing he asked to buy. Never money, never luck.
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
  /** The people he has talked with today. */
  met: string[];
  /** What he has bought, for good. */
  owned: Owned[];
  /** The days before, as they were left: a clock turned back finds its day done and pays nothing again. */
  past?: Record<string, { did: string[]; won: boolean; met: string[] }>;
}
export interface Owned {
  id: string;
  name: string;
  /** What it changes of what he wears (clothes/wear.ts). */
  set: Record<string, unknown>;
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
  const owned = Array.isArray(k?.owned) ? k.owned.filter((o) => typeof o?.id === "string" && o.set && typeof o.set === "object") : [];
  const past = { ...(k?.past && typeof k.past === "object" ? k.past : {}) };
  if (k && typeof k.day === "number" && Array.isArray(k.did)) past[k.day] = { did: k.did, won: k.won === true, met: Array.isArray(k.met) ? k.met : [] };
  const was = past[day];
  delete past[day];
  // (The last forty days are remembered.)
  for (const old of Object.keys(past).slice(0, -40)) delete past[old];
  return { coins, day, did: Array.isArray(was?.did) ? was.did : [], won: was?.won === true, met: Array.isArray(was?.met) ? was.met : [], owned, past };
}

/** One write, so coins never leave without the thing arriving. False: the phone keeps nothing. */
function keep(p: Purse, store: ReturnType<typeof phone>): boolean {
  if (!store) return false;
  try {
    store.setItem(KEY, JSON.stringify(p));
  } catch {
    return false;
  }
  if (typeof window !== "undefined") window.dispatchEvent(new Event(COINS_PAID));
  return true;
}

export type Bought = "bought" | "owned" | "short" | "not kept";
/** Buys it for good, when he has the coins. */
export function buy(thing: Owned, price: number, date: Date = new Date(), store = phone()): Bought {
  const had = purse(date, store);
  if (had.owned.some((o) => o.id === thing.id)) return "owned";
  if (!(price > 0) || had.coins < price) return "short";
  return keep({ ...had, coins: had.coins - price, owned: [...had.owned, thing] }, store) ? "bought" : "not kept";
}

/** A thing that is his without paying (his own jersey). Given again, it replaces what he had under that name: a trade changes its colors. */
export function give(thing: Owned, date: Date = new Date(), store = phone()): void {
  const had = purse(date, store);
  keep({ ...had, owned: [...had.owned.filter((o) => o.id !== thing.id), thing] }, store);
}

/** Somebody on Coral Street has had a word with him. */
export function heardToday(id: string, date: Date = new Date(), store = phone()): void {
  const name: Record<string, string> = { "city-renata": "renata", "city-lou": "lou", "city-pell": "biscuit", "city-amos": "amos", "city-dee": "dee", "city-moe": "moe" };
  if (name[id]) didToday(`saw:${name[id]}`, false, date, store);
  const had = purse(date, store);
  if (had.met.includes(id)) return;
  const met = [...had.met, id];
  if (keep({ ...had, met }, store) && met.length >= 3) didToday("talked:three", false, date, store);
}

/** The coins this just paid: 0 when it isn't on today's board, was done already, or the phone keeps nothing. */
export function didToday(what: string, won = false, date: Date = new Date(), store = phone()): number {
  const board = todayIn(date);
  const had = purse(date, store);
  if (!store || had.did.includes(what) || !board.things.some((x) => x.id === what)) return 0;
  const now = { ...had, did: [...had.did, what], won: had.won || (won && what.startsWith("played:")) };
  const gained = doneToday(board, now.did, now.won).coins - doneToday(board, had.did, had.won).coins;
  return keep({ ...now, coins: had.coins + gained }, store) ? gained : 0;
}
