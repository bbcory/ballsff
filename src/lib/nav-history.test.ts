import { beforeEach, describe, expect, it, vi } from "vitest";

import { __resetNavHistoryForTests, routePattern, smartBack, trackNavigation } from "./nav-history";

beforeEach(() => __resetNavHistoryForTests());

function fakeRouter() {
  const cbs: (() => void)[] = [];
  const r = {
    state: { location: { pathname: "/", state: { __TSR_index: 0 } as unknown } },
    history: { go: vi.fn(), back: vi.fn(), canGoBack: () => true },
    subscribe: (_e: "onResolved", cb: () => void) => {
      cbs.push(cb);
      return () => {};
    },
  };
  return {
    router: r,
    visit(path: string, idx: number) {
      r.state.location = { pathname: path, state: { __TSR_index: idx } };
      cbs.forEach((cb) => cb());
    },
  };
}

describe("routePattern", () => {
  it("replaces ID-like segments but keeps normal ones", () => {
    expect(routePattern("/live/player/nfl/401671")).toBe("/live/player/nfl/*");
    expect(routePattern("/live/team/nfl/kc")).toBe("/live/team/nfl/kc");
    expect(routePattern("/live")).toBe("/live");
  });
});

describe("smartBack", () => {
  it("goes one step back when the previous screen is a different kind", () => {
    const { router, visit } = fakeRouter();
    trackNavigation(router);
    visit("/live", 0);
    visit("/live/team/nfl/kc", 1);
    visit("/live/player/nfl/401671", 2);
    const fallback = vi.fn();
    smartBack(router, fallback);
    expect(router.history.go).toHaveBeenCalledWith(-1);
    expect(fallback).not.toHaveBeenCalled();
  });

  it("skips a run of same-kind pages and lands on the last different one", () => {
    const { router, visit } = fakeRouter();
    trackNavigation(router);
    visit("/live", 0);
    visit("/live/player/nfl/111111", 1);
    visit("/live/player/nfl/222222", 2);
    visit("/live/player/nfl/333333", 3);
    const fallback = vi.fn();
    smartBack(router, fallback);
    expect(router.history.go).toHaveBeenCalledWith(-3);
    expect(fallback).not.toHaveBeenCalled();
  });

  it("falls back to the section home when history is only that kind of page", () => {
    const { router, visit } = fakeRouter();
    trackNavigation(router);
    visit("/live/player/nfl/111111", 0);
    visit("/live/player/nfl/222222", 1);
    const fallback = vi.fn();
    smartBack(router, fallback);
    expect(fallback).toHaveBeenCalled();
    expect(router.history.go).not.toHaveBeenCalled();
  });

  it("falls back at the start of history", () => {
    const { router, visit } = fakeRouter();
    trackNavigation(router);
    visit("/live", 0);
    const fallback = vi.fn();
    smartBack(router, fallback);
    expect(fallback).toHaveBeenCalled();
  });
});
