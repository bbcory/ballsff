/**
 * Player Cards and Moments: the pure rules. Client-safe and tested.
 *
 * - A Player Card is one copy per person per player, bought for a flat price
 *   per sport. It is all-time and has one permanent Signature design.
 * - Live XP comes from the real player's games after you bought the card:
 *   that game's BB Score, with small boosts (and Multiplier Cards). NBA games
 *   are scaled so an 82-game season levels at the same pace as 17 NFL games.
 *   Set Cards from packs add collection XP on top (see packs.ts).
 * - Moments are 10-copy cards for one huge game: 5 claimable for 24 hours,
 *   5 in packs.
 *
 * BB Points have no cash value. Nothing in this file is random; packs.ts holds
 * the only randomness (published odds, rolled on the server).
 */

export const CARD_SPORTS = ["nfl", "nba"] as const;
export type CardSport = (typeof CARD_SPORTS)[number];

export function isCardSport(sport: string): sport is CardSport {
  return (CARD_SPORTS as readonly string[]).includes(sport);
}

export const CARD_SPORT_LABEL: Record<CardSport, string> = { nfl: "NFL", nba: "NBA" };

/* ----------------------------------------------------------------- prices */

export const CARD_PRICE: Record<CardSport, number> = { nfl: 400, nba: 400 };

export const MOMENT_RARITIES = ["highlight", "signature", "historic"] as const;
export type MomentRarity = (typeof MOMENT_RARITIES)[number];

export const MOMENT_PRICE: Record<CardSport, Record<MomentRarity, number>> = {
  nfl: { highlight: 1000, signature: 1750, historic: 3000 },
  nba: { highlight: 1000, signature: 1750, historic: 3000 },
};

export const MOMENT_LABEL: Record<MomentRarity, string> = {
  highlight: "Highlight",
  signature: "Signature",
  historic: "Historic",
};

/** Claimable copies per Moment (5 more are in packs), claim window, and the wait before claiming opens. */
export const MOMENT_COPIES = 5;
export const MOMENT_WINDOW_HOURS = 24;
/** No owners-first window any more: owners get a heads-up instead. */
export const MOMENT_OWNER_HOURS = 0;
/** Claiming opens this long after a drop is created; owners are notified at creation. */
export const MOMENT_OPEN_DELAY_HOURS = 1;
/** Accounts must be this old to claim, so 5-copy drops go to real people. */
export const MOMENT_MIN_ACCOUNT_DAYS = 7;

/** Most Moments per NFL week (rolling 7 days) and per NBA night. */
export const MOMENT_CAP: Record<CardSport, { per: "week" | "night"; count: number }> = {
  nfl: { per: "week", count: 8 },
  nba: { per: "night", count: 4 },
};

/* ------------------------------------------------------------------ tiers */

export const CARD_TIERS = ["base", "bronze", "silver", "gold", "platinum", "diamond", "legend", "goat"] as const;
export type CardTier = (typeof CARD_TIERS)[number];

/**
 * Tier names are the material the card is made of. The keys stay what they were
 * (they are stored in the database and in old caches); the names moved up one
 * gem each in Cards 2.1 so nobody's card went backwards.
 */
export const TIER_LABEL: Record<CardTier, string> = {
  base: "Bronze",
  bronze: "Silver",
  silver: "Gold",
  gold: "Emerald",
  platinum: "Sapphire",
  diamond: "Amethyst",
  legend: "Diamond",
  goat: "Eclipse",
};

/**
 * All-time XP needed for each tier. A star (about 65 BB Score a game) reaches
 * Gold in his first season held, Diamond in his third, and GOAT after about
 * five — so the top tiers mean years of loyalty.
 */
export const TIER_XP: Record<CardTier, number> = {
  base: 0,
  bronze: 200,
  silver: 550,
  gold: 1100,
  platinum: 1900,
  diamond: 3000,
  legend: 4400,
  goat: 6000,
};

export function tierFor(xp: number): CardTier {
  let tier: CardTier = "base";
  for (const t of CARD_TIERS) if (xp >= TIER_XP[t]) tier = t;
  return tier;
}

