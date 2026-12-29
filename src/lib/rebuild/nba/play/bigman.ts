/**
 * Career, arcade: what a man without the ball has of his own (Cory, Dec 29: "as a big man it's hard to do anything").
 * His screen stays on while the stick moves him, stops the man it is set on, and ends in a roll or a pop; a call for the ball
 * always gets an answer; and near the basket a man with his defender behind him has him sealed off.
 * Nothing of this is in the Park, online or ranked: `bigOn` is the only way in.
 */
import { CT, rimDist } from "./court";
import { fineOf } from "./career";
import type { Ent, HoopSim } from "./sim";

export const BIG = {
  /** Steps a screen stays on if nobody uses it. */
  screenFor: 360,
  /** How close to the man on the ball's defender he stands for it to be set, and how slow. */
  near: 3.4,
  slow: 2.5,
  /** Steps the defender who runs into it is held, before strength. */
  hit: 14,
  /** Steps after a call before he is told why the ball did not come. */
  answer: 45,
  /** Steps the roll or the pop is shown as one. */
  after: 70,
  /** Feet from the rim a seal can be had. */
  seal: 12,
} as const;

/** Why a call went unanswered: somebody on him, no safe way through, or the man with the ball had his own idea. */
export const WHY = { covered: 0, tight: 1, kept: 2 } as const;
export type Why = (typeof WHY)[keyof typeof WHY];

export const bigOn = (sim: HoopSim): boolean => !!sim.career && !!sim.arc;

const gap = (a: Ent, b: Ent) => Math.hypot(a.x - b.x, a.y - b.y);

/** He has a defender between him and nothing: the man guarding him is farther from the ball than he is, and he stands his ground. */
export function sealed(sim: HoopSim, me: Ent): boolean {
  if (!bigOn(sim)) return false;
  const h = sim.handler();
  const d = sim.ents[me.man];
  if (!h || !d || h === me || h.side !== me.side) return false;
  return rimDist(me.x, me.y) <= BIG.seal && gap(me, d) < 3.6 && Math.hypot(me.vx, me.vy) < BIG.slow && gap(h, d) > gap(h, me) + 1;
}

/** Once a step, after everybody has moved. */
export function bigStep(sim: HoopSim) {
  if (!bigOn(sim)) return;
  const me = sim.me();
  if (!me) return;
  const h = sim.handler();
  const s = sim.myScreen;
  let stance: Ent["stance"] = "";

  if (s) {
    const hd = h ? sim.ents[h.man] : undefined;
    if (!h || !hd || h === me || h.side !== me.side || sim.phase !== "live" || sim.n - s.since > BIG.screenFor) sim.myScreen = null;
    else {
      const d = gap(me, hd);
      const still = Math.hypot(me.vx, me.vy) < BIG.slow;
      if (s.set < 0 && d <= BIG.near && still) {
        s.set = sim.n;
        sim.events.push({ k: "screen", n: sim.n, e: me.i, how: "set" });
      } else if (s.set >= 0 && d > BIG.near + 1.1 && !s.hit) s.set = -1;
      if (s.set >= 0) {
        stance = "screen";
        // The man it is set on runs into it: the stronger the screener, the longer he is held.
        if (!s.hit && d < 2.7 && Math.hypot(hd.vx, hd.vy) > 3 && hd.stun <= 0) {
          hd.stun = Math.round(BIG.hit + Math.max(0, Math.min(16, (fineOf(me.pl).str - fineOf(hd.pl).str) * 0.4 + 6)));
          s.hit = true;
          sim.events.push({ k: "screen", n: sim.n, e: me.i, how: "hit" });
        }
        // The man with the ball has gone by: roll to the basket, or step out if the stick says away from it.
        const past = (s.hit && gap(h, me) > 4.5) || (gap(h, me) < 5 && (h.x - me.x) * h.vx + (h.y - me.y) * h.vy > 4 && sim.n - s.set > 12);
        if (past) {
          const len = rimDist(me.x, me.y) || 1;
          // (Which way the thumb leans, however lightly.)
          const toRim = (sim.sx[0] * (CT.rimX - me.x) + sim.sy[0] * (CT.rimY - me.y)) / (len * (Math.hypot(sim.sx[0], sim.sy[0]) || 1));
          const pop = sim.steering(0) && toRim < -0.3;
          sim.myScreen = null;
          // (He wants it now; nothing is said about it if it does not come.)
          sim.asked.ball = sim.answered = sim.n;
          sim.bigAfter = { kind: pop ? "pop" : "roll", until: sim.n + BIG.after };
          sim.events.push({ k: "screen", n: sim.n, e: me.i, how: pop ? "pop" : "roll" });
          if (pop) {
            me.tx = CT.rimX + (me.x < CT.rimX ? -1 : 1) * 17;
            me.ty = CT.rimY + 17;
          } else if (me.cut === 0) sim.startCut(me);
        }
      }
    }
  }

  const after = sim.bigAfter;
  if (after) {
    if (sim.n > after.until || !h || h === me || h.side !== me.side) sim.bigAfter = null;
    else stance = after.kind;
  }
  if (!stance && sim.n - sim.asked.ball < 150 && sealed(sim, me)) stance = "seal";
  me.stance = stance;
  answer(sim, me, h);
}

/** Every call for the ball is answered: it comes, or a moment later he is told why not. */
function answer(sim: HoopSim, me: Ent, h: Ent | null | undefined) {
  if (sim.asked.ball < 0 || sim.answered === sim.asked.ball || sim.n - sim.asked.ball !== BIG.answer) return;
  if (!h || h === me || h.side !== me.side) return;
  sim.answered = sim.asked.ball;
  const why: Why = sim.openness(me) <= -0.15 ? WHY.covered : sim.passRisk(h, me).p > 0.24 + sim.cred * 0.0012 ? WHY.tight : WHY.kept;
  sim.events.push({ k: "answer", n: sim.n, e: me.i, why });
}
