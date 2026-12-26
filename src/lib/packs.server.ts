/**
 * Cards 2.0 server I/O: sets, pack rolls, binder, crafting, Multiplier Cards and
 * collection XP. Pure rules live in packs.ts; atomic writes in the SQL functions
 * pack_commit / pack_craft / multiplier_apply / multiplier_remove (0179).
 *
 * Rolls use crypto randomness from the same odds table the app shows. Players
 * are matched by athlete ID, never names.
 */
import { isShowcase } from "./showcase";
import { pagedQuery } from "@/lib/paged-read";
import {
  BOUGHT_PACKS_PER_DAY,
  CRAFT_COST,
  DUPE_POINTS,
  FINISH_POOL_MIN,
  FREE_PACKS_PER_DAY,
  FINISHES,
  PRINT_RUN,
  normalizeFinish,
  finishBelow,
  bestName,
  isShortName,
  normalizeMultiplierFinish,
  PACK_KINDS,
  PACK_PRICES,
  packSport,
  positionInPack,
  type PackKind,
  activeSet,
  isHeld,
  isQueued,
  buildPools,
  raiseAll,
  higherFloor,
  type GiftPack,
  collectionXp,
  multiplierBonus,
  nextSet,
  pickPackCards,
  rollMultiplier,
  rollPackFinishes,
  setCardXp,
  stampsFor,
  type CardSetInfo,
  type CollectionXp,
  type Finish,
  type MultiplierFinish,
  type PoolGame,
  type SetDesign,
  type StampKey,
} from "./packs";
import { CARD_SPORTS, isPrimetime, tierFor, type CardSport } from "./cards";
import { PLAYER_PACK_LUCK } from "./card-pay";
import type { VaultFloor } from "./points";
import { distinctForCollection } from "./card-trade";
import {
  PACK_TYPES,
  UNLIMITED_PACKS,
  boostCovers,
  combinedLuck,
  inTarget,
  normalizePackSettings,
  packsLeft,
  typeLimit,
  totalLimit,
  validTarget,
  type OpenCount,
  type PackSettings,
  type PackType,
} from "./pack-types";
import {
  ALERT_FINISHES,
  CITY_MIN,
  ROOKIE_MIN,
  TOP_PULL_FINISHES,
  boomStat,
  comparePulls,
  duoPairs,
  holidayFor,
  holidayWindow,
  isBoomGame,
  milestoneFor,
  normalizeCardType,
  rollInsert,
  type CardType,
  type InsertType,
} from "./card-types";

/* eslint-disable @typescript-eslint/no-explicit-any */

async function admin(): Promise<any> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

function chunks<T>(rows: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < rows.length; i += size) out.push(rows.slice(i, i + size));
  return out;
}

/** Crypto-backed RNG in [0, 1). */
export function cryptoRng(): () => number {
  const buf = new Uint32Array(64);
  let i = buf.length;
  return () => {
    if (i >= buf.length) { crypto.getRandomValues(buf); i = 0; }
    return buf[i++]! / 4294967296;
  };
}

export async function today(): Promise<string> {
  const { easternDayKey } = await import("./sports-config");
  return easternDayKey();
}

/* -------------------------------------------------------------- expansion */

let READY: { ok: boolean; at: number } | null = null;
/**
 * Whether migration 0186 (new finishes, card types, Top pulls) is applied. Until
 * it is, packs roll the older ladder (new finishes map down) and make no inserts,
 * so a Publish before "apply pending migrations" never breaks pack opening.
 */
export async function expansionReady(db: any): Promise<boolean> {
  if (READY && Date.now() - READY.at < (READY.ok ? 3_600_000 : 60_000)) return READY.ok;
  const { error } = await db.from("set_prints").select("card_type").limit(1);
  READY = { ok: !error, at: Date.now() };
  return READY.ok;
}
let TRADING: { ok: boolean; at: number } | null = null;
/**
 * Is the card-trading migration (0231: spare copies, Moment locks, trade block) applied?
 * Until it is, binders read the older columns and Moments count as owned (no locking yet).
 */
export async function tradingReady(db: any): Promise<boolean> {
  if (TRADING && Date.now() - TRADING.at < (TRADING.ok ? 3_600_000 : 60_000)) return TRADING.ok;
  const { error } = await db.from("user_set_cards").select("locked_at, on_block, trades").limit(1);
  TRADING = { ok: !error, at: Date.now() };
  return TRADING.ok;
}

let PACK_TYPES_READY: { ok: boolean; at: number } | null = null;
/** Is the Team/Player packs migration (0234: pack_opens.pack_type, pack_commit2) applied? */
export async function packTypesReady(db: any): Promise<boolean> {
  if (PACK_TYPES_READY && Date.now() - PACK_TYPES_READY.at < (PACK_TYPES_READY.ok ? 3_600_000 : 60_000)) return PACK_TYPES_READY.ok;
  const { error } = await db.from("pack_opens").select("pack_type, target").limit(1);
  PACK_TYPES_READY = { ok: !error, at: Date.now() };
  return PACK_TYPES_READY.ok;
}

let RESUME_READY: { ok: boolean; at: number } | null = null;
/** Is migration 0238 applied (pack_opens.reveal / revealed_at / gift_id, pack_gifts, pack_commit_gift)? */
export async function resumeReady(db: any): Promise<boolean> {
  if (RESUME_READY && Date.now() - RESUME_READY.at < (RESUME_READY.ok ? 3_600_000 : 60_000)) return RESUME_READY.ok;
  const { error } = await db.from("pack_opens").select("reveal, revealed_at, gift_id").limit(1);
  RESUME_READY = { ok: !error, at: Date.now() };
  return RESUME_READY.ok;
}

/** The pre-0186 equivalent of a new finish. */
const LEGACY_FINISH: Partial<Record<Finish, Finish>> = { glass: "ice", nebula: "ice", molten: "goldfoil", black: "super" };

/* ------------------------------------------------------------------- sets */

export function toSet(r: any): CardSetInfo {
  return {
    id: String(r.id),
    number: Number(r.number),
    name: String(r.name),
    design: r.design as SetDesign,
    color: String(r.color),
    tagline: String(r.tagline ?? ""),
    startsOn: String(r.starts_on),
    endsOn: String(r.ends_on),
    approved: Boolean(r.approved),
    legacy: Boolean(r.legacy),
  };
}

export async function loadSets(db: any, includeUnapproved = false): Promise<CardSetInfo[]> {
  let q = db.from("card_sets").select("id, number, name, design, color, tagline, starts_on, ends_on, approved, legacy").order("starts_on", { ascending: true });
  if (!includeUnapproved) q = q.eq("approved", true);
  const { data } = await q;
  return ((data ?? []) as any[]).map(toSet);
}

/** The set a game date belongs to (live window), else Founders. */
export function setForDate(sets: CardSetInfo[], date: string): CardSetInfo | null {
  return activeSet(sets, date) ?? sets.find((s) => s.id === "founders") ?? null;
}

/* ------------------------------------------------------------------ pools */

export interface PoolRow extends PoolGame {
  sport: CardSport;
  athleteName: string;
  teamCode: string;
  position: string;
  gameDate: string;
  statLine: Record<string, number>;
}

/** Games sampled at random per pack from the whole season (each game equally likely), plus a few from the last week. */
const SEASON_SAMPLE = 14;
const RECENT_SAMPLE = 4;

/** First day of the season in progress (NFL from August, NBA from October). */
export function seasonFloor(sport: CardSport, day: string): string {
  const open = sport === "nfl" ? 8 : 10;
  const [y, m] = day.split("-").map(Number);
  const year = (m ?? 1) >= open ? (y ?? 2026) : (y ?? 2026) - 1;
  return `${year}-${String(open).padStart(2, "0")}-01`;
}

/** Pick n distinct items at random. */
function sample<T>(rng: () => number, items: T[], n: number): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j]!, a[i]!]; }
  return a.slice(0, n);
}

/** Every final regular-season and playoff game this season, oldest first (preseason left out). */
async function seasonGames(db: any, sport: CardSport, from: string, to: string): Promise<Array<{ id: string; date: string }>> {
  const out: Array<{ id: string; date: string }> = [];
  for (let page = 0; page < 3; page++) {
    const { data } = await db
      .from("sport_games")
      .select("external_id, game_date, season_type")
      .eq("sport", sport)
      .eq("status", "post")
      .gte("game_date", from)
      .lte("game_date", to)
      .order("game_date", { ascending: true })
      .range(page * 1000, page * 1000 + 999);
    const rows = (data ?? []) as any[];
    for (const r of rows) if (!/pre|all.?star|exhibition/i.test(String(r.season_type ?? ""))) out.push({ id: String(r.external_id), date: String(r.game_date) });
    if (rows.length < 1000) break;
  }
  return out;
}

/**
 * Eligible games for a pack: the whole season so far. Everyday cards come from a
 * fresh random draw of games across the season (so October games show up as often
 * as last night's), and the rare finishes draw from every big game of the season.
 */
