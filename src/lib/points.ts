import { FINISH_LABEL, type Finish } from "./packs";

/**
 * BB Points v2: every earning amount, the daily streak, daily challenges,
 * BB Level, and plain labels for ledger entries. Pure and client-safe.
 * Points are free, have no cash value and never change fantasy or live results.
 */

export interface PointsEntry { amount: number; reason: string; at: string }

/** Daily earning cap enforced by predict_award for everyday rewards (bank shows the same number). */
export const DAILY_CAP = 600;

/* ------------------------------------------------------------ amounts */

/** Every fixed amount in one place, so the server, the screens and the guide always agree. */
export const EARN = {
  /** Fantasy, per league, per week. */
  fantasyCheckin: 20,
  fantasyMoves: 15,
  fantasyTrade: 40,
  fantasyBeatProj: 20,
  fantasyWin: 75,
  fantasyPlayoffWin: 150,
  fantasyTop: 50,
  fantasyTitle: 1000,
  /** Watching live games: per game, up to LIVE_WATCH_PER_DAY a day, after LIVE_WATCH_MINUTES on the page. */
  liveWatch: 10,
  /** Daily challenges. */
  challenge: 25,
  challengeSweep: 50,
  /** Clear all 3 challenges on this many days in a fantasy week (Tue–Mon) for the weekly bonus. */
  weeklyBonus: 150,
  /** Weekly quests (points-goals.ts), and all 4 of them. */
  quest: 75,
  questSweep: 200,
  /** Stubs. */
  stub: 25,
  stubLive: 15,
  /** Superlatives. */
  superlativeWeek: 25,
  superlativeSeason: 150,
  /** One-time gift for accounts made before BB Points v2. */
  relaunch: 1000,
} as const;

export const LIVE_WATCH_PER_DAY = 3;
export const LIVE_WATCH_MINUTES = 3;
export const WEEKLY_BONUS_DAYS = 5;
/** Fantasy rewards count in at most this many leagues a week, and only in leagues with this many members. */
export const FANTASY_MAX_LEAGUES = 3;
export const FANTASY_MIN_MEMBERS = 4;

/** Paid when a Player Card you own posts a big BB Score game (after you got the card). */
export function cardPayback(bbScore: number): number {
  if (bbScore >= 95) return 30;
  if (bbScore >= 90) return 20;
  if (bbScore >= 85) return 15;
  return 0;
}

/* ------------------------------------------------------------ streak */

/** Daily check-in pay on day N of a streak: 10 on day 1, +5 a day, 40 from day 7 on. */
export function streakPay(day: number): number {
  const d = Math.max(1, Math.floor(day));
  return Math.min(40, 10 + (d - 1) * 5);
}

/** One-time streak bonus on reaching day N (0 when none): 150 at day 7, 600 at every 30 days. */
export function streakBonus(day: number): number {
  if (day === 7) return 150;
  if (day > 0 && day % 30 === 0) return 600;
  return 0;
}

/** The next streak bonus ahead of today's streak, for the "x days to go" line. */
export function nextStreakBonus(day: number): { at: number; amount: number } {
  if (day < 7) return { at: 7, amount: 150 };
  const at = (Math.floor(day / 30) + 1) * 30;
  return { at, amount: 600 };
}

/** Streak savers you can hold. One covers one missed day, by itself. */
export const MAX_SAVERS = 5;

/** How many savers it takes to keep a streak alive today: 0 when nothing was missed, null when it can't be kept. */
export function saversNeeded(lastDay: string | null, today: string): number | null {
  if (!lastDay) return null;
  if (lastDay === today || lastDay === dayBefore(today)) return 0;
  let day = dayBefore(today);
  for (let n = 1; n <= MAX_SAVERS; n++) {
    day = dayBefore(day);
    if (day === lastDay) return n;
  }
  return null;
}

/** The streak after checking in today, given the last check-in day (YYYY-MM-DD, Eastern), its streak and the savers held. */
export function nextStreak(lastDay: string | null, streak: number, today: string, savers = 0): number | null {
  if (lastDay === today) return null; // already checked in
  const need = saversNeeded(lastDay, today);
  return need !== null && need <= savers ? streak + 1 : 1;
}

/** The streak as it stands today: it still counts if the last check-in was today or yesterday. */
export function liveStreak(lastDay: string | null, streak: number, today: string): number {
  if (!lastDay) return 0;
  return lastDay === today || lastDay === dayBefore(today) ? streak : 0;
}

export function dayBefore(day: string): string {
  const t = Date.parse(`${day}T12:00:00Z`) - 86_400_000;
  return new Date(t).toISOString().slice(0, 10);
}

/* -------------------------------------------------------- challenges */

export type ChallengeKey = "open_pack" | "watch_live" | "watch_two" | "roster_move" | "league_chat" | "trade_offer" | "matchup_talk" | "games_daily" | "games_season60" | "games_higher8" | "games_grid9";

export interface Challenge {
  key: ChallengeKey;
  label: string;
  how: string;
  to: string;
  /** Only offered to people in at least one league. */
  league: boolean;
}

