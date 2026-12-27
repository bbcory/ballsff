import { describe, expect, it } from "vitest";
import { run } from "../../../../scripts/air/on";
import { THUMBS } from "../../../../scripts/air/goals";
import { bring, BRING, settle, type Contact } from "./contact";
import { LEAP, leap, newAir, newMan, press, stepAir, throwBall, type Man } from "./air";

const man = (id = "a", x = 20, y = 0, side: "o" | "d" = "o"): Man => newMan({ id, side, tall: 3, x, y, spd: 85, acc: 85, agi: 85, spring: 80, hands: 80, hold: 80 });

describe("the contact", () => {
  it("what is announced is what happens, at its moment; and nobody ever jumps from one place to another", () => {
    for (const [thumb, level] of [[THUMBS.good, 0.5], [THUMBS.first, 0.9]] as const) {
      let last: Contact | null = null, n0 = 0, seen = 0;
      const o = run(40, 7, 15, thumb, level, undefined, (s) => {
        const w = s.free;
        for (const e of w.events.slice(n0)) {
          if (!e.startsWith(`hands:${s.me.id}:`) || /nothing/.test(e)) continue;
          seen++;
          expect(last, e).not.toBeNull();
          expect(last!.ends).toBe(/snap/.test(e) ? "caught" : "bobbled");
          expect(Math.abs(w.t - last!.t)).toBeLessThan(0.02);
        }
        n0 = w.events.length;
        last = s.me.contact;
      });
      expect(o.k).toBe(40);
      expect(seen).toBeGreaterThan(20);
      expect(o.jump).toBeLessThan(0.35);
    }
  });
  it("a moved thumb doesn't change it, a new press does", () => {
    const m = man(), w = newAir([m]);
    throwBall(w, { x: 20, y: -20, z: 3 }, { x: 20, y: 0.4, z: 4 }, 1.5);
    while (w.t < 1.25) stepAir(w);
    leap(w, m, "jump");
    stepAir(w);
    const c = m.contact!;
    expect([c.ends, c.stance]).toEqual(["caught", "jump"]);
    m.stick = [1, 0];
    stepAir(w);
    expect(m.contact!.n).toBe(c.n);
    stepAir(w), stepAir(w), stepAir(w);
    leap(w, m, "dive");
    stepAir(w);
    expect(m.contact!.n).not.toBe(c.n);
    expect(m.contact!.stance).toBe("stretch");
  });
  it("the drawing can have him brought to it, but no farther than it may", () => {
    const m = man(), w = newAir([m]);
    throwBall(w, { x: 20, y: -20, z: 3 }, { x: 20, y: 0.4, z: 2 }, 1.2);
    while (!m.contact) stepAir(w);
    const had = m.brought, [x, y] = [m.x, m.y], [dx, dy] = bring(w, m, 2, 0);
    expect(Math.hypot(dx, dy)).toBeCloseTo(BRING - had, 5);
    // (Asked again, at the last moment too: nothing more, and no jerk.)
    expect(Math.hypot(...bring(w, m, 1, 0))).toBeCloseTo(0, 5);
    while (!w.held && !w.dead) stepAir(w);
    expect(w.held).toBe("a");
    expect(Math.hypot(m.x - x, m.y - y)).toBeLessThan(BRING + 0.05);
  });
});
describe("a ball from behind", () => {
  it("is taken in front of him, not behind his ear", () => {
    const m = man(), w = newAir([m]);
    [m.vy, m.stick] = [m.top * 0.9, [0, 0.9]];
    throwBall(w, { x: 20, y: -16, z: 3 }, { x: 20, y: m.top * 0.9 * 2 + 0.6, z: 2.3 }, 2);
    while (!w.held && !w.dead) stepAir(w);
    expect(w.held).toBe("a");
    expect(m.contact!.way).toBe("away");
    expect(m.contact!.at3.ahead).toBeGreaterThan(0.12);
  });
});
describe("a jump", () => {
  it("takes the ball at the top of his reach, over his forehead: not behind his head, not at his chest", () => {
    const high: number[] = [], ahead: number[] = [];
    let end: unknown = null;
    run(60, 2, 60, THUMBS.good, 0.5, undefined, (s) => {
      if (!s.end || s.end === end) return;
      end = s.end;
      const c = s.me.contact;
      // (The balls that are thrown for a jump: one over his shoulder comes at his head, and there he takes it.)
      if (s.end.kind === "caught" && c?.stance === "jump" && ["deep", "fade", "short"].includes(s.kind)) high.push(c.at3.high), ahead.push(c.at3.ahead);
    });
    const at = (a: number[], p: number) => [...a].sort((x, y) => x - y)[Math.floor(p * a.length)]!;
    expect(high.length).toBeGreaterThan(20);
    expect(at(high, 0.5)).toBeGreaterThan(1.08);
    expect(at(high, 0.5)).toBeLessThan(1.22);
    expect(at(high, 0.1)).toBeGreaterThan(1);
    // (One in three he takes over his head, a little behind it: brought.ts.)
    expect(at(ahead, 0.1)).toBeGreaterThan(-0.15);
    expect(at(ahead, 0.5)).toBeGreaterThan(0.05);
  });
});
describe("brought at the last moment", () => {
  it("he gets only what a man can go in that time", () => {
    const m = man(), w = newAir([m]);
    throwBall(w, { x: 20, y: -20, z: 3 }, { x: 20, y: 0.4, z: 2 }, 1.2);
    while (!m.contact || m.contact.t - w.t > 0.05) stepAir(w);
    expect(Math.hypot(...bring(w, m, 0.6, 0))).toBeLessThan(0.21);
  });
});
describe("the feel", () => {
  it("off the ground two pictures after the press", () => {
    const m = man(), w = newAir([m]);
    leap(w, m, "jump");
    stepAir(w), stepAir(w);
    stepAir(w);
    expect(m.up).toBeGreaterThan(0.05);
  });
  it("a press a little too early is done as soon as it can be; one much too early is forgotten", () => {
    const again = (left: number) => {
      const m = man(), w = newAir([m]);
      leap(w, m, "jump");
      while (LEAP.jump.len - w.t > left) stepAir(w);
      press(w, m, "jump");
      for (let i = 0; i < 40; i++) stepAir(w);
      return w.events.filter((e) => e.startsWith("up:")).length;
    };
    expect([again(0.2), again(0.45)]).toEqual([2, 1]);
  });
  it("after a dive he is running again within half a second of landing, stays down with the thumb off, and JUMP gets him up", () => {
    const up = (stick: [number, number], jump = false) => {
      const m = man(), w = newAir([m]);
      m.stick = [0, 1];
      leap(w, m, "dive");
      m.stick = stick;
      while (m.leap) stepAir(w);
      const t = w.t;
      if (jump) stepAir(w), press(w, m, "jump");
      while (m.down > 0) stepAir(w);
      return w.t - t;
    };
    expect(up([0, 1])).toBeLessThan(0.55);
    expect(up([0, 0])).toBeGreaterThan(1.2);
    expect(up([0, 0], true)).toBeLessThan(0.3);
  });
});
describe("the thumb on his feet", () => {
  const go = (stick: [number, number], left: number) => {
    const m = man(), w = newAir([m]);
    throwBall(w, { x: 20, y: -20, z: 3 }, { x: 20, y: 8, z: 2 }, 1.2);
    while (!m.contact || m.contact.t - w.t > left) (m.stick = [0, 0.8]), stepAir(w);
    const n = m.contact.n;
    m.stick = stick;
    stepAir(w), stepAir(w);
    return { same: m.contact?.n === n, m, w };
  };
  it("counts at once when it points clearly away, not when it is let go or roughly right, nor in the last moment", () => {
    expect(go([1, 0], 0.3).same).toBe(false);
    expect(go([0, 0], 0.3).same).toBe(true);
    expect(go([0.6, 0.8], 0.3).same).toBe(true);
    expect(go([0, -1], 0.08).same).toBe(true);
  });
});
describe("at the end of the field", () => {
  it("a thumb pushed toward the end still gets him up at once after a dive", () => {
    const ups: number[] = [];
    let last: number | null = null;
    run(24, 3, 24, THUMBS.good, 0.5, undefined, (s) => {
      const g = s.me.ground;
      if (g) last = g.at;
      else if (last !== null) ups.push(s.free.t - last), (last = null);
    });
    expect(ups.length).toBeGreaterThan(4);
    expect(Math.max(...ups)).toBeLessThan(0.55);
  });
});
describe("a dive and a pair in the air", () => {
  it("he keeps facing as he did, flies where the thumb points, and slides on a little on the grass", () => {
    const m = man(), w = newAir([m]);
    [m.vy, m.stick] = [8, [1, 0]];
    leap(w, m, "dive");
    expect([m.dir, Math.round(m.leap!.way * 100)]).toEqual([0, 157]);
    while (m.leap) stepAir(w);
    const x = m.x;
    m.stick = [0, 0];
    for (let i = 0; i < 20; i++) stepAir(w);
    expect(m.x - x).toBeGreaterThan(0.5);
    expect(m.dir).toBe(0);
  });
  it("each knows the other, how it ends for him, and how both come down", () => {
    let pairs = 0, higher = 0, n0 = 0, most = 0;
    const said = new Map<string, string>(), was = new Map<string, number>();
    run(40, 11, 0, THUMBS.good, 0.5, undefined, (s) => {
      const w = s.free, [a, b] = [s.wr, s.cb!];
      for (const m of [a, b]) {
        if (m.leap && was.has(m.id)) most = Math.max(most, Math.abs(m.up - was.get(m.id)!));
        was.set(m.id, m.up);
      }
      for (const e of w.events.slice(n0)) {
        const who = /^hands:(.+):(snap|pick)/.exec(e)?.[1];
        if (who && a.leap && b.leap && a.contact && b.contact) {
          pairs++;
          const [m, o] = who === a.id ? [a, b] : [b, a];
          if (m.up >= o.up) higher++;
          expect(m.contact!.foe!.id).toBe(o.id);
          // (Knocked: he had it away already, and the man gets the loose ball after all.)
          expect(["robbed", "short", "bobbled", "knocked"]).toContain(o.contact!.ends);
          for (const x of [a, b]) said.set(x.id, x.contact!.after);
        }
        const l = /^land:(.+):(clean|stumble|fall)/.exec(e);
        if (l && said.has(l[1]!)) expect({ feet: "clean", stumble: "stumble", down: "fall" }[said.get(l[1]!)!]).toBe(l[2]), said.delete(l[1]!);
      }
      n0 = w.events.length;
    });
    expect(pairs).toBeGreaterThan(8);
    expect(higher / pairs).toBeGreaterThan(0.8);
    expect(most).toBeLessThan(0.26);
  });
});
describe("after the touch", () => {
  it("whoever has just had his hand on the ball still says so two pictures later, and nothing bounces off a man without it", () => {
    let n0 = 0, touches = 0, wrong = 0;
    const wait: { who: string; what: string; at: number }[] = [];
    run(70, 4, 0, THUMBS.first, 0.5, undefined, (s) => {
      const w = s.free;
      for (let i = wait.length - 1; i >= 0; i--) {
        if (w.t - wait[i]!.at <= 0.03) continue;
        const x = wait.splice(i, 1)[0]!, ends = w.men.find((m) => m.id === x.who)?.contact?.ends;
        touches++;
        if (ends !== { snap: "caught", pick: "caught", bobble: "bobbled", swat: "knocked" }[x.what]) wrong++;
      }
      for (const e of w.events.slice(n0)) {
        expect(e).not.toMatch(/:off$/);
        const [, who, what] = /^hands:(.+):(snap|pick|bobble|swat)/.exec(e) ?? [];
        if (who) wait.push({ who, what: what!, at: w.t });
      }
      n0 = w.events.length;
    });
    expect(touches).toBeGreaterThan(50);
    // (One that is caught or tipped again within those two pictures says the new thing.)
    expect(wrong / touches).toBeLessThan(0.04);
  });
});
describe("nothing a body can't do", () => {
  it("nobody goes farther, higher or turns more from one picture to the next than a man can", () => {
    const was = new Map<string, [number, number, number, number]>(), most = [0, 0, 0];
    run(60, 8, 6, THUMBS.first, 0.5, undefined, (s) => {
      for (const e of s.ents) {
        const up = s.free.men.find((m) => m.id === e.id)?.up ?? 0, p = was.get(e.id);
        if (p) [Math.hypot(e.x - p[0], e.y - p[1]), Math.abs(up - p[2]), Math.abs(Math.atan2(Math.sin(e.dir - p[3]), Math.cos(e.dir - p[3])))].forEach((x, i) => (most[i] = Math.max(most[i]!, x)));
        was.set(e.id, [e.x, e.y, up, e.dir]);
      }
    });
    expect(most[0]).toBeLessThan(0.33);
    expect(most[1]).toBeLessThan(0.17);
    expect(most[2]).toBeLessThan(0.5);
  });
});
describe("between two balls", () => {
  it("he keeps the ball until the next throw, the picture turns only while he is on his feet, and nothing is thrown while it turns", () => {
    let had = false, turns = 0, was = 0, off = 0, most = 0, w1 = 1;
    run(24, 6, 12, THUMBS.good, 0.5, undefined, (s) => {
      const w = s.free, b = w.ball, turning = Math.abs(s.heading - was) > 1e-9;
      if (w.held === s.me.id) had = true;
      else if (had) {
        // (It has gone with a flick, to the thrower: nowhere near him, or it is the next one already.)
        had = false;
        expect(w.events.slice(-3).some((e) => e === `flick:${s.me.id}`)).toBe(true);
        expect(Math.hypot(b!.x - s.qb.x, b!.y - s.qb.y)).toBeLessThan(1);
      }
      if (turning) {
        most = Math.max(most, Math.abs(s.heading - was) * 60);
        if (Math.abs(s.heading - was) * 60 > 0.3 && (s.me.down > 0 || s.flying)) off++;
      }
      if (s.way !== w1) (w1 = s.way), turns++;
      was = s.heading;
    });
    expect(off).toBe(0);
    expect(turns).toBeLessThan(10);
    // (Never faster than 90 degrees a second.)
    expect((most * 180) / Math.PI).toBeLessThan(90);
  });
  it("the thumb keeps what it meant while the picture turns, until it is let go or the turn is three quarters over", () => {
    const seen: number[] = [];
    let before = 0, wayBefore = 1;
    run(8, 6, 8, THUMBS.good, 0.5, undefined, (s) => {
      if (s.flying) return;
      if (s.way !== wayBefore && Math.abs(s.heading - before) > 0.4 && Math.abs(s.heading - before) < 2.4) seen.push(s.me.stick[1] * wayBefore);
      if (Math.abs(Math.sin(s.heading)) < 1e-6 && Math.cos(s.heading) * s.way > 0) (wayBefore = s.way), (before = s.heading);
    });
    expect(seen.length).toBeGreaterThan(10);
    expect(Math.min(...seen)).toBeGreaterThanOrEqual(0);
  });
});

