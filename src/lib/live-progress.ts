/**
 * Has a live game row moved backwards? Pure, tested in tests/live-progress.test.ts.
 *
 * Dec 21, 2026 (Monday night, NE at KC): the scoreboard feed answers from more than one copy, and an older copy
 * sometimes wins. Scores then showed 6:02 in the 3rd, went back to 6:09, lost the down and distance, and came
 * forward again a few seconds later. A live row that is behind the one already stored is not written.
 */
export interface LiveState {
  status: string;
  period: number;
  clock: string;
  statusDetail?: string;
  homeScore?: number;
  awayScore?: number;
}

const COUNT_UP = new Set(["soccer"]);
const BASEBALL = new Set(["mlb", "ncaabsb"]);

const STATUS_ORDER: Record<string, number> = { pre: 0, in: 1, post: 2 };

/** Seconds on a game clock: "6:09" → 369, "0.0" → 0, "45'+2'" → 47 * 60. NaN when it can't be read. */
export function clockSeconds(clock: string): number {
  const c = (clock ?? "").trim();
  if (!c) return NaN;
  const soccer = c.match(/^(\d+)'(?:\s*\+\s*(\d+)'?)?$/);
  if (soccer) return (Number(soccer[1]) + Number(soccer[2] ?? 0)) * 60;
  const mmss = c.match(/^(\d+):(\d{1,2})(?:\.\d+)?$/);
  if (mmss) return Number(mmss[1]) * 60 + Number(mmss[2]);
  const ss = c.match(/^(\d+(?:\.\d+)?)$/);
  if (ss) return Number(ss[1]);
  return NaN;
}

/** Half-inning order inside an inning: Top 0, Mid 1, Bottom 2, End 3. NaN when the text doesn't say. */
function halfInning(detail: string): number {
  const d = (detail ?? "").toLowerCase();
  if (/\btop\b/.test(d)) return 0;
  if (/\bmid\b/.test(d)) return 1;
  if (/\bbot(tom)?\b/.test(d)) return 2;
  if (/\bend\b/.test(d)) return 3;
  return NaN;
}

/** True when `next` is earlier in the game than `stored` (a stale copy), so it must not replace it. */
export function isBehind(sport: string, stored: LiveState, next: LiveState): boolean {
  const so = STATUS_ORDER[stored.status] ?? -1;
  const no = STATUS_ORDER[next.status] ?? -1;
  if (so < 0 || no < 0) return false;
  if (no !== so) return no < so;
  if (stored.status !== "in") return false;
  if (next.period !== stored.period) return next.period < stored.period;
  if (BASEBALL.has(sport)) {
    const a = halfInning(stored.statusDetail ?? "");
    const b = halfInning(next.statusDetail ?? "");
    return Number.isFinite(a) && Number.isFinite(b) && b < a;
  }
  const a = clockSeconds(stored.clock);
  const b = clockSeconds(next.clock);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return false;
  return COUNT_UP.has(sport) ? b < a : b > a;
}
