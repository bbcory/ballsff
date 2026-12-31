import { describe, expect, it } from "vitest";
import { fitted, HURRY, LONGEST, sliced } from "./slice";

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
    const rest = fitted((ms) => gave.push(ms), 5, 10, 19, () => t, async () => void (t += frame - gave[gave.length - 1]!), () => new Promise(() => undefined));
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
  // Coral Street behind play is about ten seconds of work in small steps (here 1 ms each). It has to stand however seldom the pictures come.
  const builds = async (frame: number | null) => {
    let t = 0, pieces = 0;
    const never = () => new Promise<void>(() => undefined);
    // (frame null: no picture ever comes, as on a page nobody draws.)
    const picture = frame === null ? never : () => (frame <= LONGEST ? ((t += frame), Promise.resolve()) : never());
    const rest = fitted(() => pieces++, 5, 10, 19, () => t, picture, (ms) => (frame !== null && frame <= ms ? never() : ((t += ms), Promise.resolve())));
    for (let i = 0; i < 10000; i++) {
      t += 1;
      await rest();
    }
    return { took: t, pieces };
  };
  it("stands in the end however busy the pictures are, or with none at all", async () => {
    for (const frame of [16, 33, 150, 1000, null]) {
      const { took } = await builds(frame);
      expect(took, `a picture every ${frame} ms`).toBeLessThan(HURRY + 45000);
    }
  });
});
