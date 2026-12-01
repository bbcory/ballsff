/**
 * Card trading I/O (rules in pure card-trade.ts; swaps in the 0231 SQL functions).
 * Direct trades, counters, the trade block, the wishlist, the open trade board,
 * Recycle (spares → Set Points), Moment locks, and the site-admin trade log.
 * Every write runs here with the service role after the caller's id is checked.
 */
import { pagedQuery } from "@/lib/paged-read";
import {
  DEFAULT_TRADE_SETTINGS,
  cardsPerSide,
  findMatches,
  normalizeTradeSettings,
  offerProblem,
  offerProblemText,
  sideValue,
  spareCopies,
  copiesByPrint,
  tradeBlockReason,
  tradeErrorText,
  wantMatches,
  type TradeSettings,
  type TradeStatus,
  type Want,
} from "./card-trade";
import { DUPE_POINTS, type Finish } from "./packs";
import type { CardSport } from "./cards";
import { loadSetCards, loadSets, printsByIds, toSetCard, tradingReady, binderRankings, type SetCardView } from "./packs.server";

/* eslint-disable @typescript-eslint/no-explicit-any */

const SETTINGS_KEY = "card_trading";
const DAY_MS = 86_400_000;
const PATH = "/cards?view=trades";

export interface Person {
  userId: string;
  username: string;
  name: string;
}

export interface TradeCard extends SetCardView {
  ownerId: string;
}

export interface TradeView {
  id: string;
  status: TradeStatus;
  /** "sent" when the viewer made the offer, "received" when it came to them. */
  mine: "sent" | "received" | "other";
  from: Person;
  to: Person;
  note: string;
  createdAt: string;
  respondedAt: string | null;
  expiresAt: string | null;
  parentId: string | null;
  listingId: string | null;
  /** Cards the sender gives. */
  give: SetCardView[];
  /** Cards the sender asks for. */
  get: SetCardView[];
  valueFrom: number;
  valueTo: number;
  /** A pending trade where a card has since moved, been locked or recycled. */
  stale: boolean;
}

export interface Listing {
  id: string;
  owner: Person;
  note: string;
  cards: SetCardView[];
  wants: Array<{ sport: CardSport; athleteId: string; name: string }>;
  createdAt: string;
  expiresAt: string | null;
  mine: boolean;
}

export interface WishItem {
  id: string;
  sport: CardSport;
  athleteId: string;
  name: string;
  printId: string | null;
  card: SetCardView | null;
  owners: number;
  onBlock: number;
}

/* --------------------------------------------------------------- settings */

export async function tradeSettings(db: any): Promise<TradeSettings> {
  const { data } = await db.from("site_settings").select("value").eq("key", SETTINGS_KEY).maybeSingle();
  return data ? normalizeTradeSettings(data.value) : { ...DEFAULT_TRADE_SETTINGS };
}

export async function saveTradeSettings(db: any, next: unknown): Promise<TradeSettings> {
  const value = normalizeTradeSettings(next);
  const { error } = await db.from("site_settings").upsert({ key: SETTINGS_KEY, value, updated_at: new Date().toISOString() }, { onConflict: "key" });
  if (error) throw error;
  return value;
}

/* ---------------------------------------------------------------- helpers */

function chunks<T>(list: T[], n: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < list.length; i += n) out.push(list.slice(i, i + n));
  return out;
}

async function people(db: any, ids: string[]): Promise<Map<string, Person>> {
  const out = new Map<string, Person>();
  for (const part of chunks([...new Set(ids.filter(Boolean))], 200)) {
    const { data } = await db.from("profiles").select("user_id, username, display_name").in("user_id", part);
    for (const p of (data ?? []) as any[]) out.set(p.user_id, { userId: p.user_id, username: String(p.username ?? ""), name: String(p.display_name || p.username || "Collector") });
  }
  return out;
}

const nobody = (id: string): Person => ({ userId: id, username: "", name: "Collector" });

async function privateBinders(db: any, ids: string[]): Promise<Set<string>> {
  const out = new Set<string>();
  for (const part of chunks([...new Set(ids)], 200)) {
    const { data } = await db.from("card_settings").select("user_id, locker_public").in("user_id", part);
    for (const r of (data ?? []) as any[]) if (r.locker_public === false) out.add(r.user_id);
  }
  return out;
}

const OWNED_COLS = "id, user_id, print_id, serial, source, acquired_at, locked_at, on_block, trades, origin_user_id";

