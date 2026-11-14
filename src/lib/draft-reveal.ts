/** Pure draft-order lottery math + reveal shapes (tested). */

export type RevealEntry = {
  pick: number;
  teamId: string;
  teamName: string;
  logoUrl: string | null;
  /** Chance (0-100) this team had at the #1 pick. */
  oddsTop: number;
  /** Slot the team would have had without the draw (null for equal draws). */
  projected: number | null;
  /** The manager's name, filled in when the reveal is read (current owner). */
  ownerName?: string | null;
};

export type RevealMethod = "equal" | "weighted" | "reverse" | "manual";

export const REVEAL_METHOD_LABELS: Record<RevealMethod, string> = {
  equal: "Equal odds random draw",
  weighted: "Weighted lottery",
  reverse: "Reverse standings",
  manual: "Commissioner order",
};

/** Odds (percent) of landing #1 from raw weights. */
export function topOdds(weights: number[]): number[] {
  const total = weights.reduce((a, b) => a + Math.max(0, b), 0);
  if (total <= 0) return weights.map(() => 0);
  return weights.map((w) => Math.round((Math.max(0, w) / total) * 1000) / 10);
}

/** Weighted draw without replacement. `rand` injectable for tests. */
export function drawOrder<T extends { id: string; weight: number }>(items: T[], rand: () => number = Math.random): T[] {
  const pool = [...items];
  const out: T[] = [];
  while (pool.length) {
    const total = pool.reduce((a, b) => a + Math.max(0.0001, b.weight), 0);
    let r = rand() * total;
    let idx = pool.length - 1;
    for (let i = 0; i < pool.length; i++) {
      r -= Math.max(0.0001, pool[i]!.weight);
      if (r <= 0) {
        idx = i;
        break;
      }
    }
    out.push(pool.splice(idx, 1)[0]!);
  }
  return out;
}

/** Order of the show: last pick first, #1 last. */
export function revealSequence(entries: RevealEntry[]): RevealEntry[] {
  return [...entries].sort((a, b) => b.pick - a.pick);
}

/** Positive = jumped up from projected slot. */
export function slotMove(e: RevealEntry): number {
  return e.projected == null ? 0 : e.projected - e.pick;
}
