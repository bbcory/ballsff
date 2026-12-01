/**
 * Player Cards and Moments: the client → server bridge.
 * Buying and claiming go through SECURITY DEFINER functions (card_buy,
 * moment_claim) so prices, mint numbers and copy numbers are decided in one
 * locked transaction. BB Points have no cash value; nothing here is random.
 */
import { pagedQuery } from "@/lib/paged-read";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  CARD_PRICE,
  CARD_SPORTS,
  MOMENT_MIN_ACCOUNT_DAYS,
  cardSeason,
  isCardSport,
  tierFor,
  type CardSport,
  type CardTier,
  type MomentRarity,
} from "./cards";
import { multiplierSlots, type CollectionXp } from "./packs";
import type { MultiplierView } from "./packs.server";

/* eslint-disable @typescript-eslint/no-explicit-any */

async function admin(): Promise<any> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

const sportSchema = z.enum(CARD_SPORTS);
const athleteSchema = z.string().regex(/^[0-9A-Za-z_-]{1,40}$/);

export interface OwnedMoment {
  id: string;
  sport: CardSport;
  /** Feed game ID, for the box score link. */
  gameId: string;
  athleteId: string;
  athleteName: string;
  team: string;
  opponent: string;
  position: string;
  gameDate: string;
  season: string;
  rarity: MomentRarity;
  bbScore: number;
  headline: string;
  milestone: string;
  finalScore: string;
  statLine: Record<string, number>;
  copyNo: number;
  copies: number;
  claimed: number;
}

export interface LockerCard {
  id: string;
  sport: CardSport;
  athleteId: string;
  name: string;
  team: string;
  position: string;
  jersey: string;
  /** Team's primary color, for the card's stage ("" when unknown). */
  teamColor: string;
  mint: number;
  minted: number;
  /** Total XP including the flat Moment bonus. */
  xp: number;
  gameXp: number;
  tier: CardTier;
  games: number;
  bestScore: number;
  bestGameId: string;
  bestGameDate: string | null;
  displaySeason: string;
  /** Live XP (games + Multipliers) plus collection XP from Set Cards. */
  liveXp: number;
  collection: CollectionXp;
  /** Multiplier Cards placed on this card, waiting for his next game. */
  multipliers: MultiplierView[];
  slots: number;
  acquiredAt: string;
  free: boolean;
  moments: OwnedMoment[];
  /** BB Points this card has earned, all-time (Card Pay, 0250). */
  pointsEarned: number;
  /** Its most recent game's pay, when it's been paid in the last week. */
  lastPay: { amount: number; at: string } | null;
}

/** Card Pay for a person's whole Locker: what it earned last night (Eastern) and today, and the top card. */
export interface LockerPay {
  today: number;
  yesterday: number;
  /** The card that earned the most yesterday (else today). */
  top: { cardId: string; amount: number } | null;
  /** Daily cap and tier table currently in force. */
  cap: number;
  on: boolean;
}

export interface DropRow {
  id: string;
  sport: CardSport;
  gameId: string;
  athleteId: string;
  athleteName: string;
  team: string;
  opponent: string;
  position: string;
  gameDate: string;
  season: string;
  rarity: MomentRarity;
  bbScore: number;
  headline: string;
  milestone: string;
  finalScore: string;
  statLine: Record<string, number>;
  price: number;
  copies: number;
  claimed: number;
  packCopies: number;
  packPulled: number;
  opensAt: string;
  ownersUntil: string;
  closesAt: string;
}

function toDrop(m: any): DropRow {
  return {
    id: m.id,
    sport: m.sport,
    gameId: m.external_game_id,
    athleteId: m.athlete_id,
    athleteName: m.athlete_name,
    team: m.team_code,
    opponent: m.opponent_code,
    position: m.position,
    gameDate: String(m.game_date),
    season: m.season,
    rarity: m.rarity,
    bbScore: Number(m.bb_score),
    headline: m.headline,
    milestone: m.milestone,
    finalScore: m.final_score,
    statLine: (m.stat_line ?? {}) as Record<string, number>,
    price: Number(m.price),
    copies: Number(m.copies),
    claimed: Number(m.claimed),
    packCopies: Number(m.pack_copies ?? 5),
    packPulled: Number(m.pack_pulled ?? 0),
    opensAt: m.opens_at,
    ownersUntil: m.owners_until,
    closesAt: m.closes_at,
  };
}

const DROP_COLUMNS =
  "id, sport, external_game_id, athlete_id, athlete_name, team_code, opponent_code, position, game_date, season, rarity, bb_score, headline, milestone, final_score, stat_line, price, copies, claimed, pack_copies, pack_pulled, opens_at, owners_until, closes_at";

