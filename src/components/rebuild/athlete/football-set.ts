/**
 * Which set of football's moves this browser plays: the ordinary one or the arcade one (src/lib/rebuild/arcade.ts). They
 * have the same names, and only the one in use is ever downloaded. Asked once; it stays that way until the page is loaded again.
 */
import { arcadeOn } from "@/lib/rebuild/arcade";
import { ARCADE, ARCADE_FILE, STRIDE, type ArcadeMove } from "./football-arcade-data";
import { FOOTBALL, FOOTBALL_FILE, type FootballMove } from "./football-data";
import { has, likeOf } from "./packs";

export type SetMove = FootballMove | ArcadeMove;
type Rows = Readonly<Record<string, readonly [number, number, 1?]>>;
let on: boolean | null = null;
export const arcadeFootball = () => (on ??= arcadeOn());
export const footballRows = (): Rows => (arcadeFootball() ? ARCADE : FOOTBALL);
export const footballFile = () => (arcadeFootball() ? `arcade-football-${ARCADE_FILE}` : `football-${FOOTBALL_FILE}`);
/** The frame the ball leaves his hand in a throw. */
export const RELEASE = 8;

/** Flat out (pack nfl-cut): the core's sprint is made for 2.85 heights a second, and free football runs 4.5. What it covers a round, and in how many frames. */
const FULL = { far: 2.05, n: 14 };
export type Gait = keyof typeof STRIDE | "goFull";
/** The ways of getting about, slowest first, with how fast each is by itself (heights a second). */
const pace = (g: keyof typeof STRIDE) => (STRIDE[g] * 30) / ARCADE[g][0];
const LIGHT = (["goWalk", "goJog", "goRun", "goSprint"] as const).map((g) => [g, pace(g)] as const);
const FLAT_OUT: readonly (readonly [Gait, number])[] = [...LIGHT, ["goFull", (FULL.far * 30) / FULL.n]];
/** Down low against a man: he drives, he doesn't stroll. */
const DRIVE = (["goDrive", "goJog", "goRun"] as const).map((g) => [g, pace(g)] as const);
const HEAVY = (["goWalk", "goJog", "goPound"] as const).map((g) => [g, pace(g)] as const);

/** The most rounds a second his legs make. */
const MOST = 2.3;
/** Rounds a second for a mix that covers `far` a round. */
export const strideRate = (v: number, far: number) => Math.min(MOST, v / far);
/** (One from a pack covers what the core one it is like does.) */
export const strideOf = (g: string) => (g === "goFull" ? FULL.far : (STRIDE[g as keyof typeof STRIDE] ?? STRIDE[likeOf(g, "nfl") as keyof typeof STRIDE]));

/**
 * What his legs do at this speed: up to four ways of getting about and how much of each, and how fast he is
 * going. All of them put the left foot down at 0, so they mix.
 */
export function gaits(vf: number, vl: number, heavy: boolean, low: boolean): { of: [Gait, number, boolean][]; v: number } {
  const on = Math.abs(vf);
  // Ahead or back: which one or two, by how fast he goes that way.
  const way: [Gait, number][] = [];
  if (vf < 0) way.push(["goBack", 1]);
  else {
    const list: readonly (readonly [Gait, number])[] = low ? DRIVE : heavy ? HEAVY : has("goFull", "nfl") ? FLAT_OUT : LIGHT;
    let i = 0;
    while (i < list.length - 2 && on > list[i + 1]![1]) i++;
    const [a, b] = [list[i]!, list[i + 1]!];
    const u = Math.min(1, Math.max(0, (on - a[1]) / (b[1] - a[1])));
    if (u < 1) way.push([a[0], 1 - u]);
    if (u > 0) way.push([b[0], u]);
  }
  // Across: just as much of the side step as covers the ground he covers that way in a round, so neither foot has to slide. (A little of it is
  // nothing: his hips have turned.)
  const far = way.reduce((s, [g, k]) => s + strideOf(g) * k, 0);
  const slant = Math.abs(vl) < 0.05 + on * 0.06 ? 0 : Math.abs(vl);
  const ahead = on / far;
  // (No more rounds than legs can make: the way he is really going comes first.)
  const side = Math.min(slant / STRIDE.goSide, Math.max(0, MOST - ahead));
  const across = side + ahead > 1e-3 ? side / (side + ahead) : 0;
  const of: [Gait, number, boolean][] = way.map(([g, k]) => [g, k * (1 - across), false]);
  if (across > 0) of.push(["goSide", across, vl < 0]);
  // (`v` is what gives that many rounds of this mix. Never slower than a stroll: a foot hanging in the air looks broken.)
  return { of, v: Math.max((side + ahead) * (far * (1 - across) + STRIDE.goSide * across), 0.25) };
}
