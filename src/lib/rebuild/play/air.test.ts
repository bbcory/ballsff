import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { makeRng } from "@/lib/games/rng";
import { autoDepth, lineupFrom } from "../depth";
import type { RebuildPack } from "../pack";
import { newSave, rosterOf } from "../season";
import { feetAt, leap, LEAP, newAir, newMan, stepAir, throwBall, type Body } from "./air";
import { AirPractice, ORDER, practiceLos } from "./air-practice";
import { setParkField } from "@/lib/park/field";
import { ALL_PLAYS } from "./design";

const body = (id: string, side: "o" | "d", x = 20, y = 0, v = 80): Body => ({ id, side, tall: 3, x, y, spd: v, acc: v, agi: v, spring: v, hands: v, hold: v });
/** A ball coming down on a man who stands under it, met over his head; he presses this long before. */
const drop = (press: number | null, men = [newMan(body("a", "o"))], foePress: number | null = null) => {
  const w = newAir(men);
  throwBall(w, { x: 20, y: -20, z: 3 }, { x: 20, y: 0.3, z: 4.3 }, 1.6);
  for (let i = 0; i < 200 && !w.held && !w.dead; i++) {
    const left = 1.6 - w.t;
    // (One press each.)
    if (press !== null && left <= press) (leap(w, men[0]!, "jump"), (press = null));
    if (foePress !== null && men[1] && left <= foePress) (leap(w, men[1], "jump"), (foePress = null));
    stepAir(w);
  }
  return w;
};

