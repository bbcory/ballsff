import { describe, expect, it } from "vitest";
import { faceOf, hairOf } from "./near-far";

describe("the plain ones, near", () => {
  it("have faces of their own, the same every time, inside the builder's range", () => {
    const faces = Array.from({ length: 40 }, (_, n) => faceOf(n % 2 === 0, 30, false, n * 29));
    expect(new Set(faces.map((f) => JSON.stringify(f))).size).toBeGreaterThan(30);
    expect(faceOf(true, 30, false, 7)).toEqual(faceOf(true, 30, false, 7));
    for (const f of faces) for (const v of Object.values(f)) expect(Math.abs(v as number)).toBeLessThanOrEqual(1);
  });
  it("wear more than one kind of each shape of hair", () => {
    for (const head of ["short", "cap", "long", "big", "bun"]) expect(new Set(Array.from({ length: 64 }, (_, n) => hairOf(head, n))).size).toBeGreaterThan(1);
    expect(hairOf("bald", 3)).toBe("bald");
  });
});