describe("two phones", () => {
  const up = (ago: number) => {
    const m = man(), w = newAir([m]);
    [m.vy, m.stick] = [7, [0, 0.72]];
    throwBall(w, { x: 20, y: -20, z: 3 }, { x: 20, y: 11, z: 4.2 }, 1.5);
    const at = Math.round((1.5 - 0.3) * 60);
    for (let i = 0; i < at + ago; i++) stepAir(w);
    leap(w, m, "jump", ago);
    stepAir(w);
    return { m, w };
  };
  it("a press that was on its way for a while puts him where he would be by now", () => {
    const [now, late] = [up(0), up(8)];
    for (let i = 0; i < 8; i++) stepAir(now.w);
    expect(late.w.t).toBeCloseTo(now.w.t, 5);
    expect(late.m.leap!.at).toBeCloseTo(now.m.leap!.at, 5);
    expect(late.m.up).toBeCloseTo(now.m.up, 1);
    expect(late.m.contact!.ends).toBe(now.m.contact!.ends);
    expect(Math.abs(late.m.contact!.t - now.m.contact!.t)).toBeLessThan(0.04);
  });
  it("what the other phone has decided is carried out, until somebody presses", () => {
    const { m, w } = up(0), p = w.plan!;
    expect([p.who, p.what]).toEqual(["a", "snap"]);
    settle(w, null);
    expect([w.plan, m.contact!.ends]).toEqual([null, "short"]);
    settle(w, { ...p, what: "bobble", clean: false });
    expect(m.contact!.ends).toBe("bobbled");
    while (w.t < p.t + 0.02) stepAir(w);
    expect(w.events).toContain("hands:a:bobble");
    // (Then it is decided here again.)
    expect(w.given).toBeUndefined();
  });
});
