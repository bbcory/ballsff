import { describe, expect, it } from "vitest";
import { leap, type LeapKind, newAir, newMan, stepAir, throwBall } from "@/lib/rebuild/play/air";
import type { Contact } from "@/lib/rebuild/play/contact";
import { FIELD_W } from "@/lib/rebuild/play/design";
import nfl_air from "../athlete/packs/nfl-air";
import { AirBall, AirMan, coming, jumpFor, type Shown } from "./air-men";
import type { V3 } from "./in-the-air";

const HALF = FIELD_W / 2, T = 3;
/** A man in the picture who only stands where the rules had him a step ago (as the stage has him). */
function dummy() {
  const did: string[] = [], at = { x: 0, y: 0, up: 0 };
  const r: Omit<Shown, "taking"> & { taking: { id: string } | null } & { did: string[]; drawn(m: { x: number; y: number; up: number }): void } = {
    up: 0, toBall: null, heading: 0, tall: T, doing: "", did, hand: { x: 0, y: 1.3, z: -20 },
    drawn: (m) => {
      Object.assign(at, { x: m.x, y: m.y, up: m.up });
      Object.assign(r.hand, { x: m.x - HALF + 0.3, y: 1.6 + m.up, z: -m.y - 0.3 });
    },
    show: (id) => (did.push(id), true),
    quit: () => void did.push("quit"),
    frame: () => false, grab: null, taking: null,
    take: (id) => void (did.push(id), Object.assign(r, { taking: { id } })),
    joints: () => {
      const s = (o: number): V3 => [at.x - HALF + o, 0.82 * T + at.up, -at.y];
      return { shoulders: [s(-0.3), s(0.3)], chest: [at.x - HALF, 0.72 * T + at.up, -at.y] };
    },
  };
  return r;
}
/** A ball thrown at a man, `side` to his right of where he will be and `high` over the grass; he presses `early` seconds before it is there. */
function down(high: number, side: number, early: number, o: { kind?: LeapKind; hands?: number; run?: number; press?: boolean } = {}) {
  const m = newMan({ id: "a", side: "o", tall: T, x: 20, y: 5, spd: 80, acc: 80, agi: 80, spring: 97, hands: o.hands ?? 97, hold: 80 }), w = newAir([m]), man = new AirMan("a"), r = dummy(), air = new AirBall();
  const run = o.run ?? 0;
  Object.assign(m, { vy: run, stick: [0, run ? 1 : 0], top: run || m.top, dir: 0 });
  throwBall(w, { x: 20, y: -9, z: 2 }, { x: 20 + side, y: 5 + run + 0.3, z: high }, 1);
  const log: { t: number; at: V3 | null; k: number; ball: V3 }[] = [], said: string[] = [];
  let touched = -1;
  for (let i = 0; i < 160; i++) {
    r.drawn(m);
    if (o.press !== false && Math.abs(w.t - (1 - early)) < 1 / 121) leap(w, m, o.kind ?? "jump");
    stepAir(w);
    // (As it is in the game: the word of the press itself doesn't come through.)
    const ev = w.events.splice(0).filter((e) => !e.startsWith("up:"));
    if (touched < 0 && ev.some((e) => /^hands:a:(snap|bobble|off)/.test(e))) touched = i;
    said.push(...ev);
    man.step(r, m, w);
    log.push({ t: w.t, at: r.toBall?.at ?? null, k: Math.max(...(r.toBall?.k ?? [0, 0])), ball: man.ball() ?? air.step(w, [man], 1 / 60) ?? [r.hand.x, r.hand.y, r.hand.z] });
  }
  return { r, log, said, touched };
}
const far = (a: V3, b: V3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

describe("a man who goes up for it, as he is seen", () => {
  it("a corner who dives past one on his feet is drawn beside him, never through him, and is back at his place when he is up; in feel A nothing of it", () => {
    for (const feel of ["A", "B"] as const) {
      const of = { tall: T, spd: 80, acc: 80, agi: 80, spring: 80, hands: 80, hold: 80 }, o = newMan({ id: "o", side: "o", x: 20, y: 5, ...of }), d = newMan({ id: "d", side: "d", x: 20.1, y: 2, ...of });
      const w = newAir([o, d]), man = new AirMan("d"), r = dummy();
      w.feel = feel;
      let least = 9, step = 0, was: readonly number[] = [0, 0];
      for (let i = 0; i < 120; i++) {
        const t = i / 60;
        w.t = t;
        if (i === 6) d.leap = { kind: "dive", at: t, len: 0.5, from: 0, way: 0, speed: 7 } as never;
        if (i === 36) (d.leap = null), (d.down = 0.5);
        if (i === 66) d.down = 0;
        if (i >= 6 && i < 40) d.y += 7 / 60;
        man.step(r, d, w, 1 / 60, null, undefined, o);
        step = Math.max(step, Math.hypot(man.owes[0] - was[0]!, man.owes[1] - was[1]!));
        was = [...man.owes];
        if (i >= 6 && i < 60 && Math.abs(d.y + man.owes[1] - o.y) < 0.8) least = Math.min(least, Math.abs(d.x + man.owes[0] - o.x));
      }
      if (feel === "A") expect(least).toBeCloseTo(0.1, 5);
      else expect(least).toBeGreaterThan(0.8);
      expect(step).toBeLessThan(0.14);
      expect(Math.hypot(...man.owes)).toBeLessThan(0.02);
    }
    // The next ball is another corner's while he still lies there: no leap back.
    const man = new AirMan("d"), r = dummy();
    man.owes = [1.2, 0];
    for (let i = 0, was = 1.2; i < 30; i++, was = man.owes[0]) man.away(r, 1), expect(was - man.owes[0]).toBeLessThan(0.08);
    expect(man.owes[0]).toBe(0);
  });
  it("only names moves that are drawn, and picks by how he was going", () => {
    for (const v of [0, 5]) for (const a of [-3, -1.5, 0, 1.5, 3]) for (const n of [0, 1, 2, 3]) for (const at of [null, { ahead: -0.2, right: 0 }, { ahead: 0.2, right: -0.3 }]) expect(nfl_air.like).toHaveProperty(jumpFor(v, a, n, at).id);
    expect(jumpFor(0, 2, 1).id).toMatch(/^auUp/);
    expect(jumpFor(6, 0.2, 1).id).toMatch(/^au(Run|Hang)/);
    expect(jumpFor(6, 1.5, 1)).toEqual({ id: "auSide", flip: true });
    expect(jumpFor(6, 3, 1).id).toBe("auBack");
  });
  it("never leaves him held in a catch: his legs are his once he has it, and one that nobody plays any more ends", () => {
    const m = newMan({ id: "a", side: "o", tall: T, x: 20, y: 5, spd: 80, acc: 80, agi: 80, spring: 80, hands: 80, hold: 80 }), w = newAir([m]), man = new AirMan("a"), r = dummy();
    let free = 0;
    r.waist = () => void free++;
    man.step(r, m, w);
    // (Begun for a ball that was settled anew since: no plan knows of it.)
    r.take("ctPin", "hands", false, false);
    r.grab = { kind: "hands", t: 0.1 };
    w.held = "a";
    for (let i = 0; i < 30; i++) man.step(r, m, w);
    expect(free).toBeGreaterThan(5);
    for (let i = 0; i < 60; i++) man.step(r, m, w);
    expect(r.did).toContain("quit");
  });
  it("draws no ball towards a man who has left the play", () => {
    const m = newMan({ id: "a", side: "o", tall: T, x: 20, y: 5, spd: 80, acc: 80, agi: 80, spring: 97, hands: 97, hold: 80 }), w = newAir([m]), man = new AirMan("a"), r = dummy();
    throwBall(w, { x: 20, y: -9, z: 2 }, { x: 20, y: 5.3, z: 1.9 }, 1);
    for (let i = 0; i < 120 && !man.pull; i++) stepAir(w), r.drawn(m), man.step(r, m, w);
    expect(man.pull).not.toBeNull();
    man.away(r, w.t);
    expect(man.pull).toBeNull();
    expect(man.ball()).toBeNull();
  });
  it("never jumps the same way twice running out of a run, wherever the ball is", () => {
    let was = "";
    for (let n = 0; n < 60; n++) {
      const one = jumpFor(6, 0.1, n, { ahead: ((n * 7) % 11) / 11 - 0.5, right: ((n * 5) % 7) / 7 - 0.5 }, was);
      expect(one.id).not.toBe(was);
      was = one.id;
    }
  });
  it("jumps again for the next ball, also when he presses at the very same moment", () => {
    const man = new AirMan("a"), r = dummy();
    for (const n of [1, 2]) {
      const m = newMan({ id: "a", side: "o", tall: T, x: 20, y: 5, spd: 80, acc: 80, agi: 80, spring: 80, hands: 80, hold: 80 }), w = newAir([m]);
      throwBall(w, { x: 20, y: -9, z: 2 }, { x: 20, y: 5, z: 4.5 }, 1);
      for (let i = 0; i < 50; i++) {
        r.drawn(m);
        if (i === 30) leap(w, m, "jump");
        stepAir(w);
        man.step(r, m, w);
      }
      expect(r.did.length).toBeGreaterThanOrEqual(n);
      r.did.length = n === 1 ? 1 : r.did.length;
    }
    expect(r.did.length).toBeGreaterThan(1);
  });
  it("has his hands where the ball is seen as he gets it, early in his jump, late in it and to a side", () => {
    for (const [high, side, early, o] of [[4.6, 0, 0.35, {}], [4.6, 0, 0.2, {}], [4.3, 0, 0.55, {}], [4.2, 0.9, 0.35, {}], [4.4, 0, 0.35, { run: 7 }], [4.6, 0, 0.35, { hands: 60 }]] as const) {
      const { log, said, touched } = down(high, side, early, o);
      expect(said.some((e) => e.startsWith("hands:a:snap")), `${high} ${side} ${early}`).toBe(true);
      const at = log[touched]!;
      expect(at.k).toBeGreaterThan(0.9);
      expect(far(at.at!, at.ball) / T, `${high} ${side} ${early}`).toBeLessThan(0.045);
    }
  });
  it("never lets the ball jump: not into his hands, not down to his chest", () => {
    const { log, touched } = down(4.8, 0.2, 0.35);
    for (let i = touched - 15; i < touched + 40; i++) expect(far(log[i]!.ball, log[i - 1]!.ball)).toBeLessThan(0.5);
    for (let i = touched + 6; i < touched + 30; i++) expect(far(log[i]!.ball, log[i - 1]!.ball)).toBeLessThan(0.2);
  });
  it("doesn't get there when it isn't his, and lets his hands fall again", () => {
    const { r, log, said } = down(5.6, 0, 0.35);
    expect(said.some((e) => e.startsWith("hands:a:snap"))).toBe(false);
    expect(r.did.length).toBeGreaterThan(0);
    const tried = log.filter((x) => x.k > 0.5 && x.at);
    expect(tried.length).toBeGreaterThan(0);
    for (const x of tried) expect(far(x.at!, x.ball) / T).toBeGreaterThan(0.1);
    expect(log[159]!.k).toBe(0);
  });
  it("knows as the rules do whether it will be his", () => {
    const m = newMan({ id: "a", side: "o", tall: T, x: 20, y: 5, spd: 80, acc: 80, agi: 80, spring: 80, hands: 80, hold: 80 }), w = newAir([m]);
    throwBall(w, { x: 20, y: -9, z: 2 }, { x: 20, y: 5, z: 2 }, 1);
    while (w.t < 0.7) stepAir(w);
    expect(coming(m, w)?.his).toBe(true);
    m.x = 22;
    expect(coming(m, w)?.his ?? false).toBe(false);
  });
  it("shows how he comes down, and gives him his legs back the moment he is down", () => {
    const m = newMan({ id: "a", side: "o", tall: T, x: 20, y: 5, spd: 80, acc: 80, agi: 80, spring: 80, hands: 80, hold: 80 }), w = newAir([m]), man = new AirMan("a"), r = dummy();
    const doing = r as { doing: string };
    const go = (n: number, each?: () => void) => { for (let i = 0; i < n; i++) (each?.(), stepAir(w), man.step(r, m, w)); };
    Object.assign(m, { vy: 7, stick: [0, 1], dir: 0 });
    leap(w, m, "jump");
    go(1);
    doing.doing = "auRun";
    go(60);
    expect(m.leap).toBeNull();
    expect(r.did).toContain("quit");
    // (A dive is one of the dives, turned so that it goes the way he flies.)
    m.stick = [0, 1];
    doing.doing = "";
    r.show = (id) => (r.did.push(id), (doing.doing = id), true);
    leap(w, m, "dive");
    go(1);
    expect(r.did.at(-1)).toMatch(/^dv/);
    expect(man.face).not.toBeNull();
  });
  it("makes the catch chosen for a contact: begun in time, on the ball's own clock, and moved to it once", () => {
    const m = newMan({ id: "a", side: "o", tall: T, x: 20, y: 5, spd: 80, acc: 80, agi: 80, spring: 80, hands: 80, hold: 80 }) as ReturnType<typeof newMan> & { contact?: Contact | null }, w = newAir([m]), man = new AirMan("a"), r = dummy();
    throwBall(w, { x: 20, y: -9, z: 2 }, { x: 20.1, y: 5.8, z: 1.6 }, 1);
    const at = 1, moved: number[][] = [], clock: number[] = [];
    for (let i = 0; i < 59; i++) {
      stepAir(w);
      m.contact = w.t < at - 0.4 ? null : ({ n: 3, who: "a", at: 0.6, t: at, ball: { x: 20.1, y: 5.8, z: 1.6, vx: 0, vy: 15, vz: -5 }, body: { x: 20, y: 5, up: 0, dir: 0, speed: 0 }, stance: "stand", press: null, way: "still", height: "chest", side: "middle", at3: { ahead: 0.27, right: 0.03, high: 0.53 }, hands: "both", ends: "caught", gap: 0, clean: true, foe: null, by: null, after: "run", lands: null } as Contact);
      man.step(r, m, w, 1 / 60, null, (dx, dy) => void moved.push([dx, dy]));
      if (r.grab) clock.push(r.grab.t);
    }
    expect(r.did.filter((x) => x.startsWith("ct"))).toHaveLength(1);
    expect(moved).toHaveLength(1);
    expect(Math.hypot(...moved[0]!)).toBeLessThanOrEqual(0.6);
    expect(clock[0]!).toBeGreaterThan(-0.4);
    for (let i = 1; i < clock.length; i++) expect(clock[i]! - clock[i - 1]!).toBeCloseTo(1 / 60, 4);
    expect(clock.at(-1)!).toBeCloseTo(-1 / 60, 3);
  });
  it("runs on with his arms his own once he has it, though the rules leave the touch on him", () => {
    const m = newMan({ id: "a", side: "o", tall: T, x: 20, y: 5, spd: 80, acc: 80, agi: 80, spring: 80, hands: 97, hold: 80 }) as ReturnType<typeof newMan> & { contact?: Contact | null }, w = newAir([m]), man = new AirMan("a"), r = dummy();
    throwBall(w, { x: 20, y: -9, z: 2 }, { x: 20, y: 5.3, z: 1.9 }, 1);
    const c = { n: 3, who: "a", at: 0.6, t: 1, ball: { x: 20, y: 5.3, z: 1.9, vx: 0, vy: 15, vz: -5 }, body: { x: 20, y: 5, up: 0, dir: 0, speed: 0 }, stance: "stand", press: null, way: "still", height: "chest", side: "middle", at3: { ahead: 0.3, right: 0, high: 0.63 }, hands: "both", ends: "caught", gap: 0, foe: null, by: null, after: "run", lands: null } as unknown as Contact;
    for (let i = 0; i < 180; i++) {
      stepAir(w);
      m.contact = w.t < 0.6 ? null : c;
      man.step(r, m, w, 1 / 60);
    }
    expect(w.held).toBe("a");
    expect(Math.max(...(r.toBall?.k ?? [0]))).toBe(0);
  });
});
