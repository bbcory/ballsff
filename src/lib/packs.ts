/**
 * Cards 2.0 — packs, Set Cards, Multiplier Cards and collection XP. Pure rules,
 * client-safe and tested. See docs/cards-2-plan.md.
 *
 * Randomness exists only in packs. The odds below are the exact table the app
 * shows before opening and the table the server rolls from (with a crypto RNG
 * passed in as `rng`). BB Points can't be bought; cards trade only card-for-card (card-trade.ts).
 */
import { SPORT_XP_SCALE, tierFor, tierIndex, type CardSport, type CardTier } from "./cards";

/* --------------------------------------------------------------- finishes */

/**
 * Print finishes, lowest to highest. The finish is the rarity: it decides the
 * foil the card is printed with.
 *   base       matte print, satin on the frame and number
 *   holo       diffraction rainbow bands across the card
 *   refractor  fine prismatic crosshatch
 *   ice        "Etch": shattered-glass foil, every shard its own angle
 *   glass      "Stained Glass": a gothic window of leaded cathedral glass (/150)
 *   nebula     deep space with a planet, shooting stars and a rare UFO (/99)
 *   goldfoil   metallic gold stamping on frame, number, name and seals
 *   molten     cracked basalt, lava and a dripping molten-gold number (/25)
 *   super      "Apex": full-art foil (/10)
 *   moment     a Moment drop (its own pool)
 *   black      "Black 1/1": black chrome, gold leaf, diamond border — one copy per game
 * Older pulls were migrated in 0181: standard→base, foil→holo, gold→goldfoil.
 */
export const FINISHES = ["base", "holo", "refractor", "ice", "glass", "nebula", "goldfoil", "molten", "super", "moment", "black"] as const;
export type Finish = (typeof FINISHES)[number];

/** Names as printed on the Cards 3.0 cards (lib/finish3.ts NAME3); the ids stay as they were. */
export const FINISH_LABEL: Record<Finish, string> = {
  base: "Base",
  holo: "Chrome",
  refractor: "Prism",
  ice: "Etch",
  glass: "Stained Glass",
  nebula: "Nebula",
  goldfoil: "Gold",
  molten: "Molten",
  super: "Apex",
  moment: "Moment",
  black: "Black 1/1",
};

/** Chance per Set Card slot. Sums to 1. Printed on every pack. */
export const FINISH_ODDS: Record<Finish, number> = {
  base: 0.6701, holo: 0.18, refractor: 0.07, ice: 0.03, glass: 0.02, nebula: 0.013, goldfoil: 0.009, molten: 0.004, super: 0.0015, moment: 0.002, black: 0.0004,
};

/** Minimum BB Score for a game to be in each finish's pool. Moments come from Moment drops. */
export const FINISH_POOL_MIN: Record<Exclude<Finish, "moment">, number> = { base: 30, holo: 60, refractor: 68, ice: 74, glass: 76, nebula: 79, goldfoil: 82, molten: 85, super: 88, black: 88 };

/** Copies printed per game for the numbered finishes. Base, Chrome and Prism are unlimited. */
export const PRINT_RUN: Partial<Record<Finish, number>> = { ice: 250, glass: 150, nebula: 99, goldfoil: 50, molten: 25, super: 10, moment: 10, black: 1 };
/** Numbered finishes, rarest first: the order a sold-out print steps down through. */
export const NUMBERED_STEP_DOWN: Finish[] = ["black", "super", "molten", "goldfoil", "nebula", "glass", "ice"];
/** @deprecated use PRINT_RUN.goldfoil */
export const GOLD_PRINT = 50;
export const MOMENT_PACK_COPIES = 5;

export const FINISH_XP_MULT: Record<Finish, number> = { base: 1, holo: 1.5, refractor: 1.8, ice: 2.2, glass: 2.3, nebula: 2.4, goldfoil: 2.5, molten: 3.2, super: 4, moment: 5, black: 5 };

/** Legacy finish names still found in old client caches or URLs. */
export function normalizeFinish(f: string): Finish {
  if (f === "standard") return "base";
  if (f === "foil") return "holo";
  if (f === "gold") return "goldfoil";
  return (FINISHES as readonly string[]).includes(f) ? (f as Finish) : "base";
}

export function finishRank(f: Finish): number {
  return FINISHES.indexOf(f);
}

