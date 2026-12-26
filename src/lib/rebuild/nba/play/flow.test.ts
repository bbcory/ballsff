import { describe, expect, it } from "vitest";
import { makeRng } from "@/lib/games/rng";
import type { NAttrs } from "../types";
import { WholeThumb } from "./bot";
import { CT } from "./court";
import { flowing } from "./flow";
import { GuestLink, HostLink } from "./net";
import { HoopSim, IN, type PPlayer, type SimOptions } from "./sim";

const man = (tag: string, k: number, v: number): PPlayer => {
  const a = (d: number) => Math.max(35, Math.min(96, v + ((k * 7 + d * 5) % 17) - 8));
  const at = { ins: a(1), mid: a(2), tp: a(3), ft: a(4), hnd: a(5) - (k % 5) * 3, pas: a(6), orb: a(7) - 10, drb: a(8), idf: a(9), pdf: a(10), stl: a(11), blk: a(12) - 12, ath: a(13), iq: a(14) } as NAttrs;
  return { id: `${tag}${k}`, n: `${tag} ${k}`, j: String(k), p: (["PG", "SG", "SF", "PF", "C"] as const)[k % 5]!, ht: 74 + (k % 5) * 2.4, a: at, td: { us: 50 + k, t3: 50, rim: 50, fd: 45 } };
};
const team = (tag: string, v: number) => Array.from({ length: 10 }, (_, k) => man(tag, k, v));
const opts = (seed: number, more: Partial<SimOptions> = {}): SimOptions => ({ seed, off: [], teams: [team("h", 78), team("a", 77)], mode: "game", quarter: 2, human: [true, true], arcade: { flow: true }, ...more });
function play(o: SimOptions, each?: (s: HoopSim) => void) {
  const sim = new HoopSim(o);
  const P = ([0, 1] as const).filter((t) => o.human![t]).map((t) => new WholeThumb(sim, t, makeRng(o.seed * 3 + t), "sharp", "ordinary"));
  for (let k = 0; k < 90000 && sim.phase !== "final"; k++) {
    for (const p of P) p.press();
    sim.step();
    each?.(sim);
  }
  return sim;
}

