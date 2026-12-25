/**
 * Which set of football's moves this browser plays: the ordinary one or the arcade one (src/lib/rebuild/arcade.ts). They
 * have the same names, and only the one in use is ever downloaded. Asked once; it stays that way until the page is loaded again.
 */
import { arcadeOn } from "@/lib/rebuild/arcade";
import { ARCADE, ARCADE_FILE, STRIDE, type ArcadeMove } from "./arcade-football-data";
import { FOOTBALL, FOOTBALL_FILE, type FootballMove } from "./football-data";

export type SetMove = FootballMove | ArcadeMove;
type Rows = Readonly<Record<string, readonly [number, number, 1?]>>;
let on: boolean | null = null;
export const arcadeFootball = () => (on ??= arcadeOn());
export const footballRows = (): Rows => (arcadeFootball() ? ARCADE : FOOTBALL);
export const footballFile = () => (arcadeFootball() ? `arcade-football-${ARCADE_FILE}` : `football-${FOOTBALL_FILE}`);
/** The frame the ball leaves his hand in a throw. */
export const RELEASE = 8;

export type Gait = keyof typeof STRIDE;
/** The ways of getting about, slowest first, with how fast each is by itself (heights a second). */
const pace = (g: Gait) => (STRIDE[g] * 30) / ARCADE[g][0];
const LIGHT = (["goWalk", "goJog", "goRun", "goSprint"] as const).map((g) => [g, pace(g)] as const);
const HEAVY = (["goWalk", "goJog", "goPound"] as const).map((g) => [g, pace(g)] as const);

/**
 * What his legs do at this speed: up to four ways of getting about and how much of each, and how much further round he is
 * after `dt`. All of them put the left foot down at 0, so they mix.
 */
export function gaits(vf: number, vl: number, heavy: boolean, low: boolean): { of: [Gait, number, boolean][]; rate: number } {
  const v = Math.hypot(vf, vl);
  const of: [Gait, number, boolean][] = [];
  // Which way: ahead, back, across. (Nobody shuffles at a run: his hips have turned that way by then.)
  const across = v > 0.02 ? Math.min(1, Math.max(0, (Math.abs(vl) / v - 0.35) / 0.4)) * (low ? 1 : 0.5) * Math.min(1, Math.max(0, 2.1 - v)) : 0;
  const rest = 1 - across;
  if (across > 0.01) of.push(["goSide", across, vl < 0]);
  if (vf < 0) of.push(["goBack", rest, false]);
  else {
    const list = heavy ? HEAVY : LIGHT;
    let i = 0;
    while (i < list.length - 2 && v > list[i + 1]![1]) i++;
    const [a, b] = [list[i]!, list[i + 1]!];
    const u = Math.min(1, Math.max(0, (v - a[1]) / (b[1] - a[1])));
    if (u < 1) of.push([a[0], rest * (1 - u), false]);
    if (u > 0) of.push([b[0], rest * u, false]);
  }
  const far = of.reduce((s, [g, w]) => s + STRIDE[g] * w, 0);
  // (Never slower than a stroll: a foot hanging in the air looks broken.)
  return { of, rate: Math.min(2.2, Math.max(v, 0.25) / far) };
}