/** Every challenge is checked on the server from real records — never from the phone. */
export const CHALLENGES: Record<ChallengeKey, Challenge> = {
  open_pack: { key: "open_pack", label: "Open a pack", how: "Your free daily pack counts", to: "/cards", league: false },
  watch_live: { key: "watch_live", label: "Follow a live game", how: `Keep a live game open for ${LIVE_WATCH_MINUTES} minutes`, to: "/live", league: false },
  watch_two: { key: "watch_two", label: "Follow two live games", how: `${LIVE_WATCH_MINUTES} minutes on each`, to: "/live", league: false },
  roster_move: { key: "roster_move", label: "Make a roster move", how: "Add, drop or claim a player in any league", to: "/players", league: true },
  league_chat: { key: "league_chat", label: "Post in league chat", how: "Any message in one of your leagues", to: "/chat", league: true },
  trade_offer: { key: "trade_offer", label: "Send a trade offer", how: "Offer a trade in any league", to: "/trades", league: true },
  matchup_talk: { key: "matchup_talk", label: "Talk in your matchup", how: "Post in this week's matchup talk", to: "/matchups", league: true },
  games_daily: { key: "games_daily", label: "Play a daily game", how: "Finish any daily in Games", to: "/games", league: false },
  games_season60: { key: "games_season60", label: "Win big in Perfect Season", how: "Finish a Perfect Season run at a .730 pace or better (60-22 in the NBA)", to: "/games", league: false },
  games_higher8: { key: "games_higher8", label: "Streak of 8", how: "Reach a streak of 8 in Higher or Lower", to: "/games", league: false },
  games_grid9: { key: "games_grid9", label: "Clean Grid", how: "Finish a Grid with no misses", to: "/games", league: false },
};

/** Games challenges join the daily mix from this Eastern day on (so nobody's day changes mid-way when they ship). */
export const GAMES_CHALLENGES_FROM = "2026-11-11";
const GAMES_CHALLENGE_KEYS: ChallengeKey[] = ["games_daily", "games_season60", "games_higher8", "games_grid9"];

export const CHALLENGES_PER_DAY = 3;