export function tierIndex(tier: CardTier): number {
  return CARD_TIERS.indexOf(tier);
}

export interface TierProgress {
  tier: CardTier;
  next: CardTier | null;
  /** XP into the current tier and XP the current tier spans. */
  into: number;
  span: number;
  /** 0–1 toward the next tier (1 at GOAT). */
  pct: number;
  toNext: number;
}

export function tierProgress(xp: number): TierProgress {
  const tier = tierFor(xp);
  const i = tierIndex(tier);
  const next = CARD_TIERS[i + 1] ?? null;
  if (!next) return { tier, next: null, into: xp - TIER_XP[tier], span: 0, pct: 1, toNext: 0 };
  const span = TIER_XP[next] - TIER_XP[tier];
  const into = xp - TIER_XP[tier];
  return { tier, next, into, span, pct: Math.max(0, Math.min(1, into / span)), toNext: Math.max(0, round1(TIER_XP[next] - xp)) };
}

/* --------------------------------------------------------------------- XP */

/** Per-game XP scale so a full season levels at about the same pace in each sport. */
export const SPORT_XP_SCALE: Record<CardSport, number> = { nfl: 1, nba: 17 / 82 };

export const XP_BOOSTS = {
  playoffs: 2,
  primetime: 1.25,
  lineup: 1.25,
  milestone: 100,
} as const;

export type XpBoost = "playoffs" | "primetime" | "lineup" | "milestone" | "multiplier";

export const BOOST_LABEL: Record<XpBoost, string> = {
  playoffs: "Playoff game ×2",
  primetime: "Primetime ×1.25",
  lineup: "In your fantasy lineup ×1.25",
  milestone: "Milestone +100",
  multiplier: "Multiplier Card",
};

export interface GameFacts {
  sport: CardSport;
  bbScore: number;
  stats: Record<string, number>;
  /** sport_games.season_type ("postseason" for playoffs). */
  seasonType?: string | null | undefined;
  /** ISO kickoff/tip time. */
  startTime?: string | null | undefined;
  broadcast?: string | null | undefined;
  /** The player was in a starting slot of one of the owner's fantasy lineups. */
  inLineup?: boolean;
}

export interface GameXp {
  xp: number;
  boosts: XpBoost[];
  milestone: string | null;
}

/** XP one game adds to a card. */
export function gameXp(g: GameFacts): GameXp {
  const base = Math.max(0, Number.isFinite(g.bbScore) ? g.bbScore : 0);
  if (base <= 0) return { xp: 0, boosts: [], milestone: null };
  const boosts: XpBoost[] = [];
  let mult = 1;
  if (g.seasonType === "postseason") { mult *= XP_BOOSTS.playoffs; boosts.push("playoffs"); }
  if (isPrimetime(g.sport, g.startTime, g.broadcast)) { mult *= XP_BOOSTS.primetime; boosts.push("primetime"); }
  if (g.inLineup) { mult *= XP_BOOSTS.lineup; boosts.push("lineup"); }
  const milestone = milestoneFor(g.sport, g.stats);
  let xp = base * mult;
  if (milestone) { xp += XP_BOOSTS.milestone; boosts.push("milestone"); }
  return { xp: round1(xp * SPORT_XP_SCALE[g.sport]), boosts, milestone };
}

const NATIONAL_TV = /\b(ESPN|ABC|TNT|NBC|Peacock|Prime|NBA TV|truTV)\b/i;

