import { describe, expect, it, vi } from "vitest";
import { arcadeOn } from "./rebuild/arcade";
import { isStaleBuildError, reloadForNewBuild } from "./stale-build";

vi.mock("./rebuild/arcade", () => ({ arcadeOn: vi.fn() }));
vi.mock("./app-worker", () => ({ purgeAppCache: vi.fn() }));

describe("isStaleBuildError", () => {
  it("spots Safari and Chrome stale-file errors", () => {
    expect(isStaleBuildError(new TypeError("Importing a module script failed."))).toBe(true);
    expect(isStaleBuildError(new TypeError("Failed to fetch dynamically imported module: https://x/assets/a.js"))).toBe(true);
  });
  it("ignores ordinary errors", () => {
    expect(isStaleBuildError(new Error("Cannot read properties of undefined"))).toBe(false);
  });
});

describe("reloadForNewBuild with no signal", () => {
  it("new look: doesn't reload; with signal it does", () => {
    const reload = vi.fn();
    const net = { onLine: false };
    vi.stubGlobal("navigator", net);
    vi.stubGlobal("window", { location: { reload } });
    vi.stubGlobal("sessionStorage", { getItem: () => null, setItem: () => undefined });
    vi.mocked(arcadeOn).mockReturnValue(true);
    expect(reloadForNewBuild()).toBe(false);
    expect(reload).not.toHaveBeenCalled();
    net.onLine = true;
    expect(reloadForNewBuild()).toBe(true);
    expect(reload).toHaveBeenCalledOnce();
    vi.unstubAllGlobals();
  });
});
