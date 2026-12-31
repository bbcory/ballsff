import { describe, expect, it, vi } from "vitest";
import { afterFigure, figureComing, figureDrawn } from "./figure-drawn";

describe("waiting for his figure", () => {
  it("goes once he is drawn, once only, and at once when he already is", () => {
    vi.useFakeTimers();
    figureComing();
    const go = vi.fn();
    afterFigure(go, 1000);
    expect(go).not.toHaveBeenCalled();
    figureDrawn();
    vi.advanceTimersByTime(2000);
    expect(go).toHaveBeenCalledTimes(1);
    afterFigure(go, 1000);
    expect(go).toHaveBeenCalledTimes(2);
    vi.useRealTimers();
  });
  it("goes anyway after a while, and not at all when called off", () => {
    vi.useFakeTimers();
    figureComing();
    const [late, off] = [vi.fn(), vi.fn()];
    afterFigure(late, 1000);
    afterFigure(off, 1000)();
    vi.advanceTimersByTime(1500);
    expect(late).toHaveBeenCalledTimes(1);
    expect(off).not.toHaveBeenCalled();
    vi.useRealTimers();
  });
});
