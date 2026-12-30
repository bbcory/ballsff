import * as THREE from "three";

/**
 * City · the shade while the sky is gold. The low sun's color lies on what the sun reaches; what it doesn't reach has the sky's: cool, with a little of its pink. (Before, one
 * orange was laid over light and shade alike, and road, walls and he himself were one color.) Told by the hour (town-day.ts), read by the walls and the ground (sun.ts).
 */
export const DUSK = {
  /** What the shade is multiplied by, on top of the hour's color: 1, 1, 1 by day. */
  shade: { value: new THREE.Vector3(1, 1, 1) },
  /** Sunlit walls a step back, so that he stands before them. */
  walls: { value: new THREE.Vector3(1, 1, 1) },
  /** How strong the sun is, 1 at noon to 0 when it's gone: the shadow's sun stands by it (sun.ts). */
  sun: { value: 1 },
};
