import { describe, expect, it } from "vitest";
import { hadBoard, keepBoard } from "./board-keep";

const phone = () => {
  const m = new Map<string, string>();
  const s = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
  return () => s;
};

describe("the board kept on the phone", () => {
  it("is with him again after it was under his arm or under his feet", () => {
    for (const has of ["arm", "riding"] as const) {
      const p = phone();
      keepBoard(has, p);
      expect(hadBoard(p)).toBe(true);
    }
  });
  it("is gone once put away", () => {
    const p = phone();
    keepBoard("arm", p);
    keepBoard("none", p);
    expect(hadBoard(p)).toBe(false);
  });
  it("is no error on a phone that keeps nothing", () => {
    const no = () => { throw new Error("no"); };
    expect(hadBoard(no)).toBe(false);
    expect(() => keepBoard("arm", no)).not.toThrow();
  });
});
