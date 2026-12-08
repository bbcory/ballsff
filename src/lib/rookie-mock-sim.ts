/**
 * League rookie mock, run many times (Scouting hub Phase 4). Pure, tested in
 * tests/rookie-mock-sim.test.ts. Runs on the phone: 200 runs of a 4-round, 12-team draft is
 * about a million small steps, so nothing here ever needs a server timer.
 *
 * Each team takes the player it values most: his league score (rookie-fit `league`), times the
 * team's own position multiplier (rookie-fit teamMults: thin rooms up, full rooms down), times a
 * little randomness so runs differ. A team that has already taken a position in this draft
 * wants the next one at it a bit less.
 */
export interface SimPlayer { id: string; pos: string; score: number }
export interface SimPick { pickId: string; teamId: string }
export type TeamLean = Record<string, Record<string, number>>;

/** Small seeded generator (mulberry32): the same seed always gives the same draft. */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export function seedOf(text: string) { let h = 2166136261; for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }

/** How much opinions differ between managers: about 12% either way on a player's score. */
export const NOISE = 0.12;
const REPEAT = 0.9;

/**
 * One draft. `forced` fixes a pick to a player (your own choices in "You pick"); `upTo` stops
 * before that pick index. Returns the player id taken at each pick (null when the pool ran out).
 */
export function runMock(order: SimPick[], players: SimPlayer[], lean: TeamLean, rand: () => number, opts: { forced?: Record<number, string>; upTo?: number; noise?: number } = {}): (string | null)[] {
  const noise = opts.noise ?? NOISE;
  const left = players.filter((p) => p.score > 0);
  const taken: (string | null)[] = [];
  const drafted = new Map<string, Record<string, number>>();
  const end = Math.min(order.length, opts.upTo ?? order.length);
  for (let i = 0; i < end; i++) {
    const team = order[i]!.teamId;
    const mine = drafted.get(team) ?? {};
    let at = -1;
    const force = opts.forced?.[i];
    if (force) at = left.findIndex((p) => p.id === force);
    if (at < 0) {
      let best = -1;
      // Only the top of what's left is ever in play; looking at 14 keeps runs fast and sane.
      const look = Math.min(left.length, 14);
      for (let k = 0; k < look; k++) {
        const p = left[k]!;
        // Two draws averaged: a bell-ish spread, so wild reaches are rare.
        const wobble = 1 + noise * (rand() + rand() - 1) * 1.6;
        const v = p.score * (lean[team]?.[p.pos] ?? 1) * Math.pow(REPEAT, mine[p.pos] ?? 0) * wobble;
        if (v > best) { best = v; at = k; }
      }
    }
    if (at < 0) { taken.push(null); continue; }
    const p = left.splice(at, 1)[0]!;
    mine[p.pos] = (mine[p.pos] ?? 0) + 1; drafted.set(team, mine);
    taken.push(p.id);
  }
  return taken;
}

export interface SimSummary {
  runs: number;
  /** Player id → how often he is still there when each pick comes up (index = pick index, 0..1). */
  there: Map<string, Float32Array>;
  /** Player id → pick indexes he went at across runs, sorted (missing runs = undrafted). */
  went: Map<string, number[]>;
}

/** Many drafts, summed up. Players must be sorted best first by score. */
export function simulate(order: SimPick[], players: SimPlayer[], lean: TeamLean, seed: number, runs = 200): SimSummary {
  const sorted = [...players].filter((p) => p.score > 0).sort((a, b) => b.score - a.score);
  const rand = rng(seed);
  const goneAt = new Map<string, number[]>();
  for (let r = 0; r < runs; r++) {
    const taken = runMock(order, sorted, lean, rand);
    taken.forEach((id, i) => { if (id) (goneAt.get(id) ?? goneAt.set(id, []).get(id)!).push(i); });
  }
  const there = new Map<string, Float32Array>();
  for (const p of sorted) {
    const at = (goneAt.get(p.id) ?? []).sort((a, b) => a - b);
    const arr = new Float32Array(order.length);
    // Still there at pick i = not taken at any pick before i.
    let k = 0;
    for (let i = 0; i < order.length; i++) { while (k < at.length && at[k]! < i) k++; arr[i] = (runs - k) / runs; }
    there.set(p.id, arr);
    goneAt.set(p.id, at);
  }
  return { runs, there, went: goneAt };
}

/** The picks where he usually goes: the middle 80% of runs, as pick indexes. Null when he rarely goes. */
export function usualRange(sum: SimSummary, id: string): { from: number; to: number; drafted: number } | null {
  const at = sum.went.get(id) ?? [];
  if (at.length < sum.runs * 0.25) return null;
  const q = (f: number) => at[Math.min(at.length - 1, Math.max(0, Math.floor(f * (at.length - 1))))]!;
  return { from: q(0.1), to: q(0.9), drafted: at.length / sum.runs };
}

/** Best targets at a pick: wanted most by you (lower rank first) among players there often enough. */
export function simTargets<T extends { id: string; rank: number }>(sum: SimSummary, pickIndex: number, rows: T[], n = 3, floor = 0.35): (T & { pct: number })[] {
  return rows
    .map((r) => ({ ...r, pct: sum.there.get(r.id)?.[pickIndex] ?? 0 }))
    .filter((r) => r.pct >= floor)
    .sort((a, b) => a.rank - b.rank)
    .slice(0, n);
}

/** A haul's letter: what you took against what those picks usually return (the score at each slot in a by-the-board draft). */
export function haulGrade(picked: { pickIndex: number; score: number }[], byBoard: number[]): { letter: string; ratio: number } | null {
  const want = picked.reduce((s, p) => s + (byBoard[p.pickIndex] ?? 0), 0);
  const got = picked.reduce((s, p) => s + p.score, 0);
  if (!(want > 0)) return null;
  const r = got / want;
  const letter = r >= 1.2 ? "A+" : r >= 1.1 ? "A" : r >= 1.03 ? "A-" : r >= 0.97 ? "B+" : r >= 0.9 ? "B" : r >= 0.82 ? "B-" : r >= 0.72 ? "C+" : r >= 0.6 ? "C" : "D";
  return { letter, ratio: Math.round(r * 100) / 100 };
}
