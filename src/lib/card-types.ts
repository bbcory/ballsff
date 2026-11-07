/**
 * Card types (inserts). A card type is a different design for a Set Card; the
 * finish is still printed on top of it, so a City Lights card can also be Holo,
 * Gold Foil or a Black 1/1. Pure rules, client-safe and tested.
 *
 * At most one insert per pack. Each type is rolled in order (rarest first) with
 * its published chance; a type only counts when the pool has a game that
 * qualifies for it. The insert takes the place of one Set Card.
 */
import type { CardSport } from "./cards";
import { stampsFor } from "./packs";

export const CARD_TYPES = ["base", "city", "boom", "milestone", "rookie", "duo", "holiday"] as const;
export type CardType = (typeof CARD_TYPES)[number];
export type InsertType = Exclude<CardType, "base">;

export const CARD_TYPE_LABEL: Record<CardType, string> = {
  base: "Set Card",
  city: "City Lights",
  boom: "Boom",
  milestone: "Milestone",
  rookie: "Rookie",
  duo: "Duo",
  holiday: "Holiday",
};

export const CARD_TYPE_BLURB: Record<InsertType, string> = {
  city: "His city at night, his number as a rooftop neon sign, rain on the street.",
  boom: "A comic-book blast. Only from monster stat lines.",
  milestone: "Marble, platinum and a gold laurel for a career high or a triple-double.",
  rookie: "Full chrome with an RC shield. Only from first-year players.",
  duo: "Two teammates who both went off in the same game. Counts for both.",
  holiday: "Christmas Day NBA and Thanksgiving NFL games, the week of the holiday.",
};

/** Chance per pack (rolled rarest first; at most one insert per pack). */
export const INSERT_ODDS: Record<InsertType, number> = {
  city: 1 / 72,
  duo: 1 / 60,
  boom: 1 / 48,
  milestone: 1 / 36,
  rookie: 1 / 24,
  holiday: 1 / 6,
};
/** Roll order: rarest first. */
export const INSERT_ORDER: InsertType[] = ["city", "duo", "boom", "milestone", "rookie", "holiday"];

/** Minimum BB Score for City Lights and each half of a Duo. */
export const CITY_MIN = 75;
export const DUO_MIN = 75;
/** A rookie's game needs at least this BB Score to make a card. */
export const ROOKIE_MIN = 55;
/** A career high only counts after this many earlier games. */
export const MILESTONE_MIN_GAMES = 15;

export function isCardType(t: string): t is CardType {
  return (CARD_TYPES as readonly string[]).includes(t);
}
export function normalizeCardType(t: unknown): CardType {
  const s = String(t ?? "base");
  return isCardType(s) ? s : "base";
}

/** Roll which insert (if any) this pack gets, given which types have a qualifying game. */
export function rollInsert(rng: () => number, available: Partial<Record<InsertType, boolean>>, holidayWeek: boolean, boost = 1): InsertType | null {
  const b = Math.max(1, Math.min(50, Number.isFinite(boost) ? boost : 1));
  for (const t of INSERT_ORDER) {
    if (t === "holiday" && !holidayWeek) continue;
    if (!available[t]) continue;
    if (rng() < Math.min(0.9, INSERT_ODDS[t] * b)) return t;
  }
  return null;
}

const num = (s: Record<string, number>, k: string) => (typeof s[k] === "number" && Number.isFinite(s[k]) ? s[k]! : 0);

/** The stat that makes a Boom card, or null when the game isn't a monster game. */
export function boomStat(sport: CardSport, s: Record<string, number>): { value: string; label: string } | null {
  if (sport === "nba") {
    const cats = ["pts", "reb", "ast", "stl", "blk"].filter((k) => num(s, k) >= 10).length;
    if (num(s, "pts") >= 40) return { value: String(num(s, "pts")), label: "POINTS" };
    if (cats >= 3) return { value: "3×10", label: "TRIPLE-DOUBLE" };
    if (num(s, "reb") >= 20) return { value: String(num(s, "reb")), label: "REBOUNDS" };
    if (num(s, "ast") >= 15) return { value: String(num(s, "ast")), label: "ASSISTS" };
    if (num(s, "fg3m") >= 9) return { value: String(num(s, "fg3m")), label: "THREES" };
    if (num(s, "blk") >= 7) return { value: String(num(s, "blk")), label: "BLOCKS" };
    if (num(s, "stl") >= 6) return { value: String(num(s, "stl")), label: "STEALS" };
    return null;
  }
  const tds = num(s, "pass_td") + num(s, "rush_td") + num(s, "rec_td");
  if (tds >= 4) return { value: String(tds), label: "TOTAL TDS" };
  if (num(s, "pass_yd") >= 400) return { value: String(num(s, "pass_yd")), label: "PASS YARDS" };
  if (num(s, "rush_yd") >= 200) return { value: String(num(s, "rush_yd")), label: "RUSH YARDS" };
  if (num(s, "rec_yd") >= 200) return { value: String(num(s, "rec_yd")), label: "REC YARDS" };
  if (num(s, "sacks") >= 3) return { value: String(num(s, "sacks")), label: "SACKS" };
  if (num(s, "def_int") >= 2) return { value: String(num(s, "def_int")), label: "INTERCEPTIONS" };
  return null;
}