/** Owned copies by id, as cards (with owner). */
async function copiesById(db: any, ids: string[]): Promise<Map<string, TradeCard>> {
  const rows: any[] = [];
  for (const part of chunks([...new Set(ids)], 200)) {
    const { data } = await db.from("user_set_cards").select(OWNED_COLS).in("id", part);
    rows.push(...((data ?? []) as any[]));
  }
  return withPrints(db, rows);
}

async function withPrints(db: any, rows: any[]): Promise<Map<string, TradeCard>> {
  const out = new Map<string, TradeCard>();
  if (!rows.length) return out;
  const [prints, sets] = await Promise.all([printsByIds(db, rows.map((r) => r.print_id)), loadSets(db, true)]);
  const pm = new Map(prints.map((p) => [p.id, p]));
  const sm = new Map(sets.map((s) => [s.id, s]));
  for (const r of rows) {
    const p = pm.get(r.print_id);
    if (p) out.set(r.id, { ...toSetCard(p, r, sm), ownerId: r.user_id });
  }
  return out;
}

async function requireTrading(db: any) {
  if (!(await tradingReady(db))) throw new Error("Trading is still being set up on the server. Try again in a few minutes.");
}

function friendly(e: any, fallback: string): Error {
  const msg = String(e?.message ?? e ?? "");
  return new Error(tradeErrorText(msg) ?? (msg && msg.length < 140 ? msg : fallback));
}

async function notifySafe(userIds: string[], title: string, body: string) {
  try {
    const { notify } = await import("./notify.server");
    await notify(userIds, "cards", { title, body, path: PATH });
  } catch (e) {
    console.error("[card-trades] notify failed", e);
  }
}

const handle = (p: Person) => (p.username ? `@${p.username}` : p.name);

function cardsLabel(cards: SetCardView[]): string {
  if (!cards.length) return "nothing";
  const first = cards[0]!;
  return cards.length === 1 ? `${first.name}` : `${first.name} +${cards.length - 1}`;
}

/** Pending offers past their time become expired (cheap; runs on every read). */
async function expireOld(db: any) {
  await db.from("card_trades").update({ status: "expired", responded_at: new Date().toISOString() }).eq("status", "pending").lt("expires_at", new Date().toISOString());
}

/* ----------------------------------------------------------------- trades */

async function buildTrades(db: any, rows: any[], viewer: string | null): Promise<TradeView[]> {
  if (!rows.length) return [];
  const ids = rows.map((r) => r.id);
  const items: any[] = [];
  for (const part of chunks(ids, 200)) {
    const { data } = await db.from("card_trade_items").select("trade_id, card_id, side, print_id, serial").in("trade_id", part);
    items.push(...((data ?? []) as any[]));
  }
  const [prints, sets, who] = await Promise.all([
    printsByIds(db, items.map((i) => i.print_id)),
    loadSets(db, true),
    people(db, rows.flatMap((r) => [r.from_user, r.to_user])),
  ]);
  const pm = new Map(prints.map((p) => [p.id, p]));
  const sm = new Map(sets.map((s) => [s.id, s]));
  // Pending trades: is every card still where the offer expects it?
  const pendingItems = items.filter((i) => rows.find((r) => r.id === i.trade_id)?.status === "pending");
  const live = new Map<string, any>();
  for (const part of chunks([...new Set(pendingItems.map((i) => i.card_id))], 200)) {
    const { data } = await db.from("user_set_cards").select("id, user_id, locked_at").in("id", part);
    for (const r of (data ?? []) as any[]) live.set(r.id, r);
  }
  return rows.map((r) => {
    const mineItems = items.filter((i) => i.trade_id === r.id);
    const toCard = (i: any) => {
      const p = pm.get(i.print_id);
      return p ? toSetCard(p, { id: i.card_id, serial: i.serial, acquired_at: "", source: "" }, sm) : null;
    };
    const give = mineItems.filter((i) => i.side === "from").map(toCard).filter(Boolean) as SetCardView[];
    const get = mineItems.filter((i) => i.side === "to").map(toCard).filter(Boolean) as SetCardView[];
    const stale = r.status === "pending" && mineItems.some((i) => {
      const c = live.get(i.card_id);
      return !c || c.locked_at || c.user_id !== (i.side === "from" ? r.from_user : r.to_user);
    });
    return {
      id: r.id,
      status: r.status as TradeStatus,
      mine: viewer === r.from_user ? "sent" : viewer === r.to_user ? "received" : "other",
      from: who.get(r.from_user) ?? nobody(r.from_user),
      to: who.get(r.to_user) ?? nobody(r.to_user),
      note: String(r.note ?? ""),
      createdAt: r.created_at,
      respondedAt: r.responded_at ?? null,
      expiresAt: r.expires_at ?? null,
      parentId: r.parent_id ?? null,
      listingId: r.listing_id ?? null,
      give,
      get,
      valueFrom: Number(r.value_from ?? 0),
      valueTo: Number(r.value_to ?? 0),
      stale,
    } satisfies TradeView;
  });
}

