/** Rebounding: what the thumb does with its one thing. */
import { own } from "@/lib/rebuild/nba/play/takeovers/base";
import { outlet, REBOUNDING, upAgain } from "@/lib/rebuild/nba/play/takeovers/rebounding";
import { CALLS } from "@/lib/rebuild/nba/play/sim";
import type { Teach } from "./types";

export const teach: Teach = (sim, id) => {
  const me = sim.me();
  if (!me || sim.phase !== "live" || own(sim, me) !== id) return false;
  const t = sim.career!.team;
  const b = sim.ball;
  const has = b.state === "held" && b.holder === me.i;
  const near = Math.hypot(b.x - me.x, b.y - me.y) < 3.5 && b.z < 12;
  const go = () => (me.side === 1 ? sim.contest(t) : sim.shootDown(t));
  if (id === "sig.glass" && !has) {
    // To the ring, box out as the shot goes up, and go up when it gets there.
    const ring = REBOUNDING.sights!(sim, me, id).find((s) => s.k === "ring");
    if (ring && ring.k === "ring") {
      const d = Math.hypot(ring.x - me.x, ring.y - me.y);
      if (b.state === "shot" && b.fl && b.fl.t === 1) sim.call(t, CALLS.box);
      sim.stick(t, d > 1 ? (ring.x - me.x) / d : 0, d > 1 ? (ring.y - me.y) / d : 0);
      if (sim.loose() && near && me.jump === 0) go();
      return true;
    }
  }
  if (id === "hot.reb" && sim.loose() && near && (me.jump === 0 || upAgain(sim, me))) return go(), true;
  if (id === "pure.reb") {
    const far = sim.ents.filter((o) => o.team === me.team && o !== me).sort((x, y) => Math.abs(y.y - me.y) - Math.abs(x.y - me.y))[0];
    if (far && sim.loose() && me.jump > 0) sim.pass(t, far.i);
    if (far && has && outlet(sim, me) && sim.passRisk(me, far).p < 0.15) return sim.pass(t, far.i), true;
  }
  return false;
};
