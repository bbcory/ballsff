import { describe, expect, it } from "vitest";
import { LEAP } from "@/lib/rebuild/play/air";
import { FIRST, firstOver, type FirstSeen, firstWord, isFirst, nothingDone, playing } from "./first";

const ball = (left: number, over: Partial<FirstSeen> = {}): FirstSeen => ({ phase: "air", flying: true, end: null, me: { x: 0, y: 0, leap: null }, free: { t: 10, ball: { aim: { x: 0, y: 8, t: 10 + left } } }, carry: null, ...over });
const near = { x: 0, y: 7.5, leap: null };
describe("the words of a first go", () => {
  it("says run, then jump in time for a thumb, then nothing once he has jumped", () => {
    const done = nothingDone();
    expect(firstWord(ball(1.6), done)).toBe("run");
    expect(firstWord(ball(1.2, { me: near }), done)).toBeNull();
    expect(firstWord(ball(LEAP.jump.peak + FIRST.sees - 0.01, { me: near }), done)).toBe("jump");
    expect(firstWord(ball(0.2, { me: { ...near, leap: { kind: "jump" } } }), done)).toBeNull();
    expect(firstWord(ball(1.6), done)).toBeNull();
    expect(firstWord(ball(LEAP.jump.peak + 0.2, { me: near }), done)).toBeNull();
  });
  it("doesn't tell him to jump where a jump gets nothing", () => {
    expect(firstWord(ball(0.4), nothingDone())).toBe("run");
    for (const needs of ["feet", "dive"] as const) {
      const s = ball(0.4, { me: near });
      s.free.ball!.needs = needs;
      expect(firstWord(s, nothingDone())).toBeNull();
    }
  });
  it("tells him to cut before the throw where running decides, until the passer has seen him open", () => {
    const done = nothingDone(), before = (since: number, sawOpen: boolean | null = null) => ({ ...ball(2), flying: false, since, sawOpen });
    expect(firstWord(before(1), nothingDone())).toBeNull();
    expect(firstWord(before(0.1), done, true)).toBeNull();
    expect(firstWord(before(1), done, true)).toBe("cut");
    expect(firstWord(before(1.4, true), done, true)).toBeNull();
    expect(firstWord(before(1), done, true)).toBeNull();
  });
  it("comes again on the next ball for what he hasn't done", () => {
    const done = nothingDone();
    expect(firstWord(ball(1.6), done)).toBe("run");
    expect(firstWord(ball(1.6, { flying: false, end: {} }), done)).toBeNull();
    expect(firstWord(ball(1.5), done)).toBe("run");
  });
  it("sends him in with it, until he runs", () => {
    const done = nothingDone(), run = (yards: number, over: string | null = null) => ball(0, { flying: false, end: {}, carry: { yards, over } });
    expect(firstWord(run(0), done)).toBe("take");
    expect(firstWord(run(FIRST.takes), done)).toBeNull();
    expect(firstWord(run(0), done)).toBeNull();
    const other = nothingDone();
    expect(firstWord(run(1, "tackled"), other)).toBeNull();
  });
  it("is only ever the first go, also when that brought nothing", () => {
    const m = new Map<string, string>(), s = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
    expect(isFirst(0, s)).toBe(true);
    expect(isFirst(3, s)).toBe(false);
    firstOver(s);
    expect(isFirst(0, s)).toBe(false);
    expect(isFirst(0, { getItem: () => { throw new Error("no"); }, setItem: () => undefined })).toBe(true);
  });
  it("knows when a ball is being played: from the snap, through the run, until it is over", () => {
    const at = (phase: string, end: unknown, carry: FirstSeen["carry"]) => playing({ phase, end, carry });
    expect([at("pre", null, null), at("drop", null, null), at("air", null, null), at("run", {}, { yards: 2, over: null }), at("run", {}, { yards: 9, over: "touchdown" }), at("dead", {}, null)]).toEqual([false, true, true, true, false, false]);
  });
});
