/**
 * Shared by the three "league chat" videos (draft-clock, trade-chain, four-doors): season points from the recorded
 * weeks, so every total is the sum of real games, and short names the way a chat types them. Pure.
 */
import type { LabPlayer } from "@/lib/lab";
import type { BuildInput } from "./shared";
import { lastWeek, round1, SKILL, weekPts } from "./shared";

export interface Season { p: LabPlayer; pts: number; games: number; ppg: number; adp: number | null }

/** The week the numbers run through, and every skill player's season up to it (hurt players included). */
export function seasons(input: BuildInput): { week: number; all: Season[] } {
  const week = input.through ?? lastWeek(input.pool, input.intel);
  const all: Season[] = [];
  for (const p of input.league ?? input.pool.players) {
    if (!(SKILL as readonly string[]).includes(p.pos) || !p.team) continue;
    let total = 0, games = 0;
    for (let w = 1; w <= week; w++) {
      const x = weekPts(input.intel, p.id, w);
      if (x !== null) { total += x; games++; }
    }
    if (!games) continue;
    all.push({ p, pts: round1(total), games, ppg: round1(total / games), adp: input.extra?.adp?.[p.id] ?? null });
  }
  return { week, all };
}

const SUFFIX = /\s+(Jr\.?|Sr\.?|II|III|IV|V)$/i;
/** "Amon-Ra St. Brown" → "St. Brown", "Marvin Harrison Jr." → "Harrison". */
export function lastName(name: string): string {
  const parts = name.replace(SUFFIX, "").split(" ");
  const tail = parts.slice(-1)[0]!;
  const before = parts.length > 2 ? parts[parts.length - 2]! : "";
  return /^(St\.|Van|De|Di|Le|La)$/i.test(before) ? `${before} ${tail}` : tail;
}

export const through = (week: number) => `PPR points, weeks 1-${week}`;
export const seasonFacts = (s: Season) => ({ name: s.p.name, team: s.p.team, pos: s.p.pos, seasonPoints: s.pts, games: s.games, ppg: s.ppg, draftedAround: s.adp === null ? null : Math.round(s.adp) });

/** Early weeks make silly videos (one game is not a season). */
export const MIN_WEEK = 5;