const TRADE_COLS = "id, from_user, to_user, status, note, parent_id, listing_id, value_from, value_to, created_at, responded_at, expires_at";

export async function myTrades(db: any, userId: string) {
  await expireOld(db);
  const [{ data: inbox }, { data: sent }, { data: past }, { count: done }] = await Promise.all([
    db.from("card_trades").select(TRADE_COLS).eq("to_user", userId).eq("status", "pending").order("created_at", { ascending: false }).limit(50),
    db.from("card_trades").select(TRADE_COLS).eq("from_user", userId).eq("status", "pending").order("created_at", { ascending: false }).limit(50),
    db.from("card_trades").select(TRADE_COLS).or(`from_user.eq.${userId},to_user.eq.${userId}`).neq("status", "pending").order("created_at", { ascending: false }).limit(40),
    db.from("card_trades").select("id", { count: "exact", head: true }).or(`from_user.eq.${userId},to_user.eq.${userId}`).eq("status", "accepted"),
  ]);
  const all = await buildTrades(db, [...(inbox ?? []), ...(sent ?? []), ...(past ?? [])], userId);
  const byId = new Map(all.map((t) => [t.id, t]));
  return {
    received: ((inbox ?? []) as any[]).map((r) => byId.get(r.id)!).filter(Boolean),
    sent: ((sent ?? []) as any[]).map((r) => byId.get(r.id)!).filter(Boolean),
    history: ((past ?? []) as any[]).map((r) => byId.get(r.id)!).filter(Boolean),
    done: Number(done ?? 0),
  };
}

export async function tradeDetail(db: any, userId: string, tradeId: string, isAdmin = false): Promise<TradeView | null> {
  const { data } = await db.from("card_trades").select(TRADE_COLS).eq("id", tradeId).maybeSingle();
  if (!data) return null;
  if (!isAdmin && data.from_user !== userId && data.to_user !== userId) return null;
  return (await buildTrades(db, [data], userId))[0] ?? null;
}

/** Account age in days (auth sign-up date). */
async function accountDays(db: any, userId: string): Promise<number> {
  const { data } = await db.from("profiles").select("created_at").eq("user_id", userId).maybeSingle();
  const at = Date.parse(String(data?.created_at ?? ""));
  return Number.isFinite(at) ? (Date.now() - at) / DAY_MS : 0;
}

async function levelOf(db: any, userId: string): Promise<number> {
  const { levelInfoFor } = await import("./points.server");
  const info: any = await levelInfoFor(db, userId).catch(() => null);
  return Number(info?.level ?? 0);
}

