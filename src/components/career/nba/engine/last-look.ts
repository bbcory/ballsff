/**
 * Career · Basketball: the moment after a stretch of his is over. What was played is in the box score already; the
 * floor goes on under the picture until everybody is back on it. (It used to stand still: a man on his way down from
 * a dunk or a rebound hung in the air for more than a second.)
 */
import type { Pad } from "@/components/rebuild/nba/gameday/practice";
import type { Ending } from "@/components/rebuild/nba/gameday/night-end";
import { Landing } from "@/components/rebuild/nba/gameday/landing";
import { CT } from "@/lib/rebuild/nba/play/court";
import type { HoopSim } from "@/lib/rebuild/nba/play/sim";

/** Seconds the last play is looked at, and the most it waits for somebody still in the air. */
export const LOOK = 1.3;
const MOST = 2;

/** The men of a stretch that is over, on their way down. */
const downs = new WeakMap<HoopSim, Landing>();
/**
 * One step of a floor nothing counts on any more. The game itself doesn't take one (nobody shoots, passes, steals or fouls, the clock and
 * the board stand): those in the air land, those who run come to a stop, a pass that is out arrives, a ball that is nobody's falls.
 * After the last horn the picture brings the men down (landing.ts) and only the ball is left to do: whoever had it lets it go.
 */
export function runOn(sim: HoopSim) {
  if (sim.phase === "final") return drop(sim);
  let men = downs.get(sim);
  if (!men) {
    downs.set(sim, (men = new Landing(sim.ents)));
    sim.phase = "dead";
  }
  sim.n++;
  men.step(1 / 60);
  sim.ents.forEach((e, i) => {
    const m = men.men[i]!;
    Object.assign(e, { z: m.z, jump: m.jump, shot: e.shot && m.shot ? Object.assign(e.shot, m.shot) : m.shot, act: m.act, since: m.since, caught: m.caught, stun: m.stun, react: m.react, hands: m.hands, mv: Math.max(0, e.mv - 1), load: 0 });
    e.x = Math.max(1, Math.min(CT.w - 1, e.x + e.vx / 60));
    e.y = Math.max(1, Math.min(CT.len - 1, e.y + e.vy / 60));
    e.vx *= 0.94;
    e.vy *= 0.94;
  });
  const b = sim.ball;
  const has = b.state === "held" ? sim.ents[b.holder] : undefined;
  const to = b.state === "pass" ? sim.ents[b.to] : undefined;
  if (has) Object.assign(b, { x: has.x, y: has.y, z: 3.2 + has.z });
  else if (to) {
    const u = Math.min(1, ++b.pt / Math.max(1, b.pT));
    b.x = b.px + (to.x - b.px) * u;
    b.y = b.py + (to.y - b.py) * u;
    b.z = b.pz + (4.2 - b.pz) * u + (b.lob ? 5.5 : 0.9) * 4 * u * (1 - u);
    if (u >= 1) Object.assign(b, { state: "held", holder: to.i, lob: false, pick: -1 });
  } else falls(b);
}
/** The last horn: the ball. */
function drop(sim: HoopSim) {
  const b = sim.ball;
  if (b.state !== "loose") {
    // (Out of his hands and off to the nearer side line; a pass goes on the way it was going, slower; out of the net it drops.)
    const h = b.state === "held" ? sim.ents[b.holder] : undefined;
    const to = b.state === "pass" ? sim.ents[b.to] : undefined;
    const way = (h?.x ?? b.x) < CT.rimX ? -1 : 1;
    const left = Math.max(12, b.pT - b.pt) / 60;
    Object.assign(b, h ? { x: h.x + way * 1.4, y: h.y, z: 2.4, vx: way * 5, vy: 1.5, vz: 0 } : to ? { vx: ((to.x - b.x) / left) * 0.5 + way * 2, vy: ((to.y - b.y) / left) * 0.5, vz: 0 } : { vx: way, vy: 1, vz: 0 });
    Object.assign(b, { state: "loose", holder: -1, fl: null, pT: 0 });
  }
  falls(b);
}
function falls(b: HoopSim["ball"]) {
  b.vz -= 32 / 60;
  b.x += b.vx / 60;
  b.y += b.vy / 60;
  b.z += b.vz / 60;
  if (b.z < CT.ballR) {
    b.z = CT.ballR;
    b.vz = b.vz < -2 ? -b.vz * 0.66 : 0;
    b.vx *= 0.9;
    b.vy *= 0.9;
  }
}
/** Looked at long enough, `t` seconds after it was over? */
export const looked = (sim: HoopSim, t: number) => t >= MOST || (t >= LOOK && (sim.phase === "final" || !sim.ents.some((e) => e.jump > 0 || e.shot)));

/** Seconds the end of the night is seen before the card, if nobody taps it away. */
export const SEEN = { big: 2.5, won: 2.2, lost: 1.7 };

/**
 * The night is over and in the books: the floor he was on becomes the floor at the last horn (the last seconds may have been played
 * without him), and this is how it ended.
 */
export function lastHorn(sim: HoopSim, score: readonly [number, number], big: boolean, mine: { id: string; led: boolean }): Ending & { secs: number } {
  const won: 0 | 1 = score[0] > score[1] ? 0 : 1;
  const close = Math.abs(score[0] - score[1]) <= 3;
  const on = (id: string) => sim.ents.some((e) => e.team === won && e.pl.id === id);
  const last = [...sim.events].reverse().find((e) => e.k === "make" && sim.ents[e.e]?.team === won);
  const by = last?.k === "make" && sim.n - last.n < 1200 ? sim.ents[last.e]!.pl.id : "";
  // (Close: whoever made the last one. Otherwise him, if nobody on his team had more.)
  const hero = close && by ? by : mine.led && on(mine.id) ? mine.id : by || (on(mine.id) ? mine.id : sim.ents.find((e) => e.team === won)!.pl.id);
  if (sim.phase !== "final") {
    sim.phase = "final";
    sim.gclock = 0;
    sim.score[0] = score[0];
    sim.score[1] = score[1];
    sim.events.push({ k: "final", n: sim.n });
  }
  const us = sim.ents.some((e) => e.team === won && e.pl.id === mine.id);
  const loud = big || close;
  return { won, me: mine.id, hero, big: loud, secs: !us ? SEEN.lost : loud ? SEEN.big : SEEN.won };
}

/** His thumb and his buttons: dead from the moment `over` says so. */
export const until = (over: () => boolean, pad: Pad): Pad =>
  Object.fromEntries(Object.entries(pad).map(([k, f]) => [k, (...a: unknown[]) => (over() ? undefined : (f as (...a: unknown[]) => void)(...a))])) as unknown as Pad;