/** Small stable hash (FNV-1a) so everyone gets their own mix that stays put for the day. */
function hash(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

/**
 * Today's 3 challenges for one person. The same person and day always get the
 * same three. "Follow a live game" and "Follow two" never appear together.
 */
export function dailyChallenges(userId: string, day: string, inLeague: boolean): ChallengeKey[] {
  const pool = (Object.keys(CHALLENGES) as ChallengeKey[]).filter((k) => (inLeague || !CHALLENGES[k].league) && (day >= GAMES_CHALLENGES_FROM || !GAMES_CHALLENGE_KEYS.includes(k)));
  const ranked = pool
    .map((k) => ({ k, r: hash(`${userId}:${day}:${k}`) }))
    .sort((a, b) => a.r - b.r || a.k.localeCompare(b.k))
    .map((x) => x.k);
  const out: ChallengeKey[] = [];
  for (const k of ranked) {
    if (out.length >= CHALLENGES_PER_DAY) break;
    if ((k === "watch_two" && out.includes("watch_live")) || (k === "watch_live" && out.includes("watch_two"))) continue;
    out.push(k);
  }
  return out;
}

/* ------------------------------------------------------------- level */

export const MAX_LEVEL = 100;
/** The climb steepens up to here (the first ladder); from here on every level is a steady step. */
export const FIRST_LADDER = 30;

export const LEVEL_TIERS = [
  { from: 1, name: "Rookie" },
  { from: 6, name: "Starter" },
  { from: 11, name: "Pro" },
  { from: 16, name: "All-Star" },
  { from: 21, name: "MVP" },
  { from: 26, name: "Legend" },
  { from: 30, name: "Hall of Fame" },
  { from: 40, name: "Icon" },
  { from: 50, name: "Immortal" },
  { from: 60, name: "Titan" },
  { from: 75, name: "Mythic" },
  { from: 90, name: "Eternal" },
  { from: 100, name: "GOAT" },
] as const;

/** Lifetime points earned needed to reach a level (level 1 = 0). Spending never lowers it. */
export function levelThreshold(level: number): number {
  const n = Math.min(MAX_LEVEL, Math.max(1, Math.floor(level)));
  if (n === 1) return 0;
  const first = Math.min(n, FIRST_LADDER);
  // Levels 1-30 are where they always were, so nobody's level moved when the ladder grew.
  const base = Math.round((300 * Math.pow(first - 1, 1.5)) / 50) * 50;
  return base + 2400 * Math.max(0, Math.min(n, 50) - 30) + 2700 * Math.max(0, Math.min(n, 75) - 50) + 3000 * Math.max(0, n - 75);
}

/** Every tier with the levels it covers. */
export function tierSpans(): { name: string; from: number; to: number }[] {
  return LEVEL_TIERS.map((t, i) => ({ name: t.name, from: t.from, to: (LEVEL_TIERS[i + 1]?.from ?? MAX_LEVEL + 1) - 1 }));
}

export function levelTier(level: number): string {
  let name: string = LEVEL_TIERS[0].name;
  for (const t of LEVEL_TIERS) if (level >= t.from) name = t.name;
  return name;
}

/* ---------------------------------------------------- level ladder */

export type LevelItemKind = "frame" | "title" | "banner" | "bubble" | "taunt";

/** Floors a Vault pack can guarantee: the best card is at least this finish. */
export const VAULT_FLOORS = ["holo", "ice", "goldfoil", "molten", "super", "black"] as const satisfies readonly Finish[];
export type VaultFloor = (typeof VAULT_FLOORS)[number];

export function isVaultFloor(f: string): f is VaultFloor {
  return (VAULT_FLOORS as readonly string[]).includes(f);
}

export function vaultPackName(floor: VaultFloor): string {
  if (floor === "black") return "Black 1/1 pack";
  if (floor === "super") return "Apex pack";
  return `${FINISH_LABEL[floor]}+ pack`;
}

export type LevelReward =
  | { type: "points"; amount: number }
  | { type: "packs"; count: number }
  | { type: "vault"; floor: VaultFloor; count: number }
  | { type: "set_points"; amount: number }
  | { type: "item"; itemId: string; kind: LevelItemKind; name: string }
  | { type: "savers"; count: number }
  | { type: "perk"; perk: "free_pack" | "bought_pack" | "checkin"; text: string };

/** Level-only items. Never sold; granted on reaching the level (shop_items rows with active = false). */
export const LEVEL_ITEMS: Record<string, { kind: LevelItemKind; name: string; level: number; emoji?: string; line?: string }> = {
  title_lv_firstround: { kind: "title", name: "Title: First-Rounder", level: 4 },
  frame_lv_bronze: { kind: "frame", name: "Bronze Ring", level: 5 },
  taunt_lv_levelup: { kind: "taunt", name: "Taunt: Leveling Up", level: 5, emoji: "📈", line: "Leveling up. You're not." },
  banner_lv_starter: { kind: "banner", name: "Starter Lights", level: 6 },
  bubble_lv_bronze: { kind: "bubble", name: "Bronze Bubble", level: 8 },
  frame_lv_silver: { kind: "frame", name: "Silver Ring", level: 10 },
  title_lv_starter: { kind: "title", name: "Title: Starter", level: 10 },
  taunt_lv_ten: { kind: "taunt", name: "Taunt: Double Digits", level: 10, emoji: "🔟", line: "Double-digit level. Single-digit points." },
  name_lv_pro: { kind: "title", name: "Pro Steel Name", level: 11 },
  banner_lv_pro: { kind: "banner", name: "Pro Court", level: 14 },
  frame_lv_gold: { kind: "frame", name: "Gold Ring", level: 15 },
  title_lv_allstar: { kind: "title", name: "Title: All-Star", level: 16 },
  bubble_lv_gold: { kind: "bubble", name: "Gold Bubble", level: 18 },
  frame_lv_platinum: { kind: "frame", name: "Platinum Ring", level: 20 },
  banner_lv_allstar: { kind: "banner", name: "All-Star Night", level: 20 },
  taunt_lv_allstar: { kind: "taunt", name: "Taunt: All-Star", level: 20, emoji: "⭐", line: "All-Star talking. Take notes." },
  name_lv_mvp: { kind: "title", name: "MVP Gold Name", level: 21 },
  title_lv_mvp: { kind: "title", name: "Title: MVP", level: 24 },
  frame_lv_diamond: { kind: "frame", name: "Diamond Ring", level: 25 },
  banner_lv_legend: { kind: "banner", name: "Legend Aurora", level: 26 },
  bubble_lv_legend: { kind: "bubble", name: "Legend Bubble", level: 28 },
  frame_lv_hof: { kind: "frame", name: "Hall of Fame Ring", level: 30 },
  title_lv_hof: { kind: "title", name: "Title: Hall of Famer", level: 30 },
  banner_lv_hof: { kind: "banner", name: "Hall of Fame Banner", level: 30 },
  taunt_lv_hof: { kind: "taunt", name: "Taunt: Hall of Famer", level: 30, emoji: "🏛️", line: "Hall of Famer. Look it up." },
  name_lv_hof: { kind: "title", name: "Marble Name", level: 33 },
  banner_lv_vault: { kind: "banner", name: "The Vault", level: 35 },
  bubble_lv_marble: { kind: "bubble", name: "Marble Bubble", level: 37 },
  frame_lv_icon: { kind: "frame", name: "Icon Ring", level: 40 },
  title_lv_icon: { kind: "title", name: "Title: Icon", level: 40 },
  taunt_lv_icon: { kind: "taunt", name: "Taunt: Icon", level: 40, emoji: "🗿", line: "I'm on the poster." },
  banner_lv_icon: { kind: "banner", name: "Icon Spotlight", level: 44 },
  name_lv_icon: { kind: "title", name: "Ember Name", level: 47 },
  frame_lv_immortal: { kind: "frame", name: "Immortal Ring", level: 50 },
  title_lv_immortal: { kind: "title", name: "Title: Immortal", level: 50 },
  taunt_lv_immortal: { kind: "taunt", name: "Taunt: Halfway", level: 50, emoji: "♾️", line: "Level 50. Still warming up." },
  banner_lv_immortal: { kind: "banner", name: "Immortal Dawn", level: 55 },
  bubble_lv_immortal: { kind: "bubble", name: "Dawn Bubble", level: 57 },
  frame_lv_titan: { kind: "frame", name: "Titan Ring", level: 60 },
  title_lv_titan: { kind: "title", name: "Title: Titan", level: 60 },
  name_lv_titan: { kind: "title", name: "Titanium Name", level: 65 },
  banner_lv_titan: { kind: "banner", name: "Titan Forge", level: 70 },
  taunt_lv_titan: { kind: "taunt", name: "Taunt: Titan", level: 70, emoji: "🌋", line: "You brought a roster. I brought a volcano." },
  frame_lv_mythic: { kind: "frame", name: "Mythic Ring", level: 75 },
  title_lv_mythic: { kind: "title", name: "Title: Mythic", level: 75 },
  bubble_lv_mythic: { kind: "bubble", name: "Mythic Bubble", level: 77 },
  name_lv_mythic: { kind: "title", name: "Mythic Name", level: 80 },
  banner_lv_mythic: { kind: "banner", name: "Mythic Tide", level: 85 },
  frame_lv_eternal: { kind: "frame", name: "Eternal Ring", level: 90 },
  title_lv_eternal: { kind: "title", name: "Title: Eternal", level: 90 },
  bubble_lv_eternal: { kind: "bubble", name: "Eternal Bubble", level: 95 },
  frame_lv_goat: { kind: "frame", name: "GOAT Ring", level: 100 },
  title_lv_goat: { kind: "title", name: "Title: The GOAT", level: 100 },
  name_lv_goat: { kind: "title", name: "GOAT Name", level: 100 },
  banner_lv_goat: { kind: "banner", name: "GOAT Banner", level: 100 },
  taunt_lv_goat: { kind: "taunt", name: "Taunt: The GOAT", level: 100, emoji: "🐐", line: "Level 100. There is no 101." },
};

const item = (itemId: string): LevelReward => ({ type: "item", itemId, kind: LEVEL_ITEMS[itemId]!.kind, name: LEVEL_ITEMS[itemId]!.name });
const pts = (amount: number): LevelReward => ({ type: "points", amount });
const packs = (count: number): LevelReward => ({ type: "packs", count });
const vault = (floor: VaultFloor, count = 1): LevelReward => ({ type: "vault", floor, count });
const sp = (amount: number): LevelReward => ({ type: "set_points", amount });
const saver = (count: number): LevelReward => ({ type: "savers", count });
const perk = (p: "free_pack" | "bought_pack" | "checkin", text: string): LevelReward => ({ type: "perk", perk: p, text });

/** The headline rewards of each level (every level also pays its base points, below). */
const LADDER: Record<number, LevelReward[]> = {
  2: [pts(300), packs(1)],
  3: [vault("holo"), sp(50)],
  4: [item("title_lv_firstround"), packs(2)],
  5: [item("frame_lv_bronze"), item("taunt_lv_levelup"), vault("ice"), pts(1000)],
  6: [item("banner_lv_starter"), packs(2)],
  7: [vault("holo", 2), sp(100)],
  8: [item("bubble_lv_bronze"), packs(2)],
  9: [vault("ice"), pts(1000)],
  10: [item("frame_lv_silver"), item("title_lv_starter"), item("taunt_lv_ten"), vault("goldfoil"), packs(3)],
  11: [item("name_lv_pro"), sp(150)],
  12: [vault("holo"), packs(3)],
  13: [vault("ice", 2), pts(1500)],
  14: [item("banner_lv_pro"), packs(3)],
  15: [perk("free_pack", "+1 free pack every day"), item("frame_lv_gold"), vault("goldfoil"), pts(2000)],
  16: [item("title_lv_allstar"), sp(200), packs(3)],
  17: [vault("goldfoil"), vault("ice", 2)],
  18: [item("bubble_lv_gold"), packs(4)],
  19: [vault("molten"), pts(2500)],
  20: [perk("bought_pack", "+1 pack you can buy every day"), item("frame_lv_platinum"), item("banner_lv_allstar"), item("taunt_lv_allstar"), vault("molten"), packs(5)],
  21: [item("name_lv_mvp"), sp(300)],
  22: [vault("goldfoil", 2), packs(4)],
  23: [vault("molten"), pts(3500)],
  24: [item("title_lv_mvp"), packs(5)],
  25: [perk("free_pack", "+2 free packs every day"), item("frame_lv_diamond"), vault("super"), pts(5000)],
  26: [item("banner_lv_legend"), vault("molten", 2), sp(400)],
  27: [vault("goldfoil", 3), pts(5000)],
  28: [item("bubble_lv_legend"), packs(6)],
  29: [vault("super"), pts(7500)],
  30: [perk("free_pack", "+3 free packs every day"), item("frame_lv_hof"), item("title_lv_hof"), item("banner_lv_hof"), item("taunt_lv_hof"), vault("black"), pts(10000)],
  31: [vault("molten"), packs(3)],
  32: [saver(1), sp(300)],
  33: [item("name_lv_hof"), packs(3)],
  34: [vault("goldfoil", 2), pts(3000)],
  35: [item("banner_lv_vault"), vault("molten", 2)],
  36: [packs(5), sp(350)],
  37: [item("bubble_lv_marble"), vault("molten")],
  38: [vault("goldfoil", 3), pts(3500)],
  39: [vault("super"), saver(1)],
  40: [perk("checkin", "+10 on every daily check-in"), item("frame_lv_icon"), item("title_lv_icon"), item("taunt_lv_icon"), vault("super"), pts(6000)],
  41: [packs(5), sp(400)],
  42: [vault("molten", 2), pts(2500)],
  43: [saver(1), packs(4)],
  44: [item("banner_lv_icon"), vault("goldfoil", 2)],
  45: [vault("super"), pts(5000)],
  46: [packs(6), sp(450)],
  47: [item("name_lv_icon"), vault("molten", 2)],
  48: [vault("goldfoil", 4), pts(4000)],
  49: [vault("super"), saver(2)],
  50: [perk("free_pack", "+4 free packs every day"), item("frame_lv_immortal"), item("title_lv_immortal"), item("taunt_lv_immortal"), vault("black"), pts(12000)],
  51: [packs(6), sp(500)],
  52: [vault("molten", 3)],
  53: [saver(1), pts(4000)],
  54: [vault("super"), packs(4)],
  55: [item("banner_lv_immortal"), pts(6000)],
  56: [vault("goldfoil", 4), sp(500)],
  57: [item("bubble_lv_immortal"), vault("molten", 2)],
  58: [packs(8), pts(4000)],
  59: [vault("super", 2), saver(1)],
  60: [perk("bought_pack", "+2 packs you can buy every day"), item("frame_lv_titan"), item("title_lv_titan"), vault("super", 2), pts(8000)],
  61: [packs(6), sp(600)],
  62: [vault("molten", 3)],
  63: [pts(6000), saver(1)],
  64: [vault("super"), packs(5)],
  65: [item("name_lv_titan"), vault("molten", 3)],
  66: [packs(8), sp(600)],
  67: [vault("goldfoil", 5), pts(4000)],
  68: [vault("super"), saver(1)],
  69: [packs(8), pts(5000)],
  70: [perk("checkin", "+20 on every daily check-in"), item("banner_lv_titan"), item("taunt_lv_titan"), vault("super", 2), pts(8000)],
  71: [packs(8), sp(700)],
  72: [vault("molten", 4)],
  73: [saver(2), pts(6000)],
  74: [vault("super", 2)],
  75: [item("frame_lv_mythic"), item("title_lv_mythic"), vault("black"), pts(15000)],
  76: [packs(8), sp(800)],
  77: [item("bubble_lv_mythic"), vault("molten", 3)],
  78: [vault("super"), pts(6000)],
  79: [packs(10), saver(1)],
  80: [item("name_lv_mythic"), vault("super", 2), pts(8000)],
  81: [packs(8), sp(800)],
  82: [vault("molten", 4)],
  83: [saver(2), pts(7000)],
  84: [vault("super", 2)],
  85: [item("banner_lv_mythic"), vault("super"), packs(8)],
  86: [packs(10), sp(900)],
  87: [vault("molten", 5)],
  88: [pts(10000), saver(1)],
  89: [vault("super", 2), packs(6)],
  90: [perk("checkin", "+30 on every daily check-in"), item("frame_lv_eternal"), item("title_lv_eternal"), vault("black"), pts(15000)],
  91: [packs(10), sp(1000)],
  92: [vault("super", 2)],
  93: [pts(10000), saver(2)],
  94: [vault("molten", 6)],
  95: [item("bubble_lv_eternal"), vault("super", 2)],
  96: [packs(12), sp(1000)],
  97: [vault("super", 3)],
  98: [pts(12000), packs(8)],
  99: [vault("super", 3), saver(3)],
  100: [perk("free_pack", "+5 free packs every day"), item("frame_lv_goat"), item("title_lv_goat"), item("name_lv_goat"), item("banner_lv_goat"), item("taunt_lv_goat"), vault("black", 2), pts(50000)],
};

/** Base points every level pays on top of its headline rewards: 150 + 25 a level. */
export function levelBasePoints(level: number): number {
  return level <= 1 ? 0 : 150 + level * 25;
}

/** Everything a level gives: points first (base + bonus), then the rest in ladder order. */
export function levelRewards(level: number): LevelReward[] {
  if (level <= 1 || level > MAX_LEVEL) return [];
  const extra = LADDER[level] ?? [];
  const bonusPts = extra.reduce((n, r) => n + (r.type === "points" ? r.amount : 0), 0);
  return [pts(levelBasePoints(level) + bonusPts), ...extra.filter((r) => r.type !== "points")];
}

/** Total BB Points a level pays. */
export function levelReward(level: number): number {
  return levelRewards(level).reduce((n, r) => n + (r.type === "points" ? r.amount : 0), 0);
}

/** Total bonus packs a level gives. */
export function levelPacks(level: number): number {
  return levelRewards(level).reduce((n, r) => n + (r.type === "packs" ? r.count : 0), 0);
}

/** Added to every daily check-in from your level: 10 at 40, 20 at 70, 30 at 90. */
export function levelCheckinBonus(level: number): number {
  return level >= 90 ? 30 : level >= 70 ? 20 : level >= 40 ? 10 : 0;
}

/** Extra free packs a day from your level: +1 at 15, +2 at 25, +3 at 30, +4 at 50, +5 at 100. */
export function levelFreePacks(level: number): number {
  if (level >= 100) return 5;
  if (level >= 50) return 4;
  if (level >= 30) return 3;
  if (level >= 25) return 2;
  if (level >= 15) return 1;
  return 0;
}

/** Extra packs you can buy a day from your level: +1 at Level 20, +2 at 60. */
export function levelBoughtPacks(level: number): number {
  return level >= 60 ? 2 : level >= 20 ? 1 : 0;
}

/** Plain line for one reward. */
export function rewardLine(r: LevelReward): string {
  if (r.type === "points") return `+${r.amount.toLocaleString("en-US")} BB Points`;
  if (r.type === "packs") return r.count === 1 ? "1 bonus pack" : `${r.count} bonus packs`;
  if (r.type === "vault") return `${r.count > 1 ? `${r.count}× ` : ""}${vaultPackName(r.floor)}`;
  if (r.type === "set_points") return `+${r.amount} Set Points`;
  if (r.type === "savers") return r.count === 1 ? "1 streak saver" : `${r.count} streak savers`;
  if (r.type === "item") return r.name.replace(/^Title: /, "Title · ").replace(/^Taunt: /, "Taunt · ");
  return r.text;
}

/** Plain lines for a level's rewards (level-up sheet, ladder). */
export function levelPerks(level: number): string[] {
  return levelRewards(level).map(rewardLine);
}

/** Totals across the whole ladder, for the ladder header. */
export function ladderTotals() {
  let points = 0, packCount = 0, vaultCount = 0, items = 0, setPoints = 0;
  for (let n = 2; n <= MAX_LEVEL; n++) {
    for (const r of levelRewards(n)) {
      if (r.type === "points") points += r.amount;
      else if (r.type === "packs") packCount += r.count;
      else if (r.type === "vault") vaultCount += r.count;
      else if (r.type === "set_points") setPoints += r.amount;
      else if (r.type === "item") items += 1;
    }
  }
  return { points, packs: packCount, vault: vaultCount, items, setPoints };
}

/** Reward items for every level from (exclusive) to (inclusive). */
export function levelItemsBetween(from: number, to: number): string[] {
  const out: string[] = [];
  for (let n = from + 1; n <= Math.min(MAX_LEVEL, to); n++) {
    for (const r of levelRewards(n)) if (r.type === "item") out.push(r.itemId);
  }
  return out;
}

/**
 * Level progress counts points earned from playing, not from level rewards
 * themselves (otherwise big level payouts would chain into more levels).
 * Points handed out by the site admin count up to Level 30 and no further:
 * the levels after that have to be earned.
 */
export function levelProgressPoints(lifetimeEarned: number, levelPointsPaid: number, gifted = 0): number {
  const over = Math.max(0, gifted - levelThreshold(FIRST_LADDER));
  return Math.max(0, lifetimeEarned - Math.max(0, levelPointsPaid) - over);
}

export interface LevelInfo {
  level: number;
  tier: string;
  /** Lifetime earned. */
  earned: number;
  /** Threshold of the current level and the next one (null at the top). */
  floor: number;
  next: number | null;
  /** 0–1 progress to the next level (1 at the top). */
  progress: number;
}

export function levelFor(lifetimeEarned: number): LevelInfo {
  const earned = Math.max(0, Math.floor(lifetimeEarned));
  let level = 1;
  while (level < MAX_LEVEL && earned >= levelThreshold(level + 1)) level++;
  const floor = levelThreshold(level);
  const next = level < MAX_LEVEL ? levelThreshold(level + 1) : null;
  const progress = next == null ? 1 : Math.min(1, (earned - floor) / Math.max(1, next - floor));
  return { level, tier: levelTier(level), earned, floor, next, progress };
}

/** Something a sync paid, for toasts and the level-up screen. */
export interface PointsEvent { kind: "streak" | "streak_bonus" | "saver" | "challenge" | "sweep" | "weekly" | "quest" | "quest_sweep" | "milestone" | "level" | "relaunch"; amount: number; label: string; level?: number; rewards?: LevelReward[] }

/* ------------------------------------------------------- weekly goals */

const LABELS: Record<string, string> = {
  fantasy_checkin: "Weekly league check-in",
  fantasy_moves: "Active manager",
  fantasy_trade: "Trade completed",
  fantasy_beat_proj: "Beat your projection",
  fantasy_win: "Matchup win",
  fantasy_playoff_win: "Playoff win",
  fantasy_top: "Top score of the week",
  fantasy_title: "League champion",
  stub_log: "Logged a game in Stubs",
  stub_removed: "Stub removed",
  scores_checkin: "Daily Scores check-in",
  daily_streak: "Daily check-in",
  streak_bonus: "Streak bonus",
  challenge: "Daily challenge",
  challenge_sweep: "All 3 challenges",
  weekly_bonus: "Weekly challenge bonus",
  live_watch: "Followed a live game",
  card_payback: "Player Card big game",
  card_pay: "Player Card games",
  playoff_league_win: "Playoff League win",
  playoff_league_champion: "Playoff League champion",
  playoff_league_runner_up: "Playoff League runner-up",
  playoff_league_third: "Playoff League 3rd place",
  playoff_league_most_points: "Playoff League most points",
  level_reward: "Level reward",
  weekly_quest: "Weekly quest",
  quest_sweep: "All 4 weekly quests",
  milestone: "Milestone",
  games_daily: "Daily game",
  games_daily_good: "Strong daily game",
  games_unlimited: "Unlimited game",
  games_top10: "Top 10 in a daily game",
  games_perfect: "Perfect game",
  relaunch_gift: "BB Points relaunch gift",
  first_play_of_day: "First pick of the day",
  free_pick_win: "Correct pick",
  free_streak_milestone: "Pick streak",
  play_void_return: "Pick returned",
  mini_game_win: "Mini game win",
  mini_play_streak: "Mini game streak",
  mini_refund: "Mini game refund",
  shop: "Shop purchase",
  card_buy: "Player Card",
  moment_claim: "Moment claimed",
  pack_open: "Pack",
  pack_box: "Pack box",
};

/** Friendly wording for a ledger reason; unknown codes are tidied, never hidden. */
export function pointsReasonLabel(reason: string): string {
  const r = reason.trim();
  if (LABELS[r]) return LABELS[r]!;
  if (/^mini_/.test(r)) return "Mini game";
  // Already human ("Superlative: Top Dog", "Admin: bonus").
  if (/[A-Z ]/.test(r)) return r;
  const words = r.replace(/_/g, " ");
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** Rough group for the history filter and icons. */
export function pointsReasonGroup(reason: string): "fantasy" | "daily" | "cards" | "live" | "other" {
  if (reason.startsWith("fantasy_") || reason.startsWith("playoff_league_") || reason.startsWith("Superlative")) return "fantasy";
  if (["daily_streak", "streak_bonus", "challenge", "challenge_sweep", "weekly_bonus", "weekly_quest", "quest_sweep", "milestone", "scores_checkin", "level_reward", "relaunch_gift"].includes(reason)) return "daily";
  if (["card_buy", "moment_claim", "pack_open", "pack_box", "card_payback", "card_pay"].includes(reason)) return "cards";
  if (reason === "live_watch" || reason.startsWith("Live Pick")) return "live";
  return "other";
}

export interface Goal {
  key: string;
  label: string;
  how: string;
  amount: number;
  /** Ledger reasons that complete this goal. */
  reasons: string[];
  /** "day" goals reset daily, "week" goals every fantasy week (Tuesday). */
  every: "day" | "week";
  /** Where to go to do it. */
  to: string;
}

/** Weekly fantasy goals (each league counts on its own). Paid when you open the league home. */
export const GOALS: Goal[] = [
  { key: "checkin", label: "Visit your league", how: "Open your league home", amount: EARN.fantasyCheckin, reasons: ["fantasy_checkin"], every: "week", to: "/" },
  { key: "moves", label: "Make a roster move", how: "Add, drop or claim a player", amount: EARN.fantasyMoves, reasons: ["fantasy_moves"], every: "week", to: "/players" },
  { key: "trade", label: "Complete a trade", how: "Any accepted trade", amount: EARN.fantasyTrade, reasons: ["fantasy_trade"], every: "week", to: "/trades" },
  { key: "proj", label: "Beat your projection", how: "Score more than projected (football)", amount: EARN.fantasyBeatProj, reasons: ["fantasy_beat_proj"], every: "week", to: "/matchups" },
  { key: "win", label: "Win your matchup", how: `Paid the week after · ${EARN.fantasyPlayoffWin} in the playoffs`, amount: EARN.fantasyWin, reasons: ["fantasy_win", "fantasy_playoff_win"], every: "week", to: "/matchups" },
  { key: "top", label: "Top score in the league", how: "Highest score that week", amount: EARN.fantasyTop, reasons: ["fantasy_top"], every: "week", to: "/matchups" },
];

/** The full "Ways to earn" guide, grouped. */
export const EARN_GUIDE: { group: string; rows: [string, string][] }[] = [
  {
    group: "Every day",
    rows: [
      ["Daily check-in", "10 on day 1, +5 a day, 40 a day from day 7"],
      ["Streak bonus", "+150 at 7 days, +600 and a streak saver every 30 days"],
      ["3 daily challenges", `${EARN.challenge} each, +${EARN.challengeSweep} for all 3`],
      ["Follow live games", `${EARN.liveWatch} a game, up to ${LIVE_WATCH_PER_DAY} a day`],
      ["Live Picks", "5 to 10 per correct call, +25 every 5 in a row (free, 25 calls a day)"],
    ],
  },
  {
    group: "Every week",
    rows: [
      ["Challenge bonus", `+${EARN.weeklyBonus} for clearing all 3 on ${WEEKLY_BONUS_DAYS} days (Tue–Mon)`],
      ["4 weekly quests", `${EARN.quest} each, +${EARN.questSweep} and a Chrome or better pack for all 4`],
      ["League check-in", `${EARN.fantasyCheckin}`],
      ["Roster move", `${EARN.fantasyMoves}`],
      ["Trade completed", `${EARN.fantasyTrade}`],
      ["Beat your projection", `${EARN.fantasyBeatProj} (football)`],
      ["Matchup win", `${EARN.fantasyWin}, playoff win ${EARN.fantasyPlayoffWin}`],
      ["Top score in the league", `${EARN.fantasyTop}`],
      ["Weekly superlative", `${EARN.superlativeWeek}`],
    ],
  },
  {
    group: "Big moments",
    rows: [
      ["League champion", `${EARN.fantasyTitle.toLocaleString("en-US")} (football)`],
      ["Season superlative", `${EARN.superlativeSeason}`],
      ["Your Player Cards' games", "Every card earns from each of its player's games (about 22 for a star NFL game, 5 for an NBA game), times its tier: Bronze 1x up to Eclipse 5x. Big games add 15/20/30 first. Up to 1,000 a day"],
      ["Log a game in Stubs", `${EARN.stub}, +${EARN.stubLive} if you checked in at the game`],
      ["Milestones", "Lifetime goals with 4 to 5 steps each. Every step pays, up to 5,000"],
      ["Level up", "Points, bonus packs, guaranteed Vault packs, Set Points, level-only items and daily perks. Levels has every one"],
    ],
  },
];

/* ------------------------------------------------------------- time */

/** Start of today and of the current fantasy week (Tuesday), in Eastern time, as epoch ms. */
export function periodStarts(now = Date.now()): { day: number; week: number } {
  // Eastern offset for this instant (handles daylight time).
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23",
  }).formatToParts(new Date(now));
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value ?? 0);
  const asUtc = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"), get("second"));
  const offset = asUtc - Math.floor(now / 1000) * 1000; // ET wall clock minus UTC
  const day = Date.UTC(get("year"), get("month") - 1, get("day")) - offset;
  const weekday = new Date(Date.UTC(get("year"), get("month") - 1, get("day"))).getUTCDay(); // 0 Sun … 2 Tue
  const sinceTuesday = (weekday - 2 + 7) % 7;
  return { day, week: day - sinceTuesday * 86_400_000 };
}