export async function createTrade(
  db: any,
  userId: string,
  input: { toUser: string; give: string[]; get: string[]; note: string; parentId?: string | null | undefined; listingId?: string | null | undefined },
) {
  await requireTrading(db);
  const s = await tradeSettings(db);
  const give = [...new Set(input.give)];
  const get = [...new Set(input.get)];
  const startOfDay = new Date(Date.now() - (Date.now() % DAY_MS)).toISOString();
  const [{ count: sentToday }, fromLevel, toLevel, fromDays, toDays, partner] = await Promise.all([
    s.maxPerDay > 0 ? db.from("card_trades").select("id", { count: "exact", head: true }).eq("from_user", userId).gte("created_at", startOfDay) : Promise.resolve({ count: 0 }),
    s.minLevel > 0 ? levelOf(db, userId) : Promise.resolve(99),
    s.minLevel > 0 ? levelOf(db, input.toUser) : Promise.resolve(99),
    s.minAccountDays > 0 ? accountDays(db, userId) : Promise.resolve(9999),
    s.minAccountDays > 0 ? accountDays(db, input.toUser) : Promise.resolve(9999),
    people(db, [input.toUser, userId]),
  ]);
  if (!partner.get(input.toUser)) throw new Error("That collector doesn't exist.");
  const problem = offerProblem(s, {
    fromUser: userId, toUser: input.toUser, give: give.length, get: get.length,
    fromLevel, toLevel, fromAccountDays: fromDays, toAccountDays: toDays, sentToday: Number(sentToday ?? 0),
  });
  if (problem) throw new Error(offerProblemText(problem, s));

  const cards = await copiesById(db, [...give, ...get]);
  for (const id of give) {
    const c = cards.get(id);
    if (!c || c.ownerId !== userId) throw new Error("One of the cards you're giving isn't in your binder anymore.");
    const why = tradeBlockReason(c, s);
    if (why === "locked") throw new Error(`${c.name}'s Moment is locked onto his Player Card and can't be traded.`);
    if (why === "hold") throw new Error(`${c.name} is too new to trade. New cards wait ${s.holdHours} hours.`);
  }
  for (const id of get) {
    const c = cards.get(id);
    if (!c || c.ownerId !== input.toUser) throw new Error("One of the cards you asked for has changed hands. Refresh and try again.");
    const why = tradeBlockReason(c, s);
    if (why === "locked") throw new Error(`Their ${c.name} Moment is locked onto a Player Card and can't be traded.`);
    if (why === "hold") throw new Error(`Their ${c.name} is too new to trade yet.`);
  }

  // Counter: closes the offer it answers (you must be the one it was sent to).
  if (input.parentId) {
    const { data: parent } = await db.from("card_trades").select("id, from_user, to_user, status").eq("id", input.parentId).maybeSingle();
    if (!parent || parent.status !== "pending" || parent.to_user !== userId || parent.from_user !== input.toUser) throw new Error("That offer can't be countered anymore.");
  }

  const valueOf = (ids: string[]) => Math.round(sideValue(ids.map((id) => cards.get(id)!).filter(Boolean)));
  const { data: trade, error } = await db.from("card_trades").insert({
    from_user: userId,
    to_user: input.toUser,
    note: input.note.trim().slice(0, 280),
    parent_id: input.parentId ?? null,
    listing_id: input.listingId ?? null,
    value_from: valueOf(give),
    value_to: valueOf(get),
    expires_at: new Date(Date.now() + s.expireHours * 3_600_000).toISOString(),
  }).select("id").single();
  if (error) throw friendly(error, "Couldn't send that offer.");
  const items = [
    ...give.map((id) => ({ trade_id: trade.id, card_id: id, side: "from", print_id: cards.get(id)!.printId, serial: cards.get(id)!.serial })),
    ...get.map((id) => ({ trade_id: trade.id, card_id: id, side: "to", print_id: cards.get(id)!.printId, serial: cards.get(id)!.serial })),
  ];
  const { error: itemErr } = await db.from("card_trade_items").insert(items);
  if (itemErr) {
    await db.from("card_trades").delete().eq("id", trade.id);
    throw friendly(itemErr, "Couldn't send that offer.");
  }
  if (input.parentId) await db.from("card_trades").update({ status: "countered", responded_at: new Date().toISOString() }).eq("id", input.parentId).eq("status", "pending");

  const me = partner.get(userId) ?? nobody(userId);
  const giveCards = give.map((id) => cards.get(id)!);
  const getCards = get.map((id) => cards.get(id)!);
  await notifySafe(
    [input.toUser],
    input.parentId ? "Counter offer" : "New card trade offer",
    `${handle(me)} offers ${cardsLabel(giveCards)} for ${getCards.length ? `your ${cardsLabel(getCards)}` : "nothing back"}.`,
  );
  return { id: trade.id as string };
}

export async function respondTrade(db: any, userId: string, tradeId: string, action: "accept" | "decline" | "cancel") {
  await requireTrading(db);
  const { data: t } = await db.from("card_trades").select(TRADE_COLS).eq("id", tradeId).maybeSingle();
  if (!t) throw new Error("That trade doesn't exist anymore.");
  const who = await people(db, [t.from_user, t.to_user]);
  const from = who.get(t.from_user) ?? nobody(t.from_user);
  const to = who.get(t.to_user) ?? nobody(t.to_user);
  if (action === "accept") {
    const s = await tradeSettings(db);
    if (!s.enabled) throw new Error("Trading is paused right now.");
    const { error } = await db.rpc("card_trade_accept", { _trade: tradeId, _uid: userId });
    if (error) throw friendly(error, "Couldn't complete the trade.");
    await notifySafe([t.from_user], "Trade accepted", `${handle(to)} accepted your card trade. The cards are in your binder.`);
    return { status: "accepted" as const };
  }
  const ownerCol = action === "decline" ? "to_user" : "from_user";
  const status = action === "decline" ? "declined" : "cancelled";
  const { data, error } = await db.from("card_trades").update({ status, responded_at: new Date().toISOString() }).eq("id", tradeId).eq(ownerCol, userId).eq("status", "pending").select("id");
  if (error) throw friendly(error, "Couldn't update the trade.");
  if (!(data ?? []).length) throw new Error("This trade was already answered.");
  if (action === "decline") await notifySafe([t.from_user], "Trade declined", `${handle(to)} declined your card trade.`);
  else await notifySafe([t.to_user], "Offer withdrawn", `${handle(from)} withdrew their card trade offer.`);
  return { status };
}

