/** Defense: what the thumb does with its one thing. The arrows and gold buttons it already answers. */
import { cueFor } from "@/lib/rebuild/nba/play/arcade";
import { own } from "@/lib/rebuild/nba/play/takeovers/base";
import { reachMore } from "@/lib/rebuild/nba/play/takeovers/defense";
import type { Teach } from "./types";

export const teach: Teach = (sim, id) => {
  const me = sim.me();
  if (!me || me.side !== 1 || sim.phase !== "live" || own(sim, me) !== id) return false;
  const t = sim.career!.team;
  if (id === "pure.def") {
    // Tap, and tap again: every time it is there.
    if (cueFor(sim, me).steal === 2 && me.rcd === 0) return sim.steal(t), true;
  }
  if (id === "hot.def" && me.jump === 0) {
    // Somebody else's man goes up in the lane: he goes too, to be at the top as it leaves.
    const o = sim.ents.find((e) => e.side !== me.side && e.shot && e.shot.rel < 0 && e.shot.ideal - e.shot.t <= 16 && e.shot.ideal - e.shot.t >= 8 && reachMore(sim, me, e) > 0 && Math.hypot(e.x - me.x, e.y - me.y) < 4.4 + reachMore(sim, me, e));
    if (o) return sim.contest(t), true;
  }
  return false;
};
