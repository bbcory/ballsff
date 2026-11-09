/**
 * Scores a finished game from what the player did (never from a number the
 * phone sends). The phone uses this to show the result; the server runs the
 * same code to check it before it ranks or pays anything.
 */
import { dailySeed } from "./rng";
import type { GameKey, GameSport } from "./sports";
import type { PackIndex } from "./pack";
import { finishRun, replayRun, PerfectError, type PerfectAction, type PerfectConfig, type PerfectMode } from "./perfect";
import { builderVersion, finishBuild, replayBuild, type BuilderAction, type BuilderConfig } from "./builder";
import { ratingCache } from "./ratings";
import {
  checkChain,
  higherSequence,
  makeChain,
  makeGrid,
  makeMatch,
  makePath,
  makeRank,
  mysteryTarget,
  rankScore,
  MYSTERY_GUESSES,
  PATH_MAX_POINTS,
  type MysteryPool,
  type Scope,
} from "./knowledge";

export type Submission =
  | { game: "perfect"; config: PerfectConfig; actions: PerfectAction[] }
  | { game: "builder"; config: BuilderConfig; actions: BuilderAction[] }
  | { game: "mystery"; seed: number; pool: MysteryPool; guesses: number[] }
  | { game: "grid"; seed: number; answers: Array<{ cell: number; p: number }>; scope?: Scope }
  | { game: "path"; seed: number; tier: 0 | 1 | 2; guesses: number[]; scope?: Scope }
  | { game: "chain"; seed: number; chain: number[]; scope?: Scope }
  | { game: "higher"; seed: number; stat: string; calls: Array<"higher" | "lower">; scope?: Scope }
  | { game: "match"; seed: number; tries: number[][]; scope?: Scope }
  | { game: "rank"; seed: number; placed: number[]; size?: 5 | 10; scope?: Scope };

export interface Scored {
  game: GameKey;
  /** Leaderboard number (higher is better). */
  score: number;
  /** Short text for history and share cards ("71-11", "6/9", "Solved in 3"). */
  line: string;
  detail: Record<string, unknown>;
}

export class SubmissionError extends Error {}

/** The seed a Daily must use (anything else isn't today's daily). */
export function expectedDailySeed(day: string, game: GameKey, sport: GameSport): number {
  return dailySeed(day, game, sport);
}

export function scoreSubmission(index: PackIndex, sub: Submission): Scored {
  try {
    return scoreInner(index, sub);
  } catch (e) {
    if (e instanceof SubmissionError) throw e;
    if (e instanceof PerfectError) throw new SubmissionError(e.message);
    throw new SubmissionError(e instanceof Error ? e.message : "That game doesn't check out.");
  }
}

