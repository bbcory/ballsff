/** Park's defense in five on five against the computer (`ArcadeRules.guard`): there only when it is asked for, and only for the person's own man. */
import { describe, expect, it } from "vitest";
import { makeRng } from "@/lib/games/rng";
import { WholeThumb } from "./bot";
import { CT, rimDist } from "./court";
import { HoopSim, type PPlayer } from "./sim";

const five = (id: string): PPlayer[] =>
  (["PG", "SG", "SF", "PF", "C"] as const).map((p, k) => ({
    id: `${id}${k}`, n: `${id} ${k}`, j: String(k), p, ht: 74 + k * 2, wt: 190 + k * 14,
    a: { ins: 76, mid: 76, tp: 76, ft: 78, hnd: 80 - k * 3, pas: 76, orb: 60, drb: 68, idf: 68, pdf: 78, stl: 68, blk: 60, ath: 80, iq: 78 },
    td: { us: 50, t3: 40, rim: 50, fd: 45 },
  }));
const ARCADE = { flow: true, plays: true, stunts: true };
const def = (seed: number, more: object = {}, people: [boolean, boolean] = [false, true]) => new HoopSim({ seed, off: five("a"), def: five("b"), mode: "half", human: people, arcade: { ...ARCADE, ...more } });
/** The thumb goes to the side the ball goes to, a quarter of a second late. */
function guards(more: object) {
  let [front, moving, walls] = [0, 0, 0];
  for (let seed = 1; seed <= 10; seed++) {
    const s = def(seed * 7, more);
    const late: [number, number][] = [];
    for (let k = 0; k < 60 * 45; k++) {
      const h = s.handler();
      const me = s.ents[s.ctrl[1]];
      let go: [number, number] = [0, 0];
      if (h && me && h.man === me.i) {
        const r = rimDist(h.x, h.y) || 1;
        const [ux, uy] = [(CT.rimX - h.x) / r, (CT.rimY - h.y) / r];
        const side = h.vx * -uy + h.vy * ux;
        if (Math.abs(side) > 2) go = [-uy * Math.sign(side), ux * Math.sign(side)];
      }
      late.push(go);
      s.stick(1, ...(late.length > 15 ? late.shift()! : [0, 0]) as [number, number]);
      s.step();
      if (!h || !me || h.man !== me.i || h.act !== "idle" || Math.hypot(h.vx, h.vy) < 5) continue;
      moving++;
      if (rimDist(me.x, me.y) < rimDist(h.x, h.y) && Math.hypot(me.x - h.x, me.y - h.y) < 6) front++;
    }
    walls += s.events.filter((e) => e.k === "wall").length;
  }
  return { front: front / moving, walls };
}
const run = (s: HoopSim, person: 0 | 1, seed: number) => {
  const t = new WholeThumb(s, person, makeRng(seed), "ordinary", "ordinary");
  t.steers = true;
  for (let k = 0; k < 60 * 60; k++) (t.press(), s.step());
  return JSON.stringify([s.score, s.events.length, s.ents.map((e) => [e.x, e.y])]);
};

describe("Park's defense in five on five", () => {
  it("whoever goes with the ball stays in front of it more than without", () => {
    const [was, now] = [guards({}), guards({ guard: true })];
    expect(now.front).toBeGreaterThan(was.front + 0.1);
  });
  it("two people against each other play as they did, step for step", () => {
    expect(run(def(5, { guard: true }, [true, true]), 1, 3)).toBe(run(def(5, {}, [true, true]), 1, 3));
  });
  it("the gold on his bar is what counts this moment: less with a man on him, whole again when he is gone", () => {
    const s = def(9, { guard: true }, [true, false]);
    for (let k = 0; k < 400 && !(s.phase === "live" && s.handler()?.act === "idle"); k++) s.step();
    const me = s.handler()!;
    const others = (r: number) => s.ents.forEach((e) => e.side !== me.side && Object.assign(e, { x: me.x + (e.i === me.man ? 0 : 20), y: me.y - r, jump: 0, stun: 0 }));
    Object.assign(me, { x: 25, y: 24, vx: 0, vy: 0, mv: 0 });
    others(20);
    s.gather(me, false);
    s.step();
    const alone = me.shot!.pw;
    others(2.2);
    s.step();
    const covered = me.shot!.pw;
    const bothered = me.shot!.gold!.con;
    others(20);
    s.step();
    expect(covered).toBeLessThan(alone);
    expect(bothered).toBeGreaterThan(0.3);
    expect(me.shot!.pw).toBeCloseTo(alone, 5);
  });
  it("a release in the gold goes in unless a hand gets to it", () => {
    for (let seed = 1; seed <= 12; seed++) {
      const s = def(seed, { guard: true }, [true, false]);
      for (let k = 0; k < 400 && !(s.phase === "live" && s.handler()?.act === "idle"); k++) s.step();
      const me = s.handler()!;
      Object.assign(me, { x: 25, y: 24, vx: 0, vy: 0, mv: 0 });
      s.ents.forEach((e) => e.side !== me.side && Object.assign(e, { x: 25, y: 46, jump: 0, stun: 0 }));
      s.gather(me, false);
      while (me.shot && me.shot.rel < 0) {
        if (me.shot.t >= me.shot.ideal) s.shootUp(me.side as 0 | 1);
        s.step();
      }
      expect(s.ball.fl?.make).toBe(true);
    }
  });
  it("without it nothing of it exists", () => {
    const s = def(9, {}, [true, false]);
    for (let k = 0; k < 400 && !(s.phase === "live" && s.handler()?.act === "idle"); k++) s.step();
    s.gather(s.handler()!, false);
    expect(s.handler()?.shot?.gold).toBeUndefined();
    expect(s.arc!.guarding.slid.size).toBe(0);
  });
});