const FRIENDLY: Record<string, string> = {
  NOT_ENOUGH_POINTS: "Not enough BB Points yet.",
  ALREADY_OWNED: "You already own this card.",
  SOLD_OUT: "All copies are claimed.",
  CLOSED: "This drop has closed.",
  NOT_OPEN: "This drop isn't open yet.",
  ALREADY_CLAIMED: "You already claimed a copy.",
  OWNERS_ONLY: "Card owners get the first hour. It opens to everyone soon.",
  ACCOUNT_TOO_NEW: `Accounts need to be ${MOMENT_MIN_ACCOUNT_DAYS} days old to claim Moments.`,
  NO_MOMENT: "That Moment doesn't exist.",
  NO_ACTIVE_SET: "No set is live right now. The next one is on the way.",
  NO_GAMES: "No games this season yet. Packs open after the first games are final.",
  NO_FREE_PACK: "You've opened today's free pack. A new one is ready tomorrow.",
  PACK_LIMIT: "You've hit today's limit for this pack type. More tomorrow.",
  TOTAL_PACK_LIMIT: "You've hit today's total pack limit. More tomorrow.",
  BAD_PACK_TYPE: "Free and Vault packs are Regular packs only.",
  BAD_PACK_TARGET: "Pick a team or player first.",
  PACK_TYPE_OFF: "That pack type is turned off right now.",
  GIFTS_NOT_READY: "Gift packs are still being set up. Ask Lovable to apply pending database migrations.",
  NO_GIFT_PACK: "That gift pack isn't yours or doesn't exist anymore.",
  GIFT_PACK_USED: "That gift pack was already opened.",
  PICK_GIFT_SPORT: "Pick NBA, NFL Offense or NFL Defense first.",
  GIFT_NEEDS_TARGET: "Pick the team or player for this pack.",
  PACK_TYPES_NOT_READY: "Team and Player packs are still being set up on the server. Try again in a few minutes.",
  NOT_ENOUGH_GAMES: "Not enough card-worthy games this season for that pack yet.",
  NEED_PLAYER_CARD_FOR_PACK: "Get his Player Card first to open his Player pack.",
  NOT_ENOUGH_SET_POINTS: "Not enough Set Points yet. Recycle spares to add Set Points.",
  NOT_IN_SET: "That game isn't from this season.",
  NO_MULTIPLIER: "That Multiplier Card doesn't exist.",
  MULTIPLIER_USED: "That Multiplier Card is already used.",
  NO_CARD: "You need his Player Card first.",
  WRONG_SPORT: "Multipliers only work on Player Cards from the same sport.",
  NO_SLOT: "Every Multiplier slot on this card is full. Higher tiers add slots.",
};

/**
 * Like friendly(), but the site admin also sees the database's own words, so a
 * setup problem can be read straight off the screen.
 */
export async function explained(context: { supabase: any; userId: string }, error: { message?: string; code?: string } | null | undefined, fallback: string): Promise<Error> {
  const out = friendly(error, fallback);
  try {
    const { data: isAdmin } = await (context.supabase as any).rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (isAdmin && error?.message && !Object.keys(FRIENDLY).some((k) => String(error.message).includes(k))) {
      return new Error(`${out.message} [admin: ${String(error.message).slice(0, 160)}]`);
    }
  } catch { /* keep the plain message */ }
  return out;
}

export function friendly(error: { message?: string; code?: string } | null | undefined, fallback: string): Error {
  const msg = String(error?.message ?? "");
  const code = Object.keys(FRIENDLY).find((k) => msg.includes(k));
  if (code) return new Error(FRIENDLY[code]!);
  // Unexpected failure: keep the real reason in the server log and show a short
  // reference so the cause can be found from a screenshot.
  console.error("[cards]", error?.code ?? "", msg);
  if (/schema cache|does not exist|Could not find the function|violates check constraint/i.test(msg)) {
    return new Error("Cards are still being set up on the server. Try again in a few minutes.");
  }
  return new Error(error?.code ? `${fallback} (ref ${String(error.code).slice(0, 12)})` : fallback);
}