export async function poolFor(db: any, kind: PackKind, _set: CardSetInfo, day: string, rng: () => number = cryptoRng(), target?: { type: PackType; value: string } | null) {
  const sport = packSport(kind);
  const from = seasonFloor(sport, day);
  const toRow = (r: any): PoolRow => ({
    sport,
    athleteId: String(r.athlete_id),
    gameId: String(r.external_game_id),
    bbScore: Number(r.bb_score),
    athleteName: r.athlete_name ?? "",
    teamCode: r.team_code ?? "",
    position: r.position ?? "",
    gameDate: String(r.game_date),
    statLine: (r.stat_line ?? {}) as Record<string, number>,
  });
  const COLS = "athlete_id, athlete_name, team_code, position, external_game_id, game_date, bb_score, stat_line";
  const base = () => db.from("player_game_scores").select(COLS).eq("sport", sport).eq("is_final", true);

  const season = await seasonGames(db, sport, from, day);
  const allowed = new Set(season.map((g) => g.id));
  // Team and Player packs: every card-worthy game of that team or player this season.
  if (target && target.type !== "regular") {
    let q = base().gte("game_date", from).lte("game_date", day).gte("bb_score", FINISH_POOL_MIN.base);
    q = target.type === "team" ? q.eq("team_code", target.value.toUpperCase()) : q.eq("athlete_id", target.value);
    const { data } = await pagedQuery(q.order("game_date", { ascending: false }), 2000);
    const games = ((data ?? []) as any[]).map(toRow).filter((g) => (allowed.size === 0 || allowed.has(g.gameId)) && positionInPack(kind, g.position));
    let mq = db.from("card_moments")
      .select("id, athlete_id, athlete_name, team_code, position, external_game_id, game_date, bb_score, stat_line, pack_copies, pack_pulled")
      .eq("sport", sport).gte("game_date", from).lte("game_date", day);
    mq = target.type === "team" ? mq.eq("team_code", target.value.toUpperCase()) : mq.eq("athlete_id", target.value);
    const { data: ms } = await mq.limit(200);
    const momentRows = ((ms ?? []) as any[])
      .filter((m) => Number(m.pack_pulled) < Number(m.pack_copies) && positionInPack(kind, String(m.position ?? "")))
      .map((m): PoolRow => ({ ...toRow(m), momentId: String(m.id) }));
    return buildPools(games, momentRows);
  }
  const weekAgo = new Date(Date.parse(`${day}T12:00:00Z`) - 7 * 86_400_000).toISOString().slice(0, 10);
  const recent = season.filter((g) => g.date >= weekAgo);
  const picks = new Set([...sample(rng, recent, RECENT_SAMPLE), ...sample(rng, season, SEASON_SAMPLE)].map((g) => g.id));

  const [everyday, big] = await Promise.all([
    picks.size
      ? base().in("external_game_id", [...picks]).gte("bb_score", FINISH_POOL_MIN.base).limit(1000)
      : Promise.resolve({ data: [] }),
    // Rare finishes: every big game this season (top 2,000 by BB Score).
    Promise.all([0, 1].map((page) =>
      base().gte("game_date", from).lte("game_date", day).gte("bb_score", FINISH_POOL_MIN.refractor)
        .order("bb_score", { ascending: false }).range(page * 1000, page * 1000 + 999))),
  ]);
  const seen = new Set<string>();
  let games: PoolRow[] = [];
  for (const r of [...((everyday.data ?? []) as any[]), ...big.flatMap((x: any) => (x.data ?? []) as any[])]) {
    const key = `${r.external_game_id}:${r.athlete_id}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const row = toRow(r);
    if ((allowed.size === 0 || allowed.has(row.gameId)) && positionInPack(kind, row.position)) games.push(row);
  }
  // Schedule not synced yet: fall back to the latest games this season by date.
  if (games.length < 40) {
    const { data } = await base().gte("game_date", from).lte("game_date", day).gte("bb_score", FINISH_POOL_MIN.base).order("game_date", { ascending: false }).limit(1000);
    games = ((data ?? []) as any[]).map(toRow).filter((g) => positionInPack(kind, g.position));
  }
  // Moment drops from the same window with pack copies left.
  const { data: moments } = await db
    .from("card_moments")
    .select("id, athlete_id, athlete_name, team_code, position, external_game_id, game_date, bb_score, stat_line, pack_copies, pack_pulled")
    .eq("sport", sport)
    .gte("game_date", from)
    .lte("game_date", day)
    .order("game_date", { ascending: false })
    .limit(500);
  const momentRows = ((moments ?? []) as any[])
    .filter((m) => Number(m.pack_pulled) < Number(m.pack_copies) && positionInPack(kind, String(m.position ?? "")))
    .map((m): PoolRow => ({
      sport,
      athleteId: String(m.athlete_id),
      gameId: String(m.external_game_id),
      bbScore: Number(m.bb_score),
      momentId: String(m.id),
      athleteName: m.athlete_name ?? "",
      teamCode: m.team_code ?? "",
      position: m.position ?? "",
      gameDate: String(m.game_date),
      statLine: (m.stat_line ?? {}) as Record<string, number>,
    }));
  return buildPools(games, momentRows);
}

/* ------------------------------------------------------------ odds boosts */

export interface BoostRow {
  userId: string;
  luck: number;
  floor: Finish | null;
  inserts: number;
  freePerDay: number | null;
  packsLeft: number | null;
  expiresAt: string | null;
  note: string;
  packsUsed: number;
  updatedAt: string;
  /** Pack types this boost covers (empty = every type). */
  packTypes: PackType[];
}

function toBoost(r: any): BoostRow {
  return {
    userId: String(r.user_id),
    luck: Number(r.luck ?? 1),
    floor: r.floor_finish ? normalizeFinish(String(r.floor_finish)) : null,
    inserts: Number(r.insert_boost ?? 1),
    freePerDay: r.free_per_day == null ? null : Number(r.free_per_day),
    packsLeft: r.packs_left == null ? null : Number(r.packs_left),
    expiresAt: r.expires_at ? String(r.expires_at) : null,
    note: String(r.note ?? ""),
    packsUsed: Number(r.packs_used ?? 0),
    updatedAt: String(r.updated_at ?? ""),
    packTypes: Array.isArray(r.pack_types) ? (r.pack_types as string[]).filter((t): t is PackType => (PACK_TYPES as readonly string[]).includes(t)) : [],
  };
}

/** Is this boost still running? (packs left, not expired) */
export function boostActive(b: BoostRow, now = Date.now()): boolean {
  if (b.packsLeft != null && b.packsLeft <= 0) return false;
  if (b.expiresAt && Date.parse(b.expiresAt) <= now) return false;
  return true;
}

/** One person's running boost, or null (also null before migration 0188). */
export async function activeBoost(db: any, userId: string): Promise<BoostRow | null> {
  const { data, error } = await db.from("card_odds_boosts").select("*").eq("user_id", userId).maybeSingle();
  if (error || !data) return null;
  const b = toBoost(data);
  return boostActive(b) ? b : null;
}

export async function listBoosts(db: any): Promise<Array<BoostRow & { username: string; displayName: string; active: boolean }>> {
  const { data, error } = await db.from("card_odds_boosts").select("*").order("updated_at", { ascending: false }).limit(200);
  if (error) throw new Error("BOOSTS_NOT_READY");
  const rows = ((data ?? []) as any[]).map(toBoost);
  if (!rows.length) return [];
  const { data: profiles } = await db.from("profiles").select("user_id, username, display_name").in("user_id", rows.map((r) => r.userId));
  const prof = new Map(((profiles ?? []) as any[]).map((p) => [p.user_id, p]));
  return rows.map((r) => ({ ...r, username: String(prof.get(r.userId)?.username ?? ""), displayName: String(prof.get(r.userId)?.display_name ?? ""), active: boostActive(r) }));
}

export async function saveBoost(db: any, adminId: string, b: { userId: string; luck: number; floor: Finish | null; inserts: number; freePerDay: number | null; packsLeft: number | null; expiresAt: string | null; note: string; packTypes?: PackType[] | undefined }) {
  const row: Record<string, unknown> = {
    user_id: b.userId, luck: b.luck, floor_finish: b.floor, insert_boost: b.inserts, free_per_day: b.freePerDay,
    packs_left: b.packsLeft, expires_at: b.expiresAt, note: b.note.slice(0, 120), packs_used: 0, created_by: adminId, updated_at: new Date().toISOString(),
  };
  // Every type = empty list. The column exists once 0234 is applied.
  if (await packTypesReady(db)) row["pack_types"] = b.packTypes && b.packTypes.length < PACK_TYPES.length ? b.packTypes : [];
  const { error } = await db.from("card_odds_boosts").upsert(row, { onConflict: "user_id" });
  if (error) throw new Error(error.message?.includes("card_odds_boosts") ? "BOOSTS_NOT_READY" : error.message);
}

export async function removeBoost(db: any, userId: string) {
  await db.from("card_odds_boosts").delete().eq("user_id", userId);
}

/** Count a pack against a boost (packs left down by one). */
async function useBoost(db: any, b: BoostRow) {
  await db.from("card_odds_boosts").update({
    packs_used: b.packsUsed + 1,
    ...(b.packsLeft != null ? { packs_left: Math.max(0, b.packsLeft - 1) } : {}),
  }).eq("user_id", b.userId);
}

/* ------------------------------------------------------------- limits */

const LIMITS_KEY = "cards_pack_limits";
const SETTINGS_KEY = "cards_pack_settings";

/** Older switch set, still read by the quick switches: each limit on (normal count) or off (unlimited). */
export interface PackLimits {
  /** Regular bought packs limited for everyone. */
  boughtOn: boolean;
  /** Free packs limited for everyone. */
  freeOn: boolean;
  /** The limits apply to the site admin's own account too. Off = unlimited for the admin. */
  adminOn: boolean;
}

const UNLIMITED = UNLIMITED_PACKS;

/** Pack settings (site_settings cards_pack_settings), falling back to the older limit switches. */
export async function packSettings(db: any): Promise<PackSettings> {
  const { data } = await db.from("site_settings").select("key, value").in("key", [SETTINGS_KEY, LIMITS_KEY]);
  const rows = (data ?? []) as Array<{ key: string; value: unknown }>;
  return normalizePackSettings(rows.find((r) => r.key === SETTINGS_KEY)?.value ?? null, rows.find((r) => r.key === LIMITS_KEY)?.value ?? null);
}

export async function savePackSettings(db: any, next: unknown): Promise<PackSettings> {
  const value = normalizePackSettings(next);
  const { error } = await db.from("site_settings").upsert({ key: SETTINGS_KEY, value, updated_at: new Date().toISOString() }, { onConflict: "key" });
  if (error) throw error;
  return value;
}

/** The quick switches, read from Pack settings. */
export async function packLimits(db: any): Promise<PackLimits> {
  const s = await packSettings(db);
  return { boughtOn: s.regular.limitOn, freeOn: s.freeOn, adminOn: s.adminOn };
}

export async function savePackLimits(db: any, next: PackLimits) {
  const s = await packSettings(db);
  await savePackSettings(db, { ...s, regular: { ...s.regular, limitOn: next.boughtOn }, freeOn: next.freeOn, adminOn: next.adminOn });
}

type Allowance = { free: number; bought: number; unlimited: boolean; bonus?: number; vaultToday?: number; levelBought?: number; adminUnlimited?: boolean };

/** The Regular-pack limits that apply to one person today (free and bought). */
export async function limitsFor(db: any, userId: string, settings?: PackSettings): Promise<Allowance> {
  const [s, boost] = await Promise.all([settings ? Promise.resolve(settings) : packSettings(db), activeBoost(db, userId).catch(() => null)]);
  if (boost?.freePerDay != null) {
    const base = await limitsWithout(db, userId, s);
    // Admin boost sets the free count outright; Vault opens today still add on top so they never use it up.
    return { ...base, free: boost.freePerDay + (base.vaultToday ?? 0), unlimited: base.unlimited };
  }
  return limitsWithout(db, userId, s);
}

async function limitsWithout(db: any, userId: string, s: PackSettings): Promise<Allowance> {
  if (!s.adminOn) {
    const { data: isAdmin } = await db.rpc("has_role", { _user_id: userId, _role: "admin" });
    if (isAdmin) return { free: UNLIMITED, bought: UNLIMITED, unlimited: true, levelBought: 0, adminUnlimited: true };
  }
  // BB Level perks (+1/+2 free a day, +1 bought a day) and saved bonus packs from level rewards.
  const { levelPackAllowance } = await import("./points.server");
  const extra = await levelPackAllowance(db, userId);
  return {
    // Vault packs opened today are counted as free opens by pack_commit, so they're added back here.
    free: s.freeOn ? s.freePerDay + extra.free + extra.bonus + extra.vaultToday : UNLIMITED,
    bought: typeLimit(s, "regular", extra.bought),
    unlimited: !s.freeOn && !s.regular.limitOn,
    bonus: s.freeOn ? extra.bonus : 0,
    vaultToday: s.freeOn ? extra.vaultToday : 0,
    levelBought: extra.bought,
    adminUnlimited: false,
  };
}

/** Today's opens for one person, with their type (older rows are Regular). */
async function opensToday(db: any, userId: string, day: string): Promise<OpenCount[]> {
  const [typed, gifts] = await Promise.all([packTypesReady(db), resumeReady(db)]);
  let q = db.from("pack_opens").select(typed ? "free, sport, pack_type" : "free, sport").eq("user_id", userId).eq("day", day);
  // Gift packs never count toward a daily limit.
  if (gifts) q = q.is("gift_id", null);
  const { data } = await q;
  return ((data ?? []) as any[]).map((o) => ({ free: Boolean(o.free), sport: String(o.sport), type: (typed && o.pack_type ? o.pack_type : "regular") as PackType }));
}

/** Numbered prints already at their run, keyed "finish:game:athlete". */
async function soldOutNumbered(db: any, setId: string, sport: CardSport, ready: boolean) {
  let q = db.from("set_prints").select("finish, external_game_id, athlete_id, pulled, print_run").eq("set_id", setId).eq("sport", sport).in("finish", ["ice", "glass", "nebula", "goldfoil", "molten", "super", "black"]);
  if (ready) q = q.eq("card_type", "base");
  const { data } = await pagedQuery(q, 5000);
  return new Set(((data ?? []) as any[]).filter((r) => Number(r.pulled) >= Number(r.print_run ?? PRINT_RUN[r.finish as Finish] ?? 50)).map((r) => `${r.finish}:${r.external_game_id}:${r.athlete_id}`));
}

/* ------------------------------------------------------------ print facts */

interface GameFacts {
  external_id: string;
  start_time: string | null;
  season_type: string;
  broadcast: string;
  home_code: string;
  away_code: string;
  home_score: number;
  away_score: number;
  home_color: string;
  away_color: string;
}

async function gamesFor(db: any, sport: CardSport, ids: string[]) {
  const out = new Map<string, GameFacts>();
  for (const part of chunks([...new Set(ids)], 200)) {
    const { data } = await db
      .from("sport_games")
      .select("external_id, start_time, season_type, broadcast, home_code, away_code, home_score, away_score, home_color, away_color")
      .eq("sport", sport)
      .in("external_id", part);
    for (const g of (data ?? []) as GameFacts[]) out.set(g.external_id, g);
  }
  return out;
}

/** Jersey numbers already looked up on this server (ESPN reads are the slow part). */
const JERSEY_CACHE = new Map<string, string>();

/**
 * Jersey numbers by athlete ID, so every card shows his number. Stored rosters
 * first (NBA: fantasy_players; NFL: nfl_players.number by ESPN id), then ESPN's
 * athlete record for anyone still missing (capped per call), remembered after.
 */
const NAME_CACHE = new Map<string, string>();

/**
 * Full names by athlete ID (box scores only carry "S. Gilgeous-Alexander").
 * Matched by ID, never by name: fantasy_players / nfl_players first, then ESPN.
 */
export async function fullNamesFor(db: any, sport: CardSport, ids: string[]) {
  const out = new Map<string, string>();
  const list = [...new Set(ids)].filter(Boolean);
  const need: string[] = [];
  for (const id of list) { const hit = NAME_CACHE.get(`${sport}:${id}`); if (hit) out.set(id, hit); else need.push(id); }
  for (const part of chunks(need, 200)) {
    if (sport === "nba") {
      const { data } = await db.from("fantasy_players").select("id, full_name").eq("sport", "nba").in("id", part);
      for (const r of (data ?? []) as any[]) if (r.full_name) out.set(String(r.id), String(r.full_name));
    } else {
      const { data } = await db.from("nfl_players").select("espn_id, full_name").in("espn_id", part);
      for (const r of (data ?? []) as any[]) if (r.full_name) out.set(String(r.espn_id), String(r.full_name));
    }
  }
  const missing = need.filter((id) => !out.get(id)).slice(0, 30);
  if (missing.length) {
    const { athleteFullName } = await import("./sports-players.server");
    const found = await Promise.all(missing.map((id) => Promise.race([athleteFullName(sport, id).catch(() => ""), new Promise<string>((r) => setTimeout(() => r(""), 2500))])));
    missing.forEach((id, i) => { if (found[i]) out.set(id, found[i]!); });
  }
  for (const [id, n] of out) if (n) NAME_CACHE.set(`${sport}:${id}`, n);
  return out;
}

/** Re-exported for cards.functions (which loads this module lazily). */
export const isShortNameRow = (n: unknown) => isShortName(String(n ?? ""));
export const bestNameRow = bestName;

export async function jerseysFor(db: any, sport: CardSport, ids: string[]) {
  const out = new Map<string, string>();
  const list = [...new Set(ids)].filter(Boolean);
  if (!list.length) return out;
  const need: string[] = [];
  for (const id of list) {
    const hit = JERSEY_CACHE.get(`${sport}:${id}`);
    if (hit) out.set(id, hit); else need.push(id);
  }
  for (const part of chunks(need, 200)) {
    if (sport === "nba") {
      const { data } = await db.from("fantasy_players").select("id, jersey").eq("sport", "nba").in("id", part);
      for (const r of (data ?? []) as any[]) if (r.jersey) out.set(String(r.id), String(r.jersey).replace(/[^0-9]/g, "").slice(0, 2));
    } else {
      const { data } = await db.from("nfl_players").select("espn_id, number").in("espn_id", part);
      for (const r of (data ?? []) as any[]) if (r.number != null && r.number !== "") out.set(String(r.espn_id), String(r.number).replace(/[^0-9]/g, "").slice(0, 2));
    }
  }
  const missing = need.filter((id) => !out.get(id)).slice(0, 30);
  if (missing.length) {
    const { athleteJersey } = await import("./sports-players.server");
    const found = await Promise.all(missing.map((id) => Promise.race([
      athleteJersey(sport, id).catch(() => ""),
      new Promise<string>((r) => setTimeout(() => r(""), 2500)),
    ])));
    missing.forEach((id, i) => { if (found[i]) out.set(id, found[i]!); });
  }
  for (const [id, j] of out) if (j) JERSEY_CACHE.set(`${sport}:${id}`, j);
  return out;
}

function finalScore(g: GameFacts | undefined, team: string) {
  if (!g) return { opponent: "", final: "", color: "" };
  const home = team === g.home_code;
  const opp = home ? g.away_code : g.home_code;
  const us = Number(home ? g.home_score : g.away_score);
  const them = Number(home ? g.away_score : g.home_score);
  return {
    opponent: opp,
    final: `${us > them ? "W" : us < them ? "L" : "T"} ${us}-${them} ${home ? "vs" : "@"} ${opp}`,
    color: (home ? g.home_color : g.away_color) || "",
  };
}

/** The jsonb a print row is made from. */
interface InsertFacts {
  card_type: CardType;
  partner_id?: string;
  partner_name?: string;
  partner_jersey?: string;
  partner_stat_line?: Record<string, number>;
  partner_bb_score?: number;
  headline?: string;
  big_value?: string;
  big_label?: string;
}
function printFacts(row: PoolRow, finish: Finish, game: GameFacts | undefined, jersey: string, extra?: InsertFacts) {
  const fs = finalScore(game, row.teamCode);
  return {
    ...(extra ?? {}),
    finish,
    sport: row.sport,
    game_id: row.gameId,
    athlete_id: row.athleteId,
    athlete_name: row.athleteName.slice(0, 80),
    team_code: row.teamCode.slice(0, 8),
    opponent_code: fs.opponent.slice(0, 8),
    position: row.position.slice(0, 12),
    jersey: jersey.slice(0, 4),
    team_color: /^#?[0-9a-f]{6}$/i.test(fs.color) ? (fs.color.startsWith("#") ? fs.color : `#${fs.color}`) : "",
    game_date: row.gameDate,
    final_score: fs.final,
    stat_line: row.statLine,
    bb_score: row.bbScore,
    playoff: game?.season_type === "postseason",
    primetime: isPrimetime(row.sport, game?.start_time, game?.broadcast),
    moment_id: row.momentId ?? "",
  };
}

