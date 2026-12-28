/**
 * own-lead.ts for the three football games with a friend: whose legs, and when the game is about to decide something about him.
 * Each `ahead…` moves the joined phone's own man for one drawing and answers with what puts him back (null: nothing moved).
 */
import { legs, type Man } from "@/lib/rebuild/play/air";
import type { AirPractice } from "@/lib/rebuild/play/air-practice";
import type { Ent, PlaySim } from "@/lib/rebuild/play/sim";
import { near, wear, type Body, type Legs, type OwnLead } from "./own-lead";

const BODY = (m: Body): Body => ({ x: m.x, y: m.y, vx: m.vx, vy: m.vy, dir: m.dir });

/** The Lot and two on two: what a ball on the joined phone has (TwoBall, MateDown). */
export type AirCopy = AirPractice & { part: string; rows: number[][]; done: number; get stick(): [number, number] };

export function aheadAir(lead: OwnLead, sim: AirCopy, t: number, dt: number): (() => void) | null {
  if (sim.part !== "copy") return null;
  const me = sim.me, w = sim.free, b = w.ball;
  const [sx, sy] = sim.stick;
  // (By his number: the copy makes its men anew in the middle of a down.)
  lead.of(sim, me.id);
  lead.thumb(t, sx, sy);
  const row = sim.rows[sim.done - 1];
  if (row) lead.seen(t, row[2]!, row[3]!);
  // (Before the snap there is nothing to go ahead of. When the ball is dead he goes back to the game's man, not in one picture.)
  if (sim.phase === "pre") return lead.reset(), null;
  const over = sim.phase !== "live" || !!sim.end;
  const carried = sim.carry ? sim.wr : null;
  const free =
    !over && me.down <= 0 && !me.leap && !me.contact &&
    !(carried && w.men.some((o) => o.side !== me.side && near(me, o, lead.over) && (carried === me || o === carried))) &&
    !(sim.flying && b && b.aim.t - w.t < lead.over && Math.hypot(b.aim.x - me.x, b.aim.y - me.y) < 3);
  const run: Legs = (body, x, y, h) => {
    const c: Man = { ...me, ...body, stick: [x, y], leap: null };
    legs({ ...w, men: [c], events: [] }, c, h);
    Object.assign(body, BODY(c));
  };
  return wear(me, lead.draw(t, dt, BODY(me), run, free));
}

/** Five on five: the joined person's man in the play, and the stick the game on this phone has for him. */
export function aheadPlay(lead: OwnLead, sim: PlaySim, id: string, stick: readonly [number, number], played: readonly [number, number], t: number, dt: number): (() => void) | null {
  const me = sim.byId.get(id);
  lead.of(sim, id);
  // (As it crosses: in sixteenths, or the game's stick would never be found among the thumb's.)
  lead.thumb(t, Math.round(stick[0] * 16) / 16, Math.round(stick[1] * 16) / 16);
  lead.seen(t, played[0], played[1]);
  const live = sim.phase === "live" || sim.phase === "air" || sim.phase === "run";
  if (!me || sim.phase === "pre" || sim.phase === "motion") return lead.reset(), null;
  const carrier = sim.carrier(), air = sim.ball.air;
  const free =
    live && me.stun <= 0 && !me.eng && !me.blk && me.pose === "run" &&
    !(carrier && sim.ents.some((o: Ent) => o.side !== me.side && near(me, o, lead.over) && (carrier === me || o === carrier))) &&
    !(air && air.dur - air.t < lead.over && Math.hypot(air.x1 - me.x, air.y1 - me.y) < 3);
  const run: Legs = (body, x, y, h) => {
    const m = Math.hypot(x, y), go = m > 0.08 ? me.top * Math.min(1, m) : 0;
    // (At rest, and the game has that already or has never been steered this down: it runs him, and he is drawn going on as he goes.)
    if (m <= 0.08 && (!lead.touched || Math.hypot(played[0], played[1]) <= 0.08)) {
      body.x += body.vx * h;
      body.y += body.vy * h;
      return;
    }
    const dx = (m ? (x / m) * go : 0) - body.vx, dy = (m ? (y / m) * go : 0) - body.vy, d = Math.hypot(dx, dy);
    const step = Math.min(d, me.accel * h);
    if (d > 1e-6) (body.vx += (dx / d) * step), (body.vy += (dy / d) * step);
    body.x += body.vx * h;
    body.y += body.vy * h;
    if (Math.hypot(body.vx, body.vy) > 0.6) body.dir = Math.atan2(body.vx, body.vy);
  };
  return wear(me, lead.draw(t, dt, BODY(me), run, free));
}

/**
 * Five on five's buttons on the joined phone: the picture of the move starts with the press. The game is told as before and says
 * what came of it; a move it turns down just runs out. Only for his own man, and only the moves the game itself would start now.
 */
export function earlyMove(sim: PlaySim, id: string, what: string): string | null {
  if (sim.phase !== "live" && sim.phase !== "air" && sim.phase !== "run") return null;
  const me = sim.byId.get(id);
  if (!me || me.stun > 0 || me.pose === "down") return null;
  // (A throw: the arm starts, and the ball leaves it when the game says so.)
  if (what === "throwTo" || what === "throwAt") return sim.phase === "live" && sim.qb?.id === id && sim.ball.held === id ? "throw:bullet" : null;
  if (what === "juke" || what === "spin" || what === "truck" || what === "hurdle" || what === "plunge") return sim.carrier()?.id !== id ? null : what === "plunge" ? "dive" : what;
  // (Under a ball: only in its last half second, the only time the game takes the press.)
  if (what === "playBall") return sim.userDef === id && sim.ball.air && sim.ball.air.dur - sim.ball.air.t <= 0.5 ? "swat" : null;
  if (what === "strip" || what === "lunge" || what === "wrap" || what === "shed") return sim.userDef === id && sim.carrier()?.id !== id ? what : null;
  return null;
}