describe("free football: the ball in the air", () => {
  it("a jump runs by one clock, and ratings only change how high it goes", () => {
    const high = [60, 97].map((v) => {
      const m = newMan(body("a", "o", 20, 0, v)), w = newAir([m]);
      leap(w, m, "jump");
      let top = 0, at = 0;
      while (m.leap) (stepAir(w), m.up > top && ([top, at] = [m.up, w.t]));
      expect(at).toBeCloseTo(LEAP.jump.peak, 1);
      expect(w.t).toBeCloseTo(LEAP.jump.len, 1);
      return top;
    });
    expect(high[1]).toBeGreaterThan(high[0]! + 0.3);
    expect(feetAt({ kind: "jump", at: 0, speed: 0, top: 1, len: 0.75, from: 0, meets: null }, 0.02)).toBe(0);
  });
  it("over his head it takes a jump at the right moment; what then falls right to him he still takes with his arms up, and nothing beside him", () => {
    expect(drop(0.27).events).toContain("hands:a:snap:2");
    expect(drop(null).events).toContain("hands:a:snap:1");
    // (A yard and a half past him it comes down out of reach: only the jump gets there.)
    const past = (press: number | null) => { const m = newMan(body("a", "o", 20, -2.6)); m.vy = press === null ? 0 : m.top * 0.7; return drop(press, [m]).held; };
    expect([past(0.3), past(null)]).toEqual(["a", null]);
  });
  it("every jump ends in one word: how good the snap was, or that there was nothing", () => {
    expect(drop(0.27).events.some((e) => e === "hands:a:snap:2")).toBe(true);
    const w = newAir([newMan(body("a", "o"))]);
    leap(w, w.men[0]!, "jump");
    for (let i = 0; i < 60; i++) stepAir(w);
    expect(w.events).toEqual(["up:a:jump", "hands:a:nothing", "land:a:clean"]);
  });
  it("from a standstill he gets less high than on the run", () => {
    const top = (vy: number) => { const m = newMan(body("a", "o")), w = newAir([m]); m.vy = vy; leap(w, m, "jump"); return m.leap!.top; };
    expect(top(0) / top(8)).toBeCloseTo(LEAP.still, 2);
  });
  it("two men up for it: the better timed one has it, on either side", () => {
    const two = () => [newMan(body("a", "o", 20, 0)), newMan(body("b", "d", 20.8, 0.2))];
    expect(drop(0.26, two(), 0.02).held).toBe("a");
    expect(drop(0.02, two(), 0.26).held).toBe("b");
  });
  it("with a corner on him, the right moment is what gets him the ball, and a Park field holds the practice", () => {
    setParkField("lot");
    const save = newSave(JSON.parse(readFileSync("public/rebuild-data/nfl.v7.json", "utf8")) as RebuildPack, 6, 0, 3), L = [6, 20].map((t) => lineupFrom(autoDepth(rosterOf(save, t)), rosterOf(save, t)));
    const play = ALL_PLAYS.find((p) => p.kind === "pass" && (!p.form || p.form === "spread"))!;
    expect(practiceLos()).toBeGreaterThan(50);
    const caught = (late: number) => {
      let n = 0;
      for (let i = 0; i < 30; i++) {
        const s = new AirPractice({ off: L[0]!, def: L[1]!, play, los: practiceLos(), rng: makeRng(i + 1) }, "covered", (["deep", "fade", "shoulder"] as const)[i % 3]!, i % 2 ? 1 : -1);
        s.snap();
        for (let k = 0, up = false; k < 900 && !s.end; k++) {
          const b = s.free.ball, m = s.me;
          if (!b) s.run(0, 0.7);
          else {
            const dx = b.aim.x - m.x, dy = b.aim.y - m.y, d = Math.hypot(dx, dy), g = d < 0.2 ? 0 : Math.min(1, d / 1.2) / d;
            s.run(dx * g, dy * g);
            if (!up && b.aim.t - s.free.t <= 0.35 - late) (up = true), s.press("jump");
          }
          s.step();
        }
        if (s.end?.kind === "caught" || s.end?.kind === "saved") n++;
      }
      return n / 30;
    };
    const [right, early, much] = [caught(0), caught(-0.1), caught(-0.3)];
    setParkField(null);
    expect(right).toBeGreaterThan(0.75);
    expect(early).toBeLessThan(right - 0.2);
    expect(much).toBeLessThan(0.25);
  });
  it("his legs are his: any way at any time, and he is at speed in under a second", () => {
    const m = newMan(body("a", "o")), w = newAir([m]);
    for (const [x, y] of [[0, 1], [1, 0], [0, -1], [-1, 0]] as const) {
      m.stick = [x, y];
      for (let i = 0; i < 60; i++) stepAir(w);
      expect(Math.hypot(m.vx - x * m.top, m.vy - y * m.top)).toBeLessThan(0.2);
    }
  });
  it("the ground has an end: he stops there and can turn round", () => {
    const m = newMan(body("a", "o")), w = newAir([m], { left: 0, right: 40, far: 30 });
    m.stick = [0.7, 0.7];
    for (let i = 0; i < 600; i++) stepAir(w);
    expect([m.x, m.y]).toEqual([39.6, 29.6]);
    expect([m.vx, m.vy].every((v) => v < 1)).toBe(true);
    m.stick = [0, -1];
    for (let i = 0; i < 60; i++) stepAir(w);
    expect(m.y).toBeLessThan(26);
  });
  it("a dive goes as far as the ball needs: standing on the spot he goes down on it, a stride away he gets there", () => {
    for (const [y, vy] of [[0, 0], [-1.6, 6]] as const) {
      const m = newMan(body("a", "o", 20, y)), w = newAir([m]);
      m.vy = vy;
      m.stick = vy ? [0, 0.7] : [0, 0];
      throwBall(w, { x: 20, y: -18, z: 3 }, { x: 20, y: 0.6, z: 0.6 }, 1.2);
      m.y = y - vy * 0.9;
      while (!w.held && !w.dead) (1.2 - w.t <= 0.3 && leap(w, m, "dive"), stepAir(w));
      expect(w.held, `from ${y}`).toBe("a");
    }
  });
  it("a man who was there first keeps his place when somebody runs into him", () => {
    const [still, runs] = [newMan(body("a", "o", 20, 0)), newMan(body("b", "d", 20, -3))], w = newAir([still, runs]);
    [runs.vy, runs.stick] = [9, [0, 1]];
    for (let i = 0; i < 30; i++) (i === 14 && (runs.stick = [0, 0]), stepAir(w));
    expect(Math.abs(still.y)).toBeLessThan(1);
    expect(w.events.some((e) => /^bump:.*:2$/.test(e))).toBe(true);
  });
  it("alone, hands on the ball are a catch whenever he jumped, and nothing bounces off them", () => {
    for (const press of [0.6, 0.5, 0.35, 0.2, 0.12]) {
      const w = drop(press);
      expect(w.held, `pressed ${press}`).toBe("a");
      expect(w.events.some((e) => /:(off|bobble)$/.test(e))).toBe(false);
    }
  });
  it("a dive flies: a good deal farther than a jump, and DIVE in a jump lays him out too", () => {
    const far = (how: "jump" | "dive" | "both", past: number) => {
      const m = newMan(body("a", "o", 20, 0)), w = newAir([m]);
      [m.vy, m.stick] = [m.top, [0, 1]];
      const y = m.top * 0.5 + past;
      throwBall(w, { x: 20, y: -22, z: 3 }, { x: 20, y, z: 1.25 }, 2.3);
      while (w.t < 1.8) (stepAir(w), ([m.y, m.vy] = [0, m.top]));
      leap(w, m, how === "dive" ? "dive" : "jump");
      while (!w.held && !w.dead) (how === "both" && w.t > 2 && leap(w, m, "dive"), stepAir(w));
      return w.held === "a";
    };
    expect([far("jump", 1), far("jump", 3.8), far("dive", 4.8), far("both", 3.3)]).toEqual([true, false, true, true]);
  });
  it("at chest height he takes what comes within an arm's length, without a press", () => {
    const at = (side: number) => {
      const m = newMan(body("a", "o", 20, 0)), w = newAir([m]);
      throwBall(w, { x: 20 + side, y: 14, z: 2 }, { x: 20 + side, y: -1, z: 1.8 }, 0.9);
      while (!w.held && !w.dead) stepAir(w);
      return w.held;
    };
    expect([at(0), at(1), at(2.6)]).toEqual(["a", "a", null]);
  });
  it("a longer ball floats: it is up longer, not higher", () => {
    const top = (time: number) => { const w = newAir([]); throwBall(w, { x: 0, y: 0, z: 3 }, { x: 0, y: 30, z: 3 }, time); let z = 0; while (!w.dead) (stepAir(w), (z = Math.max(z, w.ball!.z))); return z; };
    expect(top(2.6)).toBeCloseTo(top(2), 0);
  });
  it("the same presses give the same ball, and every throw comes to an end", () => {
    const save = newSave(JSON.parse(readFileSync("public/rebuild-data/nfl.v7.json", "utf8")) as RebuildPack, 6, 0, 3), L = [6, 20].map((t) => lineupFrom(autoDepth(rosterOf(save, t)), rosterOf(save, t)));
    const play = ALL_PLAYS.find((p) => p.kind === "pass" && (!p.form || p.form === "spread"))!;
    for (const mode of ["alone", "covered", "corner"] as const)
      ORDER.forEach((kind, n) => {
        const go = () => {
          const s = new AirPractice({ off: L[0]!, def: L[1]!, play, los: 25, rng: makeRng(n + 1) }, mode, kind, n % 2 ? 1 : -1);
          s.snap();
          for (let i = 0; i < 600 && !s.end; i++) (s.run(0, mode === "corner" ? -0.5 : 1), i === 150 && s.press("jump"), s.step());
          return JSON.stringify([s.end, s.t, s.free.events]);
        };
        const one = go();
        expect(JSON.parse(one)[0], `${mode} ${kind}`).not.toBeNull();
        expect(go()).toBe(one);
      });
  });
});