/* ------------------------------------------------------------- Set Cards */

export interface SetCardView {
  id: string;
  printId: string;
  setId: string;
  setName: string;
  setNumber: number;
  design: SetDesign;
  setColor: string;
  sport: CardSport;
  athleteId: string;
  name: string;
  team: string;
  opponent: string;
  position: string;
  jersey: string;
  teamColor: string;
  gameId: string;
  gameDate: string;
  finalScore: string;
  statLine: Record<string, number>;
  bbScore: number;
  finish: Finish;
  serial: number | null;
  printRun: number | null;
  stamps: StampKey[];
  /** XP this card adds to his Player Card (before the collection multiplier). */
  xp: number;
  acquiredAt: string;
  source: string;
  /** Card type (insert); "base" for a regular Set Card. */
  cardType: CardType;
  /** Duo: the teammate on the other half. */
  partnerId: string | null;
  partnerName: string;
  partnerJersey: string;
  partnerStatLine: Record<string, number>;
  partnerBbScore: number;
  /** Boom / Milestone / Holiday headline and big stat. */
  headline: string;
  bigValue: string;
  bigLabel: string;
  /** Moment locked onto his Player Card for good (counts for XP; can't be traded or recycled). */
  locked: boolean;
  /** On your trade block. */
  onBlock: boolean;
  /** Times this copy has been traded. */
  trades: number;
  /** Who first pulled, crafted or claimed this copy. */
  originUserId: string | null;
  /** How many copies of this exact card the owner has (filled in by loadSetCards). */
  copies: number;
}

const PRINT_COLUMNS =
  "id, set_id, sport, external_game_id, athlete_id, finish, athlete_name, team_code, opponent_code, position, jersey, team_color, game_date, final_score, stat_line, bb_score, playoff, primetime, print_run";
const PRINT_COLUMNS_X = `${PRINT_COLUMNS}, card_type, partner_id, partner_name, partner_jersey, partner_stat_line, partner_bb_score, headline, big_value, big_label`;

/** Prints by id, with the card-type columns when 0186 is applied. */
export async function printsByIds(db: any, ids: string[]): Promise<any[]> {
  const out: any[] = [];
  const ready = await expansionReady(db);
  for (const part of chunks([...new Set(ids)], 200)) {
    const { data } = await db.from("set_prints").select(ready ? PRINT_COLUMNS_X : PRINT_COLUMNS).in("id", part);
    out.push(...((data ?? []) as any[]));
  }
  return out;
}

