import { describe, expect, it } from "vitest";
import { leap, newAir, newMan, stepAir } from "@/lib/rebuild/play/air";
import { diveFor, DiveShow, facing, frameOf, handsOf, stretches } from "./air-dives";
import { DIVES } from "./dives";

const rad = (d: number) => (d * Math.PI) / 180;
describe("the dives of free football", () => {
  it("goes the way he flies, to either side, and never far from how he faced", () => {
    for (let a = -180; a <= 180; a += 7) {
      const one = diveFor(rad(a), 0, null), d = DIVES[one.id]!, face = facing(d, one.flip, rad(a));
      const drawn = face + rad(one.flip ? d.angle : -d.angle);
      expect(Math.abs(Math.atan2(Math.sin(drawn - rad(a)), Math.cos(drawn - rad(a))))).toBeLessThan(0.001);
      expect(Math.abs(Math.atan2(Math.sin(face), Math.cos(face)))).toBeLessThan(rad(56));
    }
    expect(diveFor(rad(80), 0, null)).toEqual({ id: "dvSide", flip: true });
    expect(diveFor(rad(-80), 0, null)).toEqual({ id: "dvSide", flip: false });
    expect(handsOf(DIVES["dvSide"]!, false).right).toBeLessThan(-0.6);
    expect(handsOf(DIVES["dvSide"]!, true).right).toBeGreaterThan(0.6);
  });
  it("stretches to the ball and not the way he runs, when he gets to it", () => {
    const c = (ahead: number, right: number, ends = "caught") => ({ ends, at3: { ahead, right, high: 0.5 }, body: { dir: 0.2 } }) as unknown as Parameters<typeof stretches>[1];
    expect(stretches(0.2, c(0.5, 0.5))).toBeCloseTo(0.2 + Math.PI / 4);
    expect(stretches(0.2, c(0.5, 0.5, "short"))).toBe(0.2);
    expect(stretches(0.2, null)).toBe(0.2);
  });
  it("is flat at once, has it as the ball is there, is down as the rules have him down, and never goes back", () => {
    for (const d of Object.values(DIVES)) for (const lead of [null, 0.02, 0.13, 0.3, 0.5]) {
      let was = -1;
      for (let t = 0; t < 1.4; t += 1 / 60) {
        const f = frameOf(d, t, lead, 0.6);
        expect(f).toBeGreaterThanOrEqual(was);
        was = f;
      }
      expect(frameOf(d, 0.6, lead, 0.6)).toBeCloseTo(d.down);
      if (lead && lead > 0.1) expect(frameOf(d, lead, lead, 0.6)).toBeCloseTo(d.contact);
      expect(was).toBe(d.frames - 1);
    }
  });
  it("falls short of his place for a ball that is nearer than his hands are drawn, all of it as it is there, never in a leap, and has made it up as he stands", () => {
    const tall = 2.9, d = DIVES["dvAhead"]!, h = handsOf(d, false), near = 0.45 * tall, show = new DiveShow("dvAhead", false, 0, 0.7, 0);
    const c = { n: 1, ends: "caught", t: 0.3, press: 0, body: { x: 0, y: 0, dir: 0, way: 0 }, ball: { x: h.right * tall, y: h.ahead * tall - near } };
    const r = { doing: "dvAhead", show: (id: string) => ((r.doing = id), true), seek() {} }, m = { tall, leap: {}, contact: c, ground: null, down: 0 } as unknown as Parameters<DiveShow["falls"]>[0] & { leap: object | null; down: number; ground: unknown };
    let was: readonly number[] = [0, 0], at30 = 0;
    for (let i = 1; i <= 110; i++) {
      const t = i / 60;
      if (t > 0.7) (m.leap = null), (m.down = 1);
      if (t > 1) m.ground = { up: 1.5 } as never;
      show.falls(m, t, 1 / 60), show.step(r, m, t, 1 / 60);
      expect(Math.hypot(show.short[0] - was[0]!, show.short[1] - was[1]!)).toBeLessThan(0.17);
      was = [...show.short];
      if (i === 19) at30 = show.short[1];
    }
    expect(at30).toBeCloseTo(-near, 1);
    expect(Math.hypot(...show.short)).toBeLessThan(0.05);
  });
  it("lies there as long as the rules have him down, then gets up; quicker when he jumps up", () => {
    for (const wants of ["stick", "jump"] as const) {
      const m = newMan({ id: "a", side: "o", tall: 3, x: 20, y: 5, spd: 80, acc: 80, agi: 80, spring: 97, hands: 97, hold: 80 }), w = newAir([m]);
      Object.assign(m, { vy: 7, stick: [0, 1], dir: 0 });
      leap(w, m, "dive");
      const one = diveFor(m.leap!.way - m.dir, 0, null), show = new DiveShow(one.id, one.flip, m.leap!.at, m.leap!.len, m.leap!.way), did: string[] = [];
      const r = { doing: "", show: (id: string) => (did.push(id), (r.doing = id), true), seek: () => undefined };
      show.begin(r, false);
      m.stick = [0, 0];
      let i = 0;
      for (; i < 240; i++) {
        if (i === 60) wants === "jump" ? leap(w, m, "jump") : (m.stick = [0, 1]);
        stepAir(w);
        if (!show.step(r, m, w.t, 1 / 60)) break;
      }
      expect(did[0]).toBe(one.id);
      expect(did.at(-1)).toMatch(/^d[uq]/);
      expect(i).toBeLessThan(240);
    }
  });
});
