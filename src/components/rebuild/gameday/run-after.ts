/**
 * After the catch, one man against one corner (BB Players/FEEL.md): which of the big game's moves it is when he is brought down from behind, from the side or from in front, and what he does in
 * the end zone. All of them short: he plays again a second and a half later. Pure; the rules say that it happens, this only which one is seen.
 */

/** Runner and tackler (…b) as a pair, by where the tackler comes from: behind him, his side, or in front of him, squared up. `speed` = how much faster than drawn. */
export const SHORT = {
  behind: [{ id: "tkTrip", speed: 1.3 }, { id: "tkBack1", speed: 1.35 }],
  side: [{ id: "tkSide3", speed: 1.15 }, { id: "tkTrip", speed: 1.3 }],
  front: [{ id: "tkFront2", speed: 1.15 }, { id: "tkFront1", speed: 1.35 }],
} as const;
/** `from` = where the tackler is as the runner goes (radians, + = to his right, 0 = in front). `last` = the one before, never again at once. */
export function bringDown(from: number, last: string | undefined): { id: string; speed: number; flip: boolean } {
  const list = SHORT[Math.abs(from) > 2.2 ? "behind" : Math.abs(from) < 0.8 ? "front" : "side"], one = list.find((x) => x.id !== last) ?? list[0];
  // (Drawn with the tackler coming from the runner's left.)
  return { ...one, flip: from > 0 };
}

/** In the end zone: big ones, seen from far behind him, on the spot, the ball in his arm. Everybody has his own and keeps it. */
export const DANCES = ["clArms", "clLeap", "clRoar", "clFlex"] as const;
export const danceOf = (seed: number): string => DANCES[Math.abs(Math.trunc(seed)) % DANCES.length]!;
/** Nobody does it for longer than this (seconds). */
export const DANCE = 1.45;
/** Brought down: he and his man lie there until so long after it (seconds). The fall takes about 0.8, and the next ball may come after 1.4. */
export const LIES = 0.85;
