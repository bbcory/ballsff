/**
 * Three moments the stands answer to (picture only). Each has its own word: false leaves the crowd as it was.
 * stop: your defense holds on third or fourth down. rimOut: a three rims out, or any miss late in a close game.
 * wave: the visitor at the line, and the seats behind that basket wave their arms.
 */
export const CROWD_SAYS = { stop: false, rimOut: false, wave: false };

/** Third or fourth down, and it ended short of the line to gain. */
export function stopped(down: number, toGo: number, res: { kind: string; yards: number; td?: boolean }): boolean {
  return down >= 3 && toGo > 0 && !res.td && /^(run|pass|inc|sack|away)$/.test(res.kind) && res.yards < toGo;
}

/** A miss that brings the seats half up. `clock` is the game's (60 a second). */
export function gasps(pts: number, q: number, clock: number, margin: number): boolean {
  return pts === 3 || (q >= 4 && clock < 7200 && Math.abs(margin) <= 5);
}
