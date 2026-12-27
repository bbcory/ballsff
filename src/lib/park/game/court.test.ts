import { makeRng } from "@/lib/games/rng";
import { ParkThumb } from "./thumbs";
import { describe, expect, it } from "vitest";
import { makeRng } from "@/lib/games/rng";
import { CT } from "@/lib/rebuild/nba/play/court";
import { ParkGame, type ParkSetup } from "./game";
import { fullGold, GOLD, goldOf, lands } from "./gold";
import { oneSetup } from "./one";
import { testSquad } from "./teams";
import { ParkThumb } from "./thumbs";

const you = testSquad()[0]!;
const three = (seed: number, more: Partial<ParkSetup> = {}): ParkSetup => ({ seed, squad: testSquad(), seats: [0], foe: "deep", ...more });

/** He stands at (x, y) with the ball, his man `gap` feet in front of him, and shoots; let go `off` steps from the gold's middle. `jump`: his man goes up on time. */
function shot(g: ParkGame, x: number, y: number, gap: number, off: number, jump = false) {
  const s = g.sim;
  for (let k = 0; k < 900 && (g.checking || !g.cleared || !g.has(0)); k++) g.step();
  const me = g.manOf(0)!;
  const d = s.ents[me.man]!;
  const r = Math.hypot(CT.rimX - x, CT.rimY - y);
  const put = () => {
    for (const e of s.ents) if (e !== me && e !== d) Object.assign(e, { x: 3, y: 40, vx: 0, vy: 0 });
    Object.assign(d, { x: x + ((CT.rimX - x) / r) * gap, y: y + ((CT.rimY - y) / r) * gap, vx: 0, vy: 0, stun: 0, react: -1, cd: 99, down: 0 });
    if (!jump) d.jump = 0;
  };
  Object.assign(me, { x, y, vx: 0, vy: 0, mv: 0, act: "idle", shot: null });
  put();
  g.shootDown(0);
  g.step();
  const sh = me.shot!;
  const first = { ...sh.gold! };
  let least = first.n;
  while (me.shot === sh && sh.t < sh.ideal + Math.ceil(sh.gold!.mid) + off - 1) {
    if (jump && sh.t === Math.round(sh.ideal) - 13) Object.assign(d, { jump: 28, big: 2 });
    put();
    g.step();
    if (me.shot === sh) least = Math.min(least, sh.gold!.n);
  }
  put();
  g.shootUp(0);
  const at = s.events.length;
  for (let k = 0; k < 150 && !s.events.slice(Math.max(0, at - 2)).some((e) => e.k === "make" || e.k === "miss"); k++) g.step();
  const ev = s.events.slice(Math.max(0, at - 2));
  const rel = ev.find((e) => e.k === "release");
  return { first, least, in: ev.some((e) => e.k === "make"), blocked: ev.some((e) => e.k === "block"), rel: rel?.k === "release" ? rel : null };
}

describe("gold is in", () => {
  it("what is let go in the gold goes in, every time, open and guarded; outside gold and green never", () => {
    let hit = 0;
    for (let seed = 1; seed <= 12; seed++)
      for (const gap of [9, 2.8]) {
        const a = shot(new ParkGame(three(seed, { first: 0 })), 25, 30, gap, 0);
        expect(a.rel?.gold).toBe(true);
        expect(a.in || a.blocked).toBe(true);
        hit++;
        const b = shot(new ParkGame(three(seed, { first: 0 })), 25, 30, gap, 9);
        expect(b.rel?.gold).toBe(false);
        expect(b.in).toBe(false);
      }
    expect(hit).toBe(24);
  });
  it("its size is the rating and the distance", () => {
    const n = (rating: number, dist: number, far: boolean) => goldOf(fullGold(rating, "jumper", dist, far), 0).n;
    expect([50, 62, 74, 86, 98].map((r) => n(r, 24, true))).toEqual([1, 2, 3, 4, 5].map((k, i) => (i === 0 ? 1 : k)));
    expect(n(74, 10, false)).toBeGreaterThan(n(74, 18, false));
    expect(n(74, 18, false)).toBeGreaterThan(n(74, 24, true));
    expect(n(74, 30, true)).toBeLessThan(n(74, 24, true));
    // (Whole steps, and as many of them as it says.)
    for (const k of [1, 2, 3, 4, 5, 6]) expect(Array.from({ length: 41 }, (_, i) => i - 20).filter((e) => lands({ n: k, full: k, mid: k % 2 ? 0 : 0.5, con: 0 }, e) === "gold").length).toBe(k);
  });
  it("a man on him makes it smaller while he holds the ball, and one who jumps on time a good deal more", () => {
    const [open, there, up] = [shot(new ParkGame(three(3, { first: 0 })), 25, 18, 9, 0), shot(new ParkGame(three(3, { first: 0 })), 25, 18, 2.8, 0), shot(new ParkGame(three(3, { first: 0 })), 25, 18, 2.8, 0, true)];
    expect(open.least).toBe(open.first.full);
    expect(there.least).toBeLessThan(open.least);
    expect(up.least).toBeLessThan(there.least);
    expect(up.least).toBeGreaterThanOrEqual(1);
    expect(open.rel!.con).toBeLessThan(0.1);
    expect(there.rel!.con).toBeGreaterThan(0.3);
  });
  it("the computer's men have the same gold: bothered they make far fewer", () => {
    const c = { open: [0, 0], on: [0, 0] };
    for (let seed = 1; seed <= 14; seed++) {
      const g = new ParkGame(oneSetup(you, 1 + (seed % 8), seed * 13));
      const t = new ParkThumb(g, makeRng(seed + 1), seed % 2 ? "average" : "masher");
      let at = 0;
      let last: number[] | null = null;
      for (let k = 0; k < 60 * 60 * 5 && !g.over; k++) {
        t.press();
        g.step();
        for (; at < g.sim.events.length; at++) {
          const e = g.sim.events[at]!;
          if (e.k === "release" && e.kind === "jumper" && g.sim.ents[e.e]!.team === 1) {
            expect(e.gold !== undefined).toBe(true);
            last = e.con! < 0.2 ? c.open : e.con! > 0.45 ? c.on : null;
            if (last) last[1]!++;
            if (e.gold) expect(e.chance).toBe(1);
          } else if (e.k === "make" && last) (last[0]!++, (last = null));
          else if (e.k === "miss") last = null;
        }
      }
    }
    expect(c.open[1]).toBeGreaterThan(15);
    expect(c.on[1]).toBeGreaterThan(15);
    expect(c.open[0]! / c.open[1]!).toBeGreaterThan(c.on[0]! / c.on[1]! + 0.1);
    void GOLD;
  });
});