/** One finish down, used when a pool is empty or sold out. Moment and Black step down to Apex. */
export function finishBelow(f: Finish): Finish | null {
  if (f === "black" || f === "moment") return "super";
  const i = finishRank(f);
  return i > 0 ? FINISHES[i - 1]! : null;
}

/* ------------------------------------------------------------------ packs */

export const PACK_SET_CARDS = 3;

/**
 * Pack kinds. NFL is split into Offense (QB, RB, WR/TE, K) and Defense packs;
 * offensive linemen are never in packs (box scores carry no stats for them).
 * Defense packs cost 75 less.
 */
export const PACK_KINDS = ["nba", "nfl_off", "nfl_def"] as const;
export type PackKind = (typeof PACK_KINDS)[number];

export const PACK_KIND_LABEL: Record<PackKind, string> = { nba: "NBA", nfl_off: "NFL Offense", nfl_def: "NFL Defense" };
export const PACK_KIND_SHORT: Record<PackKind, string> = { nba: "NBA", nfl_off: "Offense", nfl_def: "Defense" };

export const PACK_PRICES: Record<PackKind, number> = { nba: 250, nfl_off: 250, nfl_def: 175 };
/** Lowest pack price per sport (kept for older callers). */
export const PACK_PRICE: Record<CardSport, number> = { nfl: 175, nba: 250 };

export function packSport(kind: PackKind): CardSport {
  return kind === "nba" ? "nba" : "nfl";
}

export function isPackKind(k: string): k is PackKind {
  return (PACK_KINDS as readonly string[]).includes(k);
}

/** BB Score position groups allowed in each pack. NFL positions come from footballPosition(): QB, RB, WR (incl. TE), K, DEF. */
const OFFENSE = new Set(["QB", "RB", "FB", "WR", "TE", "K", "PK"]);
const DEFENSE = new Set(["DEF", "DE", "DT", "NT", "DL", "EDGE", "LB", "OLB", "ILB", "MLB", "CB", "S", "FS", "SS", "DB", "SAF"]);

export function positionInPack(kind: PackKind, position: string): boolean {
  if (kind === "nba") return true;
  const p = position.toUpperCase();
  return kind === "nfl_off" ? OFFENSE.has(p) : DEFENSE.has(p);
}
export const FREE_PACKS_PER_DAY = 1;
export const BOUGHT_PACKS_PER_DAY = 5;

/** Bad-luck protection: Chrome+ after 2 packs without one; Gold+ on the 20th pack without one. */
export const FOIL_PITY = 2;
export const GOLD_PITY = 20;

/** Set Points for a duplicate, and the cost to make a Standard card you're missing. */
export const DUPE_POINTS: Record<Finish, number> = { base: 5, holo: 15, refractor: 20, ice: 30, glass: 35, nebula: 40, goldfoil: 50, molten: 75, super: 100, moment: 150, black: 250 };
export const CRAFT_COST = 40;

export interface PityState {
  /** Packs opened in a row with no Chrome or better. */
  sinceFoil: number;
  /** Packs opened in a row with no Gold or better. */
  sinceGold: number;
}

export function pityStatus(p: PityState) {
  return {
    foilGuaranteed: p.sinceFoil >= FOIL_PITY,
    goldGuaranteed: p.sinceGold >= GOLD_PITY - 1,
    /** Packs until a Gold is guaranteed, counting the next one (1 = next pack). */
    goldIn: Math.max(1, GOLD_PITY - p.sinceGold),
  };
}

/** Pity counters after a pack with these finishes. */
export function nextPity(p: PityState, finishes: Finish[]): PityState {
  const best = Math.max(...finishes.map(finishRank), 0);
  return {
    sinceFoil: best >= finishRank("holo") ? 0 : p.sinceFoil + 1,
    sinceGold: best >= finishRank("goldfoil") ? 0 : p.sinceGold + 1,
  };
}

export type Rng = () => number;

/** One finish from the published odds. */
export function rollFinish(rng: Rng, odds: Record<Finish, number> = FINISH_ODDS): Finish {
  let r = rng();
  for (const f of [...FINISHES].reverse()) {
    if (r < odds[f]) return f;
    r -= odds[f];
  }
  return "base";
}

/* ------------------------------------------------------------- odds boost */

