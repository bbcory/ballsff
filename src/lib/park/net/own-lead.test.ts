import type { PlaySim } from "@/lib/rebuild/play/sim";
import { describe, expect, it } from "vitest";
import { playTwo } from "../../../../scripts/park/one-two";
import { playMates } from "../../../../scripts/park/two-mates";
import { OwnLead, type Body } from "./own-lead";
import { aheadAir, type AirCopy, earlyMove } from "./own-lead-games";

const still = (): Body => ({ x: 20, y: 0, vx: 0, vy: 0, dir: 0 });
const run = (b: Body, x: number, y: number, dt: number) => {
  [b.vx, b.vy] = [b.vx + (x * 8 - b.vx) * Math.min(1, dt * 6), b.vy + (y * 8 - b.vy) * Math.min(1, dt * 6)];
  [b.x, b.y] = [b.x + b.vx * dt, b.y + b.vy * dt];
};

describe("the joined phone's own man, drawn ahead", () => {
  it("goes from the thumb in the very first pictures, though the game has not heard of it", () => {
    const lead = new OwnLead();
    lead.lag = 0.3;
    let t = 0;
    const draw = () => lead.draw((t += 1 / 60), 1 / 60, still(), run, true);
    for (let i = 0; i < 30; i++) draw();
    lead.thumb(t, 1, 0);
    let x = 20;
    for (let i = 0; i < 3; i++) x = draw().x;
    expect(x).toBeGreaterThan(20.01);
  });
  it("goes over to where the game has him when the game is about to decide something, and never backwards on the way", () => {
    const lead = new OwnLead();
    lead.lag = 0.3;
    lead.thumb(0, 1, 0);
    let t = 0.5, at = still();
    for (let i = 0; i < 30; i++) at = lead.draw((t += 1 / 60), 1 / 60, still(), run, true);
    expect(at.x).toBeGreaterThan(21);
    for (let i = 0; i < 60; i++) at = lead.draw((t += 1 / 60), 1 / 60, still(), run, false);
    expect(at.x).toBeCloseTo(20, 9);
  });

  // The games themselves, both phones pretend: drawn or not, every ball ends the same, to the last bit.
  const played = (which: "lot" | "mates", on: boolean) => {
    const lead = new OwnLead(), trail: string[] = [];
    let drawn = 0;
    const each = (phones: { sim: unknown; gone?: boolean }[], now: number) => {
      const sim = phones[1]!.sim as AirCopy | null;
      if (!sim || sim.part !== "copy") return;
      if (on) {
        const before = [sim.me.x, sim.me.y, sim.me.vx, sim.me.vy, sim.me.dir];
        const put = aheadAir(lead, sim, now / 1000, 1 / 60);
        if (put) drawn = Math.max(drawn, Math.hypot(sim.me.x - before[0]!, sim.me.y - before[1]!));
        put?.();
      }
      trail.push([sim.me.x, sim.me.y, sim.me.vx, sim.me.vy, sim.me.dir, sim.done].join());
    };
    const r = which === "lot" ? playTwo({ seed: 3, ms: 150, lost: 0.02, each: each as never }) : playMates({ seed: 3, ms: 150, lost: 0.02, each: each as never });
    return { trail: trail.join("|"), over: r.over, same: r.same, drawn };
  };
  it.each(["lot", "mates"] as const)("%s: the game is the same to the last bit with it on and off", { timeout: 120_000 }, (which) => {
    const off = played(which, false), on = played(which, true);
    expect(on.trail).toBe(off.trail);
    expect(on.over && on.same).toBe(true);
    expect(on.drawn).toBeGreaterThan(0.3);
  });
});

describe("five on five's buttons on the joined phone", () => {
  const sim = (carrier: string, userDef: string, over: object = {}) => ({ phase: "run", userDef, carrier: () => ({ id: carrier }), byId: new Map([["me", { stun: 0, pose: "run", ...over }]]) }) as unknown as PlaySim;
  it("shows his own moves with the press, and nobody else's", () => {
    expect(earlyMove(sim("me", "x"), "me", "juke")).toBe("juke");
    expect(earlyMove(sim("me", "x"), "me", "plunge")).toBe("dive");
    expect(earlyMove(sim("him", "me"), "me", "swat")).toBe("swat");
    expect(earlyMove(sim("him", "me"), "me", "juke")).toBeNull();
    expect(earlyMove(sim("him", "x"), "me", "swat")).toBeNull();
    expect(earlyMove(sim("me", "x", { stun: 0.3 }), "me", "spin")).toBeNull();
    expect(earlyMove(sim("me", "x"), "me", "throwTo")).toBeNull();
    const qb = { ...sim("x", "x"), phase: "live", qb: { id: "me" }, ball: { held: "me" } } as unknown as PlaySim;
    expect(earlyMove(qb, "me", "throwTo")).toBe("throw:bullet");
    const air = (t: number) => ({ ...sim("x", "x"), phase: "air", userDef: "me", userOff: "me", ball: { air: { dur: 1, t } } }) as unknown as PlaySim;
    expect([earlyMove(air(0.7), "me", "playBall"), earlyMove(air(0.7), "me", "grab"), earlyMove(air(0.2), "me", "playBall")]).toEqual(["swat", "grab", null]);
  });
});

describe("his own man is never drawn jumping", () => {
  const run = (b: { x: number; y: number; vx: number; vy: number }, x: number, y: number, h: number) => {
    (b.vx = x * 8), (b.vy = y * 8), (b.x += b.vx * h), (b.y += b.vy * h);
  };
  const at = (v: number) => ({ x: 20, y: 0, vx: v, vy: 0, dir: 0 });
  it("a down's first picture is where the game has him, however long his thumb has been over, and he goes ahead from there", () => {
    const lead = new OwnLead();
    lead.lag = 0.5;
    lead.thumb(0, 1, 0);
    let was = lead.draw(1, 1 / 60, at(0), run, true).x;
    expect(was).toBe(20);
    for (let i = 1; i < 90; i++) {
      const x = lead.draw(1 + i / 60, 1 / 60, at(0), run, true).x;
      expect(x - was).toBeLessThan(0.25);
      was = x;
    }
    expect(was).toBeGreaterThan(22);
  });
});