/* ----------------------------------------------------- spares and locks */

export async function recycleCards(db: any, userId: string, cardIds: string[]) {
  await requireTrading(db);
  const { data, error } = await db.rpc("card_recycle", { _uid: userId, _cards: [...new Set(cardIds)], _dupe: DUPE_POINTS });
  if (error) throw friendly(error, "Couldn't recycle that.");
  return data as { recycled: number; set_points_earned: number; set_points: number };
}

/** Every spare except ones on your trade block. */
export async function recycleAllSpares(db: any, userId: string) {
  await requireTrading(db);
  const cards = await loadSetCards(db, userId);
  const ids: string[] = [];
  for (const copies of copiesByPrint(cards).values()) for (const c of spareCopies(copies)) if (!c.onBlock && c.source !== "claim") ids.push(c.id);
  if (!ids.length) return { recycled: 0, set_points_earned: 0, set_points: null as number | null };
  return recycleCards(db, userId, ids);
}

export async function lockMoment(db: any, userId: string, cardId: string) {
  await requireTrading(db);
  const { data, error } = await db.rpc("card_moment_lock", { _uid: userId, _card: cardId });
  if (error) throw friendly(error, "Couldn't lock that Moment.");
  return data as { card_id: string; player_card_id: string };
}

export async function setOnBlock(db: any, userId: string, cardIds: string[], on: boolean) {
  await requireTrading(db);
  const { data, error } = await db.from("user_set_cards").update({ on_block: on }).in("id", [...new Set(cardIds)]).eq("user_id", userId).is("locked_at", null).select("id");
  if (error) throw friendly(error, "Couldn't update your trade block.");
  return { updated: (data ?? []).length };
}

/* ---------------------------------------------------------------- wishlist */

export async function addWish(db: any, userId: string, w: { sport: CardSport; athleteId: string; name: string; printId: string | null }) {
  await requireTrading(db);
  const { count } = await db.from("card_wishlist").select("id", { count: "exact", head: true }).eq("user_id", userId);
  if (Number(count ?? 0) >= 100) throw new Error("Your wishlist is full (100). Remove a few first.");
  const { error } = await db.from("card_wishlist").insert({ user_id: userId, sport: w.sport, athlete_id: w.athleteId, athlete_name: w.name.slice(0, 80), print_id: w.printId });
  if (error && !/duplicate key/i.test(String(error.message))) throw friendly(error, "Couldn't add that.");
  return { ok: true };
}

export async function removeWish(db: any, userId: string, id: string) {
  await db.from("card_wishlist").delete().eq("id", id).eq("user_id", userId);
  return { ok: true };
}

/* ------------------------------------------------------------------ board */

export async function createListing(db: any, userId: string, input: { cardIds: string[]; note: string; wants: Array<{ sport: CardSport; athleteId: string; name: string }> }) {
  await requireTrading(db);
  const s = await tradeSettings(db);
  if (!s.enabled) throw new Error("Trading is paused right now.");
  const ids = [...new Set(input.cardIds)];
  if (!ids.length) throw new Error("Pick at least one card to list.");
  if (ids.length > cardsPerSide(s)) throw new Error(`Up to ${cardsPerSide(s)} cards in one listing.`);
  const cards = await copiesById(db, ids);
  for (const id of ids) {
    const c = cards.get(id);
    if (!c || c.ownerId !== userId) throw new Error("One of those cards isn't in your binder.");
    if (c.locked) throw new Error(`${c.name}'s Moment is locked and can't be listed.`);
  }
  const { count } = await db.from("card_trade_listings").select("id", { count: "exact", head: true }).eq("user_id", userId).eq("status", "open");
  if (Number(count ?? 0) >= 10) throw new Error("You can have 10 open listings. Close one first.");
  const { data, error } = await db.from("card_trade_listings").insert({
    user_id: userId, note: input.note.trim().slice(0, 280), card_ids: ids, wants: input.wants.slice(0, 10),
    expires_at: new Date(Date.now() + 14 * DAY_MS).toISOString(),
  }).select("id").single();
  if (error) throw friendly(error, "Couldn't post that listing.");
  // Listed cards go on your block too, so they show up in matches.
  await db.from("user_set_cards").update({ on_block: true }).in("id", ids).eq("user_id", userId);
  return { id: data.id as string };
}

