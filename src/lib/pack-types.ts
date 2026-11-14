/**
 * Pack types (pure, tested in pack-types.test.ts): Regular packs (random cards), Team packs
 * (one team's cards) and Player packs (one player's cards), plus the site-admin Pack
 * settings that drive all of them (site_settings `cards_pack_settings`).
 *
 * Targeted packs use the same odds as Regular unless the admin sets a luck for that type.
 * They skip the bad-luck guarantee by default (no building it up on cheap packs and cashing
 * it in on one player). Free packs, BB Level bonus packs and Vault packs are Regular only.
 */
import type { PackKind } from "./packs";
import { DEFAULT_BOX_SETTINGS, normalizeBoxSettings, type BoxSettings } from "./pack-boxes";
import type { CardSport } from "./cards";

export const PACK_TYPES = ["regular", "team", "player"] as const;
export type PackType = (typeof PACK_TYPES)[number];

export const PACK_TYPE_LABEL: Record<PackType, string> = { regular: "Regular", team: "Team", player: "Player" };

export function isPackType(v: unknown): v is PackType {
  return typeof v === "string" && (PACK_TYPES as readonly string[]).includes(v);
}

export interface TypeSettings {
  enabled: boolean;
  /** Daily limit on (false = unlimited). */
  limitOn: boolean;
  /** Packs a day (bought). */
  perDay: number;
  /** The daily limit counts each sport separately (NFL Offense and Defense share NFL's). */
  perSport: boolean;
  /** Price in BB Points by pack kind. */
  prices: Record<PackKind, number>;
  /** Every finish above Base is this many times likelier for everyone (1 = normal odds). */
  luck: number;
  /** Counts toward (and can trigger) the Holo+/Gold Foil+ guarantees. */
  pity: boolean;
  /** Inserts (City, Boom, Duo, Rookie, Milestone, Holiday) can replace a card. */
  inserts: boolean;
  /** Moment cards can be pulled. */
  moments: boolean;
  /** Black 1/1s can be pulled. */
  black: boolean;
}

export interface PackSettings {
  regular: TypeSettings;
  team: TypeSettings;
  player: TypeSettings & {
    /** You must own the player's Player Card to open his pack. */
    requireCard: boolean;
    /** Card-worthy games (BB Score 30+) this season a player needs to have a pack. */
    minGames: number;
  };
  /** The free daily pack is limited (false = unlimited free packs). */
  freeOn: boolean;
  freePerDay: number;
  /** The limits apply to the site admin's account too (false = unlimited for the admin). */
  adminOn: boolean;
  /** One cap on bought packs a day across every type. */
  totalOn: boolean;
  totalPerDay: number;
  /** Pack boxes (10 / 20 packs at a discount). */
  boxes: BoxSettings;
}

const REGULAR_PRICES: Record<PackKind, number> = { nba: 250, nfl_off: 250, nfl_def: 175 };

export const DEFAULT_PACK_SETTINGS: PackSettings = {
  regular: { enabled: true, limitOn: true, perDay: 5, perSport: false, prices: { ...REGULAR_PRICES }, luck: 1, pity: true, inserts: true, moments: true, black: true },
  team: { enabled: true, limitOn: true, perDay: 3, perSport: true, prices: { nba: 350, nfl_off: 350, nfl_def: 275 }, luck: 1, pity: false, inserts: true, moments: true, black: true },
  player: {
    enabled: true, limitOn: true, perDay: 2, perSport: false, prices: { nba: 500, nfl_off: 500, nfl_def: 500 }, luck: 1, pity: false, inserts: true, moments: false, black: true,
    requireCard: false, minGames: 3,
  },
  freeOn: true,
  freePerDay: 1,
  adminOn: true,
  totalOn: false,
  totalPerDay: 10,
  boxes: DEFAULT_BOX_SETTINGS,
};

const int = (v: unknown, lo: number, hi: number, d: number) => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : d;
};
const num = (v: unknown, lo: number, hi: number, d: number) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.max(lo, Math.min(hi, Math.round(n * 100) / 100)) : d;
};
const bool = (v: unknown, d: boolean) => (typeof v === "boolean" ? v : d);
const obj = (v: unknown) => (v && typeof v === "object" ? (v as Record<string, unknown>) : {});

function normalizeType(raw: unknown, d: TypeSettings): TypeSettings {
  const v = obj(raw);
  const p = obj(v["prices"]);
  return {
    enabled: bool(v["enabled"], d.enabled),
    limitOn: bool(v["limitOn"], d.limitOn),
    perDay: int(v["perDay"], 0, 100, d.perDay),
    perSport: bool(v["perSport"], d.perSport),
    prices: { nba: int(p["nba"], 1, 100_000, d.prices.nba), nfl_off: int(p["nfl_off"], 1, 100_000, d.prices.nfl_off), nfl_def: int(p["nfl_def"], 1, 100_000, d.prices.nfl_def) },
    luck: num(v["luck"], 1, 100, d.luck),
    pity: bool(v["pity"], d.pity),
    inserts: bool(v["inserts"], d.inserts),
    moments: bool(v["moments"], d.moments),
    black: bool(v["black"], d.black),
  };
}