/** Every card and Moment one person owns, newest first. */
async function loadLocker(db: any, userId: string): Promise<{ cards: LockerCard[]; moments: OwnedMoment[]; pay: LockerPay }> {
  const payP = loadCardPay(db, userId);
  const [{ data: cardRows }, { data: owned }] = await Promise.all([
    // "*": points_earned (0250) may not exist yet on an older database.
    db.from("user_cards").select("*")
      .eq("user_id", userId).order("acquired_at", { ascending: false }).limit(500),
    db.from("user_moments").select("moment_id, copy_no, claimed_at").eq("user_id", userId).order("claimed_at", { ascending: false }).limit(500),
  ]);
  const momentIds = ((owned ?? []) as any[]).map((o) => o.moment_id);
  const { data: momentRows } = momentIds.length
    ? await db.from("card_moments").select(DROP_COLUMNS).in("id", momentIds)
    : { data: [] };
  const momentById = new Map(((momentRows ?? []) as any[]).map((m) => [m.id, toDrop(m)]));
  const moments: OwnedMoment[] = ((owned ?? []) as any[]).flatMap((o) => {
    const m = momentById.get(o.moment_id);
    if (!m) return [];
    const owned: OwnedMoment = {
      id: m.id, sport: m.sport, gameId: m.gameId, athleteId: m.athleteId, athleteName: m.athleteName, team: m.team, opponent: m.opponent,
      position: m.position, gameDate: m.gameDate, season: m.season, rarity: m.rarity, bbScore: m.bbScore, headline: m.headline,
      milestone: m.milestone, finalScore: m.finalScore, statLine: m.statLine, copyNo: Number(o.copy_no), copies: m.copies, claimed: m.claimed,
    };
    return [owned];
  });

  const rows = (cardRows ?? []) as any[];
  const players = new Map<string, any>();
  for (const sport of CARD_SPORTS) {
    const ids = rows.filter((r) => r.sport === sport).map((r) => r.athlete_id);
    if (!ids.length) continue;
    const { data } = await db.from("card_players").select("sport, athlete_id, name, team_code, position, jersey, minted").eq("sport", sport).in("athlete_id", ids);
    for (const p of data ?? []) players.set(`${p.sport}:${p.athlete_id}`, p);
  }
  const packs = await import("./packs.server");
  // Player Cards bought before a number was known: fill it in once.
  for (const sport of CARD_SPORTS) {
    const blank = rows.filter((r) => r.sport === sport && !players.get(`${sport}:${r.athlete_id}`)?.jersey).map((r) => r.athlete_id);
    if (!blank.length) continue;
    const nums = await packs.jerseysFor(db, sport, blank).catch(() => new Map<string, string>());
    for (const id of blank) {
      const j = nums.get(id);
      const p = players.get(`${sport}:${id}`);
      if (!j || !p) continue;
      p.jersey = j;
      await db.from("card_players").update({ jersey: j }).eq("sport", sport).eq("athlete_id", id);
    }
  }
  // Player Cards bought with a box-score short name: use the full name, once.
  for (const sport of CARD_SPORTS) {
    const short = rows.filter((r) => r.sport === sport && packs.isShortNameRow(players.get(`${sport}:${r.athlete_id}`)?.name)).map((r) => r.athlete_id);
    if (!short.length) continue;
    const names = await packs.fullNamesFor(db, sport, short).catch(() => new Map<string, string>());
    for (const id of short) {
      const p = players.get(`${sport}:${id}`);
      const n = p ? packs.bestNameRow(String(p.name ?? ""), names.get(id)) : "";
      if (!p || !n || n === p.name) continue;
      p.name = n;
      await db.from("card_players").update({ name: n.slice(0, 80) }).eq("sport", sport).eq("athlete_id", id);
    }
  }
  const [colors, setCards, mults] = await Promise.all([
    teamColors(db, rows.map((r) => ({ sport: r.sport, team: players.get(`${r.sport}:${r.athlete_id}`)?.team_code ?? "" }))),
    packs.loadSetCards(db, userId).catch(() => []),
    packs.loadMultipliers(db, userId).catch(() => []),
  ]);
  const collections = packs.collectionByAthlete(setCards);
  const empty: CollectionXp = { xp: 0, base: 0, multiplier: 1, cards: 0, sets: 0 };
  const pay = await payP.catch(() => ({ last: new Map<string, { amount: number; at: string }>(), summary: { today: 0, yesterday: 0, top: null, cap: 1000, on: true } as LockerPay }));
  const cards: LockerCard[] = rows.filter((r) => isCardSport(r.sport)).map((r) => {
    const p = players.get(`${r.sport}:${r.athlete_id}`) ?? {};
    const mine = moments.filter((m) => m.sport === r.sport && m.athleteId === r.athlete_id);
    const base = Number(r.xp);
    const collection = collections.get(`${r.sport}:${r.athlete_id}`) ?? empty;
    const xp = Math.round((base + collection.xp) * 10) / 10;
    const tier = tierFor(xp);
    return {
      id: r.id,
      sport: r.sport,
      athleteId: r.athlete_id,
      name: p.name ?? "",
      team: p.team_code ?? "",
      position: p.position ?? "",
      jersey: p.jersey ?? "",
      teamColor: colors.get(`${r.sport}:${p.team_code ?? ""}`) ?? "",
      mint: Number(r.mint),
      minted: Number(p.minted ?? r.mint),
      xp,
      gameXp: base,
      liveXp: base,
      collection,
      multipliers: mults.filter((m) => m.status === "applied" && m.cardId === r.id),
      slots: multiplierSlots(tier),
      tier,
      games: Number(r.games),
      bestScore: Number(r.best_score),
      bestGameId: String(r.best_game_id ?? ""),
      bestGameDate: r.best_game_date ? String(r.best_game_date) : null,
      displaySeason: String(r.display_season || ""),
      acquiredAt: r.acquired_at,
      free: Boolean(r.free),
      moments: mine,
      pointsEarned: Number(r.points_earned ?? 0),
      lastPay: pay.last.get(r.id) ?? null,
    };
  });
  return { cards, moments, pay: pay.summary };
}