export function toSetCard(
  print: any,
  owned: { id: string; serial: number | null; acquired_at: string; source: string; locked_at?: string | null; on_block?: boolean | null; trades?: number | null; origin_user_id?: string | null } | null,
  sets: Map<string, CardSetInfo>,
): SetCardView {
  const set = sets.get(print.set_id);
  const sport = print.sport as CardSport;
  const statLine = (print.stat_line ?? {}) as Record<string, number>;
  const stamps = stampsFor(sport, statLine, { playoff: Boolean(print.playoff), primetime: Boolean(print.primetime) });
  const finish = normalizeFinish(String(print.finish));
  return {
    id: owned?.id ?? print.id,
    printId: print.id,
    setId: print.set_id,
    setName: set?.name ?? "Set",
    setNumber: set?.number ?? 0,
    design: (set?.design ?? "pinstripe") as SetDesign,
    setColor: set?.color ?? "#d4a32a",
    sport,
    athleteId: print.athlete_id,
    name: print.athlete_name,
    team: print.team_code,
    opponent: print.opponent_code,
    position: print.position,
    jersey: print.jersey ?? "",
    teamColor: print.team_color ?? "",
    gameId: print.external_game_id,
    gameDate: String(print.game_date),
    finalScore: print.final_score,
    statLine,
    bbScore: Number(print.bb_score),
    finish,
    serial: owned?.serial ?? null,
    printRun: print.print_run == null ? null : Number(print.print_run),
    stamps,
    xp: setCardXp(Number(print.bb_score), finish, stamps.length),
    acquiredAt: owned?.acquired_at ?? print.created_at ?? "",
    source: owned?.source ?? "",
    cardType: normalizeCardType(print.card_type),
    partnerId: print.partner_id ? String(print.partner_id) : null,
    partnerName: String(print.partner_name ?? ""),
    partnerJersey: String(print.partner_jersey ?? ""),
    partnerStatLine: (print.partner_stat_line ?? {}) as Record<string, number>,
    partnerBbScore: Number(print.partner_bb_score ?? 0),
    headline: String(print.headline ?? ""),
    bigValue: String(print.big_value ?? ""),
    bigLabel: String(print.big_label ?? ""),
    locked: Boolean(owned?.locked_at),
    onBlock: Boolean(owned?.on_block),
    trades: Number(owned?.trades ?? 0),
    originUserId: owned?.origin_user_id ? String(owned.origin_user_id) : null,
    copies: 1,
  };
}

/** Every Set Card one person owns, newest first. */
export async function loadSetCards(db: any, userId: string, sets?: CardSetInfo[]): Promise<SetCardView[]> {
  const trading = await tradingReady(db);
  const { data: owned } = await pagedQuery(db
    .from("user_set_cards")
    .select(trading ? "id, print_id, serial, source, acquired_at, locked_at, on_block, trades, origin_user_id" : "id, print_id, serial, source, acquired_at")
    .eq("user_id", userId)
    .order("acquired_at", { ascending: false }), 5000);
  const rows = (owned ?? []) as any[];
  if (!rows.length) return [];
  const prints = new Map<string, any>();
  for (const p of await printsByIds(db, rows.map((r) => r.print_id))) prints.set(p.id, p);
  // Older prints made before a number was known: fill it in once.
  for (const sport of CARD_SPORTS) {
    const blank = [...prints.values()].filter((p) => p.sport === sport && !p.jersey);
    if (!blank.length) continue;
    const nums = await jerseysFor(db, sport, blank.map((p) => p.athlete_id)).catch(() => new Map<string, string>());
    for (const p of blank) {
      const j = nums.get(p.athlete_id);
      if (!j) continue;
      p.jersey = j;
      await db.from("set_prints").update({ jersey: j }).eq("id", p.id);
    }
  }
  // Prints made from box-score short names ("S. Gilgeous-Alexander"): use the full name, once.
  for (const sport of CARD_SPORTS) {
    const short = [...prints.values()].filter((p) => p.sport === sport && isShortName(String(p.athlete_name ?? "")));
    if (!short.length) continue;
    const names = await fullNamesFor(db, sport, short.map((p) => p.athlete_id)).catch(() => new Map<string, string>());
    for (const p of short) {
      const n = bestName(String(p.athlete_name), names.get(p.athlete_id));
      if (n === p.athlete_name) continue;
      p.athlete_name = n;
      await db.from("set_prints").update({ athlete_name: n.slice(0, 80) }).eq("id", p.id);
    }
  }
  const setMap = new Map((sets ?? (await loadSets(db, true))).map((s) => [s.id, s]));
  const copies = new Map<string, number>();
  for (const o of rows) copies.set(o.print_id, (copies.get(o.print_id) ?? 0) + 1);
  return rows.flatMap((o) => {
    const p = prints.get(o.print_id);
    return p ? [{ ...toSetCard(p, o, setMap), copies: copies.get(o.print_id) ?? 1 }] : [];
  });
}

/** Collection XP per "sport:athlete" from a list of Set Cards. */
export function collectionByAthlete(cards: SetCardView[]): Map<string, CollectionXp> {
  const by = new Map<string, SetCardView[]>();
  // Each card counts once (spares don't stack) and a Moment only once it's locked in.
  // Before 0231 nothing carries a lock, so Moments keep counting as owned.
  const lockingLive = TRADING?.ok === true;
  for (const c of distinctForCollection(cards, lockingLive)) {
    const k = `${c.sport}:${c.athleteId}`;
    (by.get(k) ?? by.set(k, []).get(k)!).push(c);
    // A Duo counts for both teammates.
    if (c.cardType === "duo" && c.partnerId) {
      const kp = `${c.sport}:${c.partnerId}`;
      (by.get(kp) ?? by.set(kp, []).get(kp)!).push({ ...c, bbScore: c.partnerBbScore || c.bbScore });
    }
  }
  const out = new Map<string, CollectionXp>();
  for (const [k, list] of by) out.set(k, collectionXp(list.map((c) => ({ setId: c.setId, finish: c.finish, bbScore: c.bbScore, stamps: c.stamps.length }))));
  return out;
}

/** Collection XP for (user, athlete) pairs — used by level-up alerts. Keyed "user:athlete". */
export async function collectionXpFor(db: any, sport: CardSport, pairs: Array<{ user_id: string; athlete_id: string }>) {
  const out = new Map<string, number>();
  const users = [...new Set(pairs.map((p) => p.user_id))];
  const athletes = new Set(pairs.map((p) => p.athlete_id));
  for (const part of chunks(users, 100)) {
    const trading = await tradingReady(db);
    const { data: owned } = await pagedQuery(db.from("user_set_cards").select(trading ? "user_id, print_id, locked_at" : "user_id, print_id").in("user_id", part), 50000);
    // Each card counts once per person (spares don't stack); a Moment only once it's locked in.
    const seen = new Map<string, any>();
    for (const r of (owned ?? []) as any[]) {
      const k = `${r.user_id}:${r.print_id}`;
      const prev = seen.get(k);
      if (!prev || (!prev.locked_at && r.locked_at)) seen.set(k, r);
    }
    const rows = [...seen.values()];
    const prints = new Map<string, any>();
    for (const ids of chunks([...new Set(rows.map((r) => r.print_id))], 200)) {
      const ready = await expansionReady(db);
      const { data } = await db.from("set_prints").select(`id, set_id, sport, athlete_id, finish, bb_score, stat_line, playoff, primetime${ready ? ", card_type, partner_id, partner_bb_score" : ""}`).eq("sport", sport).in("id", ids);
      for (const p of (data ?? []) as any[]) if (athletes.has(p.athlete_id) || (p.card_type === "duo" && athletes.has(String(p.partner_id ?? "")))) prints.set(p.id, p);
    }
    const per = new Map<string, Array<{ setId: string; finish: Finish; bbScore: number; stamps: number }>>();
    for (const r of rows) {
      const p = prints.get(r.print_id);
      if (!p) continue;
      const finish = normalizeFinish(String(p.finish));
      if (trading && finish === "moment" && !r.locked_at) continue;
      const stamps = stampsFor(sport, p.stat_line ?? {}, { playoff: p.playoff, primetime: p.primetime }).length;
      const key = `${r.user_id}:${p.athlete_id}`;
      (per.get(key) ?? per.set(key, []).get(key)!).push({ setId: p.set_id, finish, bbScore: Number(p.bb_score), stamps });
      if (p.card_type === "duo" && p.partner_id) {
        const kp = `${r.user_id}:${p.partner_id}`;
        (per.get(kp) ?? per.set(kp, []).get(kp)!).push({ setId: p.set_id, finish, bbScore: Number(p.partner_bb_score) || Number(p.bb_score), stamps });
      }
    }
    for (const [k, list] of per) out.set(k, collectionXp(list).xp);
  }
  return out;
}

/* ------------------------------------------------------------ pack store */

export async function packState(db: any, userId: string | null) {
  const day = await today();
  const sets = await loadSets(db);
  const live = activeSet(sets, day);
  // While rotation is paused, nothing is "coming next" (queued sets have placeholder dates).
  const following = nextSet(sets, day);
  const upcoming = (live && isHeld(live)) || (following && isQueued(following)) ? null : following;
  let used = { free: 0, bought: 0 };
  let pity = { sinceFoil: 0, sinceGold: 0 };
  let setPoints = 0;
  const settings = await packSettings(db);
  const typed = await packTypesReady(db);
  const lim: Allowance = userId
    ? await limitsFor(db, userId, settings)
    : { free: settings.freeOn ? settings.freePerDay : UNLIMITED, bought: typeLimit(settings, "regular"), unlimited: false };
  let opens: OpenCount[] = [];
  if (userId) {
    const [o, { data: s }] = await Promise.all([
      opensToday(db, userId, day),
      db.from("card_settings").select("packs_since_foil, packs_since_gold, set_points").eq("user_id", userId).maybeSingle(),
    ]);
    opens = o;
    for (const x of opens) if (x.free) used.free += 1; else if (x.type === "regular") used.bought += 1;
    pity = { sinceFoil: Number(s?.packs_since_foil ?? 0), sinceGold: Number(s?.packs_since_gold ?? 0) };
    setPoints = Number(s?.set_points ?? 0);
  }
  const unlimitedAccount = Boolean(lim.adminUnlimited);
  // Each pack type: on/off, prices, and packs left today per sport.
  const types = Object.fromEntries(PACK_TYPES.map((t) => {
    const cfg = settings[t];
    const live = cfg.enabled && (t === "regular" || typed);
    const left = Object.fromEntries(CARD_SPORTS.map((sp) => [sp, packsLeft(settings, t, sp, opens, t === "regular" ? lim.levelBought ?? 0 : 0, unlimitedAccount)])) as Record<CardSport, number>;
    return [t, {
      enabled: live,
      prices: cfg.prices,
      limit: t === "regular" ? lim.bought : typeLimit(settings, t, 0, unlimitedAccount),
      unlimited: unlimitedAccount || !cfg.limitOn,
      perSport: cfg.perSport,
      left,
      luck: cfg.luck,
      pity: cfg.pity,
      inserts: cfg.inserts,
      moments: cfg.moments,
      black: cfg.black,
    }];
  })) as Record<PackType, { enabled: boolean; prices: Record<PackKind, number>; limit: number; unlimited: boolean; perSport: boolean; left: Record<CardSport, number>; luck: number; pity: boolean; inserts: boolean; moments: boolean; black: boolean }>;
  const available: Record<PackKind, boolean> = { nba: false, nfl_off: false, nfl_def: false };
  if (live) {
    for (const sport of CARD_SPORTS) {
      const from = seasonFloor(sport, day);
      const { data } = await db
        .from("player_game_scores")
        .select("position")
        .eq("sport", sport)
        .eq("is_final", true)
        .gte("game_date", from)
        .lte("game_date", day)
        .gte("bb_score", FINISH_POOL_MIN.base)
        .limit(400);
      const rows = (data ?? []) as Array<{ position: string | null }>;
      for (const kind of PACK_KINDS) {
        if (packSport(kind) !== sport) continue;
        available[kind] = rows.filter((r) => positionInPack(kind, String(r.position ?? ""))).length >= 3;
      }
    }
  }
  return {
    day,
    set: live,
    next: upcoming,
    available,
    freeLeft: Math.max(0, lim.free - used.free),
    boughtLeft: types.regular.left.nba,
    limits: lim,
    pity,
    setPoints,
    prices: settings.regular.prices,
    types,
    player: { requireCard: settings.player.requireCard, minGames: settings.player.minGames },
    total: { on: settings.totalOn && !unlimitedAccount, perDay: settings.totalPerDay, used: opens.filter((o) => !o.free).length },
  };
}

