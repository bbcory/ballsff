/** Park football: the plays. Five in the end; here the four that need nothing new on the screen. Pure data, in the engine's own shape (design.ts). */
import type { Play, Route, Slot } from "@/lib/rebuild/play/design";

export type Man = Slot | "QB";
export interface ParkPlay {
  id: "cross" | "deep" | "flood" | "pitch";
  name: string;
  /** Where each man stands: across (0 to 40), and yards from the ball. TE is the snapper. */
  at: Record<Man, [number, number]>;
  play: Play;
  /** When the snapper stops blocking and goes out (seconds), or never. */
  out: number | null;
  snapper?: Route;
}
const go = (name: string, ...pts: [number, number][]): Route => ({ pts, end: "go", name });
const sit = (name: string, ...pts: [number, number][]): Route => ({ pts, end: "sit", name });
const pass = (id: string, name: string, cat: "short" | "medium" | "deep", read: Slot, routes: Play["routes"]): Play => ({ id: `lot-${id}`, name, note: "", kind: "pass", cat, read, routes });
const QB: [number, number] = [20, -5];
const BALL: [number, number] = [20, -0.6];

// (`in` is toward the middle of the field. RB is the man a seven-man team has more.)
export const PARK_PLAYS: ParkPlay[] = [
  {
    id: "cross", name: "Cross", at: { QB, TE: BALL, WR1: [6, -0.5], WR2: [34, -0.5], SLOT: [28, -1], RB: [13, -1] }, out: 1.1, snapper: sit("Sit", [0, 5]),
    play: pass("cross", "Cross", "medium", "WR1", { WR1: go("Cross", [0, 5], [20, 7.5]), WR2: go("Cross", [0, 9], [20, 11]), SLOT: go("Flat", [0, 2], [-8, 4]), RB: go("Up", [0, 14]) }),
  },
  {
    id: "deep", name: "Deep", at: { QB, TE: BALL, WR1: [5, -0.5], WR2: [35, -0.5], SLOT: [28, -1], RB: [12, -1] }, out: null, snapper: sit("Sit", [0, 4]),
    play: pass("deep", "Deep", "deep", "WR1", { WR1: go("Go", [0, 14]), WR2: go("Post", [0, 11], [8, 20]), SLOT: sit("Hook", [0, 9], [1, 7.5]), RB: sit("Hook", [0, 8], [1, 6.5]) }),
  },
  {
    id: "flood", name: "Flood", at: { QB, TE: BALL, WR1: [8, -0.5], WR2: [33, -0.5], SLOT: [28, -1], RB: [24, -5] }, out: 0.9, snapper: go("Flat", [0, 2], [11, 3.5]),
    play: pass("flood", "Flood", "medium", "SLOT", { WR2: go("Go", [0, 14]), SLOT: go("Out", [0, 9], [-9, 10]), WR1: go("Drag", [0, 5], [22, 6.5]), RB: sit("Hook", [0, 5]) }),
  },
  {
    id: "pitch", name: "Pitch", at: { QB, TE: BALL, WR1: [9, -0.5], WR2: [33, -0.5], SLOT: [23.5, -6], RB: [29, -1] }, out: null,
    play: { id: "lot-pitch", name: "Pitch", note: "", kind: "run", cat: "outside", routes: {}, run: { carrier: "SLOT", mesh: [25, -5.5], aim: [32, 1], toss: true } },
  },
];
export const playOf = (id: ParkPlay["id"]) => PARK_PLAYS.find((p) => p.id === id)!;
