/**
 * Plays a drafted roster's season against real team-seasons from the pack.
 * Deterministic from the seed: the same roster and seed always give the same
 * schedule, results and score lines (arithmetic only, see strength.ts).
 */
import { makeRng, mixSeed, type Rng } from "./rng";
import { SPORT_GAMES, playoffCut, playoffWins } from "./sports";
import { teamSeason, type PackIndex } from "./pack";
import { actualMargin, availability, marginFrom, phi, rosterFeatures, type DraftedPlayer } from "./strength";

export interface SimGame {
  /** Opponent team-season index. */
  opp: number;
  home: boolean;
  us: number;
  them: number;
  win: boolean;
  /** Our margin expectation for this game, for the ticker's "upset" flag. */
  chance: number;
  /** Drafted players who sat this game (indexes into the roster). */
  out: number[];
  /** Top scorer of the game, roster index. */
  star: number;
}

export interface SimSeason {
  games: SimGame[];
  wins: number;
  losses: number;
  /** Longest win streak and the game the first loss came in (−1 if none). */
  bestStreak: number;
  firstLoss: number;
  /** Playoff series, if the team made it (null = missed the playoffs). */
  playoffs: SimSeries[] | null;
  champion: boolean;
}

export interface SimSeries {
  opp: number;
  best: number;
  wins: number;
  losses: number;
  won: boolean;
  games: SimGame[];
}

/** Irwin–Hall normal approximation: arithmetic only, so every device agrees. */
function normalish(rng: Rng): number {
  let s = 0;
  for (let i = 0; i < 12; i++) s += rng.next();
  return s - 6;
}

/** Opponent pool: every real team-season (optionally limited to seasons). */
export function opponentPool(index: PackIndex, seasons?: readonly number[]): number[] {
  const allow = seasons ? new Set(seasons) : null;
  return index.pack.ts.map((_, i) => i).filter((i) => {
    const t = teamSeason(index, i);
    return t.g > 0 && t.s !== index.live && (!allow || allow.has(t.s));
  });
}

/** League-average margin of the pool (≈ 0, kept exact for the boost). */
function poolMean(index: PackIndex, pool: readonly number[]): number {
  if (!pool.length) return 0;
  let s = 0;
  for (const i of pool) s += actualMargin(index, i);
  return s / pool.length;
}

/** The drafted margin used in games: the calibration boost applies to the part above the pool average. */
export function gameMargin(index: PackIndex, rawMarginValue: number, pool: readonly number[]): number {
  const mean = poolMean(index, pool);
  return mean + (rawMarginValue - mean) * index.pack.model.boost;
}

/** Expected wins against the pool over a full season (the leaderboard number). */
export function projectedRecord(index: PackIndex, roster: readonly DraftedPlayer[], coach: string, pool: readonly number[]): { wins: number; losses: number; winPct: number; margin: number } {
  const cfg = SPORT_GAMES[index.pack.sport];
  const present = roster.map((d) => availability(index, d.row));
  const raw = marginFrom(index.pack.model, rosterFeatures(index, roster, present)) + (index.pack.model.coaches[coach] ?? 0);
  const m = gameMargin(index, raw, pool);
  let p = 0;
  for (const o of pool) p += phi((m - actualMargin(index, o)) / cfg.sigma);
  const winPct = pool.length ? p / pool.length : 0.5;
  const wins = Math.round(winPct * cfg.seasonGames);
  return { wins, losses: cfg.seasonGames - wins, winPct, margin: m };
}

function playGame(index: PackIndex, rng: Rng, roster: readonly DraftedPlayer[], coachEdge: number, pool: readonly number[], opp: number, home: boolean): SimGame {
  const cfg = SPORT_GAMES[index.pack.sport];
  const present = roster.map((d) => (rng.next() < availability(index, d.row) ? 1 : 0));
  const raw = marginFrom(index.pack.model, rosterFeatures(index, roster, present)) + coachEdge;
  const m = gameMargin(index, raw, pool) - actualMargin(index, opp) + (home ? cfg.home : -cfg.home);
  const chance = phi(m / cfg.sigma);
  let margin = m + cfg.sigma * normalish(rng);
  if (Math.abs(margin) < 0.5) margin = rng.next() < chance ? 1 : -1;
  // Football and basketball never tie here (overtime decides).
  const total = cfg.teamPoints * 2 + 0.4 * cfg.sigma * normalish(rng);
  let us = Math.round((total + margin) / 2);
  let them = Math.round((total - margin) / 2);
  if (us === them) {
    if (margin > 0) us += 1;
    else them += 1;
  }
  us = Math.max(0, us);
  them = Math.max(0, them);
  const win = us > them;
  const out: number[] = [];
  present.forEach((p, i) => {
    if (!p) out.push(i);
  });
  const playing = present.map((p, i) => (p ? i : -1)).filter((i) => i >= 0);
  const star = playing.length ? (playing[rng.int(playing.length)] ?? 0) : 0;
  return { opp, home, us, them, win, chance, out, star };
}

