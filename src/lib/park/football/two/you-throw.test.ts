import { afterEach, expect, it } from "vitest";
import { L, play } from "../../../../../scripts/air/feel";
import { pairLine } from "../../../../../scripts/air/two";
import { qbDown, qbDrives } from "../../../../../scripts/air/two-qb";
import { makeRng } from "@/lib/games/rng";
import { setParkField } from "@/lib/park/field";
import { TWO } from "@/lib/rebuild/play/two-on-two";
import { HARD, YOURS, YouThrow } from "@/lib/rebuild/play/you-throw";
import { driveAfter, hardOf, newDrive, twoOnTwo } from "./drive";
import { YOU_THROW } from "./you-throw";

afterEach(() => setParkField(null));
const one = (n = 1) => (setParkField("lot"), twoOnTwo({ off: L[0]!, def: pairLine(0), play, rng: makeRng(n) }, newDrive(), "B", "throw") as YouThrow), steps = (s: YouThrow, secs: number) => { for (let i = 0; i < secs * 60; i++) s.step(); };
it("is on, and one line turns it off", () => expect(YOU_THROW.on).toBe(true));
it("he is the quarterback until the ball is gone, then the man it goes to; the thumb he still holds doesn't take that one along", () => {
  for (const side of ["left", "right"] as const) {
    const s = one();
    s.snap();
    expect(s.me).toBe(s.you);
    expect(s.throwTo2(side, true)).toBe(false);
    steps(s, 0.6);
    const m = s.man(side), other = s.man(side === "left" ? "right" : "left");
    s.run(1, 0);
    expect(s.press("jump")).toBe(false);
    expect(s.throwTo2(side, true)).toBe(true);
    expect(s.passer.throws!.at - s.t).toBeCloseTo(YOURS.winds, 2);
    steps(s, YOURS.winds + 0.05);
    expect(s.me).toBe(m);
    expect(s.wr).toBe(m);
    expect(s.mate).toBe(other);
    const to = s.free.ball!.aim, far = () => Math.hypot(to.x - m.x, to.y - m.y), was = far();
    s.run(1, 0);
    steps(s, 0.4);
    expect(far()).toBeLessThan(was);
    // (Let go and pushed again: now it is his.)
    s.run(0, 0), s.run(0, -1);
    steps(s, 0.3);
    expect(m.vy).toBeLessThan(0);
  }
});
it("the one who rushes is one of theirs, waits for the count, and brings him down where he stands; with the ball over the line he runs himself", () => {
  const s = one();
  expect(s.rushMan.id).toMatch(/^night/);
  s.snap();
  steps(s, YOURS.rush.count - 0.1);
  expect(Math.hypot(s.rushMan.vx, s.rushMan.vy)).toBeLessThan(0.1);
  steps(s, 5);
  expect(s.kept).toBe(true);
  expect(s.passer).toMatchObject({ does: "down", hit: { by: s.rushMan.id } });
  expect(driveAfter(newDrive(), s)!.toGo).toBeGreaterThan(newDrive().toGo);
  const r = one(2);
  r.snap();
  steps(r, TWO.snap + 0.05);
  for (let i = 0; i < 90 && !r.kept; i++) r.run(-0.6, 1), r.step();
  expect(r.passer.does).toBe("runs");
  expect(r.throwTo2("left", false)).toBe(false);
  expect(r.me).toBe(r.you);
});
it("skill decides", () => {
  const td = (w: "good" | "average" | "random") => ((e) => e.filter((d) => d.over === "touchdown").length / e.length)(qbDrives(w, 40, 2).ends), [g, a, r] = [td("good"), td("average"), td("random")];
  expect(g).toBeGreaterThan(a + 0.08);
  expect(a).toBeGreaterThan(r + 0.3);
  void qbDown;
}, 60000);
it("hit as he throws: the ball goes, he goes down after it, and the picture stays with him that long", () => {
  for (let n = 1; n < 30; n++) {
    const s = one(n);
    s.snap();
    while (s.gone0 && !s.end && s.t < 8) {
      if (s.rushTells && s.rushTells.t > 0.2) s.throwTo2("left", false);
      s.step();
    }
    if (s.kept || !s.passer.hit) continue;
    expect([s.passer.does === "down", s.justThrew]).toEqual([false, true]);
    steps(s, 0.2);
    expect([s.passer.does, s.justThrew]).toEqual(["down", true]);
    steps(s, 0.3);
    expect(s.justThrew).toBe(false);
    return;
  }
  throw new Error("never hit");
});
it("his first drives are kind until he scores; then a step for every touchdown in a row, and stopped he is on the first step again", () => {
  const d = newDrive(), td = { ...d, tds: 1, over: "touchdown" as const };
  expect(hardOf(d)).toBe(0);
  expect(hardOf(newDrive({ ...d, over: "stopped" }))).toBe(0);
  expect(hardOf(newDrive(td))).toBe(2);
  expect(hardOf(newDrive({ ...newDrive(td), over: "stopped" }))).toBe(1);
  for (let i = 1; i < HARD.length - 1; i++) expect([HARD[i + 1]!.count < HARD[i]!.count, HARD[i + 1]!.late < HARD[i]!.late, HARD[i + 1]!.good > HARD[i]!.good]).toEqual([true, true, true]);
});
it("a ball is only jumped by the corner of a man who wasn't gold as he threw it, nor just before", () => {
  setParkField("lot");
  let jumped = 0, gold = 0;
  for (let n = 0; n < 60; n++) {
    const s = twoOnTwo({ off: L[0]!, def: pairLine(0), play, rng: makeRng(n) }, { ...newDrive(), tds: 1, n: n % 6 }, "B", "throw") as YouThrow;
    let last = -9;
    s.snap();
    const m = s.man(n % 2 ? "left" : "right"), at = 1 + (n % 10) * 0.12;
    while (s.gone0 && !s.end) {
      if (s.isOpen(m)) last = s.passer.throws ? last : s.t;
      if (s.t >= at) s.throwTo2(m === s.man("left") ? "left" : "right", false);
      const asked = s.passer.throws ? s.passer.throws.at - YOURS.winds : null;
      s.step();
      if (asked !== null && !s.gone0 && !s.kept) (asked - last <= YOURS.just - 0.05 ? (gold++, expect(s.cb!.reads).toBeFalsy()) : s.cb!.reads && jumped++);
    }
  }
  expect(gold).toBeGreaterThan(5);
  expect(jumped).toBeGreaterThan(0);
});