/** The last week of Card Pay from the ledger (ref_id = "<card>:<game>"). */
async function loadCardPay(db: any, userId: string): Promise<{ last: Map<string, { amount: number; at: string }>; summary: LockerPay }> {
  const { etDay, dayBefore, normalizeCardPay } = await import("./card-pay");
  const [{ data }, { data: cfg }] = await Promise.all([
    pagedQuery(db.from("predict_ledger").select("amount, ref_id, created_at").eq("user_id", userId).eq("reason", "card_pay")
      .gte("created_at", new Date(Date.now() - 8 * 86_400_000).toISOString()).order("created_at", { ascending: false }), 2000),
    db.from("site_settings").select("value").eq("key", "card_pay").maybeSingle(),
  ]);
  const settings = normalizeCardPay(cfg?.value);
  const today = etDay(new Date());
  const yday = dayBefore(today);
  const last = new Map<string, { amount: number; at: string }>();
  const byDay = { today: new Map<string, number>(), yesterday: new Map<string, number>() };
  let t = 0;
  let y = 0;
  for (const r of (data ?? []) as Array<{ amount: number; ref_id: string; created_at: string }>) {
    const card = String(r.ref_id ?? "").split(":")[0] ?? "";
    const amount = Number(r.amount ?? 0);
    if (!card || amount <= 0) continue;
    if (!last.has(card)) last.set(card, { amount, at: r.created_at });
    const d = etDay(new Date(r.created_at));
    if (d === today) { t += amount; byDay.today.set(card, (byDay.today.get(card) ?? 0) + amount); }
    else if (d === yday) { y += amount; byDay.yesterday.set(card, (byDay.yesterday.get(card) ?? 0) + amount); }
  }
  const best = (m: Map<string, number>) => [...m.entries()].sort((a, b) => b[1] - a[1])[0];
  const top = best(byDay.yesterday) ?? best(byDay.today);
  return { last, summary: { today: t, yesterday: y, top: top ? { cardId: top[0], amount: top[1] } : null, cap: settings.cap, on: settings.on } };
}

/** Latest team colors seen on the scoreboard, keyed "sport:CODE". */
async function teamColors(db: any, teams: Array<{ sport: string; team: string }>) {
  const out = new Map<string, string>();
  for (const sport of CARD_SPORTS) {
    const codes = [...new Set(teams.filter((t) => t.sport === sport && t.team).map((t) => t.team))];
    if (!codes.length) continue;
    const [{ data: home }, { data: away }] = await Promise.all([
      db.from("sport_games").select("home_code, home_color").eq("sport", sport).in("home_code", codes).neq("home_color", "").order("game_date", { ascending: false }).limit(200),
      db.from("sport_games").select("away_code, away_color").eq("sport", sport).in("away_code", codes).neq("away_color", "").order("game_date", { ascending: false }).limit(200),
    ]);
    for (const r of (home ?? []) as any[]) if (!out.has(`${sport}:${r.home_code}`)) out.set(`${sport}:${r.home_code}`, r.home_color);
    for (const r of (away ?? []) as any[]) if (!out.has(`${sport}:${r.away_code}`)) out.set(`${sport}:${r.away_code}`, r.away_color);
  }
  return out;
}

async function settingsFor(db: any, userId: string) {
  // select("*"): bonus_free_used (0250) may not exist yet on an older database.
  const [{ data }, launch] = await Promise.all([
    db.from("card_settings").select("*").eq("user_id", userId).maybeSingle(),
    import("./launches.server").then((m) => m.readLaunch(db)).catch(() => null),
  ]);
  // The Cards 3.0 launch gives everyone a second free Player Card once it has gone live (card_buy checks the same).
  const bonusOn = Boolean(launch && launch.id === "cards3" && launch.liveSince) && data?.bonus_free_used === false;
  const freeCards = (data?.free_card_used ? 0 : 1) + (bonusOn || (!data && launch?.id === "cards3" && launch.liveSince) ? 1 : 0);
  return {
    lockerPublic: data ? Boolean(data.locker_public) : true,
    showcase: ((data?.showcase ?? []) as string[]).slice(0, 3),
    introSeen: Boolean(data?.intro_seen_at),
    freeAvailable: freeCards > 0,
    /** Free Player Cards left (0–2). */
    freeCards,
  };
}

/* ---------------------------------------------------------------- reads */

/** Public card facts for a player page: price, copies minted, live Moment drops. */
export const getCardMarket = createServerFn({ method: "GET" })
  .inputValidator((d: { sport: string; athleteId: string }) => ({ sport: String(d.sport), athleteId: athleteSchema.parse(String(d.athleteId)) }))
  .handler(async ({ data }) => {
    if (!isCardSport(data.sport)) return { supported: false as const };
    const db = await admin();
    const [{ data: player }, { data: drops }] = await Promise.all([
      db.from("card_players").select("minted").eq("sport", data.sport).eq("athlete_id", data.athleteId).maybeSingle(),
      db.from("card_moments").select(DROP_COLUMNS).eq("sport", data.sport).eq("athlete_id", data.athleteId)
        .gt("closes_at", new Date().toISOString()).order("closes_at", { ascending: true }).limit(5),
    ]);
    return {
      supported: true as const,
      price: CARD_PRICE[data.sport],
      minted: Number(player?.minted ?? 0),
      drops: ((drops ?? []) as any[]).map(toDrop),
    };
  });

