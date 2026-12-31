/**
 * The two-minute drill (374, Dec 31, 2026): the real game, started late. Fourth quarter, 2:00, his ball on his own 25, down by 4, two
 * timeouts. It ends when the drive does. A practice: nothing is saved, no record. New look only, behind its own switch.
 */
import type { Game } from "./sim";
import { arcadeOn } from "./arcade";
import { exhibitionSave } from "./exhibition";
import type { RebuildPack } from "./pack";
import type { RebuildSave } from "./season";

/** The switch: turning the drill off is this one line. */
const ON = true;
export const drillOn = (): boolean => ON && arcadeOn();

export const DRILL = { q: 4, clock: 120, yl: 25, me: 17, them: 21, timeouts: 2 } as const;

/** An exhibition game marked as a drill (live.ts starts it late). */
export function drillSave(pack: RebuildPack, team: number, opp: number, seed: number): RebuildSave {
  const save = exhibitionSave(pack, team, opp, seed);
  save.schedule.find((g) => g.id.startsWith(`ex_${seed}_`))!.drill = 1;
  return save;
}

/** His drive in two numbers: the snaps he ran (kicks too), and the yards they made. */
export function drillDrive(plays: Game["plays"], side: 0 | 1): { plays: number; yards: number } {
  const mine = plays.filter((p) => p.o === side);
  const gained = mine.filter((p) => p.k === "run" || p.k === "pass" || p.k === "scr" || p.k === "sack");
  const other = mine.filter((p) => p.k === "inc" || p.k === "int" || p.k === "fum" || p.k === "fg" || p.k === "fgx" || p.k === "punt");
  return { plays: gained.length + other.length, yards: gained.reduce((a, p) => a + p.y, 0) };
}

/** How the drive came out, in a line. `side`: his. */
export function drillLine(game: Pick<Game, "score" | "clock" | "plays">, side: 0 | 1): string {
  const gained = game.score[side] - DRILL.me;
  const last = [...game.plays].reverse().find((p) => ["int", "fum", "fgx", "safety", "punt"].includes(p.k))?.k;
  if (last === "safety") return "Sacked in your own end zone.";
  const left = `${Math.floor(Math.max(0, game.clock) / 60)}:${String(Math.floor(Math.max(0, game.clock) % 60)).padStart(2, "0")}`;
  if (gained >= 6) return `You scored with ${left} left.`;
  if (gained === 3) return `Field goal with ${left} left. Still a point short.`;
  if (game.score[side === 0 ? 1 : 0] > DRILL.them) return "They took it the other way.";
  if (game.clock <= 0) return "Out of time.";
  return last === "int" ? "Intercepted." : last === "fum" ? "Fumbled it away." : last === "punt" ? "You punted it back." : last === "fgx" ? "The kick missed." : "Turned over on downs.";
}
