/**
 * Games posts for the content calendar (pure): one BB Sports Game a post,
 * built from the same pack and the same daily seeds the app uses, so a
 * "today's Grid" post shows today's real Grid. The sport is one in season
 * that day; the game rotates by day so a week never repeats one.
 */
import { dailySeed } from "./games/rng";
import { SPORT_GAMES, playoffName, seasonLabel, type GameSport } from "./games/sports";
import { player, teamSeason, recordLine, type PackIndex } from "./games/pack";
import { careerFacts, entryLabel, higherSequence, makeGrid, mysteryTarget, statPacks, dailyHigherStat } from "./games/knowledge";
import { opponentPool } from "./games/season";
import { actualMargin } from "./games/strength";

export type GamesPostGame = "grid" | "perfect" | "mystery" | "higher";

export interface GamesPost {
  game: GamesPostGame;
  sport: GameSport;
  headline: string;
  kicker: string;
  bullets: string[];
  rows: Array<{ title: string; sub: string; value: string; unit: string; tag: string }>;
  /** The question the caption ends on. */
  ask: string;
  cta: string;
  /** Short lines for the caption (what the graphic shows). */
  lines: string[];
}

const ROTATION: GamesPostGame[] = ["perfect", "grid", "mystery", "higher"];

/** Months each Games sport is "in season" for posts (inclusive month-day ranges, wrapping New Year). */
const POST_SEASON: Partial<Record<GameSport, [string, string]>> = {
  nfl: ["09-01", "02-12"],
  ncaaf: ["08-25", "01-20"],
  nba: ["10-15", "06-20"],
  nhl: ["10-01", "06-20"],
  ncaam: ["11-01", "04-08"],
  ncaaw: ["11-01", "04-08"],
  mlb: ["03-20", "10-31"],
  wnba: ["05-10", "10-20"],
};

function inPostSeason(sport: GameSport, day: string): boolean {
  const range = POST_SEASON[sport];
  if (!range) return false;
  const md = day.slice(5);
  const [a, b] = range;
  return a <= b ? md >= a && md <= b : md >= a || md <= b;
}

// Day 0 (1970-01-01) was a Thursday; shift so weeks run Monday to Sunday.
const dayNumber = (day: string) => Math.floor(Date.parse(`${day}T00:00:00Z`) / 86_400_000) + 3;

/**
 * Which sport and game a Games post covers. `slot` is the post's place among
 * the week's Games posts (0, 1, 2…), so consecutive posts never repeat a game
 * and the sports in season take turns.
 */
export function gamesPostPlan(day: string, sports: readonly GameSport[], slot = 0): { sport: GameSport; game: GamesPostGame } {
  const turn = Math.floor(dayNumber(day) / 7) * 3 + slot;
  const live = sports.filter((s) => inPostSeason(s, day));
  const list = live.length ? live : sports;
  const sport = list[((turn % list.length) + list.length) % list.length] ?? "nba";
  const game = ROTATION[((turn % ROTATION.length) + ROTATION.length) % ROTATION.length] ?? "perfect";
  return { sport, game };
}

const CTA = "Free on BB Sports → Games";

