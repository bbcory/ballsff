import { describe, expect, it } from "vitest";
import { pullClock } from "./pull-clock";

const run = (frames: number[]) => { const c = pullClock(); return frames.reduce((a, dt) => a + c(dt), 0); };
describe("the clock of a pull", () => {
  it("is the real one at any steady pace, 120 pictures a second to 18", () => {
    for (const fps of [120, 60, 40, 30, 24, 18]) { const c = pullClock(); for (let i = 0; i < fps; i++) c(1 / fps); let t = 0; for (let i = 0; i < fps * 1.4; i++) t += c(1 / fps); expect(t, `${fps}`).toBeCloseTo(Math.ceil(fps * 1.4) / fps, 3); }
  });
  it("waits in a stutter: one of 0.15 s moves the ring by no more than two pictures", () => {
    const even = Array<number>(60).fill(1 / 60);
    expect(run([...even, 0.15]) - run(even)).toBeLessThan(0.034);
    expect(run([...even, 30]) - run(even)).toBeLessThan(0.034);
  });
});
