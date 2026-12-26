/**
 * A Park football play as lines, for a picture of it: where each man stands and where he goes, from the play itself (plays.ts), by the same
 * rule the men on the field run it (sim.ts `wpAt`). So the picture is always the true play. Across 0 to 40, up in yards from the ball.
 */
import { FIELD_W, MID } from "@/lib/rebuild/play/design";
import { MEN } from "./down";
import type { Man, ParkPlay } from "./plays";

export interface ManLine {
  man: Man;
  at: [number, number];
  /** Where he goes, from where he stands. Only his spot when he stays. */
  path: [number, number][];
  /** "go" keeps running, "sit" stops there, "block" stays with the man in front of him, "throw" has the ball. */
  end: "go" | "sit" | "block" | "throw";
  /** He blocks first and goes out late. */
  late: boolean;
}
export interface PlayLines {
  men: ManLine[];
  /** A pitch: from the one who has it to where the runner takes it. */
  toss: [[number, number], [number, number]] | null;
}
export function playLines(p: ParkPlay, men: 5 | 6 | 7 = 5): PlayLines {
  const run = p.play.run;
  const line = (man: Man): ManLine => {
    const at = p.at[man];
    const stay = (end: ManLine["end"]): ManLine => ({ man, at, path: [at], end, late: false });
    if (run && man === run.carrier) return { man, at, path: [at, run.mesh, run.aim], end: "go", late: false };
    if (man === "QB") return stay("throw");
    const late = man === "TE" && !run;
    const route = late ? (p.out !== null ? p.snapper : undefined) : p.play.routes[man];
    if (!route) return stay("block");
    const inward = at[0] < MID ? 1 : -1;
    const path = route.pts.map(([x, y]): [number, number] => [Math.max(2, Math.min(FIELD_W - 2, at[0] + x * inward)), at[1] + y]);
    return { man, at, path: [at, ...path], end: route.end === "sit" ? "sit" : "go", late };
  };
  return { men: MEN[men].o.map(line), toss: run?.toss ? [p.at.QB, run.mesh] : null };
}
