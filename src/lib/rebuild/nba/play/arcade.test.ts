import { describe, expect, it } from "vitest";
import { makeRng } from "@/lib/games/rng";
import type { NAttrs } from "../types";
import { ARC, cueFor, heatUp, onFire, STRETCH_CLOCK } from "./arcade";
import { WholeThumb, type DefStyle, type OffStyle } from "./bot";
import { GuestLink, HostLink } from "./net";
import { HoopSim, HZ, type PPlayer, type SimOptions } from "./sim";
import { playTape, tapeOf } from "./tape";

const attrs = (v: number, over: Partial<NAttrs> = {}): NAttrs => ({ ins: v, mid: v, tp: v, ft: v, hnd: v, pas: v, orb: v, drb: v, idf: v, pdf: v, stl: v, blk: v, ath: v, iq: v, ...over });
const POS = ["PG", "SG", "SF", "PF", "C"] as const;
const five = (v: number, tag: string, over: Partial<NAttrs> = {}): PPlayer[] => POS.map((p, k) => ({ id: `${tag}${p}`, n: `${p} ${tag}`, j: String(k + 1), p, ht: 75 + k * 2, a: attrs(v, { hnd: v - k * 3, blk: v - 20 + k * 6, ...over }), td: { us: 50, t3: 45, rim: 50, fd: 50 } }));
const ten = (v: number, tag: string) => [...five(v, tag), ...five(v - 6, `${tag}b`)];
const game = (seed: number, more: Partial<SimOptions> = {}): SimOptions => ({ seed, off: [], teams: [ten(77, "h"), ten(77, "a")], mode: "game", quarter: 2, human: [true, false], arcade: {}, ...more });

function play(o: SimOptions, off: OffStyle, def: DefStyle) {
  const sim = new HoopSim(o);
  const th = new WholeThumb(sim, 0, makeRng(o.seed + 3), off, def);
  while (sim.phase !== "final" && sim.n < 60 * 60 * 40) {
    th.press();
    sim.step();
  }
  return sim;
}
/** Trips spent defending with one kind of thumb: points allowed a trip, and seconds a trip. */
function guard(def: DefStyle, seeds: number[], trips = 120, over: Partial<NAttrs> = {}) {
  let [pts, n, live] = [0, 0, 0];
  for (const seed of seeds) {
    const sim = new HoopSim({ seed, off: five(77, "o"), def: five(77, "d", over), mode: "half", human: [false, true], arcade: {} });
    const th = new WholeThumb(sim, 1, makeRng(seed), "ordinary", def);
    while (sim.results.length < trips) {
      th.press();
      sim.step();
      if (sim.phase === "live") live++;
    }
    pts += sim.pts[0];
    n += sim.results.length;
  }
  return { ppt: pts / n, sec: live / n / HZ };
}
/** Step until something is true. */
const until = (sim: HoopSim, f: () => boolean, max = 60 * 60) => {
  for (let k = 0; k < max && !f(); k++) sim.step();
  return f();
};
const half = (seed: number, over: Partial<NAttrs> = {}) => new HoopSim({ seed, off: five(77, "o"), def: five(77, "d", over), mode: "half", human: [false, true], arcade: {} });
/** The start of a wind-up that is not a fake, by the man the person guards. */
const windup = (sim: HoopSim) => until(sim, () => sim.arc!.tell?.k === "move" && !sim.arc!.tell.fake && sim.ents[sim.arc!.tell.e]!.man === sim.ctrl[1] && cueFor(sim, sim.ents[sim.ctrl[1]]!).what === "strip");