/** Your copy of one player's card (or null), plus whether your free first card is still unused. */
export const getMyCardFor = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { sport: string; athleteId: string }) => ({ sport: sportSchema.parse(d.sport), athleteId: athleteSchema.parse(String(d.athleteId)) }))
  .handler(async ({ data, context }) => {
    const db = await admin();
    const [{ cards }, settings, { data: wallet }] = await Promise.all([
      loadLocker(db, context.userId),
      settingsFor(db, context.userId),
      db.rpc("predict_wallet", { _uid: context.userId }),
    ]);
    return {
      card: cards.find((c) => c.sport === data.sport && c.athleteId === data.athleteId) ?? null,
      freeAvailable: settings.freeAvailable,
      freeCards: settings.freeCards,
      balance: Number((wallet as any)?.balance ?? 0),
    };
  });

export const getMyLocker = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const db = await admin();
    const [locker, settings, { data: profile }] = await Promise.all([
      loadLocker(db, context.userId),
      settingsFor(db, context.userId),
      db.from("profiles").select("display_name, username").eq("user_id", context.userId).maybeSingle(),
    ]);
    // Tier rewards: a Diamond / Eclipse card unlocks its profile ring and title (once; ignoreDuplicates).
    const { itemsForTiers } = await import("./card-pay");
    const owed = itemsForTiers(locker.cards.map((c) => c.tier));
    if (owed.length) {
      await db.from("user_inventory").upsert(owed.map((item_id) => ({ user_id: context.userId, item_id, qty: 1 })), { onConflict: "user_id,item_id", ignoreDuplicates: true })
        .then(() => undefined, () => undefined);
    }
    return { ...locker, settings, owner: { name: profile?.display_name || profile?.username || "You", username: profile?.username ?? "" } };
  });

/** Someone else's Locker, when they keep it public (the default). */
export const getPublicLocker = createServerFn({ method: "GET" })
  .inputValidator((d: { userId: string }) => ({ userId: z.string().uuid().parse(d.userId) }))
  .handler(async ({ data }) => {
    const db = await admin();
    const settings = await settingsFor(db, data.userId);
    const { data: profile } = await db.from("profiles").select("display_name, username").eq("user_id", data.userId).maybeSingle();
    if (!profile) return { found: false as const };
    if (!settings.lockerPublic) return { found: true as const, hidden: true as const, owner: { name: profile.display_name || profile.username, username: profile.username } };
    const { cards, moments } = await loadLocker(db, data.userId);
    return { found: true as const, hidden: false as const, cards, moments, showcase: settings.showcase, owner: { name: profile.display_name || profile.username, username: profile.username } };
  });

/** Top 3 showcase cards for a profile, if the Locker is public. */
export const getCardShowcase = createServerFn({ method: "GET" })
  .inputValidator((d: { userId: string }) => ({ userId: z.string().uuid().parse(d.userId) }))
  .handler(async ({ data }) => {
    const db = await admin();
    const settings = await settingsFor(db, data.userId);
    if (!settings.lockerPublic) return { cards: [] as LockerCard[], total: 0, moments: 0 };
    const { cards, moments } = await loadLocker(db, data.userId);
    const picked = settings.showcase.map((id) => cards.find((c) => c.id === id)).filter(Boolean) as LockerCard[];
    const rest = [...cards].sort((a, b) => b.xp - a.xp).filter((c) => !picked.includes(c));
    return { cards: [...picked, ...rest].slice(0, 3), total: cards.length, moments: moments.length };
  });

/** Athlete IDs you own in a sport, with tier — drives the ownership marks in Scores. */
export const getOwnedAthletes = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { sport: string }) => ({ sport: String(d.sport) }))
  .handler(async ({ data, context }) => {
    if (!isCardSport(data.sport)) return { owned: [] as Array<{ athleteId: string; tier: CardTier }> };
    const db = await admin();
    const { cards } = await loadLocker(db, context.userId);
    return { owned: cards.filter((c) => c.sport === data.sport).map((c) => ({ athleteId: c.athleteId, tier: c.tier })) };
  });

/** Open Moment drops and the latest finished ones. */
export const getDrops = createServerFn({ method: "GET" })
  .handler(async () => {
    const db = await admin();
    const nowIso = new Date().toISOString();
    const [{ data: live }, { data: past }] = await Promise.all([
      db.from("card_moments").select(DROP_COLUMNS).gt("closes_at", nowIso).order("opens_at", { ascending: false }).limit(40),
      db.from("card_moments").select(DROP_COLUMNS).lte("closes_at", nowIso).order("closes_at", { ascending: false }).limit(20),
    ]);
    return { live: ((live ?? []) as any[]).map(toDrop), past: ((past ?? []) as any[]).map(toDrop) };
  });