/** Today's date in Eastern time, YYYY-MM-DD. */
export function easternDay(now = Date.now()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" }).format(new Date(now));
}

/** Eastern date of the Tuesday the current fantasy week started, YYYY-MM-DD. */
export function easternWeekStart(now = Date.now()): string {
  const today = easternDay(now);
  const wd = new Date(`${today}T12:00:00Z`).getUTCDay();
  const back = (wd - 2 + 7) % 7;
  return new Date(Date.parse(`${today}T12:00:00Z`) - back * 86_400_000).toISOString().slice(0, 10);
}

export interface GoalStatus extends Goal { done: boolean }

/** Which goals are already done this day/week, from recent ledger entries. */
export function goalStatus(history: PointsEntry[], now = Date.now()): GoalStatus[] {
  const { day, week } = periodStarts(now);
  return GOALS.map((g) => {
    const since = g.every === "day" ? day : week;
    const done = history.some((h) => h.amount > 0 && g.reasons.includes(h.reason) && Date.parse(h.at) >= since);
    return { ...g, done };
  });
}

/** Points earned since a moment, counting only positive entries. */
export function earnedSince(history: PointsEntry[], since: number): number {
  return history.reduce((n, h) => (h.amount > 0 && Date.parse(h.at) >= since ? n + h.amount : n), 0);
}

/** Milliseconds until the next Eastern midnight (when free packs, check-ins and daily challenges reset). */
export function msUntilEasternMidnight(now = Date.now()): number {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", hour: "numeric", minute: "numeric", second: "numeric", hourCycle: "h23" }).formatToParts(new Date(now));
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value ?? 0);
  const elapsed = ((get("hour") % 24) * 3600 + get("minute") * 60 + get("second")) * 1000;
  return Math.max(0, 86_400_000 - elapsed);
}

/** "3h 12m" / "12m" until the daily reset. */
export function resetCountdown(now = Date.now()): string {
  const mins = Math.ceil(msUntilEasternMidnight(now) / 60_000);
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}