export async function closeListing(db: any, userId: string, id: string) {
  await db.from("card_trade_listings").update({ status: "closed" }).eq("id", id).eq("user_id", userId);
  return { ok: true };
}

async function openListings(db: any, viewer: string, limit = 40): Promise<Listing[]> {
  const now = new Date().toISOString();
  await db.from("card_trade_listings").update({ status: "closed" }).eq("status", "open").lt("expires_at", now);
  const { data } = await db.from("card_trade_listings").select("id, user_id, note, card_ids, wants, created_at, expires_at").eq("status", "open").order("created_at", { ascending: false }).limit(limit);
  const rows = (data ?? []) as any[];
  if (!rows.length) return [];
  const cardIds = rows.flatMap((r) => (r.card_ids ?? []) as string[]);
  const [cards, who] = await Promise.all([copiesById(db, cardIds), people(db, rows.map((r) => r.user_id))]);
  return rows.map((r) => ({
    id: r.id,
    owner: who.get(r.user_id) ?? nobody(r.user_id),
    note: String(r.note ?? ""),
    // Only cards the lister still has and can trade.
    cards: ((r.card_ids ?? []) as string[]).map((id) => cards.get(id)).filter((c): c is TradeCard => Boolean(c && c.ownerId === r.user_id && !c.locked)),
    wants: Array.isArray(r.wants) ? (r.wants as any[]).filter((w) => w && w.athleteId).map((w) => ({ sport: w.sport, athleteId: String(w.athleteId), name: String(w.name ?? "") })) : [],
    createdAt: r.created_at,
    expiresAt: r.expires_at ?? null,
    mine: r.user_id === viewer,
  })).filter((l) => l.cards.length > 0);
}

/* ------------------------------------------------------------ trade center */

