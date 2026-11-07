/**
 * Cards 2.0 server I/O: sets, pack rolls, binder, crafting, Multiplier Cards and
 * collection XP. Pure rules live in packs.ts; atomic writes in the SQL functions
 * pack_commit / pack_craft / multiplier_apply / multiplier_remove (0179).
 *
 * Rolls use crypto randomness from the same odds table the app shows. Players
 * are matched by athlete ID, never names.
 */
import {
  BOUGHT_PACKS_PER_DAY,
  CRAFT_COST,
  DUPE_POINTS,
  FINISH_POOL_MIN,
  FREE_PACKS_PER_DAY,
  FINISHES,
  PRINT_RUN,
  normalizeFinish,
  bestName,
  isShortName,
  normalizeMultiplierFinish,
  PACK_KINDS,
  PACK_PRICES,
  packSport,
  positionInPack,
  type PackKind,
  activeSet,
  buildPools,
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
import { CARD_SPORTS, isPrimetime, type CardSport } from "./cards";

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
export async function poolFor(db: any, kind: PackKind, _set: CardSetInfo, day: string, rng: () => number = cryptoRng()) {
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

/* ------------------------------------------------------------- limits */

const LIMITS_KEY = "cards_pack_limits";

/** Site admin switches. Each limit is on (the normal daily count) or off (unlimited). */
export interface PackLimits {
  /** Bought packs limited to BOUGHT_PACKS_PER_DAY a day for everyone. */
  boughtOn: boolean;
  /** Free packs limited to FREE_PACKS_PER_DAY a day for everyone. */
  freeOn: boolean;
  /** The limits apply to the site admin's own account too. Off = unlimited for the admin. */
  adminOn: boolean;
}

const UNLIMITED = 999;

/** The switches the site admin set (site_settings), defaulting to every limit on. */
export async function packLimits(db: any): Promise<PackLimits> {
  const { data } = await db.from("site_settings").select("value").eq("key", LIMITS_KEY).maybeSingle();
  const v = (data?.value ?? {}) as Record<string, unknown>;
  return {
    boughtOn: typeof v["boughtOn"] === "boolean" ? (v["boughtOn"] as boolean) : true,
    freeOn: typeof v["freeOn"] === "boolean" ? (v["freeOn"] as boolean) : true,
    adminOn: typeof v["adminOn"] === "boolean" ? (v["adminOn"] as boolean) : !v["adminUnlimited"],
  };
}

export async function savePackLimits(db: any, next: PackLimits) {
  const { error } = await db.from("site_settings").upsert({ key: LIMITS_KEY, value: next, updated_at: new Date().toISOString() }, { onConflict: "key" });
  if (error) throw error;
}

/** The limits that apply to one person today. */
export async function limitsFor(db: any, userId: string): Promise<{ free: number; bought: number; unlimited: boolean }> {
  const lim = await packLimits(db);
  if (!lim.adminOn) {
    const { data: isAdmin } = await db.rpc("has_role", { _user_id: userId, _role: "admin" });
    if (isAdmin) return { free: UNLIMITED, bought: UNLIMITED, unlimited: true };
  }
  return {
    free: lim.freeOn ? FREE_PACKS_PER_DAY : UNLIMITED,
    bought: lim.boughtOn ? BOUGHT_PACKS_PER_DAY : UNLIMITED,
    unlimited: !lim.freeOn && !lim.boughtOn,
  };
}

/** Numbered prints already at their run, keyed "finish:game:athlete". */
async function soldOutNumbered(db: any, setId: string, sport: CardSport) {
  const { data } = await db.from("set_prints").select("finish, external_game_id, athlete_id, pulled, print_run").eq("set_id", setId).eq("sport", sport).in("finish", ["ice", "goldfoil", "super"]).limit(5000);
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
function printFacts(row: PoolRow, finish: Finish, game: GameFacts | undefined, jersey: string) {
  const fs = finalScore(game, row.teamCode);
  return {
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
}

const PRINT_COLUMNS =
  "id, set_id, sport, external_game_id, athlete_id, finish, athlete_name, team_code, opponent_code, position, jersey, team_color, game_date, final_score, stat_line, bb_score, playoff, primetime, print_run";

export function toSetCard(print: any, owned: { id: string; serial: number | null; acquired_at: string; source: string } | null, sets: Map<string, CardSetInfo>): SetCardView {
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
  };
}

/** Every Set Card one person owns, newest first. */
export async function loadSetCards(db: any, userId: string, sets?: CardSetInfo[]): Promise<SetCardView[]> {
  const { data: owned } = await db.from("user_set_cards").select("id, print_id, serial, source, acquired_at").eq("user_id", userId).order("acquired_at", { ascending: false }).limit(3000);
  const rows = (owned ?? []) as any[];
  if (!rows.length) return [];
  const prints = new Map<string, any>();
  for (const part of chunks(rows.map((r) => r.print_id), 200)) {
    const { data } = await db.from("set_prints").select(PRINT_COLUMNS).in("id", part);
    for (const p of (data ?? []) as any[]) prints.set(p.id, p);
  }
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
  return rows.flatMap((o) => {
    const p = prints.get(o.print_id);
    return p ? [toSetCard(p, o, setMap)] : [];
  });
}

/** Collection XP per "sport:athlete" from a list of Set Cards. */
export function collectionByAthlete(cards: SetCardView[]): Map<string, CollectionXp> {
  const by = new Map<string, SetCardView[]>();
  for (const c of cards) {
    const k = `${c.sport}:${c.athleteId}`;
    (by.get(k) ?? by.set(k, []).get(k)!).push(c);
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
    const { data: owned } = await db.from("user_set_cards").select("user_id, print_id").in("user_id", part).limit(20000);
    const rows = (owned ?? []) as any[];
    const prints = new Map<string, any>();
    for (const ids of chunks([...new Set(rows.map((r) => r.print_id))], 200)) {
      const { data } = await db.from("set_prints").select("id, set_id, sport, athlete_id, finish, bb_score, stat_line, playoff, primetime").eq("sport", sport).in("id", ids);
      for (const p of (data ?? []) as any[]) if (athletes.has(p.athlete_id)) prints.set(p.id, p);
    }
    const per = new Map<string, Array<{ setId: string; finish: Finish; bbScore: number; stamps: number }>>();
    for (const r of rows) {
      const p = prints.get(r.print_id);
      if (!p) continue;
      const key = `${r.user_id}:${p.athlete_id}`;
      const stamps = stampsFor(sport, p.stat_line ?? {}, { playoff: p.playoff, primetime: p.primetime }).length;
      (per.get(key) ?? per.set(key, []).get(key)!).push({ setId: p.set_id, finish: p.finish, bbScore: Number(p.bb_score), stamps });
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
  const upcoming = nextSet(sets, day);
  let used = { free: 0, bought: 0 };
  let pity = { sinceFoil: 0, sinceGold: 0 };
  let setPoints = 0;
  const lim = userId ? await limitsFor(db, userId) : await packLimits(db).then((l) => ({ free: l.freeOn ? FREE_PACKS_PER_DAY : UNLIMITED, bought: l.boughtOn ? BOUGHT_PACKS_PER_DAY : UNLIMITED, unlimited: false }));
  if (userId) {
    const [{ data: opens }, { data: s }] = await Promise.all([
      db.from("pack_opens").select("free").eq("user_id", userId).eq("day", day),
      db.from("card_settings").select("packs_since_foil, packs_since_gold, set_points").eq("user_id", userId).maybeSingle(),
    ]);
    for (const o of (opens ?? []) as any[]) if (o.free) used.free += 1; else used.bought += 1;
    pity = { sinceFoil: Number(s?.packs_since_foil ?? 0), sinceGold: Number(s?.packs_since_gold ?? 0) };
    setPoints = Number(s?.set_points ?? 0);
  }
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
    boughtLeft: Math.max(0, lim.bought - used.bought),
    limits: lim,
    pity,
    setPoints,
    prices: PACK_PRICES,
  };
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
export async function openPack(userId: string, kind: PackKind, free: boolean) {
  const sport = packSport(kind);
  const db = await admin();
  const day = await today();
  const sets = await loadSets(db);
  const set = activeSet(sets, day);
  if (!set) throw new Error("NO_ACTIVE_SET");
  const rng = cryptoRng();

  const [{ data: s }, pools, gone, lim] = await Promise.all([
    db.from("card_settings").select("packs_since_foil, packs_since_gold").eq("user_id", userId).maybeSingle(),
    poolFor(db, kind, set, day, rng),
    soldOutNumbered(db, set.id, sport),
    limitsFor(db, userId),
  ]);
  if (!pools.base.length) throw new Error("NO_GAMES");
  const finishes = rollPackFinishes(rng, { sinceFoil: Number(s?.packs_since_foil ?? 0), sinceGold: Number(s?.packs_since_gold ?? 0) });
  const picked = pickPackCards(rng, finishes, pools, (f, g) => gone.has(`${f}:${g.gameId}:${g.athleteId}`));
  const mult = rollMultiplier(rng, kind);

  const [games, jerseys, names] = await Promise.all([
    gamesFor(db, sport, picked.map((p) => p.game.gameId)),
    jerseysFor(db, sport, picked.map((p) => p.game.athleteId)),
    fullNamesFor(db, sport, picked.map((p) => p.game.athleteId)).catch(() => new Map<string, string>()),
  ]);
  const cards = picked.map((p) => printFacts({ ...p.game, athleteName: bestName(p.game.athleteName, names.get(p.game.athleteId)) }, p.finish, games.get(p.game.gameId), jerseys.get(p.game.athleteId) ?? ""));

  const { data: res, error } = await db.rpc("pack_commit", {
    _uid: userId,
    _sport: sport,
    _set: set.id,
    _day: day,
    _free: free,
    _price: PACK_PRICES[kind],
    _cards: cards,
    _mult: { sport, kind, ...mult },
    _max_free: lim.free,
    _max_bought: lim.bought,
    _runs: { ice: PRINT_RUN.ice, goldfoil: PRINT_RUN.goldfoil, super: PRINT_RUN.super },
    _dupe: DUPE_POINTS,
  });
  if (error) throw error;
  const r = res as { pack_id: string; cards: any[]; multiplier_id: string | null; set_points: number; since_foil: number; since_gold: number; balance: number };

  const ids = r.cards.map((c) => c.print_id);
  const { data: printRows } = await db.from("set_prints").select(PRINT_COLUMNS).in("id", ids.length ? ids : ["00000000-0000-0000-0000-000000000000"]);
  const prints = new Map(((printRows ?? []) as any[]).map((p) => [p.id, p]));
  const setMap = new Map(sets.map((x) => [x.id, x]));
  const opened: OpenedCard[] = r.cards.flatMap((c) => {
    const p = prints.get(c.print_id);
    if (!p) return [];
    const view = toSetCard(p, { id: c.print_id, serial: c.serial ?? null, acquired_at: new Date().toISOString(), source: "pack" }, setMap);
    return [{ ...view, duplicate: Boolean(c.duplicate), setPointsEarned: Number(c.set_points ?? 0), downgraded: normalizeFinish(String(c.rolled ?? c.finish)) !== c.finish }];
  });
  const multiplier: OpenedMultiplier | null = r.multiplier_id ? { id: r.multiplier_id, sport, stat: mult.stat, finish: mult.finish, strength: mult.strength } : null;
  return { packId: r.pack_id, set, sport, kind, cards: opened, multiplier, setPoints: r.set_points, pity: { sinceFoil: r.since_foil, sinceGold: r.since_gold }, balance: r.balance };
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
  await db.from("user_set_cards").upsert({ user_id: userId, print_id: print.id, serial: copyNo, source: "claim" }, { onConflict: "user_id,print_id", ignoreDuplicates: true });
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
  const { data } = await db.from("pack_opens").select("results, created_at").order("created_at", { ascending: false }).limit(5000);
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
