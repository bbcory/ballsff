import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { FirstWords, pushTo } from "./first-words";

const spot = { current: null };
describe("ONE ON ONE, the first go's words", () => {
  it("shows the thumb the way with Run here, and with nothing else", () => {
    expect(renderToStaticMarkup(<FirstWords word="run" spot={spot} push={spot} />)).toContain("data-push");
    for (const w of ["jump", "take"] as const) expect(renderToStaticMarkup(<FirstWords word={w} spot={spot} push={spot} />)).not.toContain("data-push");
  });
  it("points up the field, to the right and back, and doesn't turn wildly once he is there", () => {
    const el = { style: { transform: "", visibility: "" } }, at = (x: number, y: number) => (pushTo(el as never, x, y), el.style.transform);
    expect([at(0, 5), at(4, 0), at(-4, 0)]).toEqual(["rotate(0.0deg)", "rotate(90.0deg)", "rotate(-90.0deg)"]);
    expect(at(0.1, -0.1)).toBe("rotate(-90.0deg)");
  });
});
it("says he has it before it says run, on either side of the ball", () => {
  for (const w of ["take", "back"] as const) expect(renderToStaticMarkup(<FirstWords word={w} spot={spot} />)).toContain("Caught! Run");
});