function scoreInner(index: PackIndex, sub: Submission): Scored {
  switch (sub.game) {
    case "perfect": {
      if (sub.config.sport !== index.pack.sport) throw new SubmissionError("Wrong sport.");
      const state = replayRun(index, sub.config, sub.actions);
      if (state.phase !== "done") throw new SubmissionError("The draft isn't finished.");
      const r = finishRun(index, state);
      return {
        game: "perfect",
        score: Math.round(r.projected.winPct * 10000) / 10000,
        line: `${r.record} · ${r.season.champion ? "Champs" : r.season.playoffs ? r.playoffs.replace("Lost in the ", "Lost ") : "No playoffs"}`,
        detail: {
          record: r.record,
          flawless: r.flawless,
          playoffResult: r.playoffs,
          projected: `${r.projected.wins}-${r.projected.losses}`,
          projectedWins: r.projected.wins,
          wins: r.season.wins,
          perfect: r.perfect,
          champion: r.season.champion,
          mode: sub.config.mode as PerfectMode,
          era: sub.config.era,
          playoffs: sub.config.playoffs,
          roster: state.picks.map((p) => ({ slot: p.slot, row: p.row })),
          coach: state.coach,
        },
      };
    }
    case "builder": {
      if (sub.config.sport !== index.pack.sport || !builderVersion(sub.config.sport, sub.config.version)) throw new SubmissionError("Unknown builder.");
      const state = replayBuild(index, sub.config, sub.actions);
      const r = finishBuild(index, state, ratingCache(index).value);
      return {
        game: "builder",
        score: r.overall,
        line: `${r.overall} OVR`,
        detail: { overall: r.overall, version: sub.config.version, career: sub.config.career, verdict: r.verdict, comp: r.comp, awards: r.season.awards },
      };
    }
    case "mystery": {
      const target = mysteryTarget(index, sub.seed, sub.pool);
      const guesses = sub.guesses.slice(0, MYSTERY_GUESSES);
      const hit = guesses.indexOf(target);
      const solved = hit >= 0;
      const used = solved ? hit + 1 : guesses.length;
      return {
        game: "mystery",
        score: solved ? MYSTERY_GUESSES + 1 - used : 0,
        line: solved ? `Solved in ${used}` : "Missed",
        detail: { solved, guesses: used, target },
      };
    }
    case "grid": {
      const puzzle = makeGrid(index, sub.seed, 3, sub.scope ?? "all");
      const usedPlayers = new Set<number>();
      const filled = new Set<number>();
      let correct = 0;
      const cells: Array<{ cell: number; p: number; ok: boolean }> = [];
      for (const a of sub.answers.slice(0, 9)) {
        if (a.cell < 0 || a.cell > 8 || filled.has(a.cell)) continue;
        const ok = !usedPlayers.has(a.p) && (puzzle.answers[Math.floor(a.cell / 3)]?.[a.cell % 3] ?? []).includes(a.p);
        cells.push({ cell: a.cell, p: a.p, ok });
        if (ok) {
          correct++;
          filled.add(a.cell);
          usedPlayers.add(a.p);
        }
      }
      return { game: "grid", score: correct, line: `${correct}/9`, detail: { correct, cells } };
    }
    case "path": {
      const puzzle = makePath(index, sub.seed, sub.tier, sub.scope ?? "all");
      const guesses = sub.guesses.slice(0, PATH_MAX_POINTS);
      const hit = guesses.indexOf(puzzle.target);
      const points = hit >= 0 ? PATH_MAX_POINTS - hit : 0;
      return { game: "path", score: points, line: hit >= 0 ? `${points}/${PATH_MAX_POINTS}` : "Missed", detail: { solved: hit >= 0, misses: hit >= 0 ? hit : guesses.length, target: puzzle.target } };
    }
    case "chain": {
      const puzzle = makeChain(index, sub.seed, sub.scope ?? "all");
      const check = checkChain(index, puzzle, sub.chain.slice(0, 12));
      const links = sub.chain.length - 1;
      const score = check.ok ? Math.max(1, 10 - 2 * Math.max(0, links - puzzle.best)) : 0;
      return { game: "chain", score, line: check.ok ? `${links} link${links === 1 ? "" : "s"}` : "Broken", detail: { solved: check.ok, links, best: puzzle.best } };
    }
    case "higher": {
      const seq = higherSequence(index, sub.seed, sub.stat, 80, sub.scope ?? "all");
      let streak = 0;
      for (let i = 0; i < sub.calls.length && i + 1 < seq.length; i++) {
        const a = seq[i];
        const b = seq[i + 1];
        if (!a || !b) break;
        const truth = b.value > a.value ? "higher" : "lower";
        if (sub.calls[i] !== truth) break;
        streak++;
      }
      return { game: "higher", score: streak, line: `Streak ${streak}`, detail: { streak, stat: sub.stat } };
    }
    case "match": {
      const puzzle = makeMatch(index, sub.seed, sub.scope ?? "all");
      // tries[t][slot] = entry index placed in that value slot (slots sorted best value first).
      const truth = puzzle.entries.map((_, i) => i).sort((a, b) => (puzzle.entries[b]?.value ?? 0) - (puzzle.entries[a]?.value ?? 0));
      const last = sub.tries.slice(0, 2).at(-1) ?? [];
      const correct = last.filter((e, slot) => truth[slot] === e).length;
      return { game: "match", score: correct, line: `${correct}/6`, detail: { correct, tries: Math.min(2, sub.tries.length) } };
    }
    case "rank": {
      const puzzle = makeRank(index, sub.seed, sub.size === 10 ? 10 : 5, sub.scope ?? "all");
      const placed = sub.placed.slice(0, puzzle.entries.length);
      if (new Set(placed).size !== placed.length || placed.length !== puzzle.entries.length) throw new SubmissionError("Every player needs one slot.");
      const r = rankScore(puzzle, placed);
      const exact = placed.filter((e, slot) => r.truth[slot] === e).length;
      return { game: "rank", score: r.score, line: `${r.score}/${puzzle.entries.length * 2}`, detail: { exact, score: r.score, size: puzzle.entries.length } };
    }
  }
}