/** Site admin's per-person pack boost (card_odds_boosts). */
export interface OddsBoost {
  /** Every finish above Base is this many times likelier (1 = normal). */
  luck: number;
  /** The best card in each pack is at least this finish. */
  floor: Finish | null;
  /** Inserts are this many times likelier (1 = normal). */
  inserts: number;
}

export const LUCK_STEPS = [1, 2, 3, 5, 10, 25, 50] as const;
export const INSERT_STEPS = [1, 2, 5, 10, 25] as const;
export const FLOOR_STEPS: Array<Finish | null> = [null, "holo", "refractor", "ice", "glass", "nebula", "goldfoil", "molten", "super", "black"];

/**
 * The odds table with luck applied: every finish above Base is `luck`× likelier.
 * The rarest finishes get the full multiplier first; if the total would pass 98%,
 * the common finishes (Chrome, Prism) absorb the cap, and Base keeps the rest
 * (at least 2%). Sums to 1.
 */
export function boostedOdds(luck: number): Record<Finish, number> {
  const l = Math.max(1, Math.min(100, Number.isFinite(luck) ? luck : 1));
  if (l === 1) return FINISH_ODDS;
  const out = { ...FINISH_ODDS };
  let used = 0;
  for (const f of [...FINISHES].reverse()) {
    if (f === "base") continue;
    const v = Math.min(FINISH_ODDS[f] * l, Math.max(0, 0.98 - used));
    out[f] = v;
    used += v;
  }
  out.base = 1 - used;
  return out;
}

export function rollPackFinishes(rng: Rng, pity: PityState, boost?: OddsBoost | null): Finish[] {
  const odds = boost ? boostedOdds(boost.luck) : FINISH_ODDS;
  const out = Array.from({ length: PACK_SET_CARDS }, () => rollFinish(rng, odds));
  const best = Math.max(...out.map(finishRank));
  const status = pityStatus(pity);
  const last = out.length - 1;
  if (status.goldGuaranteed && best < finishRank("goldfoil")) out[last] = "goldfoil";
  else if (status.foilGuaranteed && best < finishRank("holo")) out[last] = "holo";
  // A boost floor raises the best card when the roll (and the guarantees) came in lower.
  if (boost?.floor && Math.max(...out.map(finishRank)) < finishRank(boost.floor)) out[last] = boost.floor;
  return out;
}

/* ------------------------------------------------------------- gift packs */

/** Finishes a site-admin gift pack can guarantee (best card, or every card). */
export const GIFT_FLOORS = ["holo", "refractor", "ice", "glass", "nebula", "goldfoil", "molten", "super", "moment", "black"] as const satisfies readonly Finish[];
export type GiftFloor = (typeof GIFT_FLOORS)[number];

export function isGiftFloor(f: string | null | undefined): f is GiftFloor {
  return (GIFT_FLOORS as readonly string[]).includes(String(f));
}

/** A site-admin gift pack (pack_gifts, 0238). kind null = the person picks the sport when opening (Regular only). */
export interface GiftPack {
  id: string;
  userId: string;
  kind: PackKind | null;
  type: "regular" | "team" | "player";
  /** Team code or athlete id for Team / Player gifts. */
  target: string;
  targetLabel: string;
  floor: GiftFloor | null;
  allFloor: boolean;
  note: string;
  createdAt: string;
  openedAt: string | null;
  packId: string | null;
  /** Juiced odds: every finish above Base is this many times likelier (1 = normal). Gift boxes set it. */
  luck?: number;
}

/** "Every card" gifts: any card that rolled below the floor is raised to it. */
export function raiseAll(finishes: Finish[], floor: Finish): Finish[] {
  return finishes.map((f) => (finishRank(f) < finishRank(floor) ? floor : f));
}

/** The higher of two floors (either may be missing). */
export function higherFloor(a: Finish | null | undefined, b: Finish | null | undefined): Finish | null {
  if (!a) return b ?? null;
  if (!b) return a;
  return finishRank(a) >= finishRank(b) ? a : b;
}

