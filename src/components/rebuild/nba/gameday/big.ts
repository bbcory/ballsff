/**
 * The park, from the game's own camera on a phone: a man is a hundred pixels high there, and what only his hands do nobody sees. What one has
 * to read to play (he is about to go, he is about to pass and where to, he has just been beaten) is said by all of him: he leans, from his feet.
 * Pure: how far, and which way (across the floor), for what he is doing.
 */
export const BIG = {
  /** Radians. About to go: over to where he goes. About to pass: to the man who gets it (his arm says it, pack nba-feel's t_b…). Beaten: away from who beat him, onto his heels. */
  go: 0.36,
  pass: 0.2,
  beaten: 0.3,
  /** It comes this quickly and goes a little slower (a second's share). */
  in: 13,
  out: 8,
} as const;

/** The moves that are a man who has lost his. (Not a wall, a screen or a lane: there he holds.) */
const LOST = /^x_(back|grab|skate|whip|heel|slip|plant|trip|spill|lunge|overreach|windmill|lost|wrong)/;

export interface Doing {
  /** The clip that has him, and how far it is (0…1). */
  on: string;
  u: number;
  /** The wind-up the game is running: what for, which way (any length), how far into it (0…1). */
  tell: { k: "move" | "pass"; x: number; z: number; u: number } | null;
  /** From him to the man with the ball, or null. */
  ball: readonly [number, number] | null;
}
/** Which way he leans and how far, as one arrow on the floor. */
export function bigLean(d: Doing): readonly [number, number] {
  const arrow = (x: number, z: number, a: number): readonly [number, number] => {
    const l = Math.hypot(x, z);
    return l < 1e-3 ? [0, 0] : [(x / l) * a, (z / l) * a];
  };
  // (There early: the rest of the wind-up is for reading it.)
  if (d.tell) return arrow(d.tell.x, d.tell.z, (d.tell.k === "pass" ? BIG.pass : BIG.go) * Math.min(1, 0.35 + d.tell.u * 1.6));
  if (d.ball && LOST.test(d.on)) return arrow(-d.ball[0], -d.ball[1], BIG.beaten * Math.sin(Math.PI * Math.min(1, Math.max(0, d.u))));
  return [0, 0];
}
