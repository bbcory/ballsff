import { afterEach, describe, expect, it, vi } from "vitest";
import { fit } from "./fit";

describe("the hug's surface and its box", () => {
  afterEach(() => vi.unstubAllGlobals());
  const surface = () => ({ setPixelRatio: vi.fn(), setSize: vi.fn() });
  it("leaves the surface alone once the box is gone", () => {
    const r = surface();
    expect(fit(r, null)).toBe(false);
    expect(r.setSize).not.toHaveBeenCalled();
  });
  it("is as big as the box, or the screen while the box has no size yet", () => {
    vi.stubGlobal("window", { devicePixelRatio: 3, innerWidth: 393, innerHeight: 852 });
    const r = surface();
    expect(fit(r, { clientWidth: 300, clientHeight: 500 })).toBe(true);
    expect(r.setPixelRatio).toHaveBeenLastCalledWith(2);
    expect(r.setSize).toHaveBeenLastCalledWith(300, 500, false);
    fit(r, { clientWidth: 0, clientHeight: 0 });
    expect(r.setSize).toHaveBeenLastCalledWith(393, 852, false);
  });
});