/** A gift pack's name, e.g. "Black 1/1 pack", "All-Molten pack", "Lakers Team pack". */
export function giftPackName(g: { floor: Finish | null; allFloor: boolean; type: "regular" | "team" | "player"; targetLabel?: string | null }): string {
  const what = g.type === "team" ? `${g.targetLabel || "Team"} Team pack` : g.type === "player" ? `${g.targetLabel || "Player"} pack` : "pack";
  if (!g.floor) return g.type === "regular" ? "Gift pack" : what;
  const fin = FINISH_LABEL[g.floor];
  if (g.type === "regular") return g.allFloor ? `All-${fin} pack` : `${fin} pack`;
  return `${what} · ${g.allFloor ? `all ${fin}` : `${fin}+`}`;
}

/** What a gift pack promises, in one line. */
export function giftPackPromise(g: { floor: Finish | null; allFloor: boolean }): string {
  if (!g.floor) return "Normal odds, free.";
  const fin = FINISH_LABEL[g.floor];
  if (g.floor === "black") return g.allFloor ? "Every card a Black 1/1 (or the rarest left)." : "A Black 1/1 guaranteed (or the rarest left).";
  return g.allFloor ? `Every card ${fin} or better.` : `Best card ${fin} or better.`;
}

export interface PoolGame {
  athleteId: string;
  gameId: string;
  bbScore: number;
  /** Set for Moment pool rows. */
  momentId?: string | undefined;
}

export type Pools<T extends PoolGame> = Record<Finish, T[]>;

/** Split eligible games into finish pools (an Apex-worthy game is also in every pool below it). */
export function buildPools<T extends PoolGame>(games: T[], moments: T[]): Pools<T> {
  const pool = (f: Exclude<Finish, "moment">) => games.filter((g) => g.bbScore >= FINISH_POOL_MIN[f]);
  return {
    base: pool("base"), holo: pool("holo"), refractor: pool("refractor"), ice: pool("ice"), glass: pool("glass"), nebula: pool("nebula"),
    goldfoil: pool("goldfoil"), molten: pool("molten"), super: pool("super"), black: pool("black"), moment: moments,
  };
}

/** Weighted pick (bigger games show up more often); Moments are equal weight. */
function pickFrom<T extends PoolGame>(rng: Rng, pool: T[], finish: Finish): T | null {
  if (!pool.length) return null;
  const weight = (g: T) => (finish === "moment" ? 1 : Math.max(1, g.bbScore) ** 2);
  const total = pool.reduce((a, g) => a + weight(g), 0);
  let r = rng() * total;
  for (const g of pool) {
    r -= weight(g);
    if (r <= 0) return g;
  }
  return pool[pool.length - 1]!;
}

export interface RolledCard<T extends PoolGame> {
  finish: Finish;
  game: T;
}

/**
 * Turn rolled finishes into cards. Each card drops a finish when its pool is
 * empty (or every candidate is excluded); the same player never appears twice
 * in one pack. `exclude` lets the server drop sold-out Gold/Moment prints.
 */
export function pickPackCards<T extends PoolGame>(
  rng: Rng,
  finishes: Finish[],
  pools: Pools<T>,
  exclude: (finish: Finish, g: T) => boolean = () => false,
  /** "athlete": one card per player (Regular, Team packs). "game": one card per game (Player packs). */
  uniqueBy: "athlete" | "game" = "athlete",
): Array<RolledCard<T>> {
  const used = new Set<string>();
  const key = (g: T) => (uniqueBy === "game" ? `${g.gameId}:${g.athleteId}` : g.athleteId);
  const out: Array<RolledCard<T>> = [];
  for (const rolled of finishes) {
    let f: Finish | null = rolled;
    while (f) {
      const finish: Finish = f;
      const pool = pools[finish].filter((g) => !used.has(key(g)) && !exclude(finish, g));
      const g = pickFrom(rng, pool, finish);
      if (g) { out.push({ finish, game: g }); used.add(key(g)); break; }
      f = finishBelow(finish);
    }
  }
  return out;
}

/* ------------------------------------------------------- Multiplier Cards */

export interface MultiplierStat {
  key: string;
  label: string;
  short: string;
  /** Box-score keys that count toward this stat. */
  keys: string[];
  /** Bonus XP per unit at ×1 (before the sport scale). */
  rate: number;
}