/** Moments you've claimed among a set of drops (to show "Yours · #2 of 5"). */
export const getMyClaims = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const db = await admin();
    const { data } = await db.from("user_moments").select("moment_id, copy_no").eq("user_id", context.userId).limit(1000);
    const { data: cards } = await db.from("user_cards").select("sport, athlete_id").eq("user_id", context.userId).limit(1000);
    return {
      claims: ((data ?? []) as any[]).map((r) => ({ momentId: String(r.moment_id), copyNo: Number(r.copy_no) })),
      owns: ((cards ?? []) as any[]).map((c) => `${c.sport}:${c.athlete_id}`),
    };
  });

/** Shop front: most-collected players, latest mints and the biggest recent games. */
export const getCardsHome = createServerFn({ method: "GET" })
  .handler(async () => {
    const db = await admin();
    const { easternDayKey } = await import("./sports-config");
    const days = [easternDayKey(new Date(), -3), easternDayKey(new Date(), -2), easternDayKey(new Date(), -1), easternDayKey()];
    // Top players: the league's best-known stars, not whoever happened to be collected.
    // NBA by ESPN fantasy ownership; NFL by overall popularity rank. Matched by athlete ID.
    const [{ data: topNba }, { data: topNfl }, { data: recent }, ...hot] = await Promise.all([
      db.from("fantasy_players").select("id, full_name, team_code, positions, jersey, intel").eq("sport", "nba").eq("active", true).not("intel->owned", "is", null).order("intel->owned", { ascending: false }).limit(12),
      db.from("nfl_players").select("espn_id, full_name, nfl_team, position, number, search_rank").eq("is_active", true).not("espn_id", "is", null).not("search_rank", "is", null).order("search_rank", { ascending: true }).limit(12),
      db.from("user_cards").select("sport, athlete_id, mint, acquired_at").order("acquired_at", { ascending: false }).limit(12),
      ...CARD_SPORTS.map((sport) =>
        db.from("player_game_scores").select("sport, athlete_id, athlete_name, team_code, position, bb_score, headline, game_date")
          .eq("sport", sport).eq("is_final", true).in("game_date", days).order("bb_score", { ascending: false }).limit(10)),
    ]);
    const recentRows = (recent ?? []) as any[];
    const names = new Map<string, any>();
    for (const sport of CARD_SPORTS) {
      const ids = recentRows.filter((r) => r.sport === sport).map((r) => r.athlete_id);
      if (!ids.length) continue;
      const { data } = await db.from("card_players").select("sport, athlete_id, name, team_code, position, minted").eq("sport", sport).in("athlete_id", ids);
      for (const p of data ?? []) names.set(`${p.sport}:${p.athlete_id}`, p);
    }
    const nbaTop = ((topNba ?? []) as any[]).map((p) => ({ sport: "nba" as CardSport, athleteId: String(p.id), name: String(p.full_name ?? ""), team: String(p.team_code ?? ""), position: String((p.positions ?? [])[0] ?? ""), jersey: String(p.jersey ?? "").replace(/[^0-9]/g, "").slice(0, 2), detail: p.intel?.owned != null ? `${Number(p.intel.owned).toFixed(0)}% owned` : "" }));
    const nflTop = ((topNfl ?? []) as any[]).map((p, i) => ({ sport: "nfl" as CardSport, athleteId: String(p.espn_id), name: String(p.full_name ?? ""), team: String(p.nfl_team ?? ""), position: String(p.position ?? ""), jersey: p.number != null ? String(p.number) : "", detail: `NFL #${i + 1}` }));
    const top: typeof nbaTop = [];
    for (let i = 0; i < 12; i += 1) { if (nbaTop[i]) top.push({ ...nbaTop[i]!, detail: nbaTop[i]!.detail || `NBA #${i + 1}` }); if (nflTop[i]) top.push(nflTop[i]!); }
    const seen = new Set<string>();
    const hotRows = hot.flatMap((h: any) => (h.data ?? []) as any[])
      .filter((r) => { const k = `${r.sport}:${r.athlete_id}`; if (seen.has(k)) return false; seen.add(k); return true; })
      .map((r) => ({ sport: r.sport as CardSport, athleteId: r.athlete_id, name: r.athlete_name, team: r.team_code, position: r.position, bbScore: Number(r.bb_score), headline: r.headline, gameDate: String(r.game_date), price: CARD_PRICE[r.sport as CardSport] }));
    // Jersey numbers so each card shows his number, and full names in place of box-score short names.
    const { jerseysFor, fullNamesFor } = await import("./packs.server");
    const { bestName } = await import("./packs");
    const jersey = new Map<string, string>();
    const full = new Map<string, string>();
    for (const sport of CARD_SPORTS) {
      const ids = hotRows.filter((r) => r.sport === sport).map((r) => r.athleteId);
      const [m, n] = await Promise.all([
        jerseysFor(db, sport, ids).catch(() => new Map<string, string>()),
        fullNamesFor(db, sport, [...ids, ...recentRows.filter((r) => r.sport === sport).map((r) => r.athlete_id)]).catch(() => new Map<string, string>()),
      ]);
      for (const [id, j] of m) jersey.set(`${sport}:${id}`, j);
      for (const [id, nm] of n) full.set(`${sport}:${id}`, nm);
    }
    return {
      top: top.map((p) => ({ ...p, price: CARD_PRICE[p.sport] })),
      recent: recentRows.map((r) => {
        const p = names.get(`${r.sport}:${r.athlete_id}`) ?? {};
        return { sport: r.sport as CardSport, athleteId: r.athlete_id, name: bestName(p.name ?? "", full.get(`${r.sport}:${r.athlete_id}`)), team: p.team_code ?? "", position: p.position ?? "", mint: Number(r.mint), at: r.acquired_at };
      }),
      hot: hotRows.map((r) => ({ ...r, name: bestName(String(r.name ?? ""), full.get(`${r.sport}:${r.athleteId}`)), jersey: jersey.get(`${r.sport}:${r.athleteId}`) ?? "" })),
      prices: CARD_PRICE,
    };
  });

