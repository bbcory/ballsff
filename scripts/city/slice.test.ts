import { describe, expect, it } from "vitest";
import { fitted, sliced } from "./slice";

describe("long work in pieces", () => {
  it("lets a picture through only when the time is used up, and counts anew from there", async () => {
    let t = 0, pictures = 0;
    const rest = sliced(30, () => t, async () => void pictures++);
    for (let i = 0; i < 100; i++) {
      t += 10;
      await rest();
    }
    expect(pictures).toBe(33);
  });
  it("behind the game the pieces grow while pictures come on time, and shrink at the first late one", async () => {
    let t = 0, frame = 16;
    const gave: number[] = [];
    const rest = fitted((ms) => gave.push(ms), 5, 10, 19, () => t, async () => void (t += frame - gave[gave.length - 1]!));
    const work = async (times: number) => {
      for (let i = 0; i < times; i++) (t += 1, await rest());
    };
    await work(100);
    expect(gave.slice(0, 7)).toEqual([5, 5, 6, 7, 8, 9, 10]);
    frame = 33;
    gave.length = 0;
    await work(40);
    expect(gave.slice(1).every((ms) => ms === 5)).toBe(true);
  });
});
