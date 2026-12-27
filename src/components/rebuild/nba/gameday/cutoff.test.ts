import { describe, expect, it } from "vitest";
import { CT } from "@/lib/rebuild/nba/play/court";
import type { HoopSim } from "@/lib/rebuild/nba/play/sim";
import { CUT, CutOff } from "./cutoff";

/** One man with the ball and one on him: `gap` feet between them, the ball coming at `v` feet a second, straight at the rim. */
const scene = (ahead = true) => {
  const h = { i: 0, side: 0, man: 1, x: CT.rimX, y: CT.rimY + 20, vx: 0, vy: 0, shot: null };
  const d = { i: 1, side: 1, x: CT.rimX, y: CT.rimY + 14, vx: 0, vy: 0, stun: 0, jump: 0, down: 0 };
  const sim = { n: 0, phase: "live", ball: { state: "held", holder: 0 }, ents: [h, d], arc: { rules: { ahead } } };
  const eye = new CutOff();
  const how: string[] = [];
  const go = (gap: number, v: number, steps = 1) => {
    let said: string | undefined;
    for (let k = 0; k < steps; k++) {
      sim.n++;
      h.vy = -v;
      h.y = d.y + gap;
      const cut = eye.see(sim as unknown as HoopSim);
      if (cut) how.push(cut.how ?? "");
      said = cut?.k ?? said;
    }
    return said;
  };
  return { h, d, sim, go, how };
};

describe("the man who slides with the ball", () => {
  it("is run into once, by somebody who was really coming, and not again for every touch", () => {
    const { go } = scene();
    go(6, 12, 8);
    expect(go(2.2, 12)).toBe("bump");
    expect(go(2.2, 12, 100)).toBeUndefined();
    expect(go(3, 12, 5) ?? go(2.2, 12)).toBeUndefined();
    go(5, 12, 5);
    expect(go(2.2, 12)).toBe("bump");
  });
  it("isn't, by somebody who only leans on him", () => {
    const { go } = scene();
    go(6, CUT.coming - 4, 8);
    expect(go(2.2, CUT.coming - 4)).toBeUndefined();
  });
  it("takes it on his chest, on the shoulder it goes by, or hard when it comes at full speed", () => {
    const at = (v: number, across: number) => {
      const s = scene();
      s.go(6, v, 8);
      s.h.vx = across;
      s.go(2.2, v);
      return s.how[0];
    };
    expect([at(12, 0), at(CUT.hard + 3, 0)]).toEqual(["chest", "hard"]);
    expect(new Set([at(10, 14), at(10, -14)])).toEqual(new Set(["left", "right"]));
  });
  it("turns and runs when the ball is by him, unless he is frozen or it is still in the air", () => {
    const by = (more: (s: ReturnType<typeof scene>) => void) => {
      const s = scene();
      s.go(4, 12, 8);
      more(s);
      return s.go(-2, 12);
    };
    expect(by(() => undefined)).toBe("open");
    expect(by((s) => void (s.d.stun = 20))).toBeUndefined();
    expect(by((s) => void (s.sim.ball.state = "pass"))).toBeUndefined();
  });
  it("is nobody without that rule", () => {
    const { go } = scene(false);
    go(6, 12, 8);
    expect(go(2.2, 12) ?? go(-2, 12)).toBeUndefined();
  });
});
