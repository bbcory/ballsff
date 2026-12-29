import { describe, expect, it } from "vitest";
import { squad } from "@/lib/career/nba/engine/game.test";
import { toGame } from "@/lib/career/nba/engine/player";
import { mePlayer } from "@/lib/career/nba/engine/player.test";
import { BIG } from "./bigman";
import { CT } from "./court";
import { CALLS, HoopSim } from "./sim";

const game = (seed: number, arcade = true) => {
  const me = toGame(mePlayer(1, 1, 25));
  return new HoopSim({ seed, off: [], teams: [[me, ...squad("u", 75, 9)], squad("t", 75)], mode: "game", quarter: 3, human: [true, false], career: { team: 0, id: me.id, chem: 70, trust: 70 }, ...(arcade ? { arcade: {} } : {}) } as never);
};
/** A teammate has it in the half court. */
const free = (sim: HoopSim) => {
  const me = sim.me();
  const h = sim.handler();
  return !!me && !!h && h !== me && h.side === 0 && me.side === 0 && sim.phase === "live" && sim.offTeam === 0 && sim.ball.state === "held" && !h.shot;
};

/** Sets screens all game, steering himself: the stick pushes him toward the ball handler's man. */
function screens(seeds: number, hold: boolean, out = false) {
  const t = { asked: 0, set: 0, hit: 0, roll: 0, pop: 0, off: 0 };
  for (let seed = 1; seed <= seeds; seed++) {
    const sim = game(seed);
    let at = 0;
    let since = -1;
    for (let n = 0; n < 60 * 60 * 3 && sim.phase !== "final"; n++) {
      if (since < 0 && free(sim) && sim.n % 200 === 0) {
        sim.call(0, CALLS.pick);
        t.asked++;
        since = sim.n;
      }
      const me = sim.me();
      const h = sim.handler();
      let x = 0;
      let y = 0;
      if (since >= 0 && hold && me && h && h !== me && sim.myScreen) {
        const d = sim.ents[h.man]!;
        const len = Math.hypot(d.x - me.x, d.y - me.y);
        if (len > 2.6) [x, y] = [(d.x - me.x) / len, (d.y - me.y) / len];
      }
      // Set, and he wants to step out: the thumb leans away from the rim.
      if (out && me && sim.myScreen && sim.myScreen.set >= 0) [x, y] = [0, 0.2 * Math.sign(me.y - CT.rimY || 1)];
      sim.stick(0, x, y);
      sim.step();
      for (; at < sim.events.length; at++) {
        const e = sim.events[at]!;
        if (e.k === "screen") t[e.how === "set" ? "set" : e.how]++;
      }
      if (since >= 0 && !sim.myScreen) since = -1;
    }
  }
  return t;
}

describe("a big man's own screen (career, arcade)", () => {
  it("stays on while the stick moves him, gets set, and ends in a roll or a pop", () => {
    const t = screens(3, true);
    console.log("screens, stick held", t);
    expect(t.set).toBeGreaterThan(t.asked * 0.4);
    expect(t.roll + t.pop).toBeGreaterThan(0);
    const let_go = screens(3, false);
    console.log("screens, hands off", let_go);
    expect(let_go.set).toBeGreaterThan(let_go.asked * 0.25);
    const out = screens(3, true, true);
    console.log("screens, leaning out", out);
    expect(out.pop).toBeGreaterThan(0);
  });
  it("is not there outside the arcade game", () => {
    const sim = game(1, false);
    for (let n = 0; n < 4000; n++) {
      if (free(sim) && sim.n % 200 === 0) sim.call(0, CALLS.pick);
      sim.step();
    }
    expect(sim.myScreen).toBeNull();
    expect(sim.events.some((e) => e.k === "screen" || e.k === "answer")).toBe(false);
  });
});

describe("a call for the ball (career, arcade)", () => {
  it.each([["where the computer puts him", false], ["parked under the basket", true]] as const)("is always answered, %s: the ball, or why not", (_, post) => {
    const t = { asked: 0, got: 0, told: 0, moved: 0, none: 0, why: [0, 0, 0] };
    for (let seed = 1; seed <= 8; seed++) {
      const sim = game(seed);
      let at = 0;
      let asked = -1;
      for (let n = 0; n < 60 * 60 * 3 && sim.phase !== "final"; n++) {
        if (asked < 0 && free(sim) && sim.n % 150 === 0) {
          sim.call(0, CALLS.ball);
          asked = sim.n;
          at = sim.events.length;
        }
        const me = sim.me();
        if (post && me) {
          const [dx, dy] = [CT.rimX + 4 - me.x, CT.rimY + 3 - me.y];
          const d = Math.hypot(dx, dy);
          sim.stick(0, d > 1.5 ? dx / d : 0, d > 1.5 ? dy / d : 0);
        }
        sim.step();
        if (asked < 0) continue;
        const got = sim.ball.state === "pass" && sim.ball.to === sim.me()?.i;
        const told = sim.events.slice(at).find((e) => e.k === "answer");
        if (got || told || sim.n - asked > BIG.answer + 1) {
          t.asked++;
          if (got) t.got++;
          else if (told?.k === "answer") t.why[told.why]!++, t.told++;
          // (The play was over first: a shot, a turnover, or he had it himself.)
          else if (!free(sim)) t.moved++;
          else t.none++;
          asked = -1;
        }
      }
    }
    console.log("calls", post, JSON.stringify(t));
    expect(t.asked).toBeGreaterThan(20);
    expect(t.none).toBe(0);
  });
});