/** One played-out season from a seed; a team that makes the cut plays the playoffs after it. */
export function simulateSeason(index: PackIndex, roster: readonly DraftedPlayer[], coach: string, pool: readonly number[], seed: number): SimSeason {
  const cfg = SPORT_GAMES[index.pack.sport];
  const rng = makeRng(mixSeed(seed, "season"));
  const coachEdge = index.pack.model.coaches[coach] ?? 0;
  const games: SimGame[] = [];
  let wins = 0;
  let streak = 0;
  let bestStreak = 0;
  let firstLoss = -1;
  for (let g = 0; g < cfg.seasonGames; g++) {
    const opp = pool[rng.int(pool.length)] ?? 0;
    const game = playGame(index, rng, roster, coachEdge, pool, opp, g % 2 === 0);
    games.push(game);
    if (game.win) {
      wins++;
      streak++;
      if (streak > bestStreak) bestStreak = streak;
    } else {
      streak = 0;
      if (firstLoss < 0) firstLoss = g;
    }
  }
  let playoffs: SimSeries[] | null = null;
  let champion = false;
  if (wins >= playoffCut(index.pack.sport)) {
    playoffs = [];
    champion = true;
    // Playoff opponents: real playoff teams from the pool, tougher every round.
    const made = pool.filter((i) => teamSeason(index, i).po >= 1);
    const best = [...(made.length >= 16 ? made : pool)].sort((a, b) => actualMargin(index, b) - actualMargin(index, a)).slice(0, 96);
    const prng = makeRng(mixSeed(seed, "playoffs"));
    const rounds = cfg.playoffSeries.length;
    for (let r = 0; r < rounds; r++) {
      const band = best.slice(Math.floor((best.length * (rounds - 1 - r)) / rounds), Math.floor((best.length * (rounds - r)) / rounds));
      const opp = band[prng.int(band.length)] ?? best[0] ?? 0;
      const bestOf = cfg.playoffSeries[r] ?? 1;
      const need = Math.ceil(bestOf / 2);
      const series: SimSeries = { opp, best: bestOf, wins: 0, losses: 0, won: false, games: [] };
      let g = 0;
      while (series.wins < need && series.losses < need) {
        const home = bestOf === 1 ? true : [0, 1, 4, 6].includes(g);
        const game = playGame(index, prng, roster, coachEdge, pool, opp, home);
        series.games.push(game);
        if (game.win) series.wins++;
        else series.losses++;
        g++;
      }
      series.won = series.wins >= need;
      playoffs.push(series);
      if (!series.won) {
        champion = false;
        break;
      }
    }
  }
  return { games, wins, losses: cfg.seasonGames - wins, bestStreak, firstLoss, playoffs, champion };
}

/** True when the regular season had no losses (82-0, 17-0…). */
export function isPerfect(season: SimSeason): boolean {
  return season.losses === 0;
}

/** Unbeaten season and a title without dropping a playoff game (98-0, 20-0…). */
export function isFlawless(season: SimSeason): boolean {
  return season.losses === 0 && season.champion && (season.playoffs ?? []).every((s) => s.losses === 0);
}

/** "Champions", "Lost in the Conference finals", "Missed the playoffs". */
export function playoffText(index: PackIndex, season: SimSeason): string {
  const rounds = SPORT_GAMES[index.pack.sport].playoffRounds;
  if (!season.playoffs) return "Missed the playoffs";
  if (season.champion) return "Champions";
  const lost = season.playoffs.length - 1;
  return `Lost in the ${rounds[lost] ?? "playoffs"}`;
}

export { playoffWins };