/* ------------------------------------------------------ team and player packs */

/** Teams with enough card-worthy games this season for a Team pack, with colors. */
export async function packTeams(db: any, kind: PackKind) {
  const sport = packSport(kind);
  const day = await today();
  const from = seasonFloor(sport, day);
  const rows: any[] = [];
  for (let page = 0; page < 10; page += 1) {
    const { data } = await db.from("player_game_scores").select("team_code, athlete_id, position, bb_score")
      .eq("sport", sport).eq("is_final", true).gte("game_date", from).lte("game_date", day).gte("bb_score", FINISH_POOL_MIN.base)
      .range(page * 1000, page * 1000 + 999);
    const r = (data ?? []) as any[];
    rows.push(...r);
    if (r.length < 1000) break;
  }
  const by = new Map<string, { games: number; players: Set<string>; best: number }>();
  for (const r of rows) {
    if (!r.team_code || !positionInPack(kind, String(r.position ?? ""))) continue;
    const e = by.get(r.team_code) ?? { games: 0, players: new Set<string>(), best: 0 };
    e.games += 1; e.players.add(String(r.athlete_id)); e.best = Math.max(e.best, Number(r.bb_score));
    by.set(r.team_code, e);
  }
  const codes = [...by.keys()];
  const colors = new Map<string, string>();
  if (codes.length) {
    const [{ data: home }, { data: away }] = await Promise.all([
      db.from("sport_games").select("home_code, home_color").eq("sport", sport).in("home_code", codes).neq("home_color", "").order("game_date", { ascending: false }).limit(400),
      db.from("sport_games").select("away_code, away_color").eq("sport", sport).in("away_code", codes).neq("away_color", "").order("game_date", { ascending: false }).limit(400),
    ]);
    for (const r of (home ?? []) as any[]) if (!colors.has(r.home_code)) colors.set(r.home_code, r.home_color);
    for (const r of (away ?? []) as any[]) if (!colors.has(r.away_code)) colors.set(r.away_code, r.away_color);
  }
  return [...by.entries()]
    .filter(([, e]) => e.players.size >= 3)
    .map(([code, e]) => ({ code, color: colors.get(code) ? `#${String(colors.get(code)).replace(/^#/, "")}` : "", cards: e.games, players: e.players.size, best: Math.round(e.best * 10) / 10 }))
    .sort((a, b) => a.code.localeCompare(b.code));
}

/** One player's Player pack: how many card-worthy games he has this season and his best ones. */
export async function playerPackInfo(db: any, userId: string | null, kind: PackKind, athleteId: string) {
  const sport = packSport(kind);
  const day = await today();
  const from = seasonFloor(sport, day);
  const settings = await packSettings(db);
  const { data } = await db.from("player_game_scores").select("athlete_name, team_code, position, external_game_id, game_date, bb_score")
    .eq("sport", sport).eq("athlete_id", athleteId).eq("is_final", true).gte("game_date", from).lte("game_date", day).gte("bb_score", FINISH_POOL_MIN.base)
    .order("bb_score", { ascending: false }).limit(200);
  const rows = ((data ?? []) as any[]);
  const position = String(rows[0]?.position ?? "");
  const [names, jerseys, owns] = await Promise.all([
    fullNamesFor(db, sport, [athleteId]).catch(() => new Map<string, string>()),
    jerseysFor(db, sport, [athleteId]).catch(() => new Map<string, string>()),
    userId ? db.from("user_cards").select("id").eq("user_id", userId).eq("sport", sport).eq("athlete_id", athleteId).limit(1) : Promise.resolve({ data: [] }),
  ]);
  // NFL: a player's pack is Offense or Defense by his position.
  const packKind: PackKind = sport === "nba" ? "nba" : positionInPack("nfl_def", position) ? "nfl_def" : "nfl_off";
  const tiers = { holo: 0, ice: 0, goldfoil: 0, super: 0 };
  for (const r of rows) {
    const b = Number(r.bb_score);
    if (b >= FINISH_POOL_MIN.holo) tiers.holo += 1;
    if (b >= FINISH_POOL_MIN.ice) tiers.ice += 1;
    if (b >= FINISH_POOL_MIN.goldfoil) tiers.goldfoil += 1;
    if (b >= FINISH_POOL_MIN.super) tiers.super += 1;
  }
  return {
    athleteId,
    sport,
    kind: packKind,
    name: bestName(String(rows[0]?.athlete_name ?? ""), names.get(athleteId)),
    team: String(rows[0]?.team_code ?? ""),
    position,
    jersey: jerseys.get(athleteId) ?? "",
    games: rows.length,
    minGames: settings.player.minGames,
    eligible: rows.length >= settings.player.minGames,
    ownsCard: ((owns as any).data ?? []).length > 0,
    requireCard: settings.player.requireCard,
    tiers,
    best: rows.slice(0, 5).map((r) => ({ gameId: String(r.external_game_id), date: String(r.game_date), bbScore: Number(r.bb_score) })),
  };
}

/* ---------------------------------------------------------------- inserts */

const ROOKIES = new Map<CardSport, { ids: Set<string>; at: number }>();
/** First-year players by athlete ID (NBA: fantasy_players.experience 0; NFL: nfl_players.years_exp 0). Cached 6 h. */
async function rookieIds(db: any, sport: CardSport): Promise<Set<string>> {
  const hit = ROOKIES.get(sport);
  if (hit && Date.now() - hit.at < 6 * 3_600_000) return hit.ids;
  const ids = new Set<string>();
  if (sport === "nba") {
    const { data } = await db.from("fantasy_players").select("id").eq("sport", "nba").eq("experience", 0).limit(1000);
    for (const r of (data ?? []) as any[]) ids.add(String(r.id));
  } else {
    const { data } = await db.from("nfl_players").select("espn_id").eq("years_exp", 0).not("espn_id", "is", null).limit(1000);
    for (const r of (data ?? []) as any[]) ids.add(String(r.espn_id));
  }
  ROOKIES.set(sport, { ids, at: Date.now() });
  return ids;
}

function weighted<T extends { bbScore: number }>(rng: () => number, list: T[]): T | null {
  if (!list.length) return null;
  const total = list.reduce((a, g) => a + Math.max(1, g.bbScore) ** 2, 0);
  let r = rng() * total;
  for (const g of list) { r -= Math.max(1, g.bbScore) ** 2; if (r <= 0) return g; }
  return list[list.length - 1]!;
}

/**
 * Roll the pack's insert. Each type is rolled with its published chance and only
 * counts when the season pool has a game that qualifies; Milestones are checked
 * against the player's earlier games after the roll.
 */
async function rollInsertCard(db: any, kind: PackKind, day: string, pool: PoolRow[], taken: string[], rng: () => number, insertBoost = 1, keep: (g: PoolRow) => boolean = () => true): Promise<{ row: PoolRow; facts: InsertFacts } | null> {
  const sport = packSport(kind);
  const free = pool.filter((g) => !taken.includes(g.athleteId));
  const city = free.filter((g) => g.bbScore >= CITY_MIN);
  const boom = free.filter((g) => isBoomGame(sport, g.statLine));
  const duos = duoPairs(free);
  const rookies = await rookieIds(db, sport).catch(() => new Set<string>());
  const rook = free.filter((g) => rookies.has(g.athleteId) && g.bbScore >= ROOKIE_MIN);
  const milestoneCands = free.filter((g) => g.bbScore >= 70);
  const hDay = holidayWindow(sport, day);
  let holidayRows: PoolRow[] = [];
  if (hDay) {
    const { data } = await db.from("player_game_scores")
      .select("athlete_id, athlete_name, team_code, position, external_game_id, game_date, bb_score, stat_line")
      .eq("sport", sport).eq("is_final", true).eq("game_date", hDay).gte("bb_score", ROOKIE_MIN).order("bb_score", { ascending: false }).limit(300);
    holidayRows = ((data ?? []) as any[]).map((r): PoolRow => ({
      sport, athleteId: String(r.athlete_id), gameId: String(r.external_game_id), bbScore: Number(r.bb_score), athleteName: r.athlete_name ?? "",
      teamCode: r.team_code ?? "", position: r.position ?? "", gameDate: String(r.game_date), statLine: (r.stat_line ?? {}) as Record<string, number>,
    })).filter((g) => positionInPack(kind, g.position) && !taken.includes(g.athleteId) && keep(g));
  }
  const type: InsertType | null = rollInsert(rng, {
    city: city.length > 0, boom: boom.length > 0, duo: duos.length > 0, rookie: rook.length > 0, milestone: milestoneCands.length > 0, holiday: holidayRows.length > 0,
  }, Boolean(hDay), insertBoost);
  if (!type) return null;

  if (type === "city") { const g = weighted(rng, city)!; return { row: g, facts: { card_type: "city" } }; }
  if (type === "rookie") { const g = weighted(rng, rook)!; return { row: g, facts: { card_type: "rookie", headline: "ROOKIE" } }; }
  if (type === "boom") {
    const g = weighted(rng, boom)!; const b = boomStat(sport, g.statLine);
    return { row: g, facts: { card_type: "boom", big_value: b?.value ?? String(Math.round(g.bbScore)), big_label: b?.label ?? "BB SCORE" } };
  }
  if (type === "holiday") {
    const g = weighted(rng, holidayRows)!; const h = holidayFor(sport, g.gameDate);
    return { row: g, facts: { card_type: "holiday", headline: h?.name ?? "HOLIDAY" } };
  }
  if (type === "duo") {
    const pick = duos[Math.floor(rng() * Math.min(duos.length, 12))]!;
    const [a, b] = pick;
    return { row: a, facts: { card_type: "duo", partner_id: b.athleteId, partner_name: b.athleteName, partner_stat_line: b.statLine, partner_bb_score: b.bbScore } };
  }
  // Milestone: check a few of the best candidates against their earlier games.
  const order = [...milestoneCands].sort(() => rng() - 0.5).slice(0, 6);
  for (const g of order) {
    const { data } = await db.from("player_game_scores").select("stat_line").eq("sport", sport).eq("athlete_id", g.athleteId).eq("is_final", true).lt("game_date", g.gameDate).limit(1000);
    const m = milestoneFor(sport, g.statLine, ((data ?? []) as any[]).map((r) => (r.stat_line ?? {}) as Record<string, number>));
    if (m) return { row: g, facts: { card_type: "milestone", headline: m.headline, big_value: m.value, big_label: m.label } };
  }
  return null;
}

