/**
 * TWO ON TWO: who covers. After a touchdown another, better pair of the Lot's men walks in, always in this order, for everybody; stopped once, it is the first again. Nothing rises
 * unseen: whoever stands there is somebody else, says what he does, and does it (`how`: rebuild/play/two-on-two.ts). Each pair is a team's two (teams.ts).
 * Harder is less room and quicker men, never another rule: in time and at the spot the ball stays his. Its switch: tougher.ts.
 */
import type { Corners } from "@/lib/rebuild/play/two-on-two";

export interface Pair {
  /** Their team (teams.ts), and the two of it: the one on him, the one on his mate. */
  team: string;
  men: readonly [string, string];
  /** One line, and it is true. */
  does: string;
  how: Corners;
  /** How good the two are at all (0 to 1). */
  good: number;
}
export const PAIRS: readonly Pair[] = [
  // Chalk and Detention.
  { team: "night", men: ["night3", "night4"], does: "They give you room", how: { starts: 3.6, over: 1.3, late: 1, short: 1, long: 1, deep: 6, blocked: 0.7 }, good: 0.5 },
  // Top Floor and Bubble Wrap.
  { team: "moving", men: ["moving3", "moving4"], does: "They start right in your face", how: { starts: 1.5, over: 0.85, late: 0.58, short: 0.85, long: 0.9, deep: 5.2, blocked: 0.62 }, good: 0.75 },
  // Overtime and Exact Change.
  { team: "bus", men: ["bus3", "bus4"], does: "They pounce on short throws", how: { starts: 2.5, over: 0.75, late: 0.42, short: 0.05, long: 0.85, deep: 4.7, blocked: 0.55 }, good: 0.85 },
  // Black Ice and Popsicle.
  { team: "cold", men: ["cold3", "cold4"], does: "Turn, and they turn with you", how: { starts: 2, over: 0.6, late: 0.22, short: 0.4, long: 0.4, deep: 3.5, blocked: 0.4 }, good: 1 },
  // Gatepost and Deadbolt.
  { team: "keys", men: ["keys3", "keys4"], does: "All of that, and they help each other", how: { starts: 1.4, over: 0.45, late: 0.12, short: 0.1, long: 0.2, deep: 2, blocked: 0.2 }, good: 1 },
];
/** Against whom, with so many touchdowns in a row. (Whoever beats the last pair meets it again.) */
export const pairOf = (row: number): Pair => PAIRS[Math.max(0, Math.min(PAIRS.length - 1, row))]!;
