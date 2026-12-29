/**
 * TWO ON TWO: who covers. After a touchdown another, better pair of the Lot's men walks in, always in this order, for everybody; stopped once, it is the first again. Nothing rises
 * unseen: whoever stands there is somebody else, says what he does, and does it (`how`: rebuild/play/two-on-two.ts). Each pair is a team's two (teams.ts).
 * Harder is a tighter corner at the catch, less time after it, a try less and more yards to go, all of it to be seen. The passer still throws it to him (`trusts`), and in time and at the spot it stays his. Its switch: tougher.ts.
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
  /** The drive against them: so many yards to the end zone, in so many tries. */
  from: number;
  /** The same with the corner who thinks (bites.ts), where it isn't the same: he lets more men get free, so there is farther to go. */
  thinks?: number;
  tries: number;
}
export const PAIRS: readonly Pair[] = [
  // Chalk and Detention.
  { team: "night", men: ["night3", "night4"], does: "They give you room", how: { believes: 0.95, goes: 0.5, starts: 3.6, over: 1.3, late: 1.2, short: 1, long: 1, deep: 6, blocked: 0.7, looks: 0.85 }, good: 0.5, from: 35, thinks: 47, tries: 4 },
  // Top Floor and Bubble Wrap.
  { team: "moving", men: ["moving3", "moving4"], does: "They start right in your face", how: { believes: 0.75, starts: 1.6, over: 1.05, late: 1.02, short: 0.85, long: 0.95, deep: 5, blocked: 0.6, trusts: 0.45, recovers: 0.75, chases: 1.03, looks: 0.85 }, good: 0.64, from: 38, tries: 3 },
  // Overtime and Exact Change.
  { team: "bus", men: ["bus3", "bus4"], does: "They pounce on short throws", how: { believes: 0.65, starts: 2.7, over: 0.9, late: 0.72, short: 0.42, long: 0.85, deep: 4.3, blocked: 0.5, trusts: 0.75, recovers: 0.5, chases: 1.08, looks: 0.85 }, good: 0.86, from: 49, tries: 3 },
  // Black Ice and Popsicle.
  { team: "cold", men: ["cold3", "cold4"], does: "Turn, and they turn with you", how: { believes: 0.5, starts: 2.4, over: 0.83, late: 0.6, short: 0.65, long: 0.75, deep: 3.6, blocked: 0.45, trusts: 0.95, recovers: 0.3, chases: 1.12, looks: 0.85 }, good: 0.88, from: 52, tries: 3 },
  // Gatepost and Deadbolt.
  { team: "keys", men: ["keys3", "keys4"], does: "All of that, and they help each other", how: { believes: 0.45, starts: 1.7, over: 0.72, late: 0.54, short: 0.55, long: 0.65, deep: 2.7, blocked: 0.35, trusts: 1.15, recovers: 0.2, chases: 1.15, looks: 0.85 }, good: 0.88, from: 50, tries: 3 },
];
/** Against whom, with so many touchdowns in a row. (Whoever beats the last pair meets it again.) */
export const pairOf = (row: number): Pair => PAIRS[Math.max(0, Math.min(PAIRS.length - 1, row))]!;