/* -------------------------------------------------------------- top pulls */

export interface TopPull {
  id: string;
  username: string;
  displayName: string;
  card: SetCardView;
  alert: boolean;
}

/** Today's biggest pulls (Eastern day), rarest first. People with "Hide my pulls" on are left out. */
export async function topPulls(db: any, limit = 10): Promise<{ day: string; pulls: TopPull[] }> {
  const day = await today();
  if (!(await expansionReady(db))) return { day, pulls: [] };
  // Midnight ET as an instant: the offset that day (EST −5 / EDT −4).
  const probe = new Date(`${day}T12:00:00Z`);
  const tz = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", timeZoneName: "shortOffset" }).formatToParts(probe).find((x) => x.type === "timeZoneName")?.value ?? "GMT-5";
  const off = Number(tz.replace("GMT", "") || -5);
  const start = new Date(Date.parse(`${day}T00:00:00Z`) - off * 3_600_000).toISOString();
  const { data } = await db
    .from("user_set_cards")
    .select("id, user_id, print_id, serial, source, acquired_at, set_prints!inner(finish, card_type)")
    .eq("source", "pack")
    .gte("acquired_at", start)
    .or(`finish.in.(${[...TOP_PULL_FINISHES].join(",")}),card_type.neq.base`, { referencedTable: "set_prints" })
    .order("acquired_at", { ascending: false })
    .limit(400);
  // A traded copy gets a new acquired_at; it isn't a pull.
  const traded = new Set<string>();
  if ((data ?? []).length && (await tradingReady(db))) {
    const { data: t } = await db.from("user_set_cards").select("id").in("id", ((data ?? []) as any[]).map((r) => r.id)).gt("trades", 0);
    for (const r of (t ?? []) as any[]) traded.add(r.id);
  }
  const rows = ((data ?? []) as any[]).filter((r) => !traded.has(r.id));
  if (!rows.length) return { day, pulls: [] };
  const users = [...new Set(rows.map((r) => r.user_id))];
  const [{ data: hidden }, { data: profiles }, prints, sets] = await Promise.all([
    db.from("card_settings").select("user_id").in("user_id", users).eq("hide_pulls", true),
    db.from("profiles").select("user_id, username, display_name").in("user_id", users),
    printsByIds(db, rows.map((r) => r.print_id)),
    loadSets(db, true),
  ]);
  const hide = new Set(((hidden ?? []) as any[]).map((h) => h.user_id));
  const prof = new Map(((profiles ?? []) as any[]).map((p) => [p.user_id, p]));
  const printMap = new Map(prints.map((p) => [p.id, p]));
  const setMap = new Map(sets.map((x) => [x.id, x]));
  const cards = rows.filter((r) => !hide.has(r.user_id) && printMap.has(r.print_id)).map((r) => ({ r, card: toSetCard(printMap.get(r.print_id), r, setMap) }));
  const cmp = comparePulls(FINISHES);
  cards.sort((a, b) => cmp(
    { finish: a.card.finish, cardType: a.card.cardType, serial: a.card.serial, bbScore: a.card.bbScore, acquiredAt: a.card.acquiredAt },
    { finish: b.card.finish, cardType: b.card.cardType, serial: b.card.serial, bbScore: b.card.bbScore, acquiredAt: b.card.acquiredAt },
  ));
  return {
    day,
    pulls: cards.slice(0, limit).map(({ r, card }) => ({
      id: r.id,
      username: String(prof.get(r.user_id)?.username ?? ""),
      displayName: String(prof.get(r.user_id)?.display_name ?? ""),
      card,
      alert: ALERT_FINISHES.has(card.finish),
    })),
  };
}

export async function setHidePulls(db: any, userId: string, hide: boolean) {
  await db.from("card_settings").upsert({ user_id: userId, hide_pulls: hide, updated_at: new Date().toISOString() }, { onConflict: "user_id" });
}

export async function getHidePulls(db: any, userId: string): Promise<boolean> {
  if (!(await expansionReady(db))) return false;
  const { data } = await db.from("card_settings").select("hide_pulls").eq("user_id", userId).maybeSingle();
  return Boolean(data?.hide_pulls);
}

export interface OpenedCard extends SetCardView {
  duplicate: boolean;
  setPointsEarned: number;
  /** Rolled higher but that print was gone, so it dropped a finish. */
  downgraded: boolean;
}

export interface OpenedMultiplier {
  id: string;
  sport: CardSport;
  stat: string;
  finish: Exclude<Finish, "moment">;
  strength: number;
}

/** Roll and commit one pack. */
/** Opens a Vault pack (a BB Level reward): a free pack whose best card is at least the floor finish. */
export async function openVaultPack(userId: string, kind: PackKind, floor: VaultFloor, hold?: Promise<unknown>) {
  const db = await admin();
  const pts = await import("./points.server");
  if (!(await pts.takeVaultPack(db, userId, floor))) throw new Error("NO_VAULT_PACK");
  try {
    const res = await openPack(userId, kind, true, { floor, vault: true, hold });
    await pts.logVaultOpen(db, userId, floor, res.packId ?? null).catch((e) => console.error("[packs] vault log", e));
    return res;
  } catch (e) {
    await pts.returnVaultPack(db, userId, floor).catch(() => undefined);
    throw e;
  }
}