export async function tradeCenter(db: any, userId: string) {
  const ready = await tradingReady(db);
  const settings = await tradeSettings(db);
  if (!ready) {
    return { ready: false as const, settings, trades: { received: [], sent: [], history: [], done: 0 }, myBlock: [], block: [], blockOwners: [], wishlist: [], matches: { forYou: [], forThem: [] }, listings: [], recent: [], partners: [], spares: 0, spareValue: 0 };
  }
  const [trades, mine, blockRows, wishRows, listings, ranks] = await Promise.all([
    myTrades(db, userId),
    loadSetCards(db, userId),
    db.from("user_set_cards").select(OWNED_COLS).eq("on_block", true).neq("user_id", userId).is("locked_at", null).order("acquired_at", { ascending: false }).limit(300),
    db.from("card_wishlist").select("id, sport, athlete_id, athlete_name, print_id").eq("user_id", userId).order("created_at", { ascending: false }).limit(100),
    openListings(db, userId),
    binderRankings(db).catch(() => []),
  ]);

  // Community trade block (public binders only).
  const rawBlock = (blockRows.data ?? []) as any[];
  const priv = await privateBinders(db, rawBlock.map((r) => r.user_id));
  const blockMap = await withPrints(db, rawBlock.filter((r) => !priv.has(r.user_id)));
  const block = [...blockMap.values()];
  const myBlock = mine.filter((c) => c.onBlock && !c.locked);

  // Wishlist + who has each.
  const wishes = (wishRows.data ?? []) as any[];
  const wishPrints = wishes.filter((w) => w.print_id).map((w) => w.print_id);
  const [printRows, sets] = await Promise.all([printsByIds(db, wishPrints), loadSets(db, true)]);
  const pm = new Map(printRows.map((p) => [p.id, p]));
  const sm = new Map(sets.map((s) => [s.id, s]));
  const ownersByWish = new Map<string, { owners: Set<string>; onBlock: number }>();
  for (const sport of ["nfl", "nba"]) {
    const ath = [...new Set(wishes.filter((w) => w.sport === sport).map((w) => w.athlete_id))];
    for (const part of chunks(ath, 100)) {
      const { data: ps } = await pagedQuery(db.from("set_prints").select("id, athlete_id").eq("sport", sport).in("athlete_id", part), 5000);
      const printAth = new Map(((ps ?? []) as any[]).map((p) => [p.id, p.athlete_id]));
      for (const ids of chunks([...printAth.keys()], 200)) {
        const { data: owned } = await pagedQuery(db.from("user_set_cards").select("user_id, print_id, on_block").in("print_id", ids).neq("user_id", userId), 10000);
        for (const o of (owned ?? []) as any[]) {
          for (const w of wishes) {
            if (w.sport !== sport) continue;
            if (w.print_id ? w.print_id !== o.print_id : w.athlete_id !== printAth.get(o.print_id)) continue;
            const e = ownersByWish.get(w.id) ?? { owners: new Set<string>(), onBlock: 0 };
            e.owners.add(o.user_id);
            if (o.on_block) e.onBlock += 1;
            ownersByWish.set(w.id, e);
          }
        }
      }
    }
  }
  const wishlist: WishItem[] = wishes.map((w) => ({
    id: w.id,
    sport: w.sport,
    athleteId: String(w.athlete_id),
    name: String(w.athlete_name ?? ""),
    printId: w.print_id ?? null,
    card: w.print_id && pm.get(w.print_id) ? toSetCard(pm.get(w.print_id), null, sm) : null,
    owners: ownersByWish.get(w.id)?.owners.size ?? 0,
    onBlock: ownersByWish.get(w.id)?.onBlock ?? 0,
  }));

  // Matches: their block × your wishlist, and your block × their wishlists.
  const myWants: Want[] = wishes.map((w) => ({ sport: w.sport, athleteId: String(w.athlete_id), printId: w.print_id ?? null }));
  const myAthletes = [...new Set(myBlock.map((c) => `${c.sport}:${c.athleteId}`))];
  const othersWants: Array<Want & { userId: string }> = [];
  for (const sport of ["nfl", "nba"]) {
    const ath = myAthletes.filter((k) => k.startsWith(`${sport}:`)).map((k) => k.slice(sport.length + 1));
    for (const part of chunks(ath, 100)) {
      const { data } = await pagedQuery(db.from("card_wishlist").select("user_id, sport, athlete_id, print_id").eq("sport", sport).in("athlete_id", part).neq("user_id", userId), 2000);
      for (const w of (data ?? []) as any[]) othersWants.push({ userId: w.user_id, sport: w.sport, athleteId: String(w.athlete_id), printId: w.print_id ?? null });
    }
  }
  const m = findMatches(
    userId,
    myWants,
    block.map((c) => ({ id: c.id, printId: c.printId, sport: c.sport, athleteId: c.athleteId, ownerId: c.ownerId })),
    myBlock.map((c) => ({ id: c.id, printId: c.printId, sport: c.sport, athleteId: c.athleteId, ownerId: userId })),
    othersWants,
  );
  const blockById = new Map(block.map((c) => [c.id, c]));
  const myById = new Map(myBlock.map((c) => [c.id, c]));

  // Recent trades across the app (both binders public).
  const { data: recentRows } = await db.from("card_trades").select(TRADE_COLS).eq("status", "accepted").order("responded_at", { ascending: false }).limit(16);
  const recentRaw = (recentRows ?? []) as any[];
  const recentPriv = await privateBinders(db, recentRaw.flatMap((r) => [r.from_user, r.to_user]));
  const recent = (await buildTrades(db, recentRaw.filter((r) => !recentPriv.has(r.from_user) && !recentPriv.has(r.to_user)).slice(0, 10), userId));

  const ownerIds = [...new Set([...block.map((c) => c.ownerId), ...m.forThem.map((x) => x.userId)])];
  const who = await people(db, ownerIds);

  // Spares you could recycle or trade.
  let spares = 0;
  let spareValue = 0;
  for (const copies of copiesByPrint(mine).values()) {
    const sp = spareCopies(copies);
    spares += sp.length;
    spareValue += sp.reduce((a, c) => a + (DUPE_POINTS[c.finish as Finish] ?? 0), 0);
  }

  const partners = (ranks as any[]).filter((r) => r.userId !== userId && !r.private).slice(0, 10).map((r) => ({
    userId: r.userId, username: r.username, name: r.displayName || r.username || "Collector", value: r.value, cards: r.cards, rank: r.rank,
  }));

  return {
    ready: true as const,
    settings,
    trades,
    myBlock,
    block: block.slice(0, 120),
    blockOwners: [...who.values()],
    wishlist,
    matches: {
      forYou: m.forYou.map((x) => ({ card: blockById.get(x.card.id)!, exact: x.exact })).filter((x) => x.card),
      forThem: m.forThem.map((x) => ({ card: myById.get(x.card.id)!, user: who.get(x.userId) ?? nobody(x.userId), exact: x.exact })).filter((x) => x.card),
    },
    listings,
    recent,
    partners,
    spares,
    spareValue,
  };
}

