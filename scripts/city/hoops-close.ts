/**
 * City · what closes the horizon where Hoops Street and Gym Street start: past z 40 there was road and bare sky. The houses go on
 * along both pavements and one stands across the far end, behind where anyone walks or the camera stands. No solids: nobody gets there.
 * Feet. `right`: how far right of the middle the street's right-hand fronts stand (30 on Hoops, 26 on Gym).
 */
import { col } from "@/components/park/courts/kit";
import type { tools } from "./hoops-tools";

type V3 = [number, number, number];
const END = 77;

export function closeStart(k: ReturnType<typeof tools>, right: number): void {
  const { F, G, M, U, L, flats, ledge, palm } = k;
  const stone = col("#d9cdb8");
  const brick = col("#fff2ee").multiplyScalar(1.15);
  /** `a` to `b`: left to right as you face it. */
  const house = (a: V3, b: V3, floors: number, plain: typeof L.brickPlain, bays: typeof L.brickBay, real: boolean) => {
    F.wall([a[0], 0.5, a[2]], [b[0], 0.5, b[2]], 13, plain, { cell: 6 });
    flats(a, b, 13.5, floors, 10.5, Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[2] - a[2]) / 11)), bays, 0.45, 6);
    ledge(a, b, 13.1, 13.7, 0, 0.6, stone);
    ledge(a, b, 13.5 + floors * 10.5, 14.9 + floors * 10.5, 0, 0.9, stone);
    if (!real) return;
    // A finger in front, in the kit's brick.
    const [dx, dz] = [b[0] - a[0], b[2] - a[2]];
    const n = Math.hypot(dx, dz);
    const [ox, oz] = [(-dz / n) * 0.06, (dx / n) * 0.06];
    U.wall([a[0] + ox, 0.5, a[2] + oz], [b[0] + ox, 0.5, b[2] + oz], 12.6, "brick", brick, { cell: 4, foot: 0.5 });
  };
  house([-24, 0, END], [-24, 0, 40], 2, L.brickPlain, L.brickBay, true);
  house([right, 0, 40], [right, 0, END], 2, L.coralPlain, L.coralBay, false);
  house([right, 0, END], [-24, 0, END], 1, L.brickPlain, L.brickBay, true);
  // On the far wall's bare brick: a roll-up garage door with a poster each side (both already on the street's sheets).
  const mid = (right - 24) / 2;
  const front = END - 0.15;
  G.wall([mid + 7, 0.5, front], [mid - 7, 0.5, front], 9.5, M.shutter, { cell: 4 });
  for (const [dx, i] of [[11.5, right > 28 ? 1 : 4], [-11.5, right > 28 ? 2 : 5]] as const) F.wall([mid + dx + 1.9, 3, front], [mid + dx - 1.9, 3, front], 5.6, L.posters[i]!, { cell: 9 });
  for (const [x, z, h] of [[-33, END + 9, 34], [4, END + 12, 38], [right + 8, END + 8, 31]] as const) palm(x, z, h, [1.5, -1], false);
}