export const MULTIPLIER_STATS: Record<CardSport, MultiplierStat[]> = {
  nba: [
    { key: "pts", label: "Points", short: "PTS", keys: ["pts"], rate: 1.5 },
    { key: "reb", label: "Rebounds", short: "REB", keys: ["reb"], rate: 3 },
    { key: "ast", label: "Assists", short: "AST", keys: ["ast"], rate: 3.5 },
    { key: "stl", label: "Steals", short: "STL", keys: ["stl"], rate: 8 },
    { key: "blk", label: "Blocks", short: "BLK", keys: ["blk"], rate: 8 },
    { key: "fg3m", label: "3-Pointers", short: "3PM", keys: ["fg3m"], rate: 6 },
  ],
  nfl: [
    { key: "pass_yd", label: "Passing Yards", short: "PASS YDS", keys: ["pass_yd"], rate: 0.1 },
    { key: "pass_td", label: "Passing TDs", short: "PASS TD", keys: ["pass_td"], rate: 8 },
    { key: "rush_yd", label: "Rushing Yards", short: "RUSH YDS", keys: ["rush_yd"], rate: 0.25 },
    { key: "rec", label: "Receptions", short: "REC", keys: ["rec"], rate: 4 },
    { key: "rec_yd", label: "Receiving Yards", short: "REC YDS", keys: ["rec_yd"], rate: 0.25 },
    { key: "td", label: "Scrimmage TDs", short: "TD", keys: ["rush_td", "rec_td"], rate: 10 },
    { key: "sacks", label: "Sacks", short: "SACK", keys: ["sacks"], rate: 15 },
    { key: "takeaways", label: "Takeaways", short: "TAKE", keys: ["def_int", "fum_rec"], rate: 15 },
    { key: "tackles", label: "Tackles", short: "TKL", keys: ["tackles"], rate: 3 },
    { key: "pass_def", label: "Passes Defended", short: "PD", keys: ["pass_def"], rate: 7 },
    { key: "fgm", label: "Field Goals", short: "FG", keys: ["fgm", "fg_made"], rate: 6 },
  ],
};

/** Multiplier Cards come in three finishes: Base ×1.25, Chrome ×1.5, Gold ×2. */
export const MULTIPLIER_FINISHES = ["base", "holo", "goldfoil"] as const;
export type MultiplierFinish = (typeof MULTIPLIER_FINISHES)[number];
export const MULTIPLIER_ODDS: Record<MultiplierFinish, number> = { base: 0.75, holo: 0.2, goldfoil: 0.05 };
export const MULTIPLIER_STRENGTH: Record<MultiplierFinish, number> = { base: 1.25, holo: 1.5, goldfoil: 2 };
export function normalizeMultiplierFinish(f: string): MultiplierFinish {
  const n = normalizeFinish(f);
  return n === "goldfoil" || n === "super" || n === "moment" ? "goldfoil" : n === "base" ? "base" : "holo";
}

export function multiplierStat(sport: CardSport, key: string): MultiplierStat | null {
  return MULTIPLIER_STATS[sport].find((s) => s.key === key) ?? null;
}

/** Multiplier stats a pack can hold: Offense packs get offensive stats, Defense packs defensive ones. */
const DEFENSE_STATS = new Set(["sacks", "takeaways", "tackles", "pass_def"]);

export function multiplierStatsFor(kind: PackKind): MultiplierStat[] {
  if (kind === "nba") return MULTIPLIER_STATS.nba;
  return MULTIPLIER_STATS.nfl.filter((s) => (kind === "nfl_def" ? DEFENSE_STATS.has(s.key) : !DEFENSE_STATS.has(s.key)));
}

export function rollMultiplier(rng: Rng, sportOrKind: CardSport | PackKind): { stat: string; finish: MultiplierFinish; strength: number } {
  const stats = sportOrKind === "nfl" ? MULTIPLIER_STATS.nfl : multiplierStatsFor(sportOrKind === "nba" ? "nba" : sportOrKind);
  const stat = stats[Math.min(stats.length - 1, Math.floor(rng() * stats.length))]!.key;
  let r = rng();
  let finish: MultiplierFinish = "base";
  for (const f of ["goldfoil", "holo", "base"] as const) {
    if (r < MULTIPLIER_ODDS[f]) { finish = f; break; }
    r -= MULTIPLIER_ODDS[f];
  }
  return { stat, finish, strength: MULTIPLIER_STRENGTH[finish] };
}

/** Stat units a game produced for a Multiplier stat. */
export function statUnits(stat: MultiplierStat, stats: Record<string, number>): number {
  return stat.keys.reduce((a, k) => a + (typeof stats[k] === "number" && Number.isFinite(stats[k]) ? Math.max(0, stats[k]!) : 0), 0);
}

