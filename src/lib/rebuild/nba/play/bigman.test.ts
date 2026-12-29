import { describe, expect, it } from "vitest";
import { squad } from "@/lib/career/nba/engine/game.test";
import { toGame } from "@/lib/career/nba/engine/player";
import { mePlayer } from "@/lib/career/nba/engine/player.test";
import { BIG, canPost, walled } from "./bigman";
import { CT } from "./court";
import { CALLS, HoopSim } from "./sim";

const game = (seed: number, arcade = true, pos = 1) => {
  const me = toGame(mePlayer(pos, 1, 25));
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
  it("stays on while the stick moves him, gets set, and ends in a roll or a pop", { timeout: 60000 }, () => {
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

/** Many computer games: who gets the ball off a miss, and what boxing out does for the person. */
function boards(press: boolean, seeds: number) {
  // (A centre: the man this is for.)
  const t = { boards: 0, off: 0, mine: 0, out: 0, boxed: 0 };
  for (let seed = 1; seed <= seeds; seed++) {
    const sim = game(seed, true, 4);
    let at = 0;
    for (let n = 0; n < 60 * 60 * 4 && sim.phase !== "final"; n++) {
      if (press && sim.loose() && !sim.myBox) sim.call(0, CALLS.box);
      sim.step();
      const me = sim.me();
      if (me?.stance === "boxout") t.out++;
      if (me?.stance === "boxed") t.boxed++;
      for (; at < sim.events.length; at++) {
        const e = sim.events[at]!;
        if (e.k !== "reb") continue;
        t.boards++;
        if (e.off) t.off++;
        if (e.e === me?.i) t.mine++;
      }
    }
  }
  return t;
}

describe("rebounds (career, arcade)", () => {
  it("a centre gets his share of the boards, and offense still gets some", { timeout: 500000 }, () => {
    // (A board is one in eight of them: fewer games than this and the share is mostly luck.)
    const no = boards(false, 96);
    const yes = boards(true, 96);
    console.log("boards, left alone", JSON.stringify(no), "boxing", JSON.stringify(yes));
    expect(no.out).toBeGreaterThan(0);
    expect(no.mine / no.boards).toBeGreaterThan(0.12);
    expect(yes.mine / yes.boards).toBeGreaterThan(0.12);
    expect(yes.off / yes.boards).toBeGreaterThan(0.08);
    expect(yes.off / yes.boards).toBeLessThan(0.45);
  });
});

describe("hands up inside (career, arcade)", () => {
  it("a big man standing his ground between a man and the basket has them up, and a shot over him loses something", () => {
    let walls = 0;
    let over = 0;
    for (let seed = 1; seed <= 3; seed++) {
      const sim = game(seed, true, 4);
      for (let n = 0; n < 60 * 60 * 3 && sim.phase !== "final"; n++) {
        sim.step();
        const me = sim.me();
        if (me?.stance !== "wall") continue;
        walls++;
        const h = sim.handler();
        if (h && walled(sim, h) > 0) over++;
      }
    }
    expect(walls).toBeGreaterThan(0);
    expect(over).toBeGreaterThan(0);
  });
});

describe("post up (career, arcade)", () => {
  it("backs his man in with the stick and shoots a hook, or a fade pulling away; the computer's bigs do it too", { timeout: 60000 }, () => {
    const t = { posts: 0, gained: 0, hook: 0, fade: 0, computer: 0 };
    for (let seed = 1; seed <= 12; seed++) {
      const sim = game(seed, true, 4);
      let from = 0;
      let was = -1;
      for (let n = 0; n < 60 * 60 * 3 && sim.phase !== "final"; n++) {
        const me = sim.me()!;
        // Off the ball he stands on the block and calls for it.
        const has = sim.ball.state === "held" && sim.ball.holder === me.i;
        const out = Math.hypot(me.x - CT.rimX, me.y - CT.rimY) || 1;
        const [ux, uy] = [(CT.rimX - me.x) / out, (CT.rimY - me.y) / out];
        if (!has) {
          const [dx, dy] = [CT.rimX + 7 - me.x, CT.rimY + 5 - me.y];
          const d = Math.hypot(dx, dy);
          sim.stick(0, me.side === 0 && d > 1.5 ? dx / d : 0, me.side === 0 && d > 1.5 ? dy / d : 0);
          if (free(sim) && sim.n % 100 === 0) sim.call(0, CALLS.ball);
        } else if (sim.post?.e === me.i) {
          const worked = sim.n - sim.post.since;
          // Every other one he turns away from the basket to shoot.
          const away = t.posts % 2 === 0 && worked > 60;
          sim.stick(0, away ? -ux : ux, away ? -uy : uy);
          if (worked > 64 && !me.shot) sim.gather(me, true);
          if (from) t.gained = Math.max(t.gained, from - out);
        } else if (canPost(sim, me)) {
          sim.call(0, CALLS.post);
          sim.stick(0, ux, uy);
          from = out;
        }
        sim.step();
        if (sim.post && sim.post.since !== was) {
          was = sim.post.since;
          if (sim.post.e === me.i) t.posts++;
          else t.computer++;
        }
        const st = me.shot?.st;
        if (st === "hook" || st === "fade") t[st]++;
      }
    }
    console.log("posts", JSON.stringify(t));
    expect(t.posts).toBeGreaterThan(0);
    expect(t.gained).toBeGreaterThan(1);
    expect(t.hook).toBeGreaterThan(0);
    expect(t.computer).toBeGreaterThan(0);
  });
});
