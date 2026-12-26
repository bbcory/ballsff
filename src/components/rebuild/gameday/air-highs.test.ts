import { describe, expect, it } from "vitest";
import type { Contact } from "@/lib/rebuild/play/contact";
import { highFor, highFrame } from "./air-highs";
import { HIGHS } from "./highs";

const c = (o: object, at: object = {}) => ({ stance: "jump", ends: "caught", hands: "both", spot: "over", body: { speed: 7 }, at3: { ahead: 0, right: 0, high: 1.13, ...at }, ...o }) as unknown as Contact;
describe("the ball at the top of a jump", () => {
  it("is only for one over his head that is his, with both hands", () => {
    expect(highFor(c({}), false)?.id).toBe("hiRun");
    expect(highFor(c({ body: { speed: 0 } }), false)?.id).toBe("hiUp");
    for (const no of [c({ ends: "short" }), c({ stance: "run" }), c({ spot: "front" }), c({ hands: "left" }), c({}, { high: 0.8 }), c({}, { right: 0.5 })]) expect(highFor(no, false)).toBeNull();
    expect(highFor(c({}, { right: 0.2 }), false)!.flip).toBe(true);
    expect(highFor(c({}, { right: -0.2 }), false)!.flip).toBe(false);
    // (Straight over him: the sides take turns.)
    expect(highFor(c({}), true)!.flip).not.toBe(highFor(c({}), false)!.flip);
  });
  it("has it as the ball is there, holds it up, and is down as he is", () => {
    for (const id of Object.keys(HIGHS)) for (const lead of [0.1, 0.2, 0.3, 0.45]) {
      let was = -1;
      for (let t = 0; t < 1.2; t += 1 / 60) {
        const f = highFrame(id, t, lead, 0.56);
        expect(f).toBeGreaterThanOrEqual(was);
        was = f;
      }
      expect(highFrame(id, lead, lead, 0.56)).toBeCloseTo(9);
      expect(highFrame(id, 0.56, lead, 0.56)).toBeCloseTo(22.5);
    }
  });
});