/** Bonus XP a Multiplier adds for one game. */
export function multiplierBonus(sport: CardSport, statKey: string, strength: number, stats: Record<string, number>): number {
  const stat = multiplierStat(sport, statKey);
  if (!stat) return 0;
  return round1(statUnits(stat, stats) * stat.rate * strength * SPORT_XP_SCALE[sport]);
}

/** Multiplier slots on a Player Card: 1, +1 at Gold, +1 at Diamond. */
export function multiplierSlots(tier: CardTier): number {
  const i = tierIndex(tier);
  return 1 + (i >= tierIndex("gold") ? 1 : 0) + (i >= tierIndex("diamond") ? 1 : 0);
}

/* ----------------------------------------------------------------- stamps */

export const STAMPS = {
  playoffs: "Playoff Game",
  primetime: "Primetime",
  pts50: "50-Point Game",
  pts40: "40-Point Game",
  tripledouble: "Triple-Double",
  reb20: "20 Rebounds",
  ast15: "15 Assists",
  blk7: "7 Blocks",
  stl6: "6 Steals",
  threes9: "9 Threes",
  pass400: "400 Yards",
  passtd5: "5 TD Passes",
  rush150: "150 Rushing",
  rec150: "150 Receiving",
  scrim200: "200 Scrimmage",
  td3: "3 Touchdowns",
  sacks3: "3 Sacks",
  deftd: "Defensive TD",
  int2: "2 Interceptions",
} as const;
export type StampKey = keyof typeof STAMPS;

export const MAX_STAMPS = 3;

/** Stamps a game earns, from its box score and game facts only. Biggest first, at most 3. */
export function stampsFor(sport: CardSport, s: Record<string, number>, facts: { playoff?: boolean; primetime?: boolean } = {}): StampKey[] {
  const n = (k: string) => (typeof s[k] === "number" && Number.isFinite(s[k]) ? s[k]! : 0);
  const out: StampKey[] = [];
  if (sport === "nba") {
    if (n("pts") >= 50) out.push("pts50");
    else if (n("pts") >= 40) out.push("pts40");
    if (["pts", "reb", "ast", "stl", "blk"].filter((k) => n(k) >= 10).length >= 3) out.push("tripledouble");
    if (n("reb") >= 20) out.push("reb20");
    if (n("ast") >= 15) out.push("ast15");
    if (n("blk") >= 7) out.push("blk7");
    if (n("stl") >= 6) out.push("stl6");
    if (n("fg3m") >= 9) out.push("threes9");
  } else {
    if (n("pass_yd") >= 400) out.push("pass400");
    if (n("pass_td") >= 5) out.push("passtd5");
    if (n("rush_yd") >= 150) out.push("rush150");
    if (n("rec_yd") >= 150) out.push("rec150");
    if (n("rush_yd") + n("rec_yd") >= 200 && n("rush_yd") < 150 && n("rec_yd") < 150) out.push("scrim200");
    if (n("rush_td") + n("rec_td") >= 3) out.push("td3");
    if (n("sacks") >= 3) out.push("sacks3");
    if (n("def_td") >= 1) out.push("deftd");
    if (n("def_int") >= 2) out.push("int2");
  }
  if (facts.playoff) out.unshift("playoffs");
  else if (facts.primetime) out.push("primetime");
  return out.slice(0, MAX_STAMPS);
}

/* ---------------------------------------------------------- collection XP */

export const SET_CARD_XP_RATE = 0.5;

/** XP one Set Card adds to that player's Player Card (before the collection multiplier). */
export function setCardXp(bbScore: number, finish: Finish, stamps: number): number {
  const base = Math.max(0, Number.isFinite(bbScore) ? bbScore : 0);
  return round1(base * SET_CARD_XP_RATE * FINISH_XP_MULT[finish] * (1 + 0.1 * Math.min(MAX_STAMPS, Math.max(0, stamps))));
}

/** +4% per extra card (max +40%) and +10% per extra set (max +30%). */
export function collectionMultiplier(cards: number, sets: number): number {
  if (cards <= 0) return 1;
  return round2(1 + Math.min(0.4, 0.04 * (cards - 1)) + Math.min(0.3, 0.1 * (Math.max(1, sets) - 1)));
}

