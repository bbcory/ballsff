import { beforeAll, describe, expect, it } from "vitest";
import { makeRng } from "@/lib/games/rng";
import type { CareerPlayer, HoopsPos } from "../../contract";
import type { Kit } from "../../core";
import { EVENTS } from "./draft";
import { DrillThumb } from "./drill-thumb";
import { Drill, DRILL_PLAY, drillIdOf, type DrillId } from "./drills";
import { begin, testKit } from "./testkit";
import { DRILLS } from "./week";

let k: Kit;
beforeAll(() => {
  k = testKit();
});
const ALL = Object.keys(DRILL_PLAY) as DrillId[];
const him = (i: number, up: number, pos: HoopsPos = (["PG", "SG", "SF", "PF", "C"] as const)[i % 5]!): CareerPlayer => begin(k, { seed: i + 1, pos, build: i % 6, up }).player;
function play(kind: DrillId, p: CareerPlayer, seed: number, skill: number) {
  const d = new Drill(kind, p, seed);
  const t = new DrillThumb(d, makeRng(seed * 31 + 5), skill);
  let n = 0;
  while (!d.over && n++ < 60 * 200) {
    t.press();
    d.tick();
  }
  return { d, sec: n / 60 };
}
const avg = (kind: DrillId, up: number, skill: number, n = 8) => Array.from({ length: n }, (_, i) => play(kind, him(i, up), i * 7 + 1, skill).d.score()).reduce((a, b) => a + b, 0) / n;

describe("drills", () => {
  it("there is one to play behind every drill and every combine event", () => {
    for (const d of DRILLS) expect(drillIdOf(`drill:${d.id}`), d.id).toBe(d.id);
    for (const e of Object.keys(EVENTS)) expect(drillIdOf(`combine:${e}`), e).toBe(e);
    expect(drillIdOf("workout:post")).toBe("post");
    expect(drillIdOf("drill:nothing")).toBeNull();
  });
  it("each one always finishes, with a score from 0 to 100", { timeout: 60_000 }, () => {
    for (const kind of ALL)
      for (const [i, skill] of [0.1, 0.5, 0.9].entries()) {
        const { d, sec } = play(kind, him(i + 1, i * 12), i + 3, skill);
        expect(d.over, kind).toBe(true);
        expect(d.done.length).toBe(d.def.reps);
        expect(sec, kind).toBeLessThan(110);
        expect(d.score()).toBeGreaterThanOrEqual(0);
        expect(d.score()).toBeLessThanOrEqual(100);
      }
  });
  it("finishes even when nobody touches it", { timeout: 60_000 }, () => {
    for (const kind of ALL) {
      const d = new Drill(kind, him(2, 0), 9);
      for (let i = 0; i < 60 * 200 && !d.over; i++) d.tick();
      expect(d.over, kind).toBe(true);
      // Standing still never earns a good day where he has to do something.
      if (!["slide", "rim", "box"].includes(kind)) expect(d.score(), kind).toBeLessThan(30);
    }
  });
  it("the last shot is against the clock, and the buzzer ends it", () => {
    const d = new Drill("last", him(1, 10), 3);
    const seen = new Set<number>();
    for (let i = 0; i < 60 * 30 && !d.over; i++) {
      d.tick();
      if (d.left !== null) seen.add(d.left);
    }
    expect(d.over).toBe(true);
    expect([Math.max(...seen), Math.min(...seen)]).toEqual([6, 0]);
    expect(d.score()).toBe(0);
  });
  it("scores the same presses the same way", () => {
    for (const kind of ["pull", "pnr", "rim", "box"] as DrillId[]) {
      const p = him(1, 10);
      expect(play(kind, p, 4, 0.6).d.done).toEqual(play(kind, p, 4, 0.6).d.done);
    }
  });
  it("a better thumb does better where timing is the job", { timeout: 60_000 }, () => {
    for (const kind of ["spot", "shoot", "ft", "sprint"] as DrillId[]) expect(avg(kind, 0, 0.95), kind).toBeGreaterThan(avg(kind, 0, 0.1) + 5);
  });
  it("an ordinary day is ordinary: nothing is hopeless and nothing is free", { timeout: 90_000 }, () => {
    for (const kind of ALL) {
      const v = avg(kind, 8, 0.55, 10);
      expect(v, kind).toBeGreaterThan(38);
      expect(v, kind).toBeLessThan(96);
    }
  });
});
