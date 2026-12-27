import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { courtCanvas, courtRenderer, courtUnused, keepCourtSurface, KEPT_FOR } from "./court-surface";

// (The tests run without a page: only as much of a canvas as the surface touches.)
const canvas = () => ({ dataset: {} as Record<string, string> }) as unknown as HTMLCanvasElement;

function surface() {
  let lost = false;
  const r = {
    domElement: canvas(),
    shadowMap: { autoUpdate: false, needsUpdate: false },
    renderLists: { dispose: vi.fn() },
    setRenderTarget: vi.fn(),
    setScissorTest: vi.fn(),
    setClearColor: vi.fn(),
    clear: vi.fn(),
    dispose: vi.fn(),
    forceContextLoss: vi.fn(() => void (lost = true)),
    getContext: () => ({ isContextLost: () => lost }),
  };
  return r;
}
type R = Parameters<typeof keepCourtSurface>[0];

describe("the court's surface from one game to the next", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal("document", { createElement: canvas });
  });
  afterEach(() => {
    vi.runAllTimers();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("goes to the next court, cleared and to be sized again", () => {
    const r = surface();
    r.domElement.dataset["w"] = "390";
    keepCourtSurface(r as unknown as R, false);
    expect(r.clear).toHaveBeenCalled();
    expect(r.shadowMap.autoUpdate).toBe(true);
    const cv = courtCanvas(false);
    expect(cv).toBe(r.domElement);
    expect(cv.dataset["w"]).toBeUndefined();
    expect(courtRenderer(cv)).toBe(r);
    // (Taken: it is that court's, and nothing drops it under it.)
    vi.advanceTimersByTime(KEPT_FOR * 2);
    expect(r.forceContextLoss).not.toHaveBeenCalled();
    expect(courtCanvas(false)).not.toBe(r.domElement);
  });

  it("waits for a court that takes twelve seconds to build", () => {
    const r = surface();
    keepCourtSurface(r as unknown as R, false);
    const cv = courtCanvas(false);
    vi.advanceTimersByTime(12_000);
    expect(r.forceContextLoss).not.toHaveBeenCalled();
    expect(courtRenderer(cv)).toBe(r);
  });

  it("is given back after all when the court that asked is never built", () => {
    const r = surface();
    keepCourtSurface(r as unknown as R, false);
    courtUnused(courtCanvas(false));
    vi.advanceTimersByTime(KEPT_FOR);
    expect(r.forceContextLoss).toHaveBeenCalledTimes(1);
  });

  it("is given back when no game comes for it", () => {
    const r = surface();
    keepCourtSurface(r as unknown as R, false);
    vi.advanceTimersByTime(KEPT_FOR);
    expect(r.forceContextLoss).toHaveBeenCalledTimes(1);
    expect(courtCanvas(false)).not.toBe(r.domElement);
  });

  it("is not handed to a court that wants softer edges, and a lost one is not kept", () => {
    const r = surface();
    keepCourtSurface(r as unknown as R, false);
    expect(courtCanvas(true)).not.toBe(r.domElement);
    const gone = surface();
    gone.forceContextLoss();
    keepCourtSurface(gone as unknown as R, false);
    expect(courtCanvas(false)).not.toBe(gone.domElement);
  });
});