export async function openPack(
  userId: string,
  kind: PackKind,
  free: boolean,
  opts: { floor?: Finish; vault?: boolean; type?: PackType; target?: string | null; /** Work that must finish before the pack is committed (the "before" XP read). */ hold?: Promise<unknown> | undefined; /** A site-admin gift pack: free, any type, its own floor, no daily limits. */ gift?: GiftPack | undefined } = {},
) {
  const sport = packSport(kind);
  const gift = opts.gift ?? null;
  const type: PackType = gift ? gift.type : (opts.type ?? "regular");
  const target = type === "regular" ? null : ((gift ? gift.target : opts.target) ?? "").trim();
  const db = await admin();
  // Everything that doesn't depend on anything else is read at once (speed: the rip waits on this).
  const [day, sets, typed, settings, ready] = await Promise.all([today(), loadSets(db), packTypesReady(db), packSettings(db), expansionReady(db)]);
  const set = activeSet(sets, day);
  if (!set) throw new Error("NO_ACTIVE_SET");
  if (!validTarget(type, target)) throw new Error("BAD_PACK_TARGET");
  // Free packs, Vault packs and BB Level bonus packs are Regular only.
  if (type !== "regular" && (free || opts.vault) && !gift) throw new Error("BAD_PACK_TYPE");
  if (type !== "regular" && !typed) throw new Error("PACK_TYPES_NOT_READY");
  if (gift && !(await resumeReady(db))) throw new Error("GIFTS_NOT_READY");
  const cfg = settings[type];
  // A gift opens even when that pack type is switched off for everyone.
  if (!cfg.enabled && !gift) throw new Error("PACK_TYPE_OFF");
  const rng = cryptoRng();

  const [{ data: s }, pools, gone, lim, boost] = await Promise.all([
    db.from("card_settings").select("packs_since_foil, packs_since_gold").eq("user_id", userId).maybeSingle(),
    poolFor(db, kind, set, day, rng, target ? { type, value: target } : null),
    soldOutNumbered(db, set.id, sport, ready),
    limitsFor(db, userId, settings),
    activeBoost(db, userId).catch(() => null),
  ]);
  if (type === "player") {
    if (settings.player.requireCard && !lim.adminUnlimited && !gift) {
      const { data: owns } = await db.from("user_cards").select("id").eq("user_id", userId).eq("sport", sport).eq("athlete_id", target).limit(1);
      if (!(owns ?? []).length) throw new Error("NEED_PLAYER_CARD_FOR_PACK");
    }
    if (pools.base.length < settings.player.minGames) throw new Error("NOT_ENOUGH_GAMES");
  } else if (type === "team" && new Set(pools.base.map((g) => g.athleteId)).size < 3) {
    throw new Error("NOT_ENOUGH_GAMES");
  }
  if (!pools.base.length) throw new Error("NO_GAMES");
  // The type's Moment / Black 1/1 switches don't apply to a gift (a "1/1 pack" must be able to hit).
  if (!cfg.moments && !gift) pools.moment = [];
  if (!cfg.black && !gift) pools.black = [];

  // A boost counts only for the pack types it covers. Gifts are set up by hand, so no boost.
  const covered = !gift && boost && boostCovers(boost.packTypes, type) ? boost : null;
  // A Vault or gift floor raises the best card; with an admin boost, the higher floor wins.
  const floor: Finish | null = higherFloor(higherFloor(opts.floor ?? null, covered?.floor ?? null), gift?.floor ?? null);
  // A gift box can carry juiced odds of its own; other gifts open at normal odds.
  // Tier perk: an Emerald+ Player Card makes his own Player packs luckier (card-pay.ts PLAYER_PACK_LUCK).
  let ownLuck = 1;
  if (type === "player" && !gift && target) {
    const { data: mine } = await db.from("user_cards").select("xp").eq("user_id", userId).eq("sport", sport).eq("athlete_id", target).maybeSingle();
    if (mine) {
      const extra = (await collectionXpFor(db, sport, [{ user_id: userId, athlete_id: target }]).catch(() => new Map<string, number>())).get(`${userId}:${target}`) ?? 0;
      ownLuck = PLAYER_PACK_LUCK[tierFor(Number(mine.xp ?? 0) + extra)] ?? 1;
    }
  }
  const luck = gift ? Math.min(10, Math.max(1, gift.luck ?? 1)) : combinedLuck(cfg.luck, (covered?.luck ?? 1) * ownLuck);
  const odds = luck > 1 || floor ? { luck, floor, inserts: covered?.inserts ?? 1 } : null;
  // Packs that don't count toward the guarantees can't trigger them either (gifts never do).
  const pity = cfg.pity && !gift ? { sinceFoil: Number(s?.packs_since_foil ?? 0), sinceGold: Number(s?.packs_since_gold ?? 0) } : { sinceFoil: 0, sinceGold: 0 };
  let finishes = rollPackFinishes(rng, pity, odds);
  // "Every card" gifts: anything that rolled under the floor is raised to it.
  if (gift?.floor && gift.allFloor) finishes = raiseAll(finishes, gift.floor);
  if (!ready) finishes = finishes.map((f) => LEGACY_FINISH[f] ?? f);
  if (!cfg.black && !gift) finishes = finishes.map((f) => (f === "black" ? "super" : f));
  const picked = pickPackCards(rng, finishes, pools, (f, g) => gone.has(`${f}:${g.gameId}:${g.athleteId}`), type === "player" ? "game" : "athlete");
  const mult = rollMultiplier(rng, kind);

  // One insert (card type) at most, in place of the lowest card in the pack.
  const extras: Array<InsertFacts | undefined> = picked.map(() => undefined);
  const keep = (g: PoolRow) => inTarget(type, target, g);
  const taken = type === "player" ? [] : picked.map((p) => p.game.athleteId);
  // An "every card" gift skips the insert roll: an insert can step a card down a finish.
  const insert = ready && cfg.inserts && picked.length && !(gift?.allFloor) ? await rollInsertCard(db, kind, day, pools.base, taken, rng, covered?.inserts ?? 1, keep).catch(() => null) : null;
  if (insert) {
    let slot = 0;
    picked.forEach((p, i) => { if (FINISHES.indexOf(p.finish) < FINISHES.indexOf(picked[slot]!.finish)) slot = i; });
    let f: Finish = picked[slot]!.finish === "moment" ? "super" : picked[slot]!.finish;
    while (f !== "base" && f !== "moment" && insert.row.bbScore < FINISH_POOL_MIN[f]) f = finishBelow(f) ?? "base";
    picked[slot] = { finish: f, game: insert.row };
    extras[slot] = insert.facts;
  }

  const ids = picked.flatMap((p, i) => [p.game.athleteId, ...(extras[i]?.partner_id ? [extras[i]!.partner_id!] : [])]);
  const [games, jerseys, names] = await Promise.all([
    gamesFor(db, sport, picked.map((p) => p.game.gameId)),
    jerseysFor(db, sport, ids),
    fullNamesFor(db, sport, ids).catch(() => new Map<string, string>()),
  ]);
  const cards = picked.map((p, i) => {
    const x = extras[i];
    if (x?.partner_id) { x.partner_jersey = jerseys.get(x.partner_id) ?? ""; x.partner_name = bestName(x.partner_name ?? "", names.get(x.partner_id)).slice(0, 80); }
    return printFacts({ ...p.game, athleteName: bestName(p.game.athleteName, names.get(p.game.athleteId)) }, p.finish, games.get(p.game.gameId), jerseys.get(p.game.athleteId) ?? "", x);
  });

  const unlimitedAccount = Boolean(lim.adminUnlimited);
  const maxBought = type === "regular" ? lim.bought : typeLimit(settings, type, 0, unlimitedAccount);
  const commonArgs = {
    _uid: userId,
    _sport: sport,
    _set: set.id,
    _day: day,
    _free: free,
    _price: cfg.prices[kind] ?? PACK_PRICES[kind],
    _cards: cards,
    _mult: { sport, kind, ...mult },
    // A Vault pack is logged as free; it gets its own slot so the daily free pack stays.
    _max_free: opts.vault ? lim.free + 1 : lim.free,
    _max_bought: maxBought,
    _runs: { ice: PRINT_RUN.ice, glass: PRINT_RUN.glass, nebula: PRINT_RUN.nebula, goldfoil: PRINT_RUN.goldfoil, molten: PRINT_RUN.molten, super: PRINT_RUN.super, black: PRINT_RUN.black },
    _dupe: DUPE_POINTS,
  };
  if (opts.hold) await opts.hold.catch(() => null);
  // The promo videos' account (showcase.ts): a real roll at the real odds, shown and not kept, so no numbered card is used up.
  if (isShowcase(userId)) {
    const setMap = new Map(sets.map((x) => [x.id, x]));
    const shown: OpenedCard[] = cards.map((c, i) => ({
      ...toSetCard({ ...c, id: crypto.randomUUID(), set_id: set.id, external_game_id: c.game_id, print_run: PRINT_RUN[picked[i]!.finish as keyof typeof PRINT_RUN] ?? null }, { id: crypto.randomUUID(), serial: null, acquired_at: new Date().toISOString(), source: "pack" }, setMap),
      duplicate: false, setPointsEarned: 0, downgraded: false,
    }));
    return { packId: crypto.randomUUID(), set, sport, kind, type, target, cards: shown, multiplier: { id: crypto.randomUUID(), sport, stat: mult.stat, finish: mult.finish, strength: mult.strength } as OpenedMultiplier, setPoints: 0, pity, balance: 0 };
  }
  const { data: res, error } = gift
    ? await db.rpc("pack_commit_gift", {
        _uid: userId,
        _gift: gift.id,
        _sport: sport,
        _set: set.id,
        _day: day,
        _cards: cards,
        _mult: commonArgs._mult,
        _runs: commonArgs._runs,
        _dupe: commonArgs._dupe,
        _type: type,
        _target: target ?? "",
      })
    : typed
    ? await db.rpc("pack_commit2", {
        ...commonArgs,
        _type: type,
        _target: target ?? "",
        _scope_sport: cfg.perSport,
        _max_total: totalLimit(settings, unlimitedAccount),
        _pity: cfg.pity,
      })
    : await db.rpc("pack_commit", commonArgs);
  if (error) throw error;
  if (covered) await useBoost(db, covered).catch(() => undefined);
  // A free pack past today's daily allowance used one saved bonus pack.
  if (free && !opts.vault && !gift && (lim.bonus ?? 0) > 0) {
    let fq = db.from("pack_opens").select("id", { count: "exact", head: true }).eq("user_id", userId).eq("day", day).eq("free", true);
    if (await resumeReady(db)) fq = fq.is("gift_id", null);
    const { count } = await fq;
    if (Number(count ?? 0) > lim.free - (lim.bonus ?? 0)) {
      const { useBonusPack } = await import("./points.server");
      await useBonusPack(db, userId);
    }
  }
  const r = res as { pack_id: string; cards: any[]; multiplier_id: string | null; set_points: number; since_foil: number; since_gold: number; balance: number };

  const printIds = r.cards.map((c) => c.print_id);
  const prints = new Map((await printsByIds(db, printIds)).map((p) => [p.id, p]));
  const setMap = new Map(sets.map((x) => [x.id, x]));
  const opened: OpenedCard[] = r.cards.flatMap((c) => {
    const p = prints.get(c.print_id);
    if (!p) return [];
    // The owned copy's own id (returned since 0231) so a fresh pull can go straight into a trade.
    const view = toSetCard(p, { id: c.card_id ?? c.print_id, serial: c.serial ?? null, acquired_at: new Date().toISOString(), source: "pack" }, setMap);
    return [{ ...view, duplicate: Boolean(c.duplicate), setPointsEarned: Number(c.set_points ?? 0), downgraded: normalizeFinish(String(c.rolled ?? c.finish)) !== c.finish }];
  });
  const multiplier: OpenedMultiplier | null = r.multiplier_id ? { id: r.multiplier_id, sport, stat: mult.stat, finish: mult.finish, strength: mult.strength } : null;
  return { packId: r.pack_id, set, sport, kind, type, target, cards: opened, multiplier, setPoints: r.set_points, pity: { sinceFoil: r.since_foil, sinceGold: r.since_gold }, balance: r.balance };
}

/* ------------------------------------------------------------- crafting */

/** His games in the live set you don't own as a Standard yet. */
export async function craftOptions(userId: string, sport: CardSport, athleteId: string) {
  const db = await admin();
  const day = await today();
  const sets = await loadSets(db);
  const set = activeSet(sets, day);
  if (!set) return { set: null, cost: CRAFT_COST, options: [] as Array<{ gameId: string; gameDate: string; bbScore: number; finalScore: string; statLine: Record<string, number> }> };
  const { data } = await db
    .from("player_game_scores")
    .select("external_game_id, game_date, bb_score, stat_line, team_code")
    .eq("sport", sport)
    .eq("athlete_id", athleteId)
    .eq("is_final", true)
    .gte("game_date", seasonFloor(sport, day))
    .lte("game_date", day)
    .gte("bb_score", FINISH_POOL_MIN.base)
    .order("game_date", { ascending: false })
    .limit(40);
  const rows = (data ?? []) as any[];
  const { data: prints } = await db.from("set_prints").select("id, external_game_id").eq("set_id", set.id).eq("sport", sport).eq("athlete_id", athleteId).eq("finish", "base");
  const printIds = ((prints ?? []) as any[]).map((p) => p.id);
  const { data: mine } = printIds.length ? await db.from("user_set_cards").select("print_id").eq("user_id", userId).in("print_id", printIds) : { data: [] };
  const ownedGames = new Set(((prints ?? []) as any[]).filter((p) => ((mine ?? []) as any[]).some((m) => m.print_id === p.id)).map((p) => p.external_game_id));
  const games = await gamesFor(db, sport, rows.map((r) => r.external_game_id));
  return {
    set,
    cost: CRAFT_COST,
    options: rows.filter((r) => !ownedGames.has(r.external_game_id)).map((r) => ({
      gameId: String(r.external_game_id),
      gameDate: String(r.game_date),
      bbScore: Number(r.bb_score),
      finalScore: finalScore(games.get(r.external_game_id), r.team_code).final,
      statLine: (r.stat_line ?? {}) as Record<string, number>,
    })),
  };
}

export async function craftCard(userId: string, sport: CardSport, athleteId: string, gameId: string) {
  const db = await admin();
  const day = await today();
  const sets = await loadSets(db);
  const set = activeSet(sets, day);
  if (!set) throw new Error("NO_ACTIVE_SET");
  const { data: score } = await db
    .from("player_game_scores")
    .select("athlete_id, athlete_name, team_code, position, external_game_id, game_date, bb_score, stat_line")
    .eq("sport", sport)
    .eq("athlete_id", athleteId)
    .eq("external_game_id", gameId)
    .eq("is_final", true)
    .maybeSingle();
  if (!score || String(score.game_date) < seasonFloor(sport, day) || String(score.game_date) > day || Number(score.bb_score) < FINISH_POOL_MIN.base) throw new Error("NOT_IN_SET");
  const row: PoolRow = {
    sport, athleteId, gameId, bbScore: Number(score.bb_score), athleteName: score.athlete_name ?? "", teamCode: score.team_code ?? "",
    position: score.position ?? "", gameDate: String(score.game_date), statLine: (score.stat_line ?? {}) as Record<string, number>,
  };
  const [games, jerseys, names] = await Promise.all([gamesFor(db, sport, [gameId]), jerseysFor(db, sport, [athleteId]), fullNamesFor(db, sport, [athleteId]).catch(() => new Map<string, string>())]);
  row.athleteName = bestName(row.athleteName, names.get(athleteId));
  const { data, error } = await db.rpc("pack_craft", { _uid: userId, _set: set.id, _card: printFacts(row, "base", games.get(gameId), jerseys.get(athleteId) ?? ""), _cost: CRAFT_COST });
  if (error) throw error;
  return data as { print_id: string; set_points: number };
}

/* ---------------------------------------------------- claimed Moments */