/** The Cards 2.0 walkthrough shows again for everyone who saw the old one before this. */
/** Cards were reset for a fresh start (0183); everyone sees the intro again. */
export const CARDS_INTRO_SINCE = "2026-11-07T03:00:00Z";

export const getCardIntro = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const db = await admin();
    const [s, { data: row }] = await Promise.all([
      settingsFor(db, context.userId),
      db.from("card_settings").select("intro_seen_at").eq("user_id", context.userId).maybeSingle(),
    ]);
    const seenAt = row?.intro_seen_at ? Date.parse(row.intro_seen_at) : 0;
    let pack: { set: { name: string; number: number; color: string; design: string; tagline: string } | null; freeLeft: number } = { set: null, freeLeft: 0 };
    try {
      const { packState } = await import("./packs.server");
      const st = await packState(db, context.userId);
      pack = { set: st.set ? { name: st.set.name, number: st.set.number, color: st.set.color, design: st.set.design, tagline: st.set.tagline } : null, freeLeft: st.freeLeft };
    } catch { /* packs not set up yet */ }
    return { seen: seenAt >= Date.parse(CARDS_INTRO_SINCE), freeAvailable: s.freeAvailable, freeCards: s.freeCards, pack };
  });

/* --------------------------------------------------------------- writes */

export const buyPlayerCard = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { sport: string; athleteId: string }) => ({ sport: sportSchema.parse(d.sport), athleteId: athleteSchema.parse(String(d.athleteId)) }))
  .handler(async ({ data, context }) => {
    const { getPlayerPage } = await import("./sports-players.server");
    const page = await getPlayerPage(data.sport, data.athleteId).catch(() => null);
    const p = page?.profile;
    if (!p || !p.name) throw new Error("We couldn't load this player right now. Try again in a moment.");
    const db = await admin();
    let jersey = (p.jersey ?? "").replace(/[^0-9]/g, "");
    if (!jersey) {
      const { jerseysFor } = await import("./packs.server");
      jersey = (await jerseysFor(db, data.sport, [data.athleteId]).catch(() => new Map<string, string>())).get(data.athleteId) ?? "";
    }
    const { data: res, error } = await db.rpc("card_buy", {
      _uid: context.userId,
      _sport: data.sport,
      _athlete: data.athleteId,
      _name: p.name.slice(0, 80),
      _team: (p.team?.code ?? "").slice(0, 8),
      _position: (p.position ?? "").slice(0, 12),
      _jersey: jersey.slice(0, 4),
      _price: CARD_PRICE[data.sport],
      _season: cardSeason(data.sport, new Date()),
    });
    if (error) throw await explained(context, error, "Couldn't buy this card. Try again.");
    return res as { card_id: string; mint: number; free: boolean; balance: number };
  });

export const claimMoment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { momentId: string }) => ({ momentId: z.string().uuid().parse(d.momentId) }))
  .handler(async ({ data, context }) => {
    const db = await admin();
    const { data: res, error } = await db.rpc("moment_claim", { _uid: context.userId, _moment: data.momentId, _min_account_days: MOMENT_MIN_ACCOUNT_DAYS });
    if (error) throw await explained(context, error, "Couldn't claim this Moment. Try again.");
    const out = res as { copy_no: number; copies: number; balance: number };
    const { addClaimedMomentCard } = await import("./packs.server");
    await addClaimedMomentCard(context.userId, data.momentId, out.copy_no).catch((e) => console.error("[cards] claim set card", e));
    return out;
  });