export interface OwnedSetCard {
  setId: string;
  finish: Finish;
  bbScore: number;
  stamps: number;
}

export interface CollectionXp {
  xp: number;
  base: number;
  multiplier: number;
  cards: number;
  sets: number;
}

/** Collection XP from one player's Set Cards. */
export function collectionXp(cards: OwnedSetCard[]): CollectionXp {
  const base = round1(cards.reduce((a, c) => a + setCardXp(c.bbScore, c.finish, c.stamps), 0));
  const sets = new Set(cards.map((c) => c.setId)).size;
  const multiplier = collectionMultiplier(cards.length, sets);
  return { xp: round1(base * multiplier), base, multiplier, cards: cards.length, sets };
}

/** Did adding cards move a Player Card up a tier? */
export function tierChange(before: number, after: number): { from: CardTier; to: CardTier } | null {
  const from = tierFor(before);
  const to = tierFor(after);
  return tierIndex(to) > tierIndex(from) ? { from, to } : null;
}

/* ------------------------------------------------------------------- sets */

/** Designs a set can use (the six built first; more get added here). */
export const SET_DESIGNS = ["pinstripe", "rings", "circuit", "monolith", "halo", "wave"] as const;
export type SetDesign = (typeof SET_DESIGNS)[number];

/**
 * Every set is the same world — the team's city under a great arch — at a
 * different hour and weather, so sets read as one family and are still told
 * apart from across the binder.
 */
export const SET_DESIGN_LABEL: Record<SetDesign, string> = {
  pinstripe: "Golden Hour",
  rings: "Night Rain",
  circuit: "Neon",
  monolith: "First Light",
  halo: "Black & Gold",
  wave: "Heat",
};

export interface CardSetInfo {
  id: string;
  number: number;
  name: string;
  design: SetDesign;
  color: string;
  tagline: string;
  startsOn: string;
  endsOn: string;
  approved: boolean;
  legacy: boolean;
}

/** The live set on a date (approved, not legacy, window covers the date). */
export function activeSet<T extends Pick<CardSetInfo, "startsOn" | "endsOn" | "approved" | "legacy">>(sets: T[], day: string): T | null {
  return sets.filter((s) => s.approved && !s.legacy && s.startsOn <= day && day <= s.endsOn).sort((a, b) => b.startsOn.localeCompare(a.startsOn))[0] ?? null;
}

/** The next approved set after a date. */
export function nextSet<T extends Pick<CardSetInfo, "startsOn" | "approved" | "legacy">>(sets: T[], day: string): T | null {
  return sets.filter((s) => s.approved && !s.legacy && s.startsOn > day).sort((a, b) => a.startsOn.localeCompare(b.startsOn))[0] ?? null;
}

/* ------------------------------------------------------------ rotation */

/**
 * Set rotation can be paused from Set Studio. Paused = the live set's end is
 * pushed to HOLD_END (it stays live) and every later approved set waits in a
 * queue dated from QUEUE_START on, in order. Turning rotation back on keeps
 * the live set 14 more days, then each queued set runs back to back. The
 * dates themselves carry the state, so every reader (packs, store, prints)
 * keeps working through activeSet() unchanged.
 */
export const HOLD_END = "2099-12-31";
export const QUEUE_START = "2100-01-01";
export const ROTATION_DAYS = 14;