/** A claimed Moment also becomes a Moment-finish Set Card (serials 1–5). */
export async function addClaimedMomentCard(userId: string, momentId: string, copyNo: number) {
  const db = await admin();
  const { data: m } = await db.from("card_moments").select("id, sport, external_game_id, athlete_id, athlete_name, team_code, position, game_date, bb_score, stat_line, copies, pack_copies").eq("id", momentId).maybeSingle();
  if (!m) return;
  const sport = m.sport as CardSport;
  const sets = await loadSets(db);
  const set = setForDate(sets, String(m.game_date));
  if (!set) return;
  const row: PoolRow = {
    sport, athleteId: m.athlete_id, gameId: m.external_game_id, bbScore: Number(m.bb_score), momentId: m.id, athleteName: m.athlete_name ?? "",
    teamCode: m.team_code ?? "", position: m.position ?? "", gameDate: String(m.game_date), statLine: (m.stat_line ?? {}) as Record<string, number>,
  };
  const [games, jerseys] = await Promise.all([gamesFor(db, sport, [m.external_game_id]), jerseysFor(db, sport, [m.athlete_id])]);
  const facts = printFacts(row, "moment", games.get(m.external_game_id), jerseys.get(m.athlete_id) ?? "");
  await db.from("set_prints").upsert({
    set_id: set.id, sport, external_game_id: facts.game_id, athlete_id: facts.athlete_id, finish: "moment", athlete_name: facts.athlete_name,
    team_code: facts.team_code, opponent_code: facts.opponent_code, position: facts.position, jersey: facts.jersey, team_color: facts.team_color,
    game_date: facts.game_date, final_score: facts.final_score, stat_line: facts.stat_line, bb_score: facts.bb_score, playoff: facts.playoff,
    primetime: facts.primetime, moment_id: m.id, print_run: Number(m.copies) + Number(m.pack_copies),
  }, { onConflict: "set_id,sport,external_game_id,athlete_id,finish", ignoreDuplicates: true });
  const { data: print } = await db.from("set_prints").select("id").eq("set_id", set.id).eq("sport", sport).eq("external_game_id", m.external_game_id).eq("athlete_id", m.athlete_id).eq("finish", "moment").maybeSingle();
  if (!print) return;
  // One claimed copy per Moment (the claim itself is unique per person); spares can sit beside it.
  const { data: have } = await db.from("user_set_cards").select("id").eq("user_id", userId).eq("print_id", print.id).eq("source", "claim").eq("serial", copyNo).limit(1);
  if ((have ?? []).length) return;
  const ins: Record<string, unknown> = { user_id: userId, print_id: print.id, serial: copyNo, source: "claim" };
  if (await tradingReady(db)) ins["origin_user_id"] = userId;
  const { error } = await db.from("user_set_cards").insert(ins);
  // Before 0231 the one-copy rule still exists: a copy already owned is fine.
  if (error && !/duplicate key/i.test(String(error.message))) throw error;
}

/* ------------------------------------------------------- Multiplier Cards */

export interface MultiplierView {
  id: string;
  sport: CardSport;
  stat: string;
  finish: MultiplierFinish;
  strength: number;
  status: "held" | "applied" | "used";
  cardId: string | null;
  appliedAt: string | null;
  usedGameId: string;
  bonusXp: number;
  createdAt: string;
}

export function toMultiplier(r: any): MultiplierView {
  return {
    id: r.id,
    sport: r.sport,
    stat: r.stat,
    finish: normalizeMultiplierFinish(String(r.finish)),
    strength: Number(r.strength),
    status: r.status,
    cardId: r.card_id ?? null,
    appliedAt: r.applied_at ?? null,
    usedGameId: r.used_game_id ?? "",
    bonusXp: Number(r.bonus_xp ?? 0),
    createdAt: r.created_at,
  };
}

export async function loadMultipliers(db: any, userId: string) {
  const { data } = await db.from("user_multipliers").select("id, sport, stat, finish, strength, status, card_id, applied_at, used_game_id, bonus_xp, created_at")
    .eq("user_id", userId).order("created_at", { ascending: false }).limit(300);
  return ((data ?? []) as any[]).map(toMultiplier);
}

/**
 * Multiplier bonuses for games being logged now. A Multiplier counts for the
 * first logged game of its card that started after it was placed.
 * Returns bonus per "card:game" plus the Multiplier IDs to mark used.
 */
export async function multiplierBonuses(
  db: any,
  sport: CardSport,
  pending: Array<{ cardId: string; gameId: string; startTime: string | null; gameDate: string; stats: Record<string, number> }>,
) {
  const bonus = new Map<string, { xp: number; ids: string[] }>();
  const cardIds = [...new Set(pending.map((p) => p.cardId))];
  if (!cardIds.length) return bonus;
  const applied: any[] = [];
  for (const part of chunks(cardIds, 200)) {
    const { data } = await db.from("user_multipliers").select("id, card_id, stat, strength, applied_at").eq("status", "applied").eq("sport", sport).in("card_id", part);
    applied.push(...((data ?? []) as any[]));
  }
  if (!applied.length) return bonus;
  const startOf = (p: (typeof pending)[number]) => (p.startTime ? Date.parse(p.startTime) : Date.parse(`${p.gameDate}T23:59:00Z`));
  for (const m of applied) {
    const placed = Date.parse(m.applied_at);
    const next = pending.filter((p) => p.cardId === m.card_id && startOf(p) > placed).sort((a, b) => startOf(a) - startOf(b))[0];
    if (!next) continue;
    const key = `${next.cardId}:${next.gameId}`;
    const xp = multiplierBonus(sport, m.stat, Number(m.strength), next.stats);
    const cur = bonus.get(key) ?? { xp: 0, ids: [] };
    bonus.set(key, { xp: Math.round((cur.xp + xp) * 10) / 10, ids: [...cur.ids, `${m.id}|${xp}|${next.gameId}`] });
  }
  return bonus;
}

/** Mark Multipliers used after their game's XP was applied. Entries are "id|xp|game". */
export async function markMultipliersUsed(db: any, entries: string[]) {
  for (const e of entries) {
    const [id, xp, game] = e.split("|");
    await db.from("user_multipliers").update({ status: "used", used_game_id: game ?? "", bonus_xp: Number(xp ?? 0) }).eq("id", id).eq("status", "applied");
  }
}

/* ------------------------------------------------------------ Set Studio */

/** Pull rates over recent packs vs the published odds (Site Admin check). */
export async function packAudit(db: any) {
  const { data } = await pagedQuery(db.from("pack_opens").select("results, created_at").order("created_at", { ascending: false }), 5000);
  const zero = () => Object.fromEntries(FINISHES.map((f) => [f, 0])) as Record<Finish, number>;
  const counts = zero();
  const rolled = zero();
  let packs = 0;
  for (const r of (data ?? []) as any[]) {
    const cards = (r.results?.cards ?? []) as any[];
    if (!cards.length) continue;
    packs += 1;
    for (const c of cards) {
      counts[normalizeFinish(String(c.finish))] += 1;
      rolled[normalizeFinish(String(c.rolled ?? c.finish))] += 1;
    }
  }
  return { packs, cards: Object.values(counts).reduce((a, b) => a + b, 0), counts, rolled };
}

/* ------------------------------------------------------------ binder value */

export interface BinderRank {
  rank: number;
  userId: string;
  username: string;
  displayName: string;
  value: number;
  cards: number;
  players: number;
  best: { name: string; finish: Finish; cardType: CardType; serial: number | null } | null;
  private: boolean;
}

let RANKS: { at: number; list: BinderRank[] } | null = null;

/** Everyone's Binder Value, highest first. Cached 5 minutes. Private binders are ranked but can't be opened. */
export async function binderRankings(db: any, force = false): Promise<BinderRank[]> {
  if (!force && RANKS && Date.now() - RANKS.at < 300_000) return RANKS.list;
  const { binderValue } = await import("./binder-value");
  const owned: Array<{ user_id: string; print_id: string; serial: number | null }> = [];
  for (let page = 0; page < 40; page += 1) {
    const { data } = await db.from("user_set_cards").select("user_id, print_id, serial").order("id", { ascending: true }).range(page * 1000, page * 1000 + 999);
    const rows = (data ?? []) as any[];
    owned.push(...rows);
    if (rows.length < 1000) break;
  }
  if (!owned.length) { RANKS = { at: Date.now(), list: [] }; return []; }
  const ready = await expansionReady(db);
  const prints = new Map<string, any>();
  const ids = [...new Set(owned.map((o) => o.print_id))];
  for (let i = 0; i < ids.length; i += 200) {
    const { data } = await db.from("set_prints").select(`id, sport, athlete_id, athlete_name, finish, bb_score${ready ? ", card_type" : ""}`).in("id", ids.slice(i, i + 200));
    for (const p of (data ?? []) as any[]) prints.set(p.id, p);
  }
  const byUser = new Map<string, Array<{ finish: Finish; cardType: CardType; serial: number | null; bbScore: number; athleteId: string; sport: string; name: string }>>();
  // One copy per card counts (spares don't raise Binder Value): keep the lowest serial.
  const best = new Map<string, { user_id: string; print_id: string; serial: number | null }>();
  for (const o of owned) {
    const k = `${o.user_id}:${o.print_id}`;
    const prev = best.get(k);
    if (!prev || (o.serial ?? 1e9) < (prev.serial ?? 1e9)) best.set(k, o);
  }
  for (const o of best.values()) {
    const p = prints.get(o.print_id);
    if (!p) continue;
    const list = byUser.get(o.user_id) ?? [];
    list.push({ finish: normalizeFinish(String(p.finish)), cardType: normalizeCardType(p.card_type), serial: o.serial, bbScore: Number(p.bb_score), athleteId: String(p.athlete_id), sport: String(p.sport), name: String(p.athlete_name ?? "") });
    byUser.set(o.user_id, list);
  }
  const users = [...byUser.keys()];
  const prof = new Map<string, any>(), priv = new Set<string>();
  for (let i = 0; i < users.length; i += 200) {
    const part = users.slice(i, i + 200);
    const [{ data: pr }, { data: st }] = await Promise.all([
      db.from("profiles").select("user_id, username, display_name").in("user_id", part),
      db.from("card_settings").select("user_id, locker_public").in("user_id", part),
    ]);
    for (const p of (pr ?? []) as any[]) prof.set(p.user_id, p);
    for (const s of (st ?? []) as any[]) if (s.locker_public === false) priv.add(s.user_id);
  }
  const list = users.map((u) => {
    const cards = byUser.get(u)!;
    const v = binderValue(cards);
    const best = v.best as (typeof cards)[number] | null;
    return {
      rank: 0, userId: u, username: String(prof.get(u)?.username ?? ""), displayName: String(prof.get(u)?.display_name ?? ""),
      value: v.value, cards: v.cards, players: v.players,
      best: best ? { name: best.name, finish: best.finish, cardType: best.cardType, serial: best.serial } : null,
      private: priv.has(u),
    };
  }).sort((a, b) => b.value - a.value || b.cards - a.cards);
  list.forEach((r, i) => { r.rank = i + 1; });
  RANKS = { at: Date.now(), list };
  return list;
}

/** Someone's binder, read-only (null cards when it's private). */
export async function userBinder(db: any, userId: string) {
  const [{ data: st }, { data: prof }, ranks, sets] = await Promise.all([
    db.from("card_settings").select("locker_public").eq("user_id", userId).maybeSingle(),
    db.from("profiles").select("username, display_name").eq("user_id", userId).maybeSingle(),
    binderRankings(db),
    loadSets(db, true),
  ]);
  if (!prof) return { found: false as const };
  const owner = { userId, username: String(prof.username ?? ""), name: String(prof.display_name || prof.username || "Collector") };
  const rank = ranks.find((r) => r.userId === userId) ?? null;
  if (st && st.locker_public === false) return { found: true as const, hidden: true as const, owner, rank };
  const cards = await loadSetCards(db, userId, sets);
  return { found: true as const, hidden: false as const, owner, rank, cards, sets };
}