export const setLockerSettings = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { lockerPublic?: boolean; showcase?: string[] }) =>
    z.object({ lockerPublic: z.boolean().optional(), showcase: z.array(z.string().uuid()).max(3).optional() }).parse(d))
  .handler(async ({ data, context }) => {
    const db = await admin();
    let showcase = data.showcase;
    if (showcase) {
      const { data: mine } = await db.from("user_cards").select("id").eq("user_id", context.userId).in("id", showcase.length ? showcase : ["00000000-0000-0000-0000-000000000000"]);
      const ok = new Set(((mine ?? []) as any[]).map((r) => r.id));
      showcase = showcase.filter((id) => ok.has(id));
    }
    await db.from("card_settings").upsert({
      user_id: context.userId,
      ...(data.lockerPublic === undefined ? {} : { locker_public: data.lockerPublic }),
      ...(showcase ? { showcase } : {}),
      updated_at: new Date().toISOString(),
    }, { onConflict: "user_id" });
    return { ok: true };
  });

export const markCardIntroSeen = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const db = await admin();
    await db.from("card_settings").upsert({ user_id: context.userId, intro_seen_at: new Date().toISOString(), updated_at: new Date().toISOString() }, { onConflict: "user_id" });
    return { ok: true };
  });

/* ------------------------------------------------------------ site admin */

export const getCardAdminStats = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: isAdmin } = await (context.supabase as any).rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (!isAdmin) throw new Error("Site admin only.");
    const db = await admin();
    const [cards, moments, claims, collectors] = await Promise.all([
      db.from("user_cards").select("id", { count: "exact", head: true }),
      db.from("card_moments").select("id", { count: "exact", head: true }),
      db.from("user_moments").select("moment_id", { count: "exact", head: true }),
      db.from("card_settings").select("user_id", { count: "exact", head: true }).eq("free_card_used", true),
    ]);
    return { cards: cards.count ?? 0, moments: moments.count ?? 0, claims: claims.count ?? 0, collectors: collectors.count ?? 0, health: await cardsHealth(db) };
  });

/**
 * Is every card table, column and database function in place? Each check is a
 * read, or a function call with arguments it rejects before writing anything.
 */
async function cardsHealth(db: any): Promise<Array<{ name: string; ok: boolean; detail: string }>> {
  const table = async (name: string, cols: string) => {
    const { error } = await db.from(name).select(cols, { count: "exact", head: true });
    return { name: `${name} (${cols})`, ok: !error, detail: error ? String(error.message ?? error.code ?? "error") : "" };
  };
  const fn = async (name: string, args: Record<string, unknown>, expect: string) => {
    const { error } = await db.rpc(name, args);
    const msg = String(error?.message ?? "");
    return { name: `${name}()`, ok: msg.includes(expect), detail: msg.includes(expect) ? "" : msg || "returned without the expected check" };
  };
  const zero = "00000000-0000-0000-0000-000000000000";
  return Promise.all([
    table("card_players", "athlete_id, minted"),
    table("user_cards", "id, free, display_season"),
    table("card_settings", "user_id, free_card_used, packs_since_foil, set_points"),
    table("card_moments", "id, pack_copies, pack_pulled"),
    table("card_sets", "id, design, approved"),
    table("set_prints", "id, finish, pulled"),
    // Cards 2.1 finishes (0183): the constraint accepts the new names.
    (async () => {
      const { error } = await db.from("set_prints").select("id", { count: "exact", head: true }).eq("finish", "goldfoil");
      const { data: legacy } = await db.from("set_prints").select("id").in("finish", ["standard", "foil", "gold"]).limit(1);
      const bad = (legacy ?? []).length > 0;
      return { name: "Cards 2.1 finishes (0183)", ok: !error && !bad, detail: error ? String(error.message) : bad ? "old finish names still in set_prints: 0183 hasn't run" : "" };
    })(),
    // Cards expansion (0186): card types, the new finishes and Top pulls.
    table("set_prints", "card_type, partner_id, headline, big_value"),
    table("card_settings", "hide_pulls"),
    table("user_set_cards", "id, serial"),
    table("pack_opens", "id, results"),
    table("user_multipliers", "id, status"),
    fn("card_buy", { _uid: zero, _sport: "nba", _athlete: "0", _name: "", _team: "", _position: "", _jersey: "", _price: 0, _season: "2026" }, "BAD_PRICE"),
    fn("pack_commit", { _uid: zero, _sport: "nba", _set: "__health__", _day: "2026-01-01", _free: true, _price: 0, _cards: [], _mult: {}, _max_free: 0, _max_bought: 0, _runs: {}, _dupe: {} }, "NO_ACTIVE_SET"),
    fn("pack_craft", { _uid: zero, _set: "__health__", _card: {}, _cost: 0 }, "BAD_PRICE"),
    fn("multiplier_apply", { _uid: zero, _mult: zero, _card: zero, _slots: 1 }, "NO_MULTIPLIER"),
  ]);
}