describe("the game that never stops", () => {
  it("only stops for free throws and the end of a quarter, and nobody jumps to a new place in between", () => {
    let was: [number, number][] = [];
    let off = 0;
    let far = 0;
    let stops = 0;
    const sim = play(opts(4), (s) => {
      if (s.phase === "dead") stops++;
      const turned = s.offTeam !== off;
      off = s.offTeam;
      const calm = s.phase === "live" && !s.events.slice(-30).some((e) => e.n >= s.n - 1 && ["period", "foul"].includes(e.k));
      if (calm && was.length) s.ents.forEach((e, i) => (far = Math.max(far, Math.hypot((turned ? CT.w - e.x : e.x) - was[i]![0], (turned ? CT.len - e.y : e.y) - was[i]![1]))));
      was = s.ents.map((e) => [e.x, e.y]);
    });
    expect(sim.phase).toBe("final");
    expect(sim.score[0] + sim.score[1]).toBeGreaterThan(40);
    // (Two bodies can push each other a couple of feet.)
    expect(far).toBeLessThan(3.2);
    // (A shot that lands after the horn waits a moment before the quarter ends.)
    expect(stops).toBeLessThan(60 * 5);
  });

  it("the ball is over half court about two and a half seconds after a basket", () => {
    const took: number[] = [];
    let at = -1;
    let seen = 0;
    play(opts(5, { human: [false, false] }), (s) => {
      for (; seen < s.events.length; seen++) if (s.events[seen]!.k === "make") at = s.n;
      if (s.phase !== "live") at = -1;
      if (at >= 0 && s.n > at + 30 && s.ball.y < CT.half && !(s.arc!.out && !s.arc!.out.taken)) took.push((s.n - at) / 60), (at = -1);
    });
    expect(took.length).toBeGreaterThan(20);
    expect(took.reduce((a, b) => a + b, 0) / took.length).toBeLessThan(3);
  });

  it("a foul on a shot is seen before anybody is moved: the ball comes down first", () => {
    let fouls = 0;
    let seen = 0;
    let at = -1;
    for (const seed of [13, 14, 15]) {
      seen = 0;
      at = -1;
      play(opts(seed, { human: [false, false] }), (s) => {
        for (; seen < s.events.length; seen++) {
          const e = s.events[seen]!;
          if (e.k === "foul" && e.shots) at = s.n;
        }
        if (at >= 0 && s.phase === "ft") {
          expect(s.n - at).toBeGreaterThanOrEqual(45);
          fouls++;
          at = -1;
        }
      });
    }
    expect(fouls).toBeGreaterThan(3);
  });

  it("a rebound goes to somebody the ball really got to", () => {
    let far = 0;
    let n = 0;
    let seen = 0;
    let ball: [number, number] = [0, 0];
    let was: [number, number][] = [];
    play(opts(16, { human: [false, false] }), (s) => {
      for (; seen < s.events.length; seen++) {
        const e = s.events[seen]!;
        if (e.k === "reb" && was.length) (n++), (far = Math.max(far, Math.hypot(was[e.e]![0] - ball[0], was[e.e]![1] - ball[1])));
      }
      ball = [s.ball.x, s.ball.y];
      was = s.ents.map((e) => [e.x, e.y]);
    });
    expect(n).toBeGreaterThan(20);
    expect(far).toBeLessThan(7.2);
  });

  it("is the same game again from its inputs", () => {
    const o = opts(6);
    const sim = play(o);
    expect(HoopSim.replay(o, sim.inputs, sim.n).print()).toBe(sim.print());
  });

  it("the box score adds up, one free throw being worth all of them", () => {
    let fts = 0;
    for (const seed of [7, 8, 9]) {
      const sim = play(opts(seed));
      const r = sim.final();
      fts += r.hl.reduce((a, l) => a + l.fta, 0);
      for (const [l, s] of [[r.hl, r.hs], [r.al, r.as]] as const) {
        expect(l.reduce((a, p) => a + p.pts, 0)).toBe(s);
        expect(l.reduce((a, p) => a + 2 * p.fgm + p.tpm + p.ftm, 0)).toBe(s);
      }
    }
    expect(fts).toBeGreaterThan(0);
  });

  it("a held stick goes on meaning the same way on the floor when the ball changes hands", () => {
    const sim = new HoopSim(opts(10));
    for (let k = 0; k < 40; k++) sim.step();
    sim.stick(0, 0.6, -0.8);
    const e = sim.ents[sim.ctrl[0]]!;
    const team0 = () => (sim.offTeam === 0 ? 0 : 1);
    const before = [sim.sx[team0()], sim.sy[team0()]];
    sim.turnover("steal", e, sim.ents[e.man]!);
    expect(sim.offTeam).toBe(1);
    // The floor is turned round, so the same way is the opposite numbers.
    expect(sim.sx[team0()]).toBeCloseTo(-before[0]!);
    expect(sim.sy[team0()]).toBeCloseTo(-before[1]!);
  });

  it("and the far phone's stick, sent before it saw the ball change hands, means what he meant", () => {
    const host = new HoopSim(opts(11));
    const link = new HostLink(host, 1);
    const guest = new GuestLink(new HoopSim(opts(11)), 1);
    guest.apply(link.snap());
    guest.stick(0.5, -0.5);
    const [msg] = guest.flush().filter((m) => m[0] === IN.stick);
    const now = () => (host.offTeam === 1 ? 0 : 1);
    link.take(msg!);
    const sy = host.sy[now()];
    const h = host.ents[host.ctrl[0]]!;
    host.turnover("steal", h, host.ents[h.man]!);
    // The same old message arrives again, late: still the same way across the floor.
    link.take(msg!);
    expect(host.sy[now()]).toBeCloseTo(-sy);
  });

  it("leaves the practice floor and the arcade game without it alone", () => {
    expect(flowing(new HoopSim({ ...opts(1), arcade: {} }))).toBe(false);
    expect(flowing(new HoopSim({ seed: 1, off: team("h", 78).slice(0, 5), def: team("a", 76).slice(0, 5), mode: "half", arcade: { flow: true } }))).toBe(false);
    expect(play(opts(12, { arcade: {} })).arc!.out).toBe(null);
  });
});

