/** Football's walk off after his last home game (leaves.ts): from the grass into the arch of his own corner. Numbers only; the real down is never touched. */
import type { Ent, PlaySim } from "@/lib/rebuild/play/sim";
import type { CamWant } from "../stage3d";
import { ARCH, HALF, standIn } from "./football-show";
import { LEAVES, leavesAt } from "./leaves";
import type { Shot } from "./opening";

/** Yards a second, and how far from the arch he begins. */
const WALK = 1.75;
const FROM = 9.4;

export function footballLeaves(sim: PlaySim, id: string, side: "o" | "d"): Shot | null {
  if (!sim.byId.has(id)) return null;
  // (His own end, and the corner that isn't the visitors': arcade-people.ts `theirs`.)
  const los = sim.o.los, end = side === "o" ? 1 : -1, sx = 1;
  const arch = { x: HALF + sx * ARCH.across, y: 50 - end * ARCH.along - los };
  const out = [-sx * ARCH.out[0], end * ARCH.out[1]] as const;
  const inn = Math.atan2(-out[0], -out[1]), face = Math.atan2(out[0], -out[1]);
  const { view, ents } = standIn(sim, true);
  const him = ents.find((e) => e.id === id)!, rest = ents.filter((e) => e !== him);
  const place = (e: Ent, x: number, y: number, vx: number, vy: number, dir: number) => (Object.assign(e, { x, y, vx, vy, dir }), (e.pose = "run"));
  const far = (t: number) => FROM - leavesAt(t).gone * WALK;
  return {
    T: LEAVES.all,
    view,
    cues: [{ id, move: "clArms", at: LEAVES.round - 0.1, flip: false, top: true, in: 0.3 }],
    // (Low behind him, a step to the side, and he gets away from it a little: the arch and the stands over it are the picture.)
    cam: (t): CamWant => {
      const f = far(t) * 0.55 + FROM * 0.45 - 1;
      return { flip: false, lift: 0, speed: 4, pan: 1, fx: arch.x + out[0] * f, fy: arch.y + out[1] * f, back: 7.4, height: 1.9, ahead: 0, lookUp: 2.5, orbit: face + sx * 0.16 };
    },
    step(t) {
      const w = leavesAt(t), f = far(t), v = -WALK * w.pace;
      place(him, arch.x + out[0] * f, arch.y + out[1] * f, out[0] * v, out[1] * v, inn + w.turned * Math.PI);
      // (Nobody else is in it: they wait at the far end.)
      rest.forEach((e, i) => place(e, 4 + (i % 11) * 4.4, 50 + end * 34 - los + (i % 3) * 2, 0, 0, 0));
    },
  };
}
