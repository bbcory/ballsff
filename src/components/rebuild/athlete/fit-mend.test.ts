import { describe, expect, it } from "vitest";
import { through, under } from "./fit-mend";

/** Three points of skin facing +z; cloth 4 mm in front of the first, behind the second, nowhere near the third. */
const skin = { v: 3, pos: Float32Array.from([0, 0, 0, 0.1, 0, 0, 0.5, 0, 0]), nor: Float32Array.from([0, 0, 1, 0, 0, 1, 0, 0, 1]) };
const cloth = [Float32Array.from([0, 0, 0.002, 0.1, 0, -0.004])];

describe("skin that comes through the cloth", () => {
  it("is found only where cloth is under it", () => {
    expect([...through(skin, cloth).keys()]).toEqual([1]);
  });
  it("is put just under the cloth, and nothing else moves", () => {
    const got = under(skin, cloth, new Set<number>());
    expect(got.pos[5]).toBeCloseTo(-0.005, 5);
    expect([got.pos[2], got.pos[8]]).toEqual([0, 0]);
    expect(through(got, cloth).size).toBe(0);
    expect(skin.pos[5], "the shared skin is not written over").toBe(0);
  });
  it("is left alone where the ordinary body has it too", () => {
    expect(under(skin, cloth, new Set([1]))).toBe(skin);
  });
});
