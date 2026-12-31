/** Football's walk off after his last home game (leaves.ts): from the grass into the arch of his own corner. Numbers only; the real down is never touched. */
import type { Ent, PlaySim } from "@/lib/rebuild/play/sim";
import { lastOf } from "../calls";
import type { CamWant } from "../stage3d";
import { ARCH, HALF, standIn } from "./football-show";
import { darkAt, FILLS, LEAVES, leavesAt, LOOKS, nearAt } from "./leaves";
import type { Shot } from "./opening";
import { type WayOut } from "./way-out";

/** Yards a second; how far the tunnel stands out from the arch behind it, and how far inside it he is as the light goes out. */
const WALK = 1.75;
const STANDS = 2.4;
const IN = 1.5;
/** How far he comes from the side (radians). */
const BEND = 0.42;
/** From here on: yards from where he is as the light goes out. */
const FROM = leavesAt(LEAVES.all).gone * WALK;
const STOPS = FROM - leavesAt(LEAVES.back).gone * WALK;
/** The field's lens (stage3d.ts, across). */
const LENS = Math.tan((41 * Math.PI) / 180);

export function footballLeaves(sim: PlaySim, id: string, side: "o" | "d", /** The picture's width by its height, and how tall he is drawn (yards). */ aspect = 2.16, tall = 2.05): (Shot & { out: (t: number) => WayOut }) | null {
  if (!sim.byId.has(id)) return null;
  // (His own end, and the corner that isn't the visitors': arcade-people.ts `theirs`.)
  const los = sim.o.los, end = side === "o" ? 1 : -1, sx = 1;
  const arch = { x: HALF + sx * ARCH.across, y: 50 - end * ARCH.along - los };
  const out = [-sx * ARCH.out[0], end * ARCH.out[1]] as const;
  // He comes to it from the side: the corner's pylon stands straight in front of it.
  const [bs, bc] = [Math.sin(BEND * sx * end), Math.cos(BEND)], way = [out[0] * bc - out[1] * bs, out[1] * bc + out[0] * bs] as const;
  const inside = { x: arch.x + out[0] * (STANDS - IN), y: arch.y + out[1] * (STANDS - IN) }, spot = (f: number) => [inside.x + way[0] * f, inside.y + way[1] * f] as const;
  const inn = Math.atan2(-way[0], -way[1]), face = Math.atan2(way[0], -way[1]);
  const { view, ents } = standIn(sim, true);
  const him = ents.find((e) => e.id === id)!, rest = ents.filter((e) => e !== him);
  const place = (e: Ent, x: number, y: number, vx: number, vy: number, dir: number) => (Object.assign(e, { x, y, vx, vy, dir }), (e.pose = "run"));
  const name = `${lastOf(him.p.n)} ${him.p.j ?? ""}`.trim().toUpperCase();
  const far = (t: number) => FROM - leavesAt(t).gone * WALK;
  return {
    T: LEAVES.all,
    view,
    cues: [{ id, move: "clSalute", at: LEAVES.round - 0.4, flip: false, top: true, in: 0.3 }],
    out: (t) => ({ x: arch.x + out[0] * STANDS - HALF, z: -(arch.y + out[1] * STANDS), face: Math.atan2(out[0], -out[1]), dark: darkAt(t), name }),
    // (Low behind him, a step to the side, and he gets away from it a little; as he turns it comes slowly nearer, and lets him go.)
    cam: (t): CamWant => {
      const k = nearAt(t), f = (far(Math.min(t, LEAVES.back)) * 0.55 + FROM * 0.45 - 1) * (1 - k) + STOPS * k, near = Math.min(7.4, ((tall / FILLS) * aspect) / (2 * LENS));
      return { flip: false, lift: 0, speed: 4, pan: 1, fx: spot(f)[0], fy: spot(f)[1], back: 7.4 + (near - 7.4) * k, height: 1.9 - 0.25 * k, ahead: 0, lookUp: 2.5 + (tall * LOOKS - 2.5) * k, orbit: face + sx * (0.16 + 0.06 * k) };
    },
    step(t) {
      const w = leavesAt(t), f = far(t), v = -WALK * w.pace;
      place(him, ...spot(f), way[0] * v, way[1] * v, inn + w.turned * Math.PI);
      // (Nobody else is in it: they wait at the far end.)
      rest.forEach((e, i) => place(e, 4 + (i % 11) * 4.4, 50 + end * 34 - los + (i % 3) * 2, 0, 0, 0));
    },
  };
}