describe("the arcade game", () => {
  it("replays step for step from its thumbs, and comes back from a saved file", () => {
    const sim = play(game(5), "ordinary", "sharp");
    expect(sim.phase).toBe("final");
    const again = HoopSim.replay(sim.opts, sim.inputs, sim.n);
    expect(again.print()).toBe(sim.print());
    expect(again.events).toEqual(sim.events);
    expect(playTape(JSON.stringify(tapeOf(sim))).score).toEqual(sim.score);
  }, 60_000);

  it("the box score adds up", () => {
    const f = play(game(6), "ordinary", "ordinary").final();
    for (const [lines, total] of [[f.hl, f.hs], [f.al, f.as]] as const) {
      expect(lines.reduce((a, l) => a + l.pts, 0)).toBe(total);
      for (const l of lines) expect(l.pts).toBe(l.fgm * 2 + l.tpm + l.ftm);
    }
  }, 60_000);

  it("the computer gets on with it, and never holds the ball past the short clock", () => {
    const r = guard("lazy", [1, 2, 3]);
    expect(r.sec).toBeLessThan(9.5);
    const sim = half(4);
    let most = 0;
    for (let k = 0; k < 60 * 120; k++) (sim.step(), (most = Math.max(most, sim.clock)));
    expect(most).toBeLessThanOrEqual(ARC.shot * HZ);
  }, 60_000);

  it("defense decides it: a thumb that answers beats hands off, and mashing is worse than answering", () => {
    // (Enough of them that luck doesn't decide it.)
    const seeds = Array.from({ length: 18 }, (_, k) => k + 1);
    const lazy = guard("lazy", seeds).ppt;
    const ordinary = guard("ordinary", seeds).ppt;
    const sharp = guard("sharp", seeds).ppt;
    const mash = guard("mashBoth", seeds).ppt;
    const camp = guard("sagRim", seeds).ppt;
    expect(ordinary).toBeLessThan(lazy - 0.08);
    expect(sharp).toBeLessThan(ordinary - 0.04);
    expect(sharp).toBeGreaterThan(0.45);
    expect(mash).toBeGreaterThan(ordinary + 0.1);
    expect(camp).toBeGreaterThan(ordinary + 0.05);
  }, 120_000);

  it("ratings still matter: the same thumb gives up less with better defenders", () => {
    const seeds = [1, 2, 3, 4, 5, 6];
    const good = guard("ordinary", seeds, 120, { pdf: 90, stl: 90, idf: 90, blk: 88, iq: 88 }).ppt;
    const poor = guard("ordinary", seeds, 120, { pdf: 60, stl: 58, idf: 60, blk: 50, iq: 62 }).ppt;
    expect(good).toBeLessThan(poor - 0.12);
  }, 120_000);

  it("the arrow: with him is a wall, against him is broken ankles", () => {
    let [walls, lost, n] = [0, 0, 0];
    for (let seed = 1; seed <= 60; seed++) {
      for (const way of [1, -1]) {
        const sim = half(seed);
        if (!windup(sim)) continue;
        const { dx, dy } = sim.arc!.tell!;
        const d = sim.ents[sim.ctrl[1]]!;
        const from = sim.events.length;
        until(sim, () => {
          sim.stick(1, dx * way, dy * way);
          return sim.events.slice(from).some((e) => e.k === "move" || e.k === "steal" || e.k === "foul");
        }, 60);
        const ev = sim.events.slice(from);
        if (!ev.some((e) => e.k === "move")) continue;
        n++;
        if (way === 1 && ev.some((e) => e.k === "wall" && e.by === d.i)) walls++;
        if (way === -1 && d.stun >= 14) lost++;
      }
    }
    expect(n).toBeGreaterThan(60);
    expect(walls / (n / 2)).toBeGreaterThan(0.55);
    expect(lost / (n / 2)).toBeGreaterThan(0.6);
  }, 60_000);

  it("STEAL on gold is worth it, early is not, and green that never turns gold is a fake", () => {
    const rate = (when: "gold" | "early") => {
      let [ok, n] = [0, 0];
      for (let seed = 1; seed <= 160; seed++) {
        const sim = half(seed);
        if (!windup(sim)) continue;
        const me = () => sim.ents[sim.ctrl[1]]!;
        if (when === "gold" && !until(sim, () => cueFor(sim, me()).steal === 2, 40)) continue;
        const from = sim.events.length;
        sim.steal(1);
        n++;
        if (sim.events.slice(from).some((e) => e.k === "steal" || e.k === "tip")) ok++;
      }
      expect(n).toBeGreaterThan(80);
      return ok / n;
    };
    const gold = rate("gold");
    expect(gold).toBeGreaterThan(0.4);
    expect(gold).toBeLessThan(0.9);
    expect(rate("early")).toBeLessThan(0.2);
    let fakes = 0;
    const sim = half(3);
    for (let k = 0; k < 60 * 60 * 6; k++) {
      sim.step();
      if (!sim.arc!.tell?.fake) continue;
      fakes++;
      const c = cueFor(sim, sim.ents[sim.ctrl[1]]!);
      if (c.what === "strip" || c.what === "lane") expect(c.steal).toBeLessThan(2);
    }
    expect(fakes).toBeGreaterThan(20);
  }, 60_000);

  it("BLOCK on gold sends some back and never fouls; no gold jump means no big block", () => {
    let [n, back, foul] = [0, 0, 0];
    for (let seed = 1; seed <= 200; seed++) {
      const sim = half(seed);
      const me = () => sim.ents[sim.ctrl[1]]!;
      if (!until(sim, () => cueFor(sim, me()).big === 2 && cueFor(sim, me()).what === "block", 60 * 40)) continue;
      const d = me();
      const from = sim.events.length;
      sim.contest(1);
      expect(d.jump + (d.load ?? 0)).toBeGreaterThan(0);
      until(sim, () => sim.events.slice(from).some((e) => e.k === "release" || e.k === "show"), 90);
      if (!sim.events.slice(from).some((e) => e.k === "release")) continue;
      until(sim, () => sim.phase !== "live" || sim.reb, 90);
      n++;
      if (sim.events.slice(from).some((e) => e.k === "block" && e.by === d.i)) back++;
      if (sim.events.slice(from).some((e) => e.k === "foul" && e.by === d.i)) foul++;
    }
    expect(n).toBeGreaterThan(100);
    expect(back / n).toBeGreaterThan(0.08);
    expect(back / n).toBeLessThan(0.45);
    expect(foul).toBe(0);
  }, 60_000);

  it("HEAT: good plays fill it, a team that is behind fills it faster, a block cools the other one", () => {
    const sim = new HoopSim(game(2));
    const [us, them] = [sim.ents.find((e) => e.team === 0)!, sim.ents.find((e) => e.team === 1)!];
    heatUp(sim, us, "steal");
    const even = sim.arc!.heat[0];
    sim.score[1] = 12;
    heatUp(sim, us, "steal");
    expect(sim.arc!.heat[0] - even).toBeCloseTo(even * 2, 5);
    for (let k = 0; k < 14 && !onFire(sim, 1); k++) heatUp(sim, them, "dunk");
    expect(onFire(sim, 1)).toBe(true);
    const left = sim.arc!.fire[1];
    heatUp(sim, us, "block");
    expect(sim.arc!.fire[1]).toBeLessThan(left);
    // And it is said once when it goes out.
    for (let k = 0; k < left - sim.n + 30; k++) sim.step();
    if (!onFire(sim, 1)) expect(sim.events.filter((e) => e.k === "cold" && e.team === 1).length).toBe(1);
    expect(sim.events.filter((e) => e.k === "cold").length).toBeGreaterThan(0);
  });

  it("a ball off the rim goes to the man with a hand on it, not to one who has only just arrived", () => {
    for (let seed = 1; seed < 40; seed++) {
      const sim = new HoopSim({ ...game(seed), arcade: { flow: true } });
      const [there, late] = [sim.side(0)[0]!, sim.side(1)[0]!];
      for (const e of sim.ents) [e.x, e.y, e.z, e.act, e.stun] = [3, 60 + e.i, 0, "idle", 0];
      [there.x, there.y, there.z] = [25, 9, 2];
      [late.x, late.y] = [25, 11.6];
      Object.assign(sim.ball, { state: "loose", x: 25, y: 9, z: 9.4, dead: 0, holder: -1 });
      (sim as unknown as { rebound(): void }).rebound();
      expect(sim.ball.holder).toBe(there.i);
    }
  });

  it("no way of scoring always works: every one-trick offense is stopped more than half the time", () => {
    for (const off of ["rim", "threes", "moves", "lobs"] as const) {
      let [pts, n] = [0, 0];
      for (let seed = 1; seed <= 4; seed++) {
        const sim = new HoopSim({ seed, off: five(77, "o"), def: five(77, "d"), mode: "half", human: [true, false], arcade: {} });
        const th = new WholeThumb(sim, 0, makeRng(seed), off);
        while (sim.results.length < 100) (th.press(), sim.step());
        pts += sim.pts[0];
        n += sim.results.filter((r) => r.pts > 0).length / sim.results.length / 4;
      }
      expect(n, off).toBeLessThan(0.62);
      expect(pts / 400, off).toBeLessThan(1.35);
    }
  }, 120_000);
});

