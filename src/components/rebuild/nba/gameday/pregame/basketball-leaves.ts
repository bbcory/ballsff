/** Basketball's walk off after his last home game (gameday/pregame/leaves.ts): across his own floor to the corner. Numbers only; the real game is never touched. */
import { darkAt, FILLS, LEAVES, leavesAt, LOOKS, nearAt } from "@/components/rebuild/gameday/pregame/leaves";
import { CT } from "@/lib/rebuild/nba/play/court";
import type { Ent, HoopSim } from "@/lib/rebuild/nba/play/sim";
import { standIn, type HoopShot } from "./basketball-show";

/** Feet a second. */
const WALK = 4.9;
/** The tunnel's opening (the building's own feet: x across, z along): it stands out from the boards at the end he comes to (arcade-floor.ts BOARD_Z), left of the basket. (A good step before the front row, whose heads and hands came through its back.) */
const OUT = [-17.5, -2.4] as const;
/** He is well inside as the light goes out, and comes to it a little from the middle. */
const TO = [OUT[0], OUT[1] - 4] as const;
const LONG = leavesAt(LEAVES.all).gone * WALK;
const FROM = [OUT[0] + 3.2, TO[1] + Math.sqrt(LONG * LONG - 3.2 * 3.2)] as const;
/** The court's lens (court3d.ts, across). */
const LENS = Math.tan((25 * Math.PI) / 180);

/** `him`: his body, if he wasn't out there at the end: he stands in for a teammate then. */
export function basketballLeaves(sim: HoopSim, id: string, team: 0 | 1, him?: Ent["pl"], /** The picture's width by its height. */ aspect = 2.16): HoopShot | null {
  const { view, ents, ball } = standIn(sim, undefined);
  let me = ents.find((e) => e.pl.id === id);
  if (!me && him && (me = ents.find((e) => e.team === team))) Object.defineProperty(me, "pl", { value: him, writable: true });
  if (!me) return null;
  const flip = sim.game && sim.offTeam === 1, s = flip ? -1 : 1;
  const put = (e: Ent, x: number, z: number, vx: number, vz: number, yaw: number) => Object.assign(e, { x: CT.rimX + s * x, y: flip ? CT.len - z : z, vx: s * vx, vy: s * vz, dir: Math.PI / 2 - yaw + (flip ? Math.PI : 0), z: 0 });
  const D = Math.hypot(TO[0] - FROM[0], TO[1] - FROM[1]), [ux, uz] = [(TO[0] - FROM[0]) / D, (TO[1] - FROM[1]) / D], inn = Math.atan2(ux, uz), own = me, rest = ents.filter((e) => e !== own);
  const tall = own.pl.ht / 12;
  const at = (t: number) => leavesAt(t).gone * WALK;
  return {
    T: LEAVES.all,
    view,
    cues: [{ id: String(own.i), move: "e_three", at: LEAVES.round - 0.4, flip: false, top: true, in: 0.3 }],
    cam: (t) => {
      // (Behind him and a step to his left, far enough off that he is whole on the widest phone; as he turns it comes slowly nearer, and lets him go.)
      const k = nearAt(t), g = at(Math.min(t, LEAVES.back)), lag = g * 0.45 * (1 - k) + g * k, [x, z] = [FROM[0] + ux * lag, FROM[1] + uz * lag], back = 27 + (Math.min(27, ((tall / FILLS) * Math.max(1.3, aspect)) / (2 * LENS)) - 27) * k;
      return { at: [x - ux * back + uz * 4, 5.2 - 0.4 * k, z - uz * back - ux * 4], look: [x + 1.5 * (1 - k), 4.7 + (tall * LOOKS - 4.7) * k, z], men: 0.95, down: 0.35, ball: false, up: true, out: { x: OUT[0], z: OUT[1], face: 0, dark: darkAt(t) } };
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
