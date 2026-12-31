/** Basketball's walk off after his last home game (gameday/pregame/leaves.ts): across his own floor to the corner. Numbers only; the real game is never touched. */
import { LEAVES, leavesAt } from "@/components/rebuild/gameday/pregame/leaves";
import { CT } from "@/lib/rebuild/nba/play/court";
import type { Ent, HoopSim } from "@/lib/rebuild/nba/play/sim";
import { standIn, type HoopShot } from "./basketball-show";

/** Feet a second. */
const WALK = 4.9;
/** The way out (the building's own feet: x across, z along): in front of the boards at the end he comes to (arcade-floor.ts BOARD_Z), left of the basket. */
const OUT = [-17.5, -9.6] as const;
/** He is a stride into the dark as it ends, and comes to it a little from the middle. */
const TO = [OUT[0], OUT[1] - 2.4] as const;
const LONG = leavesAt(LEAVES.all).gone * WALK;
const FROM = [OUT[0] + 3.2, TO[1] + Math.sqrt(LONG * LONG - 3.2 * 3.2)] as const;

/** `him`: his body, if he wasn't out there at the end: he stands in for a teammate then. */
export function basketballLeaves(sim: HoopSim, id: string, team: 0 | 1, him?: Ent["pl"]): HoopShot | null {
  const { view, ents, ball } = standIn(sim, undefined);
  let me = ents.find((e) => e.pl.id === id);
  if (!me && him && (me = ents.find((e) => e.team === team))) Object.defineProperty(me, "pl", { value: him, writable: true });
  if (!me) return null;
  const flip = sim.game && sim.offTeam === 1, s = flip ? -1 : 1;
  const put = (e: Ent, x: number, z: number, vx: number, vz: number, yaw: number) => Object.assign(e, { x: CT.rimX + s * x, y: flip ? CT.len - z : z, vx: s * vx, vy: s * vz, dir: Math.PI / 2 - yaw + (flip ? Math.PI : 0), z: 0 });
  const D = Math.hypot(TO[0] - FROM[0], TO[1] - FROM[1]), [ux, uz] = [(TO[0] - FROM[0]) / D, (TO[1] - FROM[1]) / D], inn = Math.atan2(ux, uz), own = me, rest = ents.filter((e) => e !== own);
  const at = (t: number) => leavesAt(t).gone * WALK;
  return {
    T: LEAVES.all,
    view,
    cues: [{ id: String(own.i), move: "e_salute", at: LEAVES.round - 0.1, flip: false, top: true, in: 0.3 }],
    cam: (t) => {
      const g = at(t) * 0.45, [x, z] = [FROM[0] + ux * g, FROM[1] + uz * g];
      // (Behind him and a step to his left, far enough off that he is whole with his feet and a hand up, on the widest phone.)
      return { at: [x - ux * 27 + uz * 4, 5.2, z - uz * 27 - ux * 4], look: [x + 1.5, 4.7, z], men: 0.95, down: 0.35, ball: false, up: true, out: OUT };
    },
    step(t) {
      const w = leavesAt(t), g = at(t), v = WALK * w.pace;
      // (Gone: not even his feet in the shine of the floor.)
      if (t >= LEAVES.all) put(own, -20, 90, 0, 0, 0);
      else put(own, FROM[0] + ux * g, FROM[1] + uz * g, ux * v, uz * v, inn + w.turned * Math.PI);
      rest.forEach((e, i) => put(e, -16 + i * 4, 90, 0, 0, 0));
      Object.assign(ball, { x: CT.rimX, y: flip ? 4 : CT.len - 4, z: 0 });
    },
  };
}
