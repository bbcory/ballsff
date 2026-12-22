/**
 * Rebuild NBA · Gameday (playable basketball) — the floor, in feet.
 *
 * x runs sideline to sideline (0…50), y runs from the baseline you attack (0) to the far baseline (94); the
 * basket you attack hangs at (25, 5.25), ten feet up. The franchise's half-court drawing (nba-ui.tsx Court) is the
 * same floor at ten units to the foot, so a spot here × 10 is a spot there. Pure numbers: no drawing, no clock.
 */
export const CT = {
  w: 50,
  half: 47,
  len: 94,
  rimX: 25,
  rimY: 5.25,
  rimH: 10,
  /** Rim radius and ball radius. */
  rimR: 0.75,
  ballR: 0.39,
  /** Backboard face (y) and half its width. */
  boardY: 4,
  boardHalf: 3,
  /** Three-point line: the arc's radius, and how far out the straight corner pieces sit from the middle. */
  arc: 23.75,
  corner: 22,
  /** Free-throw line (y), lane half-width, restricted-area radius. */
  ftY: 19,
  laneHalf: 8,
  restricted: 4,
} as const;

/** Where the corner three's straight piece meets the arc. */
export const CORNER_Y = CT.rimY + Math.sqrt(CT.arc * CT.arc - CT.corner * CT.corner);

export const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (t: number) => {
  const c = clamp(t, 0, 1);
  return c * c * (3 - 2 * c);
};

/** Feet from a spot on the floor to the middle of the rim. */
export function rimDist(x: number, y: number): number {
  const dx = x - CT.rimX;
  const dy = y - CT.rimY;
  return Math.sqrt(dx * dx + dy * dy);
}

/** A shot from here counts three. */
export function isThree(x: number, y: number): boolean {
  if (y <= CORNER_Y) return Math.abs(x - CT.rimX) >= CT.corner;
  return rimDist(x, y) >= CT.arc;
}

/** The franchise engine's three shot spots: 0 at the rim, 1 mid-range, 2 three. */
export type Spot = 0 | 1 | 2;
export function spotOf(x: number, y: number): Spot {
  if (isThree(x, y)) return 2;
  return rimDist(x, y) <= 5 ? 0 : 1;
}

/** Plain words for where a shot came from. */
export function spotName(x: number, y: number): string {
  const d = rimDist(x, y);
  if (isThree(x, y)) return y <= CORNER_Y ? "Corner three" : d >= 27.5 ? "Deep three" : "Three";
  if (d <= 5) return "At the rim";
  if (d <= 10) return "In the paint";
  return Math.abs(y - CT.ftY) < 2.5 && Math.abs(x - CT.rimX) < 5 ? "Free-throw line" : "Mid-range";
}
