/**
 * City · the kid on Field Street who runs the chalk plays: where each goes, when it reaches its spot, and whether a ball
 * thrown now would meet them there. Pure (no drawing, no page). Feet; downfield is toward -z.
 */
export type P = readonly [number, number];
export interface Play {
  name: string;
  /** The line chalked on the road, from the kid's place. */
  path: readonly P[];
  /** How far along it the ball is meant to meet them. */
  spot: number;
}
export const HOME: P = [3, -30];
export const PLAYS: readonly Play[] = [
  { name: "Go", path: [HOME, [7.5, -68]], spot: 25 },
  { name: "Slant", path: [HOME, [3, -39], [-9, -55]], spot: 22 },
  { name: "Out", path: [HOME, [3, -47], [11, -47]], spot: 21 },
];
/** Their running pace and the ball's, feet a second; how long after the tap they set off; how far off the moment may be. */
export const RUN = 14, THROWN = 52, OFF = 0.45, GOOD = 0.34, CHEER = 3;

export const longOf = (p: Play): number => p.path.slice(1).reduce((d, b, i) => d + Math.hypot(b[0] - p.path[i]![0], b[1] - p.path[i]![1]), 0);
/** Where one is `d` feet along a play, and which way one looks there (0 = toward +z). */
export function along(p: Play, d: number): [number, number, number] {
  let left = Math.max(0, Math.min(d, longOf(p)));
  for (let i = 1; ; i++) {
    const a = p.path[i - 1]!, b = p.path[i]!, long = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (left <= long || i === p.path.length - 1) {
      const k = long ? left / long : 0;
      return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, Math.atan2(b[0] - a[0], b[1] - a[1])];
    }
    left -= long;
  }
}
/** How long a ball takes from the thrower to the spot. */
export const flight = (from: P, p: Play): number => {
  const [x, z] = along(p, p.spot);
  return 0.4 + Math.hypot(x - from[0], z - from[1]) / THROWN;
};
/** Thrown `since` seconds after the tap that sent them: does the ball meet them? */
export function judged(from: P, p: Play, since: number): "caught" | "early" | "late" {
  const off = since + flight(from, p) - (OFF + p.spot / RUN);
  return off < -GOOD ? "early" : off > GOOD ? "late" : "caught";
}
