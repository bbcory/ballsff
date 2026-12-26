import { describe, expect, it } from "vitest";
import { AirCam } from "./air-shot";
import { run } from "../../../../scripts/air/on";
import { THUMBS } from "../../../../scripts/air/goals";

describe("the camera of the practice as it goes on", () => {
  it("comes round to him in the air and goes back gently, up the field and back again", () => {
    const cam = new AirCam();
    let was: number | null = null, fast = 0, far = 0;
    const ways = new Set<number>();
    run(24, 4, 24, THUMBS.good, 0.5, undefined, (s) => {
      const lean = cam.shot(s, 1 / 60, was === null).orbit! + s.heading;
      if (was !== null) fast = Math.max(fast, Math.abs(lean - was) * 60);
      was = lean;
      if (s.me.leap) (far = Math.max(far, Math.abs(lean))), ways.add(s.way);
    });
    expect(ways.size).toBe(2);
    expect((far * 180) / Math.PI).toBeGreaterThan(10);
    expect((fast * 180) / Math.PI).toBeLessThan(100);
  });
});