describe("the arcade game, person against person", () => {
  const two = (seed: number) => new HoopSim({ seed, off: five(77, "o"), def: five(77, "d"), mode: "half", human: [true, true], arcade: {} });
  /** The man with the ball up on his defender, about to cross him over. */
  const face = (seed: number) => {
    const sim = two(seed);
    for (let k = 0; k < 20; k++) sim.step();
    const h = sim.handler()!;
    const d = sim.ents[h.man]!;
    [h.x, h.y, h.vx, h.vy] = [25, 26, 0, 0];
    [d.x, d.y, d.vx, d.vy] = [25, 22.6, 0, 0];
    return { sim, h, d };
  };
  const cross = (sim: HoopSim, way: number) => (sim.stick(0, way, -0.2), sim.dribble(0, "cross"));

  it("the move starts at once, and is settled later than a person needs to react", () => {
    const { sim, h, d } = face(1);
    cross(sim, 1);
    expect(h.mv).toBeGreaterThan(0);
    expect(cueFor(sim, d).go?.[2]).toBeGreaterThan(0.5);
    let gold = 0;
    for (let k = 0; k < ARC.personT - 1; k++) (sim.step(), cueFor(sim, d).steal === 2 && gold++);
    expect(d.stun).toBe(0);
    expect(gold).toBeGreaterThanOrEqual(16);
  });

  it("going with him stops him; turning it into another move beats the one who went", () => {
    let [walls, fooled] = [0, 0];
    for (let seed = 1; seed <= 60; seed++) {
      for (const turn of [false, true]) {
        const { sim, h, d } = face(seed);
        cross(sim, 1);
        for (let k = 0; k < 48; k++) {
          if (k >= 14) sim.stick(1, 1, -0.1);
          if (turn && k === 15) (sim.stick(0, -1, -0.2), sim.dribble(0, "behind"));
          sim.step();
          if (!turn && sim.events.some((e) => e.k === "wall" && e.by === d.i)) {
            walls++;
            break;
          }
          if (turn && d.stun >= 14 && sim.ball.holder === h.i) {
            fooled++;
            break;
          }
        }
      }
    }
    expect(walls).toBeGreaterThan(24);
    expect(fooled).toBeGreaterThan(30);
  });

  it("softer settings take less from the shooter and block as many shots; against the computer nothing changes", () => {
    const run = (soft: 0 | 1 | 2 | 3) => {
      let [chance, n, blocks, trips] = [0, 0, 0, 0];
      for (let seed = 1; seed <= 6; seed++) {
        const sim = new HoopSim({ seed, off: five(77, "o"), def: five(77, "d"), mode: "half", human: [true, true], arcade: { soft } });
        const [a, b] = [new WholeThumb(sim, 0, makeRng(seed), "sharp"), new WholeThumb(sim, 1, makeRng(seed + 50), "sharp", "sharp")];
        (b as unknown as { me: () => unknown }).me = () => sim.ents[sim.ctrl[1]] ?? null;
        (a as unknown as { me: () => unknown }).me = () => sim.ents[sim.ctrl[0]] ?? null;
        while (sim.results.length < 120) (a.press(), b.press(), sim.step());
        for (const e of sim.events) if (e.k === "release" && e.kind !== "ft") (n++, (chance += e.chance));
        blocks += sim.events.filter((e) => e.k === "block").length;
        trips += sim.results.length;
      }
      return { chance: chance / n, blocks: blocks / trips };
    };
    const [hard, soft] = [run(0), run(3)];
    expect(soft.chance).toBeGreaterThan(hard.chance + 0.01);
    expect(soft.blocks).toBeGreaterThan(hard.blocks * 0.75);
    expect(soft.blocks).toBeLessThan(hard.blocks * 1.35);
    const alone = (soft: 0 | 3) => play(game(12, { arcade: { soft } }), "ordinary", "sharp").print();
    expect(alone(3)).toBe(alone(0));
  }, 120_000);

  it("a dunk over somebody on a slow line waits for his block; over anybody else it does not", () => {
    const flight = (late: number) => {
      const { sim, h, d } = face(4);
      [h.x, h.y, d.x, d.y] = [25, 9, 27, 8];
      sim.seen(1, late);
      sim.gather(h, true);
      while (!sim.ball.fl && sim.n < 200) sim.step();
      return sim.ball.fl!.T;
    };
    expect(flight(26)).toBeGreaterThanOrEqual(24);
    expect(flight(0)).toBeLessThan(24.5);
  });

  it("a tap when a dunk is on is a real dunk: he goes up, and there is time to meet him", () => {
    let n = 0;
    for (let seed = 1; seed <= 40 && n < 8; seed++) {
      const sim = new HoopSim({ seed, off: five(90, "o"), def: five(70, "d"), mode: "half", human: [true, true], arcade: {} });
      for (let k = 0; k < 20; k++) sim.step();
      const h = sim.handler()!;
      const d = sim.ents[h.man]!;
      [h.x, h.y, h.vx, h.vy] = [25, 13, 0, -12];
      [d.x, d.y] = [28, 14];
      if (sim.peek(h).kind !== "dunk") continue;
      n++;
      const from = sim.n;
      sim.shootDown(0);
      for (let k = 0; k < 4; k++) sim.step();
      sim.shootUp(0);
      while (!sim.events.some((e) => e.k === "release") && sim.n < from + 90) sim.step();
      expect(sim.n - from).toBeGreaterThan(24);
    }
    expect(n).toBeGreaterThan(3);
  });

  it("a tap on SHOOT is a pump fake: the ball stays in his hands and it is no shot", () => {
    const { sim, h } = face(2);
    sim.shootDown(0);
    for (let k = 0; k < 4; k++) sim.step();
    sim.shootUp(0);
    for (let k = 0; k < 10; k++) sim.step();
    expect(sim.events.some((e) => e.k === "show" && e.e === h.i)).toBe(true);
    expect(sim.events.some((e) => e.k === "release")).toBe(false);
    expect(sim.ball.holder).toBe(h.i);
  });

  it("a press that took 150 ms to arrive is judged at the moment he saw, and the game still replays", () => {
    const rate = (late: number) => {
      let ok = 0;
      for (let seed = 1; seed <= 300; seed++) {
        const { sim } = face(seed);
        cross(sim, 1);
        for (let k = 0; k < 19 + late; k++) sim.step();
        const from = sim.events.length;
        sim.seen(1, late);
        sim.steal(1);
        if (sim.events.slice(from).some((e) => e.k === "steal" || e.k === "tip")) ok++;
      }
      return ok / 300;
    };
    const [now, far] = [rate(0), rate(9)];
    expect(now).toBeGreaterThan(0.3);
    expect(Math.abs(now - far)).toBeLessThan(0.12);
  });

  it("a phone can't claim an older moment than it has already answered, or suddenly be much further behind", () => {
    const sim = new HoopSim(game(3, { human: [true, true] }));
    const link = new HostLink(sim, 1, 7);
    const late = (k: number) => {
      const from = sim.inputs.length;
      link.take([14, k, 0]);
      return sim.inputs.slice(from).find((i) => i[2] === 14)?.[3] ?? 0;
    };
    for (let k = 0; k < 200; k++) sim.step();
    expect(late(sim.n - 10)).toBe(10);
    // He has just answered that moment: an older one is taken as that one.
    expect(late(sim.n - 30)).toBe(10);
    for (let k = 0; k < 100; k++) sim.step();
    expect(late(sim.n - 34)).toBe(27);
    // Nobody is ahead of the game.
    expect(late(sim.n + 50)).toBe(0);
  });

  it("two people's whole game replays from the recorded presses, late ones and all", () => {
    const o = game(21, { human: [true, true], quarter: 1 });
    const sim = new HoopSim(o);
    const [a, b] = [new WholeThumb(sim, 0, makeRng(1), "sharp", "sharp"), new WholeThumb(sim, 1, makeRng(2), "wild", "wild")];
    while (sim.phase !== "final") {
      a.press();
      if (sim.n % 7 === 0) sim.seen(1, 9);
      b.press();
      sim.step();
    }
    const again = HoopSim.replay(o, sim.inputs, sim.n);
    expect(again.print()).toBe(sim.print());
    expect(again.final()).toEqual(sim.final());
  }, 60_000);
});

