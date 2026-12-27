/**
 * TWO ON TWO: who covers. After a touchdown another, better pair of the Lot's men walks in, always in this order, for everybody; stopped once, it is the first again. Nothing rises
 * unseen: whoever stands there is somebody else, says what he does, and does it (`how`: rebuild/play/two-on-two.ts). Each pair is a team's two (teams.ts).
 * Behind a switch, off: tougher.ts.
 */
import type { Corners } from "@/lib/rebuild/play/two-on-two";

export interface Pair {
  /** Their team (teams.ts), and the two of it: the one on him, the one on his mate. */
  team: string;
  men: readonly [string, string];
  /** One line, and it is true. */
  does: string;
  how: Corners;
}
export const PAIRS: readonly Pair[] = [
  // Chalk and Detention.
  { team: "night", men: ["night3", "night4"], does: "They give you room", how: { starts: 3.6, over: 1.3, late: 1, short: 1, long: 1, deep: 6, blocked: 0.7 } },
  // Top Floor and Bubble Wrap.
  { team: "moving", men: ["moving3", "moving4"], does: "They start right in your face", how: { starts: 1.6, over: 1, late: 0.85, short: 0.9, long: 1, deep: 5.5, blocked: 0.65 } },
  // Overtime and Exact Change.
  { team: "bus", men: ["bus3", "bus4"], does: "They jump every short ball", how: { starts: 3, over: 0.9, late: 0.7, short: 0.05, long: 1, deep: 5, blocked: 0.6 } },
  // Black Ice and Popsicle.
  { team: "cold", men: ["cold3", "cold4"], does: "One cut won't shake them", how: { starts: 2.8, over: 0.8, late: 0.45, short: 0.8, long: 0.8, deep: 4.5, blocked: 0.55 } },
  // Gatepost and Deadbolt.
  { team: "keys", men: ["keys3", "keys4"], does: "They do all of it, and they help each other", how: { starts: 1.7, over: 0.6, late: 0.3, short: 0.2, long: 0.3, deep: 2, blocked: 0.3 } },
];
/** Against whom, with so many touchdowns in a row. (Whoever beats the last pair meets it again.) */
export const pairOf = (row: number): Pair => PAIRS[Math.max(0, Math.min(PAIRS.length - 1, row))]!;