describe("over the line", () => {
  it("a person who walks over it with the ball has lost it: a check up top for the others", () => {
    const g = new ParkGame(three(4, { first: 0 }));
    for (let k = 0; k < 900 && (g.checking || !g.has(0)); k++) g.step();
    const me = g.manOf(0)!;
    Object.assign(me, { x: 46, y: 20, vx: 0, vy: 0 });
    let line = null as null | { to: number; e: number };
    for (let k = 0; k < 120 && !line; k++) {
      for (const e of g.sim.ents) if (e !== me) Object.assign(e, { x: 8, y: 30, cd: 99 });
      g.stick(0, 1, 0);
      g.step();
      const ev = g.sim.events.find((e) => e.k === "line");
      if (ev?.k === "line") line = ev;
    }
    expect(line).toMatchObject({ to: 1, e: me.i });
    expect(g.checking).toBe(true);
    g.stick(0, 0, 0);
    for (let k = 0; k < 240 && g.checking; k++) g.step();
    expect(g.sim.offTeam).toBe(1);
    expect(g.cleared).toBe(true);
  });
  it("a loose ball that comes down beyond it is the other side's, and nobody is ever out there while it is live", () => {
    let lines = 0;
    for (let seed = 1; seed <= 6; seed++) {
      const g = new ParkGame(three(seed * 7));
      const t = new ParkThumb(g, makeRng(seed + 1), "average");
      let at = 0;
      for (let k = 0; k < 60 * 60 * 5 && !g.over; k++) {
        t.press();
        g.step();
        const b = g.sim.ball;
        if (b.state === "loose") expect(b.x > -6 && b.x < CT.w + 6 && b.y > -6).toBe(true);
        for (; at < g.sim.events.length; at++) {
          const e = g.sim.events[at]!;
          if (e.k !== "line") continue;
          lines++;
          expect(g.sim.ents[e.e]!.team).not.toBe(e.to);
          expect(g.checking).toBe(true);
          expect(g.sim.offTeam).toBe(e.to);
        }
      }
    }
    expect(lines).toBeGreaterThan(2);
  });
});

describe("games with friends", () => {
  it("play as before: no gold that is in, no line, and the fence", () => {
    const g = new ParkGame(three(5, { old: true }));
    const t = new ParkThumb(g, makeRng(5), "average");
    for (let k = 0; k < 60 * 60 * 3 && !g.over; k++) t.press(), g.step();
    expect(g.sim.events.some((e) => e.k === "line")).toBe(false);
    expect(g.sim.events.every((e) => e.k !== "release" || e.con === undefined)).toBe(true);
  });
});

describe("nobody is put out by somebody else", () => {
  it("pushed at the line he stops there; only his own thumb takes him over it", () => {
    const g = new ParkGame(three(6, { first: 0 }));
    for (let k = 0; k < 900 && (g.checking || !g.has(0)); k++) g.step();
    const me = g.manOf(0)!;
    const d = g.sim.ents[me.man]!;
    Object.assign(me, { x: 48.6, y: 20, vx: 0, vy: 0 });
    for (let k = 0; k < 90; k++) {
      // (A body right against him, running at the line.)
      Object.assign(d, { x: me.x - 1, y: 20, vx: 18, vy: 0, stun: 0, cd: 99 });
      Object.assign(me, { vx: 9 });
      g.stick(0, 0, 0);
      g.step();
    }
    expect(g.sim.events.some((e) => e.k === "line")).toBe(false);
    expect(me.x).toBeLessThanOrEqual(CT.w - 1);
  });
});

describe("after a dunk over somebody", () => {
  it("another man fetches the ball, so that he can lie there for a moment", () => {
    let over = 0;
    for (let seed = 1; seed <= 12; seed++) {
      const g = new ParkGame(three(seed, { ahead: true }));
      const thumb = new ParkThumb(g, makeRng(seed + 1), "average", true);
      let at = 0;
      for (let k = 0; k < 60 * 240 && !g.over; k++) {
        thumb.press();
        g.step();
        for (; at < g.sim.events.length; at++) {
          const ev = g.sim.events[at]!;
          if (ev.k !== "make" || ev.call !== "over" || !g.sim.park!.check) continue;
          over++;
          expect(g.sim.park!.check.gets).not.toBe(ev.under);
        }
      }
    }
    expect(over).toBeGreaterThan(2);
  }, 20000);
});