/** Build the post from the sport's pack. */
export function buildGamesPost(index: PackIndex, game: GamesPostGame, day: string): GamesPost {
  const sport = index.pack.sport;
  const cfg = SPORT_GAMES[sport];
  const label = cfg.label;
  const dateLine = new Date(`${day}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
  if (game === "grid") {
    const g = makeGrid(index, dailySeed(day, "grid", sport), 3, "now");
    const cols = g.cols.map((c) => (c.team !== undefined ? index.pack.teams[c.team]?.n ?? c.label : c.label));
    const rows = g.rows.map((r) => (r.team !== undefined ? index.pack.teams[r.team]?.n ?? r.label : r.label));
    return {
      game,
      sport,
      headline: `Today's ${label} Grid is live`,
      kicker: `BB Sports Games · Daily Grid · ${dateLine}`,
      bullets: [`Across: ${cols.join(" · ")}`, `Down: ${rows.join(" · ")}`, "Name a player for every square. Rare answers score more."],
      rows: [],
      ask: "How many squares can you fill?",
      cta: CTA,
      lines: [`Across: ${cols.join(" · ")}`, `Down: ${rows.join(" · ")}`],
    };
  }
  if (game === "mystery") {
    const t = mysteryTarget(index, dailySeed(day, "mystery", sport), "current");
    const f = careerFacts(index)[t];
    const pl = player(index, t);
    const team = f ? index.pack.teams[f.main] : undefined;
    const clues = [
      `Position: ${f?.pos ?? pl.p}`,
      `Debut: ${seasonLabel(sport, f?.first ?? 0)}`,
      `${f?.teams.length ?? 1} team${(f?.teams.length ?? 1) === 1 ? "" : "s"} so far${team?.conf ? ` · ${team.conf}` : ""}`,
    ];
    return {
      game,
      sport,
      headline: `Who's today's ${label} Mystery Player?`,
      kicker: `BB Sports Games · Daily Mystery Player · ${dateLine}`,
      bullets: clues,
      rows: [],
      ask: "Name him in one guess. Answer's in the app.",
      cta: CTA,
      lines: clues,
    };
  }
  if (game === "higher") {
    const stat = dailyHigherStat(sport, dailySeed(day, "higher", sport));
    const pack = statPacks(sport).find((p) => p.key === stat) ?? statPacks(sport)[0]!;
    const seq = higherSequence(index, dailySeed(day, "higher", sport), pack.key, 3, "now");
    const [a, b] = seq;
    const fmt = (v: number) => v.toLocaleString("en-US", { maximumFractionDigits: pack.dp, minimumFractionDigits: pack.dp });
    const rows = [a, b]
      .filter((e): e is NonNullable<typeof e> => Boolean(e))
      .map((e, i) => ({ title: player(index, e.p).n.slice(0, 60), sub: entryLabel(index, e).slice(0, 90), value: i === 0 ? fmt(e.value) : "?", unit: pack.unit.slice(0, 14), tag: i === 0 ? "KNOWN" : "HIGHER OR LOWER?" }));
    return {
      game,
      sport,
      headline: `${label} Higher or Lower: ${pack.label.toLowerCase()}`,
      kicker: `BB Sports Games · Higher or Lower · ${dateLine}`,
      bullets: [],
      rows,
      ask: "Higher or lower? Say it before you check.",
      cta: CTA,
      lines: rows.map((r) => `${r.title} (${r.sub}): ${r.value} ${r.unit}`),
    };
  }
  // Perfect Season: the challenge, with the best real team-season on record as the bar.
  const pool = opponentPool(index);
  const best = [...pool].sort((x, y) => actualMargin(index, y) - actualMargin(index, x))[0];
  const bt = best !== undefined ? teamSeason(index, best) : undefined;
  const odds = Math.round(1 / Math.max(0.001, index.pack.model.calibration.target || 1 / 150));
  const bullets = [
    "Spin a random team and season. Draft one player per spot.",
    `Then play all ${cfg.seasonGames} games${cfg.playoffSeries.length ? " and the playoffs" : ""}.`,
    bt ? `The best real team on record: ${seasonLabel(sport, bt.s)} ${bt.n} (${recordLine(bt)})` : `${index.seasons.length} seasons of real rosters`,
    `A sharp drafter goes unbeaten about once in ${odds} runs.`,
  ];
  return {
    game: "perfect",
    sport,
    headline: `Can you go ${cfg.perfectName}?`,
    kicker: `BB Sports Games · Perfect Season · ${label}`,
    bullets,
    rows: [],
    ask: `How far would your team get? ${playoffName(sport)} is the max.`,
    cta: CTA,
    lines: bullets.slice(0, 3),
  };
}
