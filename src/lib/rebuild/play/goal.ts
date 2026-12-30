/**
 * At the goal line the real spot counts (`PlayOptions.goal`, a career's own downs in the arcade look). A run's yards are whole numbers, with the yard he falls forward in them: a man
 * tackled half a yard short was rounded over the line, and that counted as a touchdown (three in ten of a very good back's). Pure, no dice.
 */
/** THE SWITCH. true: tackled short is short. (No push is needed for it: a finished back gets in from the 1 about 58 times in 100, the other side about 50.) false: as it was (a career's own downs in the arcade look; nobody else's have it either way). */
export const GOAL = { honest: false };
export interface Fall {
  /** Yards past the line of scrimmage where he was brought down. */
  y: number;
  /** How fast he was going upfield, and the fastest he can (yards a second). */
  vy: number;
  top: number;
  /** He had his shoulder down. */
  power?: boolean | undefined;
  /** What his ratings and badges say he falls forward beyond others (yards at full speed). */
  more?: number | undefined;
  /** Hit so hard that he goes back. */
  back?: boolean | undefined;
  /** He dove for it, the ball out in front of him. */
  dive?: boolean | undefined;
}
/** The furthest anybody falls with the ball: about his own length with an arm out. */
export const FALL = { most: 1, plain: 0.8, power: 0.6, dive: 0.5, back: 0.6 } as const;

/** How far past the spot where he was brought down the ball comes to lie: as far as he was moving, nothing for a man stood up. */
export function fallOf(f: Fall): number {
  if (f.back) return -FALL.back;
  if (f.dive) return FALL.dive;
  const speed = Math.max(0, Math.min(1, f.vy / Math.max(1, f.top)));
  return Math.min(FALL.most, speed * (FALL.plain + (f.power ? FALL.power : 0) + Math.max(0, f.more ?? 0)));
}
/** The yards of a man brought down before the goal line, `goal` yards away: over it only if he falls over it, else the ball lies where he fell, inside the 1 at the nearest. */
export function goalYards(yards: number, goal: number, f: Fall): number {
  if (yards < goal) return yards;
  const lies = f.y + fallOf(f);
  return lies >= goal ? yards : Math.min(goal - 1, Math.round(lies)) + 0;
}