/** Is this a Boom-worthy game? (Same bar as the big stamps.) */
export function isBoomGame(sport: CardSport, s: Record<string, number>): boolean {
  return boomStat(sport, s) != null || stampsFor(sport, s).some((k) => k === "pts50" || k === "passtd5");
}

/** The stat a Milestone is about, per sport. */
const MILESTONE_STATS: Record<CardSport, Array<[string, string]>> = {
  nba: [["pts", "POINTS"], ["reb", "REBOUNDS"], ["ast", "ASSISTS"]],
  nfl: [["pass_yd", "PASS YARDS"], ["rush_yd", "RUSH YARDS"], ["rec_yd", "REC YARDS"]],
};

/**
 * A Milestone headline for this game against the player's earlier games:
 * a career high (in our records) or, in the NBA, a triple-double.
 */
export function milestoneFor(sport: CardSport, game: Record<string, number>, earlier: Array<Record<string, number>>): { headline: string; value: string; label: string } | null {
  if (earlier.length >= MILESTONE_MIN_GAMES) {
    for (const [k, label] of MILESTONE_STATS[sport]) {
      const v = num(game, k);
      const floor = sport === "nba" ? (k === "pts" ? 20 : 10) : 100;
      if (v < floor) continue;
      const prior = earlier.reduce((m, g) => Math.max(m, num(g, k)), 0);
      if (v > prior) return { headline: "CAREER HIGH", value: String(v), label };
    }
  }
  if (sport === "nba" && ["pts", "reb", "ast", "stl", "blk"].filter((k) => num(game, k) >= 10).length >= 3) {
    return { headline: "TRIPLE-DOUBLE", value: `${num(game, "pts")}`, label: "POINTS" };
  }
  return null;
}

/** Thanksgiving: the fourth Thursday of November. */
export function thanksgiving(year: number): string {
  const first = new Date(Date.UTC(year, 10, 1)).getUTCDay();
  const day = 1 + ((4 - first + 7) % 7) + 21;
  return `${year}-11-${String(day).padStart(2, "0")}`;
}

/** The holiday a game date falls on, for that sport. */
export function holidayFor(sport: CardSport, date: string): { name: string; date: string } | null {
  const d = date.slice(0, 10);
  const year = Number(d.slice(0, 4));
  if (sport === "nba" && d.slice(5) === "12-25") return { name: "CHRISTMAS DAY", date: d };
  if (sport === "nfl" && d === thanksgiving(year)) return { name: "THANKSGIVING", date: d };
  return null;
}

/** The holiday games packs can draw from today (the holiday and the six days after), or null. */
export function holidayWindow(sport: CardSport, today: string): string | null {
  const year = Number(today.slice(0, 4));
  const day = sport === "nba" ? `${year}-12-25` : thanksgiving(year);
  const diff = Math.round((Date.parse(`${today}T12:00:00Z`) - Date.parse(`${day}T12:00:00Z`)) / 86_400_000);
  return diff >= 0 && diff <= 6 ? day : null;
}

export interface DuoCandidate { athleteId: string; gameId: string; teamCode: string; bbScore: number }

/** Teammates who both had a big game in the same game, best pairs first. */
export function duoPairs<T extends DuoCandidate>(games: T[]): Array<[T, T]> {
  const byTeamGame = new Map<string, T[]>();
  for (const g of games) {
    if (g.bbScore < DUO_MIN || !g.teamCode) continue;
    const k = `${g.gameId}:${g.teamCode}`;
    const list = byTeamGame.get(k) ?? [];
    if (!list.some((x) => x.athleteId === g.athleteId)) list.push(g);
    byTeamGame.set(k, list);
  }
  const out: Array<[T, T]> = [];
  for (const list of byTeamGame.values()) {
    if (list.length < 2) continue;
    const [a, b] = [...list].sort((x, y) => y.bbScore - x.bbScore);
    out.push([a!, b!]);
  }
  return out.sort((x, y) => y[0].bbScore + y[1].bbScore - (x[0].bbScore + x[1].bbScore));
}

/* -------------------------------------------------------------- top pulls */

export interface PullLike { finish: string; cardType: string; serial: number | null; bbScore: number; acquiredAt: string }

/** Finishes and types that make Top pulls. */
export const TOP_PULL_FINISHES = new Set(["ice", "glass", "nebula", "goldfoil", "molten", "super", "moment", "black"]);
/** Pulls big enough to alert everyone in Cards. */
export const ALERT_FINISHES = new Set(["black", "super", "moment", "molten"]);

/** Rank: finish first (inserts count one step up), then a lower serial, then the bigger game, then the earlier pull. */
export function comparePulls(order: readonly string[]) {
  const rank = (p: PullLike) => order.indexOf(p.finish) + (p.cardType && p.cardType !== "base" ? 0.5 : 0);
  return (a: PullLike, b: PullLike) =>
    rank(b) - rank(a) ||
    (a.serial ?? 9999) - (b.serial ?? 9999) ||
    b.bbScore - a.bbScore ||
    a.acquiredAt.localeCompare(b.acquiredAt);
}
