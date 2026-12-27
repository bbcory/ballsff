/**
 * City · who takes the tram, as numbers. A round is 50 seconds (corner-scene.ts `tramAt`): it stands from 34 to 42. Whoever waits has come round the corner after
 * the last one left; two get off and go home, three get on, and one comes running over the crossing and makes it. Pure: time goes in. Feet; the sea toward -z.
 */
export const ROUND = 50;
export const STANDS = [34, 42] as const;
/** Its door (the middle of it, on the side toward us), and when it opens and shuts. */
export const DOOR = { x: -10.9, z: -79, wide: 3.4, opens: [34.3, 35], shuts: [40.6, 41.3] } as const;
/** When (seconds of the round; past 50 it is the next one), and where. */
type Way = readonly (readonly [number, number, number])[];
const IN = -81.4;
/** Those who get on: they come from behind the corner, stand, and go in one after the other. */
const ON: readonly Way[] = [
  [[-4, -46, -70], [3.4, -13.6, -71.6], [34.9, -13.6, -71.6], [36.9, DOOR.x, -78.4], [37.5, DOOR.x, IN]],
  [[1, -46, -70.6], [7.4, -17.4, -71.8], [35.5, -17.4, -71.8], [37.7, DOOR.x, -78.4], [38.3, DOOR.x, IN]],
  [[9, -46, -69.6], [16.2, -15.6, -69.6], [36.0, -15.6, -69.6], [38.6, DOOR.x, -78.4], [39.2, DOOR.x, IN]],
];
/** Those who get off, and are round the corner before the next ones come. */
const OFF: readonly Way[] = [
  [[34.9, DOOR.x + 0.6, IN], [35.4, DOOR.x + 0.8, -78.4], [36.7, -7.6, -75.4], [38.1, -13.4, -71.4], [45.8, -46, -67.6]],
  [[35.3, DOOR.x - 0.5, IN], [35.9, DOOR.x - 0.8, -78.4], [37.3, -18.6, -75.6], [43.4, -46, -73]],
];
/** She sees it standing there from the far side of the street. */
const RUNS: Way = [[35.4, 41, -69.6], [38.9, 1, -75], [40.0, DOOR.x + 0.6, -77.6], [40.5, DOOR.x, IN]];
export const RIDERS: readonly { way: Way; runs?: boolean }[] = [...ON.map((way) => ({ way })), ...OFF.map((way) => ({ way })), { way: RUNS, runs: true }];

export interface Rider {
  x: number;
  y: number;
  z: number;
  turn: number;
  /** How far come (feet), and how big the steps are (0 to 1). */
  gone: number;
  how: number;
}
const mod = (a: number, b: number) => ((a % b) + b) % b;
/** How high the ground is: the pavements, the road, and the step up into the tram. */
const ground = (x: number, z: number) => (z < -78.4 ? 1.2 : (x < -12 || x > 12) && z > -74 ? 0.5 : 0);
export const doorAt = (t: number): number => {
  const p = mod(t, ROUND), k = (a: number, b: number) => Math.max(0, Math.min(1, (p - a) / (b - a)));
  return k(...DOOR.opens) * (1 - k(...DOOR.shuts));
};
/** Where the i-th is, or null: at home, or on the tram. */
export function riderAt(i: number, t: number): Rider | null {
  const { way } = RIDERS[i]!, first = way[0]![0], last = way.at(-1)![0];
  // (Someone whose way began before the round did is asked about in the round before as well.)
  let p = mod(t, ROUND);
  if (p > ROUND + first) p -= ROUND;
  if (p < first || p >= last) return null;
  let gone = 0;
  for (let k = 1; k < way.length; k++) {
    const [a, b] = [way[k - 1]!, way[k]!], far = Math.hypot(b[1] - a[1], b[2] - a[2]);
    if (p < b[0]) {
      const u = (p - a[0]) / (b[0] - a[0]), [x, z] = [a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u];
      const face = (q: number) => { const [c, d] = [way[q - 1]!, way[q]!]; return Math.hypot(d[1] - c[1], d[2] - c[2]) < 0.1 ? null : Math.atan2(d[1] - c[1], d[2] - c[2]); };
      // (Waiting, he looks at the street; and as it comes in he turns to it.)
      const wait = p > 31.5 ? Math.PI : 0.25 + i * 0.35, now = face(k) ?? wait, was = k > 1 ? (face(k - 1) ?? Math.PI) : now, s = Math.min(1, (p - (face(k) === null && p > 31.5 ? 31.5 : a[0])) / 0.45);
      const from = face(k) === null && p > 31.5 ? 0.25 + i * 0.35 : was;
      return { x, y: ground(x, z), z, turn: from + (mod(now - from + Math.PI, 2 * Math.PI) - Math.PI) * s, gone: gone + far * u, how: far < 0.1 ? 0 : Math.min(1, (p - a[0]) / 0.25 + (k > 1 && face(k - 1) !== null ? 1 : 0)) };
    }
    gone += far;
  }
  return null;
}
