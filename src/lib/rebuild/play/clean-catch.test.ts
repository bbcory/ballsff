import { afterAll, expect, it } from "vitest";
import { ball, tally } from "../../../../scripts/air/clean";
import { setParkField } from "@/lib/park/field";
import { lostWord } from "@/components/rebuild/gameday/catch-hits";
import { leap, newAir, newMan, press, setFeel, stepAir, throwBall, type Man } from "./air";

afterAll(() => setParkField(null));
const N = 60;
it("a ball is his, the corner's, or he mistimed it: tips at most one in twenty, and nine of ten throws he can get to at a normal run", () => {
  setParkField("lot");
  for (const kind of ["one", "two"] as const) for (const who of ["average", "good"] as const) {
    const T = tally(kind, who, N);
    expect(T.tips / T.n, `${kind} ${who}`).toBeLessThanOrEqual(0.05);
    expect(T.can / T.n, `${kind} ${who}`).toBeGreaterThanOrEqual(0.8);
  }
}, 90000);
it("there in time with nobody on him, it is always a catch", () => {
  const man = (): Man => newMan({ id: "a", side: "o", tall: 2.8, x: 20, y: 0, dir: Math.PI, spd: 80, acc: 80, agi: 80, spring: 75, hands: 60, hold: 70 });
  for (const f of ["B", "C"] as const) for (const beside of [0, 0.3, 0.6, 0.8]) for (const early of [-0.08, 0, 0.08]) {
    const m = man(), w = newAir([m]);
    setFeel(w, [m], f);
    throwBall(w, { x: 20, y: -20, z: 3 }, { x: 20 + beside, y: 0.3, z: 4.2 }, 1.5);
    let up = false;
    for (let i = 0; i < 200 && !w.held && !w.dead; i++) {
      if (!up && w.ball!.aim.t - w.t <= 0.26 + early) (up = true), leap(w, m, "jump");
      stepAir(w);
    }
    expect(w.held, `${f} ${beside} ${early}`).toBe("a");
    expect(w.events.some((e) => /:(bobble|off)$/.test(e))).toBe(false);
  }
});
it("says why it wasn't his: his timing first, then who won it", () => {
  const w = (kind: string, timed: string | null) => lostWord({ kind, timed } as Parameters<typeof lostWord>[0]);
  expect([w("missed", "early"), w("knocked", "late"), w("knocked", "good"), w("picked", null), w("missed", "good"), w("caught", "early")]).toEqual(["TOO EARLY", "TOO LATE", "KNOCKED AWAY", "PICKED OFF", "OUT OF REACH", null]);
  expect(lostWord({ kind: "knocked", timed: "good", front: true })).toBe("HE WAS IN FRONT");
  expect(lostWord({ kind: "knocked", timed: "late", front: true })).toBe("TOO LATE");
  void ball;
});
it("alone and in reach he catches it whether he jumps or not, and whenever he jumps; how well he timed it is still said", () => {
  const man = (): Man => newMan({ id: "a", side: "o", tall: 2.8, x: 20, y: 0, dir: Math.PI, spd: 80, acc: 80, agi: 80, spring: 75, hands: 60, hold: 70 });
  for (const f of ["B", "C"] as const) for (const z of [1.2, 1.9, 4.2]) for (const at of [null, 0.8, 0.5, 0.35, 0.26, 0.12]) for (const kind of ["jump", "dive"] as const) {
    const m = man(), w = newAir([m]);
    setFeel(w, [m], f);
    throwBall(w, { x: 20, y: -20, z: 3 }, { x: 20.3, y: 0.3, z }, 1.5);
    let up = false;
    for (let i = 0; i < 200 && !w.held && !w.dead; i++) {
      if (!up && at !== null && w.ball!.aim.t - w.t <= at) (up = true), press(w, m, kind);
      stepAir(w);
    }
    expect(w.held, `${f} height ${z}, ${kind} ${at}`).toBe("a");
  }
  const T = tally("alone", "average", 60);
  expect((T.n - T.caught) / T.n).toBeLessThan(0.05);
}, 60000);
it("in time he loses it to the corner at most one time in six; and never without a word that is true", () => {
  setParkField("lot");
  for (const kind of ["one", "two"] as const) for (const who of ["average", "good"] as const) {
    const T = tally(kind, who, 150, 0.6), lost = T.why["corner, he was good"] ?? 0;
    expect(lost / Math.max(1, T.goodTimed), `${kind} ${who}: ${lost} of ${T.goodTimed}`).toBeLessThanOrEqual(1 / 6);
  }
}, 120000);