/** NFL: kickoff at or after 7 PM Eastern. NBA: a national TV game. */
export function isPrimetime(sport: CardSport, startTime?: string | null, broadcast?: string | null): boolean {
  if (sport === "nba") return Boolean(broadcast && NATIONAL_TV.test(broadcast));
  if (!startTime) return false;
  const t = Date.parse(startTime);
  if (!Number.isFinite(t)) return false;
  const hour = Number(new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", hour: "numeric", hourCycle: "h23" }).format(t));
  return hour >= 19;
}

/** A named stat milestone, or null. Uses the BB Score stat keys. */
export function milestoneFor(sport: CardSport, s: Record<string, number>): string | null {
  const n = (k: string) => (typeof s[k] === "number" && Number.isFinite(s[k]) ? s[k]! : 0);
  if (sport === "nfl") {
    if (n("pass_yd") >= 400) return `${n("pass_yd")} passing yards`;
    if (n("pass_td") >= 5) return `${n("pass_td")} passing TDs`;
    if (n("pass_yd") >= 300 && n("pass_td") >= 3) return `${n("pass_yd")} yards, ${n("pass_td")} TDs`;
    if (n("rush_yd") >= 150) return `${n("rush_yd")} rushing yards`;
    if (n("rec_yd") >= 150) return `${n("rec_yd")} receiving yards`;
    if (n("rush_yd") + n("rec_yd") >= 200) return `${n("rush_yd") + n("rec_yd")} scrimmage yards`;
    if (n("rush_td") + n("rec_td") >= 3) return `${n("rush_td") + n("rec_td")} touchdowns`;
    if (n("sacks") >= 3) return `${n("sacks")} sacks`;
    if (n("def_int") >= 2) return `${n("def_int")} interceptions`;
    if (n("def_td") >= 1) return "Defensive touchdown";
    return null;
  }
  const doubles = ["pts", "reb", "ast", "stl", "blk"].filter((k) => n(k) >= 10).length;
  if (n("pts") >= 50) return `${n("pts")} points`;
  if (doubles >= 3) return "Triple-double";
  if (n("pts") >= 40) return `${n("pts")} points`;
  if (n("reb") >= 20) return `${n("reb")} rebounds`;
  if (n("ast") >= 15) return `${n("ast")} assists`;
  if (n("blk") >= 7) return `${n("blk")} blocks`;
  if (n("stl") >= 6) return `${n("stl")} steals`;
  if (n("fg3m") >= 9) return `${n("fg3m")} threes`;
  return null;
}

/** Flat XP each owned Moment adds to that player's card (scaled per sport). */
export const MOMENT_XP: Record<MomentRarity, number> = { highlight: 50, signature: 100, historic: 200 };

export function momentBonus(sport: CardSport, rarities: MomentRarity[]): number {
  return round1(rarities.reduce((a, r) => a + MOMENT_XP[r], 0) * SPORT_XP_SCALE[sport]);
}

/* ---------------------------------------------------------------- Moments */

/**
 * How big a game must be to drop a Moment. BB Score is already graded on a
 * per-sport curve (82+ is a huge night, 92+ an all-timer), so one cut works
 * for every position.
 */
export const MOMENT_CUTS = { highlight: 85, signature: 92, historic: 97, milestoneFloor: 80 } as const;

export function momentRarity(score: number, milestone: string | null, seasonBest: number): MomentRarity | null {
  if (score >= MOMENT_CUTS.historic || (score >= MOMENT_CUTS.signature && score > seasonBest)) return "historic";
  if (score >= MOMENT_CUTS.signature || (milestone && score >= MOMENT_CUTS.milestoneFloor)) return "signature";
  if (score >= MOMENT_CUTS.highlight) return "highlight";
  return null;
}

export interface MomentCandidate {
  athleteId: string;
  gameId: string;
  score: number;
  rarity: MomentRarity;
}

/** Best candidates first (rarity, then score), one per athlete, at most `room`. */
export function pickMoments<T extends MomentCandidate>(candidates: T[], room: number): T[] {
  if (room <= 0) return [];
  const rank = (r: MomentRarity) => MOMENT_RARITIES.indexOf(r);
  const sorted = [...candidates].sort((a, b) => rank(b.rarity) - rank(a.rarity) || b.score - a.score);
  const seen = new Set<string>();
  const out: T[] = [];
  for (const c of sorted) {
    if (seen.has(c.athleteId)) continue;
    seen.add(c.athleteId);
    out.push(c);
    if (out.length >= room) break;
  }
  return out;
}

export type DropPhase = "soon" | "owners" | "open" | "sold_out" | "closed";

export function dropPhase(m: { opensAt?: string; ownersUntil: string; closesAt: string; claimed: number; copies: number }, now = Date.now()): DropPhase {
  if (m.claimed >= m.copies) return "sold_out";
  if (now >= Date.parse(m.closesAt)) return "closed";
  if (m.opensAt && now < Date.parse(m.opensAt)) return "soon";
  if (now < Date.parse(m.ownersUntil)) return "owners";
  return "open";
}

/** "23h 14m" / "41m" / "Closed". */
export function timeLeft(until: string, now = Date.now()): string {
  const ms = Date.parse(until) - now;
  if (!(ms > 0)) return "Closed";
  const mins = Math.ceil(ms / 60_000);
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

/* ------------------------------------------------------------ job timing */

/** XP counts only for games that started after the card was bought. */
export function ownedBeforeGame(acquiredAt: string, game: { start_time: string | null } | undefined, gameDate: string): boolean {
  const bought = Date.parse(acquiredAt);
  if (!Number.isFinite(bought)) return false;
  const start = game?.start_time ? Date.parse(game.start_time) : NaN;
  if (Number.isFinite(start)) return bought < start;
  // No kickoff time: count it only if bought before that Eastern day began.
  return bought < Date.parse(`${gameDate}T05:00:00Z`);
}

/**
 * A night's Moments are decided once every game is final. A game that never
 * started (postponed) stops blocking 6 hours after its start time.
 */
export function slateSettled(games: Array<{ status: string; start_time: string | null }>, now = new Date()): boolean {
  const stale = now.getTime() - 6 * 3_600_000;
  return games.every((g) => {
    if (g.status === "post") return true;
    if (g.status === "in") return false;
    const start = g.start_time ? Date.parse(g.start_time) : NaN;
    return !Number.isFinite(start) || start < stale;
  });
}

/* --------------------------------------------------------------- editions */

/** Season a game date belongs to, as the starting year ("2026"). */
export function cardSeason(sport: CardSport, date: string | Date): string {
  const d = typeof date === "string" ? new Date(`${date.slice(0, 10)}T12:00:00Z`) : date;
  const y = d.getUTCFullYear();
  const m = d.getUTCMonth() + 1;
  if (sport === "nfl") return String(m >= 3 ? y : y - 1);
  return String(m >= 8 ? y : y - 1);
}

export function seasonLabel(sport: CardSport, season: string): string {
  const y = Number(season);
  if (sport === "nba" && Number.isFinite(y)) return `${y}-${String((y + 1) % 100).padStart(2, "0")}`;
  return season;
}

export interface EditionStyle {
  name: string;
  /** Background motif drawn behind the name. */
  motif: "pinstripe" | "rings" | "circuit" | "monolith" | "halo" | "wave";
  /** Accent hue shift in degrees applied to the tier palette's highlight. */
  hue: number;
}

const EDITIONS: EditionStyle[] = [
  { name: "Genesis", motif: "pinstripe", hue: 0 },
  { name: "Meridian", motif: "rings", hue: 18 },
  { name: "Circuit", motif: "circuit", hue: -24 },
  { name: "Monolith", motif: "monolith", hue: 36 },
  { name: "Halo", motif: "halo", hue: -12 },
  { name: "Tide", motif: "wave", hue: 28 },
];

/** Each season gets its own design; the set cycles every six seasons. */
export function editionStyle(season: string): EditionStyle {
  const y = Number(season);
  const i = Number.isFinite(y) ? (((y - 2026) % EDITIONS.length) + EDITIONS.length) % EDITIONS.length : 0;
  return EDITIONS[i]!;
}

/** Every season edition a card has unlocked, oldest first. */
export function ownedEditions(sport: CardSport, acquiredAt: string, now: Date = new Date()): string[] {
  const first = Number(cardSeason(sport, acquiredAt.slice(0, 10)));
  const last = Number(cardSeason(sport, now));
  const out: string[] = [];
  for (let y = first; y <= Math.max(first, last); y += 1) out.push(String(y));
  return out;
}

/** Mint line, e.g. "#4 of 312". */
export function mintLabel(mint: number, minted: number): string {
  return `#${mint.toLocaleString("en-US")} of ${Math.max(mint, minted).toLocaleString("en-US")}`;
}

function round1(n: number) {
  return Math.round(n * 10) / 10;
}