/** People whose wishlist has these cards (an exact card, or any card of the player). Up to 2 per card. */
export async function wantersFor(db: any, userId: string, cards: Array<{ printId: string; sport: string; athleteId: string }>) {
  const out: Record<string, Person[]> = {};
  if (!cards.length || !(await tradingReady(db))) return out;
  const rows: any[] = [];
  for (const sport of [...new Set(cards.map((c) => c.sport))]) {
    const ath = [...new Set(cards.filter((c) => c.sport === sport).map((c) => c.athleteId))];
    const { data } = await db.from("card_wishlist").select("user_id, sport, athlete_id, print_id").eq("sport", sport).in("athlete_id", ath).neq("user_id", userId).limit(200);
    rows.push(...((data ?? []) as any[]));
  }
  if (!rows.length) return out;
  const who = await people(db, rows.map((r) => r.user_id));
  for (const c of cards) {
    const hits = rows.filter((r) => wantMatches({ sport: r.sport, athleteId: String(r.athlete_id), printId: r.print_id ?? null }, c));
    const ids = [...new Set(hits.sort((a, b) => Number(Boolean(b.print_id)) - Number(Boolean(a.print_id))).map((r) => r.user_id as string))].slice(0, 2);
    if (ids.length) out[c.printId] = ids.map((id) => who.get(id) ?? nobody(id));
  }
  return out;
}

/** Pending offers waiting for you (for the tab badge). */
export async function tradeBadge(db: any, userId: string) {
  if (!(await tradingReady(db))) return { incoming: 0 };
  const { count } = await db.from("card_trades").select("id", { count: "exact", head: true }).eq("to_user", userId).eq("status", "pending").gt("expires_at", new Date().toISOString());
  return { incoming: Number(count ?? 0) };
}

/* ---------------------------------------------------------- trade builder */

export async function builderData(db: any, userId: string, partnerId: string) {
  await requireTrading(db);
  const [settings, who, priv] = await Promise.all([tradeSettings(db), people(db, [partnerId]), privateBinders(db, [partnerId])]);
  const partner = who.get(partnerId);
  if (!partner) throw new Error("That collector doesn't exist.");
  const [mine, theirsAll, { data: theirWants }, { data: myWants }] = await Promise.all([
    loadSetCards(db, userId),
    loadSetCards(db, partnerId),
    db.from("card_wishlist").select("sport, athlete_id, print_id").eq("user_id", partnerId).limit(100),
    db.from("card_wishlist").select("sport, athlete_id, print_id").eq("user_id", userId).limit(100),
  ]);
  // A private binder only shows what they put on their trade block.
  const isPrivate = priv.has(partnerId);
  const theirs = isPrivate ? theirsAll.filter((c) => c.onBlock) : theirsAll;
  const w = (rows: any[]) => ((rows ?? []) as any[]).map((r) => ({ sport: r.sport, athleteId: String(r.athlete_id), printId: r.print_id ?? null }));
  return {
    settings,
    partner,
    partnerPrivate: isPrivate,
    mine: mine.filter((c) => !c.locked),
    theirs: theirs.filter((c) => !c.locked),
    theirWants: w(theirWants as any[]),
    myWants: w(myWants as any[]),
  };
}

export async function searchPartners(db: any, userId: string, q: string) {
  const clean = q.replace(/[%_,()]/g, "").trim();
  if (!clean) return [];
  const { data } = await db.from("profiles").select("user_id, username, display_name").or(`username.ilike.%${clean}%,display_name.ilike.%${clean}%`).neq("user_id", userId).limit(12);
  return ((data ?? []) as any[]).map((r) => ({ userId: String(r.user_id), username: String(r.username ?? ""), name: String(r.display_name || r.username || "Collector") }));
}

/* ------------------------------------------------------------------ admin */

export async function adminTradeLog(db: any, limit = 60) {
  await expireOld(db);
  const { data } = await db.from("card_trades").select(TRADE_COLS).order("created_at", { ascending: false }).limit(limit);
  return buildTrades(db, (data ?? []) as any[], null);
}

export async function reverseTrade(db: any, adminId: string, tradeId: string) {
  await requireTrading(db);
  const { data: t } = await db.from("card_trades").select("from_user, to_user").eq("id", tradeId).maybeSingle();
  const { error } = await db.rpc("card_trade_reverse", { _trade: tradeId, _admin: adminId });
  if (error) throw friendly(error, "Couldn't reverse that trade.");
  if (t) await notifySafe([t.from_user, t.to_user], "Card trade reversed", "The site admin reversed one of your card trades. The cards went back to where they were.");
  return { ok: true };
}