describe("knowing what is coming (`read`)", () => {
  const face = (seed: number) => {
    const sim = new HoopSim({ seed, off: five(77, "o"), def: five(77, "d"), mode: "half", human: [true, true], arcade: { read: true } });
    for (let k = 0; k < 20; k++) sim.step();
    const h = sim.handler()!;
    const d = sim.ents[h.man]!;
    [h.x, h.y, h.vx, h.vy] = [25, 26, 0, 0];
    [d.x, d.y, d.vx, d.vy] = [25, 22.6, 0, 0];
    return { sim, h, d };
  };
  type Say = "stick" | "steal" | "none";
  /** How often the defender ends up frozen, walls him off, or gets a hand on it, answering a move at one moment. */
  const answer = (move: "burst" | "cross", say: Say, at: number, n = 120) => {
    const r = { beaten: 0, wall: 0, ball: 0 };
    for (let seed = 1; seed <= n; seed++) {
      const { sim, d } = face(seed);
      sim.stick(0, 0.9, -0.4);
      sim.dribble(0, move);
      let worst = 0;
      const from = sim.events.length;
      for (let k = 0; k < 46; k++) {
        if (k === at && say === "steal") sim.steal(1);
        if (k >= at && say === "stick") sim.stick(1, 0.9, -0.4);
        sim.step();
        worst = Math.max(worst, d.stun);
      }
      const ev = sim.events.slice(from);
      if (worst >= 22) r.beaten++;
      if (ev.some((e) => e.k === "wall")) r.wall++;
      if (ev.some((e) => e.k === "steal" || e.k === "tip")) r.ball++;
    }
    return { beaten: r.beaten / n, wall: r.wall / n, ball: r.ball / n };
  };

  it("the right answer is worth the same early in the light and late in it", () => {
    const [soon, late] = [answer("burst", "stick", 14).wall, answer("burst", "stick", 29).wall];
    expect(soon).toBeGreaterThan(0.6);
    expect(Math.abs(soon - late)).toBeLessThan(0.15);
    const [a, b] = [answer("cross", "steal", 14).ball, answer("cross", "steal", 29).ball];
    expect(a).toBeGreaterThan(0.3);
    expect(Math.abs(a - b)).toBeLessThan(0.15);
  });

  it("the wrong answer costs more than late, and late costs no more than nothing", () => {
    const wrong = answer("burst", "steal", 18);
    const late = answer("cross", "steal", 37);
    const none = answer("cross", "none", 0);
    expect(wrong.beaten).toBeGreaterThan(0.7);
    expect(late.beaten).toBeLessThan(none.beaten + 0.08);
    expect(wrong.beaten).toBeGreaterThan(late.beaten + 0.4);
  });

  it("a computer player has a habit that can be learned, and does not always keep it", () => {
    const seen = new Map<number, [number, number]>();
    for (let seed = 1; seed <= 6; seed++) {
      const sim = new HoopSim({ seed, off: five(77, "o"), def: five(77, "d"), mode: "half", human: [false, true], arcade: { read: true } });
      let last = -1;
      while (sim.results.length < 60) {
        sim.step();
        const t = sim.arc!.tell;
        if (t?.k !== "move" || t.n === last) continue;
        last = t.n;
        const a = seen.get(t.e) ?? [0, 0];
        a[["burst", "inout", "spin"].includes(t.move) ? 0 : 1]!++;
        seen.set(t.e, a);
      }
    }
    const lean = [...seen.values()].filter(([a, b]) => a + b >= 30).map(([a, b]) => Math.max(a, b) / (a + b));
    expect(lean.length).toBeGreaterThan(1);
    for (const v of lean) {
      expect(v).toBeGreaterThan(0.52);
      expect(v).toBeLessThan(0.93);
    }
  }, 60_000);

  it("two people's whole game replays from the presses", () => {
    const o = game(31, { human: [true, true], quarter: 1, arcade: { read: true, soft: 2 } });
    const sim = new HoopSim(o);
    const [a, b] = [new WholeThumb(sim, 0, makeRng(1), "sharp", "sharp"), new WholeThumb(sim, 1, makeRng(2), "slower", "ordinary")];
    while (sim.phase !== "final") (a.press(), b.press(), sim.step());
    expect(HoopSim.replay(o, sim.inputs, sim.n).print()).toBe(sim.print());
  }, 60_000);
});

