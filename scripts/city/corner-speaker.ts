/**
 * The loudspeaker on Coral Street, by the court's gate: after dark two people dance beside it (stances.ts, Groove). Where it stands, how much of it
 * reaches him and from which side, and where its loop has to be for their feet to fall on its beat.
 */
export const SPEAKER = { x: 16.9, z: -32.6 };
/** Their beat: 1.9 steps a second (114 a minute), on the page's own clock. A step lands at (k + 0.5) / BEATS seconds. */
export const BEATS = 1.9;
/** Eight bars of four. */
export const LOOP = 32 / BEATS;
/** Full within two steps of it, a good half at 25 feet, nothing from 60 feet on. (The City's own numbers are feet.) */
const CLOSE = 6, NEAR = 25;
export const GONE = 60;

export function hearing(x: number, z: number, yaw: number): { gain: number; pan: number; far: number } {
  const [dx, dz] = [SPEAKER.x - x, SPEAKER.z - z], far = Math.hypot(dx, dz);
  const gain = far <= CLOSE ? 1 : far <= NEAR ? 1 - (0.45 * (far - CLOSE)) / (NEAR - CLOSE) : far < GONE ? 0.55 * ((GONE - far) / (GONE - NEAR)) ** 2 : 0;
  // (The camera's right, as you-walk.ts has it. Never wholly in one ear.)
  const pan = (0.8 * (dx * -Math.cos(yaw) + dz * Math.sin(yaw))) / Math.max(far, CLOSE);
  return { gain, pan, far };
}
/** Where in its loop (seconds) it has to be at this moment of the page's clock (seconds): at 0 of the loop is a step of theirs. */
export const beatAt = (now: number) => (((now - 0.5 / BEATS) % LOOP) + LOOP) % LOOP;