/**
 * Settings from site_settings. `legacy` is the older `cards_pack_limits` switches
 * ({ boughtOn, freeOn, adminOn }), used only until Pack settings are saved once.
 */
export function normalizePackSettings(raw: unknown, legacy?: unknown): PackSettings {
  const d = DEFAULT_PACK_SETTINGS;
  const v = obj(raw);
  const old = obj(legacy);
  const hasNew = raw != null && typeof raw === "object";
  const regular = normalizeType(v["regular"], d.regular);
  if (!hasNew && typeof old["boughtOn"] === "boolean") regular.limitOn = old["boughtOn"] as boolean;
  const pl = obj(v["player"]);
  return {
    regular,
    team: normalizeType(v["team"], d.team),
    player: { ...normalizeType(v["player"], d.player), requireCard: bool(pl["requireCard"], d.player.requireCard), minGames: int(pl["minGames"], 1, 30, d.player.minGames) },
    freeOn: bool(v["freeOn"], hasNew ? d.freeOn : bool(old["freeOn"], d.freeOn)),
    freePerDay: int(v["freePerDay"], 0, 20, d.freePerDay),
    adminOn: bool(v["adminOn"], hasNew ? d.adminOn : typeof old["adminOn"] === "boolean" ? (old["adminOn"] as boolean) : !old["adminUnlimited"]),
    totalOn: bool(v["totalOn"], d.totalOn),
    totalPerDay: int(v["totalPerDay"], 1, 200, d.totalPerDay),
    boxes: normalizeBoxSettings(v["boxes"]),
  };
}

export const UNLIMITED_PACKS = 999;

export interface OpenCount {
  free: boolean;
  type: PackType;
  sport: string;
}

/** Bought packs of a type already opened today (in the scope that type's limit counts). */
export function usedToday(opens: OpenCount[], type: PackType, sport: CardSport, perSport: boolean): number {
  return opens.filter((o) => !o.free && o.type === type && (!perSport || o.sport === sport)).length;
}

/** Bought packs of any type today (for the total cap). */
export function boughtToday(opens: OpenCount[]): number {
  return opens.filter((o) => !o.free).length;
}

/**
 * Daily allowance for one type and sport. Regular packs add the BB Level perk (`levelBought`).
 * `unlimitedAccount` is the admin with "Limits for me" off.
 */
export function typeLimit(s: PackSettings, type: PackType, levelBought = 0, unlimitedAccount = false): number {
  const t = s[type];
  if (unlimitedAccount || !t.limitOn) return UNLIMITED_PACKS;
  return t.perDay + (type === "regular" ? levelBought : 0);
}

export function totalLimit(s: PackSettings, unlimitedAccount = false): number {
  return unlimitedAccount || !s.totalOn ? 0 : s.totalPerDay;
}

/** How many more of this type can be opened today (also capped by the total). */
export function packsLeft(s: PackSettings, type: PackType, sport: CardSport, opens: OpenCount[], levelBought = 0, unlimitedAccount = false): number {
  const lim = typeLimit(s, type, levelBought, unlimitedAccount);
  const left = Math.max(0, lim - usedToday(opens, type, sport, s[type].perSport));
  const total = totalLimit(s, unlimitedAccount);
  return total > 0 ? Math.min(left, Math.max(0, total - boughtToday(opens))) : left;
}

/* ---------------------------------------------------------------- targets */

const TEAM_RE = /^[A-Z0-9]{2,4}$/;
const ATHLETE_RE = /^[0-9A-Za-z_-]{1,40}$/;

export function validTarget(type: PackType, target: string | null | undefined): boolean {
  if (type === "regular") return !target;
  if (!target) return false;
  return type === "team" ? TEAM_RE.test(target) : ATHLETE_RE.test(target);
}

/** Pool rows a targeted pack may draw from. */
export function inTarget(type: PackType, target: string | null | undefined, row: { teamCode: string; athleteId: string }): boolean {
  if (type === "regular" || !target) return true;
  return type === "team" ? row.teamCode.toUpperCase() === target.toUpperCase() : row.athleteId === target;
}

/** Combined luck: the type's luck for everyone × a person's boost (when it applies to this type). */
export function combinedLuck(typeLuck: number, boostLuck: number | null | undefined): number {
  return Math.max(1, Math.min(100, Math.round((typeLuck || 1) * (boostLuck || 1) * 100) / 100));
}

/** Does a person's boost cover this pack type? (null/empty list = every type) */
export function boostCovers(types: readonly string[] | null | undefined, type: PackType): boolean {
  return !types || types.length === 0 || types.includes(type);
}
