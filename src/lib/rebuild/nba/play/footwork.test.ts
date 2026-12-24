import { describe, expect, it } from "vitest";
import type { NAttrs } from "../types";
import { CT } from "./court";
import { GuestLink, HostLink } from "./net";
import { FOOT_STEPS, IDEAL, LIFT } from "./shot";
import { HoopSim, type MoveKind, type PPlayer } from "./sim";

const attrs = (v: number): NAttrs => ({ ins: v, mid: v, tp: v, ft: v, hnd: v, pas: v, orb: v, drb: v, idf: v, pdf: v, stl: v, blk: v, ath: 60, iq: v });
const team = (tag: string): PPlayer[] => (["PG", "SG", "SF", "PF", "C"] as const).map((p, k) => ({ id: tag + p, n: p, j: String(k), p, ht: 75 + k, a: attrs(75), td: { us: 50, t3: 50, rim: 50, fd: 50 } }));
const opts = { seed: 4, off: team("o"), def: team("d"), mode: "half" as const, human: [true, false] as [boolean, boolean] };

/** At the rim, `wait` steps after a dribble move (or with none). */
function finish(move: MoveKind | null, wait = 20) {
  const s = new HoopSim(opts);
  const e = s.ents[s.ctrl[0]]!;
  for (const d of s.ents) if (d.side === 1) d.y = 45;
  e.x = CT.rimX + 1;
  e.y = CT.rimY + 9;
  if (move) s.dribble(0, move, 1);
  for (let k = 0; k < wait; k++) s.step();
  e.x = CT.rimX + 1;
  e.y = CT.rimY + 4;
  e.act = "idle";
  s.shootDown(0);
  return { s, shot: e.shot!, e };
}

describe("lay-ups with steps in them", () => {
  it("come from the move just made, take longer to get off, and nothing else does", () => {
    for (const [move, foot] of [["cross", "euro"], ["behind", "euro"], ["hesi", "hop"], ["spin", "spin"]] as const) {
      const { shot } = finish(move);
      expect([shot.kind, shot.foot, shot.lift, shot.ideal]).toEqual(["layup", foot, LIFT.layup + FOOT_STEPS, IDEAL.layup + FOOT_STEPS]);
    }
    for (const { shot } of [finish(null), finish("cross", 130)]) expect([shot.kind, shot.foot, shot.lift, shot.ideal]).toEqual(["layup", undefined, LIFT.layup, IDEAL.layup]);
  });

  it("the far phone gets the same one with the same numbers", () => {
    const { s, shot, e } = finish("spin");
    const guest = new GuestLink(new HoopSim(opts));
    guest.apply(JSON.parse(JSON.stringify(new HostLink(s).snap())));
    const g = guest.sim.ents[e.i]!.shot!;
    expect([g.foot, g.lift, g.ideal]).toEqual([shot.foot, shot.lift, shot.ideal]);
  });

  it("replays exactly from the thumbs", () => {
    let s = new HoopSim(opts);
    let foot = false;
    let o = opts;
    for (let seed = 1; seed < 40 && !foot; seed++) {
      s = new HoopSim((o = { ...opts, seed }));
      let moved = false;
      for (let k = 0; k < 600 && s.phase === "live"; k++) {
        const e = s.ents[s.ctrl[0]]!;
        const d = Math.hypot(CT.rimX - e.x, CT.rimY - e.y);
        s.stick(0, (CT.rimX - e.x) / d, (CT.rimY - e.y) / d);
        if (d < 7 && !moved) s.dribble(0, "cross", 1);
        moved ||= d < 7;
        if (d < 5.2 && moved && !e.shot) s.shootDown(0);
        if (e.shot?.foot) foot = true;
        s.step();
      }
    }
    const again = HoopSim.replay(o, s.inputs, s.n);
    expect(again.events).toEqual(s.events);
    expect(foot).toBe(true);
  });
});