describe("the arcade game in a career", () => {
  const career = (seed: number) => new HoopSim(game(seed, { career: { team: 0, id: "hSF", chem: 60, trust: 60 } }));
  it("TAKE BALL puts him on the man with the ball, and a teammate takes his", () => {
    let done = 0;
    for (let seed = 1; seed <= 12; seed++) {
      const sim = career(seed);
      const away = () => sim.me()?.side === 1 && sim.phase === "live" && sim.ball.state === "held" && sim.handler()!.y < 34 && sim.handler()!.man !== sim.me()!.i;
      if (!until(sim, away, 60 * 90)) continue;
      const t = sim.trips;
      sim.swap(0);
      until(sim, () => sim.handler()?.man === sim.me()!.i || sim.trips !== t || sim.phase !== "live", 150);
      if (sim.handler()?.man !== sim.me()!.i || sim.trips !== t) continue;
      done++;
      // Everybody still has somebody, and nobody is guarded twice.
      expect(new Set(sim.side(0).map((o) => o.man)).size).toBe(5);
      for (const o of sim.side(0)) expect(sim.ents[o.man]!.man).toBe(o.i);
    }
    expect(done).toBeGreaterThan(4);
  }, 60_000);

  it("in a stretch the clock runs quick, and true for the last twenty seconds", () => {
    const start = { q: 2, left: 60, score: [40, 40] as [number, number], fouls: [0, 0] as [number, number], off: 1 as const, pf: [[], []] as [number[], number[]], energy: [[], []] as [number[], number[]] };
    const sim = new HoopSim(game(3, { quarter: 12, start, arcade: { clock: STRETCH_CLOCK } }));
    const tick = () => {
      until(sim, () => sim.phase === "live");
      const g = sim.gclock;
      sim.step();
      return g - sim.gclock;
    };
    expect(tick()).toBe(STRETCH_CLOCK);
    until(sim, () => sim.gclock < 19 * HZ && sim.phase === "live");
    expect(tick()).toBe(1);
  });
});

