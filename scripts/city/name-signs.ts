/**
 * City · the boards over the ways that name a street (Jarvis, Dec 31: the small mark for more lay on HOOPS ST). Speech bubbles keep off
 * them as they keep off him. Pure: where each hangs [x0, x1, y0, y1, z] in feet, as the street is built; a new name board goes here.
 */
import type { Box } from "./speech";

type Sign = readonly [number, number, number, number, number];
export const NAME_SIGNS: Readonly<Record<"coral" | "hoops" | "gym" | "field", readonly Sign[]>> = {
  // (ends.ts: FOOTBALL and HOOPS ST under the arch.)
  coral: [[-9, 9, 9.5, 11.6, 32.6]],
  // (The gate's HOOPS, and CORAL ST on the way back: hoops-scene.ts, hoops-close.ts.)
  hoops: [[-10, 10, 18.6, 23.4, -14], [-4.4, 9.4, 11.3, 15, 72]],
  // (THE SHORE, gym-front.ts, and HOOPS ST on the way back.)
  gym: [[-9.8, 9.8, 10.9, 15.4, -141.9], [-4.4, 9.4, 11.3, 15, 72]],
  field: [[-9.4, 9.4, 16.4, 20, 0]],
};
/** The room on the screen each one takes, of those in sight. */
export function signBoxes(street: keyof typeof NAME_SIGNS, screen: (x: number, y: number, z: number) => readonly [number, number] | null): Box[] {
  const out: Box[] = [];
  for (const [x0, x1, y0, y1, z] of NAME_SIGNS[street]) {
    let box: [number, number, number, number] | null = null;
    // (Points across it, not only its corners: from close by the corners are off the screen while its middle is on it.)
    for (let i = 0; i <= 8; i++)
      for (const y of [y0, y1]) {
        const p = screen(x0 + ((x1 - x0) * i) / 8, y, z);
        if (p) box = box ? [Math.min(box[0], p[0]), Math.min(box[1], p[1]), Math.max(box[2], p[0]), Math.max(box[3], p[1])] : [p[0], p[1], p[0], p[1]];
      }
    if (box) out.push(box);
  }
  return out;
}
