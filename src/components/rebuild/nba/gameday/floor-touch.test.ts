import { describe, expect, it } from "vitest";
import { FloorTouch } from "./floor-touch";

/** A ball drawn `fps` times a second: dropped from `top` feet, hits the floor every `period` seconds, first at `first`. */
function drawn(fps: number, top: number, period: number, first: number, secs: number) {
  const y: number[] = [];
  for (let i = 0; i < secs * fps; i++) {
    const t = i / fps;
    const u = ((((t - first) / period) % 1) + 1) % 1;
    y.push(top * 4 * u * (1 - u));
  }
  return y;
}
const heard = (y: number[]) => {
  const f = new FloorTouch();
  const at: number[] = [];
  y.forEach((v, i) => f.step(v) !== null && at.push(i));
  return at;
};

describe("the floor, as the drawn ball meets it", () => {
  it.each([60, 30])(
    "at %i pictures a second: every touch once, on the nearest picture or the one after it at the latest",
    (fps) => {
      let touches = 0;
      for (const top of [1.6, 2.4, 3.3])
        for (const period of [0.42, 0.55, 0.7, 1])
          for (let p = 0; p < 10; p++) {
            const first = 0.5 + p / 600;
            const y = drawn(fps, top, period, first, 6);
            const at = heard(y);
            const real: number[] = [];
            for (let t = first; t < 6 + period; t += period) real.push(t * fps);
            for (let t = first - period; t > 2 / fps; t -= period) real.push(t * fps);
            const counted = real.filter((r) => r > fps * 0.25 && r < fps * 6 - 2);
            for (const r of counted) {
              const near = at.filter((i) => i - r >= -0.75 && i - r <= 1.25);
              expect(
                near.length,
                `${top} ft every ${period} s, touch at picture ${r.toFixed(2)}: ${at}`,
              ).toBe(1);
            }
            expect(
              at.filter((i) => !real.some((r) => Math.abs(i - r) <= 1.25) && i > fps * 0.25),
            ).toEqual([]);
            touches += counted.length;
          }
      expect(touches).toBeGreaterThan(900);
    },
  );
  it("a ball held, lifted, lowered but never down there, or put somewhere else says nothing", () => {
    expect(heard(Array.from({ length: 200 }, (_, i) => 3 + Math.sin(i / 9)))).toEqual([]);
    expect(heard(Array.from({ length: 200 }, (_, i) => 1.8 + 1 * Math.sin(i / 9)))).toEqual([]);
    expect(heard([3, 3, 3, 0, 0, 0])).toEqual([]);
    expect(heard([3, 2.9, -50, 0.1, 0.1])).toEqual([]);
  });
  it("one bounce is one touch, though the ball comes up fast after it (real games, 30 pictures)", () => {
    expect(heard([1.03, 0.64, 0.36, 0.12, 0.07, 0.75, 1.23])).toEqual([3]);
    expect(heard([2.52, 2.19, 1.22, 0.04, 0, 0.89, 1.2])).toEqual([3]);
  });
  it("a turn just off the floor is a dribble, seen and heard (real games, 30 pictures)", () => {
    expect(heard([1.19, 0.93, 0.58, 0.28, 0.58, 1.2])).toEqual([4]);
  });
  it("a ball that turns a foot and more above the floor is no touch (real games)", () => {
    expect(heard([1.91, 1.17, 0.71, 1.43, 2.32, 2.7])).toEqual([]);
    expect(heard([3.02, 2.84, 1.26, 1.34, 2.02, 2.59])).toEqual([]);
  });
  it("rolling on the floor after its last bounce says nothing more", () => {
    const y = [...drawn(60, 2, 0.5, 0.5, 1.6), ...Array(120).fill(0)];
    expect(heard(y).filter((i) => i > 100)).toEqual([]);
  });
});