describe("the arcade game on two phones", () => {
  it("the other phone is told what to light, and how hot each team is", () => {
    const o = game(9, { human: [true, true], quarter: 1 });
    const host = new HoopSim(o);
    const link = new HostLink(host);
    const guest = new GuestLink(new HoopSim(o));
    const th = new WholeThumb(host, 0, makeRng(4), "moves", "lazy");
    let lit = 0;
    for (let k = 0; k < 60 * 100 && host.phase !== "final"; k++) {
      th.press();
      host.step();
      if (!link.due()) continue;
      guest.apply(JSON.parse(JSON.stringify(link.snap())));
      const [a, b] = [host.ents[host.ctrl[1]], guest.sim.ents[guest.sim.ctrl[1]]];
      if (host.offTeam === 0 && a && b) {
        expect(cueFor(guest.sim, b)).toEqual(cueFor(host, a));
        if (cueFor(guest.sim, b).act) lit++;
      }
      expect(guest.sim.arc!.heat[0]).toBeCloseTo(host.arc!.heat[0], 0);
      for (const e of host.ents) if (e.shot && e.shot.rel < 0) expect(guest.sim.ents[e.i]!.shot?.ideal).toBe(e.shot.ideal);
    }
    expect(lit).toBeGreaterThan(20);
  }, 60_000);

  it("the shot clock runs while a pass is on its way, and only goes off once somebody has the ball", () => {
    let passes = 0;
    for (let seed = 1; seed <= 6; seed++) {
      const sim = new HoopSim({ seed, off: [], teams: [[...five(78, "a"), ...five(74, "a2")], [...five(78, "b"), ...five(74, "b2")]], mode: "game", quarter: 2, human: [false, false], arcade: {} } as never);
      for (let n = 0; n < 60 * 90 && sim.phase !== "final"; n++) {
        const [was, state, off] = [sim.clock, sim.ball.state, sim.offTeam];
        const seen = sim.events.length;
        sim.step();
        if (state === "pass" && sim.ball.state === "pass" && sim.offTeam === off && sim.phase === "live") {
          passes++;
          expect(sim.clock).toBe(was - 1);
        }
        if (sim.events.slice(seen).some((e) => e.k === "clock" && !("lost" in e && e.lost))) expect(state).toBe("held");
      }
    }
    expect(passes).toBeGreaterThan(50);
  });
});
