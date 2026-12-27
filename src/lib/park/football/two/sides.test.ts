import { describe, expect, it } from "vitest";
import { coverWord, isNewTo, taught, throwWord, type CoverSeen } from "./sides";

const base: CoverSeen = { phase: "pre", flying: false, end: null, t: 0, me: { x: 0, y: 0, leap: null }, free: { t: 0, ball: null }, carry: null };
describe("park football, two on two: throwing and covering, the words", () => {
  it("he throws: move, then how to throw, and aside when the rusher winds up", () => {
    expect(throwWord({ pre: true, canThrow: false, rushing: false })).toBe("move");
    expect(throwWord({ pre: false, canThrow: true, rushing: false })).toBe("pass");
    expect(throwWord({ pre: false, canThrow: true, rushing: true })).toBe("aside");
    expect(throwWord({ pre: false, canThrow: false, rushing: false })).toBeNull();
  });
  it("he covers: on him, the eyes, the jump, the man with it", () => {
    expect(coverWord(base)).toBe("on");
    expect(coverWord({ ...base, phase: "live", t: 3 })).toBe("eyes");
    const ball = { aim: { x: 0, y: 1, t: 1 } };
    expect(coverWord({ ...base, phase: "air", flying: true, free: { t: 0.35, ball } })).toBe("jump");
    expect(coverWord({ ...base, phase: "air", flying: true, free: { t: 0, ball: { aim: { x: 20, y: 20, t: 2 } } } })).toBeNull();
    expect(coverWord({ ...base, phase: "run", carry: { over: null } })).toBe("stop");
    expect(coverWord({ ...base, end: {} })).toBeNull();
  });
  it("says them until his first drive of that side is over", () => {
    const m = new Map<string, string>(), s = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
    expect(isNewTo("throw", s)).toBe(true);
    taught("throw", s);
    expect([isNewTo("throw", s), isNewTo("cover", s)]).toEqual([false, true]);
  });
});