describe("the real shot clock", () => {
  it("starts at 24 under the other basket, goes to 14 after an offensive rebound, and runs as fast as the game clock", () => {
    for (const clock of [1, 2]) {
      let seen = 0;
      let most = 0;
      let boards = 0;
      let was = { c: 0, g: 0, held: false };
      play(opts(17, { human: [false, false], arcade: { flow: true, clock } }), (s) => {
        most = Math.max(most, s.clock);
        for (; seen < s.events.length; seen++) {
          const e = s.events[seen]!;
          if (e.k === "reb" && e.off) boards++, expect(s.clock).toBeGreaterThan(13.9 * 60), expect(s.clock).toBeLessThanOrEqual(14 * 60);
        }
        const held = s.phase === "live" && s.ball.state === "held" && !s.arc!.out;
        // (Not across a new trip, a foul or a finger on the ball, which move it themselves.)
        if (held && was.held && was.c - s.clock > 0 && was.c - s.clock < 5) expect(was.c - s.clock).toBe(was.g - s.gclock);
        was = { c: s.clock, g: s.gclock, held };
      });
      expect(most).toBe(24 * 60);
      expect(boards).toBeGreaterThan(0);
    }
  });
});

describe("standing there with the ball", () => {
  /** He passes to the nearest man and holds it. `at` = how far into the game. */
  function stand(seed: number, wait: number) {
    const sim = new HoopSim(opts(seed, { human: [true, false] }));
    for (let k = 0; k < wait; k++) sim.step();
    for (let k = 0; k < 3000 && !(sim.offTeam === 0 && sim.phase === "live" && sim.ball.state === "held" && !sim.arc!.out && sim.ball.y > 36); k++) sim.step();
    const h = sim.ents[sim.ball.holder]!;
    const t = sim.side(0).filter((e) => e !== h).sort((a, b) => Math.hypot(a.x - h.x, a.y - h.y) - Math.hypot(b.x - h.x, b.y - h.y))[0]!;
    sim.pass(0, t.i);
    const trip = sim.trips;
    for (let k = 0; k < 90; k++) sim.step();
    const gone = sim.ents.map(() => 0);
    let near = 0;
    let clump = 0;
    let n = 0;
    let was = sim.ents.map((e) => [e.x, e.y]);
    for (let k = 0; k < 480 && sim.trips === trip && sim.phase === "live"; k++) {
      sim.step();
      sim.ents.forEach((e, i) => (gone[i]! += Math.hypot(e.x - was[i]![0]!, e.y - was[i]![1]!)));
      was = sim.ents.map((e) => [e.x, e.y]);
      const us = sim.side(0);
      if (us.some((a) => us.some((b) => a.i < b.i && Math.hypot(a.x - b.x, a.y - b.y) < 2))) near++;
      const them = sim.side(1);
      // (Three of them within five feet of each other.)
      if (them.some((a) => them.filter((b) => Math.hypot(a.x - b.x, a.y - b.y) < 5).length > 2)) clump++;
      n++;
    }
    return { n, near: near / n, clump: clump / n, moved: sim.side(0).filter((e) => e.i !== sim.ball.holder && gone[e.i]! > 12).length };
  }
  it("the others play for him: nobody stands on him, they keep moving, and the defense stays with its men", () => {
    const all = [0, 2400].flatMap((wait) => [1, 2, 3, 4, 5, 6].map((seed) => stand(seed, wait))).filter((x) => x.n > 200);
    expect(all.length).toBeGreaterThan(6);
    const mean = (k: "near" | "clump" | "moved") => all.reduce((a, x) => a + x[k], 0) / all.length;
    expect(mean("near")).toBeLessThan(0.08);
    expect(mean("clump")).toBeLessThan(0.25);
    expect(mean("moved")).toBeGreaterThan(2.5);
  });
});

describe("from the tip, touching nothing at all", () => {
  it("within a second and a half somebody is clearly on his way to him, and the screen is there by three", () => {
    for (const seed of [1, 2, 3, 4]) {
      const sim = new HoopSim(opts(seed, { human: [true, false] }));
      const h = sim.ents[sim.ball.holder]!;
      const start = new Map(sim.side(0).map((e) => [e.i, Math.hypot(e.x - h.x, e.y - h.y)]));
      let came = 0;
      let screen = false;
      for (let k = 0; k < 190; k++) {
        sim.step();
        if (k <= 90) for (const e of sim.side(0)) if (e !== h) came = Math.max(came, start.get(e.i)! - Math.hypot(e.x - h.x, e.y - h.y));
        const d = sim.ents[h.man]!;
        if (sim.side(0).some((e) => e !== h && Math.hypot(e.x - d.x, e.y - d.y) < 4)) screen = true;
      }
      expect(came, `seed ${seed}`).toBeGreaterThan(5);
      expect(screen, `seed ${seed}`).toBe(true);
    }
  });
});
