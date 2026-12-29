/**
 * Arcade basketball, your man left far behind the play (court3d.ts). The picture used to slide down to him until the camera stood at his knees,
 * with the ball and the basket gone. Instead it goes up and back a little, tips down and opens wider, so that he, the ball and the basket are
 * all in. It never turns. Pure numbers, in the attacking team's view: y up, z away from the baseline being attacked.
 */
export interface Point {
  y: number;
  z: number;
}

/** The furthest the picture still slides down to him, in feet (court3d's holdsHim). */
export const DOWN = 4;
/** How high it stands then at least, and how far behind him. Any further and it is outside the building. */
const UP = 46;
const BEHIND = 22;
/** How much of the picture's height the four things may take. */
const FILL = 0.86;
/** How far out of the picture (an angle) he is when it has gone the whole way over. */
const WHOLE = 0.25;

const down = (from: Point, to: Point) => Math.atan2(from.y - to.y, from.z - to.z);

/** 0: he is in the picture as it is (almost always). 1: far outside it. `tan`: the tangent of half the picture's height. */
export function leftBehind(cam: Point, look: Point, feet: Point, tan: number): number {
  const over = down(cam, feet) - down(cam, look) - Math.atan(0.8 * tan);
  return Math.min(1, Math.max(0, over / WHOLE));
}

/** Where the camera stands, what it looks at and how tall its picture is (degrees) to hold all of `all`; never narrower than `fov`. */
export function allOfIt(cam: Point, feet: Point, all: readonly Point[], fov: number) {
  const at = { y: Math.max(cam.y, UP), z: Math.max(cam.z, feet.z + BEHIND) };
  const angles = [feet, ...all].map((p) => down(at, p));
  const low = Math.max(...angles);
  const high = Math.min(...angles);
  const axis = (low + high) / 2;
  const open = (2 * Math.atan(Math.tan((low - high) / 2) / FILL) * 180) / Math.PI;
  return {
    at,
    look: { y: at.y - Math.sin(axis) * 60, z: at.z - Math.cos(axis) * 60 },
    fov: Math.max(fov, open),
  };
}