const plus = (day: string, n: number) => new Date(Date.parse(`${day}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
const span = (s: { startsOn: string; endsOn: string }) => Math.max(1, Math.round((Date.parse(`${s.endsOn}T12:00:00Z`) - Date.parse(`${s.startsOn}T12:00:00Z`)) / 86_400_000) + 1);

export const isHeld = (s: { endsOn: string }) => s.endsOn >= HOLD_END;
export const isQueued = (s: { startsOn: string }) => s.startsOn >= QUEUE_START;

/** Is rotation paused right now? (the live set is held) */
export function rotationPaused<T extends Pick<CardSetInfo, "startsOn" | "endsOn" | "approved" | "legacy">>(sets: T[], day: string) {
  const live = activeSet(sets, day);
  return Boolean(live && isHeld(live));
}

export interface SetDates { id: string; startsOn: string; endsOn: string }

/** Pause: hold the live set; queue every later approved set in order, keeping each one's length. */
export function pauseRotation(sets: CardSetInfo[], day: string): SetDates[] {
  const live = activeSet(sets, day);
  if (!live) return [];
  const later = sets.filter((s) => s.approved && !s.legacy && s.id !== live.id && s.startsOn > day && !isQueued(s)).sort((a, b) => a.startsOn.localeCompare(b.startsOn));
  const queued = sets.filter((s) => s.approved && !s.legacy && isQueued(s)).sort((a, b) => a.startsOn.localeCompare(b.startsOn));
  const out: SetDates[] = [{ id: live.id, startsOn: live.startsOn, endsOn: HOLD_END }];
  let cursor = queued.length ? plus(queued[queued.length - 1]!.endsOn, 1) : QUEUE_START;
  for (const s of later) { const len = span(s); out.push({ id: s.id, startsOn: cursor, endsOn: plus(cursor, len - 1) }); cursor = plus(cursor, len); }
  return out;
}

/** Resume: the live set runs 14 more days (counting today), then queued sets follow back to back. */
export function resumeRotation(sets: CardSetInfo[], day: string): SetDates[] {
  const live = activeSet(sets, day);
  const queued = sets.filter((s) => s.approved && !s.legacy && isQueued(s)).sort((a, b) => a.startsOn.localeCompare(b.startsOn));
  const out: SetDates[] = [];
  let cursor = plus(day, ROTATION_DAYS);
  if (live && isHeld(live)) out.push({ id: live.id, startsOn: live.startsOn, endsOn: plus(day, ROTATION_DAYS - 1) });
  else if (live) cursor = plus(live.endsOn, 1);
  for (const s of queued) { const len = span(s); out.push({ id: s.id, startsOn: cursor, endsOn: plus(cursor, len - 1) }); cursor = plus(cursor, len); }
  return out;
}

/** Days left in a set, counting today (ends at the end of its last Eastern day). */
export function daysLeft(endsOn: string, today: string): number {
  const ms = Date.parse(`${endsOn}T12:00:00Z`) - Date.parse(`${today}T12:00:00Z`);
  return Math.max(0, Math.round(ms / 86_400_000) + 1);
}

/** Short code printed on a Set Card, e.g. "CIR-07". */
export function setCode(name: string, number: number): string {
  const letters = name.replace(/[^A-Za-z]/g, "").slice(0, 3).toUpperCase() || "SET";
  return `${letters}-${String(number).padStart(2, "0")}`;
}

/* ---------------------------------------------------------------- helpers */

function round1(n: number) {
  return Math.round(n * 10) / 10;
}

function round2(n: number) {
  return Math.round(n * 100) / 100;
}

/* ------------------------------------------------------------------ names */

/** "S. Gilgeous-Alexander", "S.Gilgeous-Alexander", "S Gilgeous-Alexander": a first initial, not a first name. */
export function isShortName(name: string): boolean {
  const n = name.trim();
  return /^[A-Z]\.?\s*[A-Z][^\s]/.test(n) && /^[A-Z](\.|\s)/.test(n) && !/^[A-Z][a-z]/.test(n);
}

/** Pick the full name when we have one; never swap in a different player's name (last names must agree). */
export function bestName(current: string, full: string | undefined): string {
  const cur = current.trim();
  const f = (full ?? "").trim();
  if (!f) return cur;
  if (!cur) return f;
  if (!isShortName(cur)) return cur;
  const lastOf = (x: string) => x.replace(/\s+(jr\.?|sr\.?|ii|iii|iv|v)$/i, "").split(/\s+/).pop()!.toLowerCase();
  return lastOf(cur) === lastOf(f) ? f : cur;
}

/* ---------------------------------------------------------- rarity guide */

/** Set Cards in every pack. */
export const SET_CARDS_PER_PACK = 3;

/** How rare a finish is: chance per card, chance per pack, and "1 in N" for each (before guarantees). */
export function finishRarity(f: Finish) {
  const perCard = FINISH_ODDS[f];
  const perPack = 1 - (1 - perCard) ** SET_CARDS_PER_PACK;
  return {
    perCard,
    perPack,
    oneInCards: Math.max(1, Math.round(1 / perCard)),
    oneInPacks: Math.max(1, Math.round(1 / perPack)),
    printRun: PRINT_RUN[f] ?? null,
  };
}
