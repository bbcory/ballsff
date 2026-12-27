import { describe, expect, it } from "vitest";
import { FIRST_DOWN, FirstDown, saysDark } from "./first-down";

const PICK = 25;
/** When the host starts the first down without the other one's pick (seconds), his own pick in from the start. */
function starts(dark: (s: number) => boolean, snap = 0) {
  const f = new FirstDown();
  for (let ms = 0; ms < 600_000; ms += 500) {
    if (ms % FIRST_DOWN.says === 0 && dark(ms / 1000)) f.heard(ms);
    if (f.goesOn({ left: PICK - Math.floor(ms / 1000), called: true, snap }, ms)) return ms / 1000;
  }
  return -1;
}
describe("a match's first down and the other phone's field", () => {
  it("an older version on the other side, or a field that is there: as it always was", () => {
    expect(starts(() => false)).toBe(PICK + FIRST_DOWN.over);
    expect(starts((s) => s < 10)).toBe(PICK + FIRST_DOWN.over);
  });
  it("a field that takes forty seconds: the down waits for it, and not longer than the word counts", () => {
    const at = starts((s) => s < 40);
    expect(at).toBeGreaterThanOrEqual(40);
    expect(at).toBeLessThan(44);
  });
  it("a phone that says it for ever holds nobody longer than a minute", () => {
    expect(starts(() => true)).toBe(FIRST_DOWN.most / 1000);
    // (With gaps in between it gets no second minute.)
    expect(starts((s) => s % 20 < 12)).toBeLessThanOrEqual(FIRST_DOWN.most / 1000);
  });
  it("after the first down nobody is waited for, whatever he says", () => {
    expect(starts(() => true, 1)).toBe(PICK + FIRST_DOWN.over);
  });
  it("never without the own pick", () => {
    expect(new FirstDown().goesOn({ left: -100, called: false, snap: 0 }, 0)).toBe(false);
  });
  it("what this phone says: nothing in the classic look, once its field is there, after the first down, or after a minute", () => {
    const o = { arcade: true, up: false, snap: 0, since: 0 };
    expect([saysDark(o), saysDark({ ...o, arcade: false }), saysDark({ ...o, up: true }), saysDark({ ...o, snap: 1 }), saysDark({ ...o, since: FIRST_DOWN.most })]).toEqual([true, false, false, false, false]);
  });
});
