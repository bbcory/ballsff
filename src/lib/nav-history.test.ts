import { beforeEach, describe, expect, it, vi } from "vitest";

import { AWAY_RESET_MS, __resetNavHistoryForTests, routePattern, sectionOf, smartBack, spotFor, trackNavigation } from "./nav-history";

beforeEach(() => __resetNavHistoryForTests());

function fakeRouter() {
  const cbs: (() => void)[] = [];
  let clock = 1_000_000;
  const r = {
    state: { location: { pathname: "/", href: "/", state: { __TSR_index: 0, key: "k0" } as unknown } },
    history: { go: vi.fn(), back: vi.fn(), canGoBack: () => true, push: vi.fn() },
    subscribe: (_e: "onResolved", cb: () => void) => {
      cbs.push(cb);
      return () => {};
    },
  };
  return {
    router: r,
    now: () => clock,
    wait(ms: number) { clock += ms; },
    visit(href: string, idx: number) {
      r.state.location = { pathname: href.split("?")[0]!, href, state: { __TSR_index: idx, key: `k${idx}` } };
      cbs.forEach((cb) => cb());
    },
  };
}

describe("routePattern / sectionOf", () => {
  it("replaces ID-like segments but keeps normal ones", () => {
    expect(routePattern("/live/player/nfl/401671")).toBe("/live/player/nfl/*");
    expect(routePattern("/live/team/nfl/kc")).toBe("/live/team/nfl/kc");
  });
  it("sorts screens into sections; global screens belong to none", () => {
    expect(sectionOf("/trades")).toBe("fantasy");
    expect(sectionOf("/live/game/nfl/401")).toBe("scores");
    expect(sectionOf("/lab/player/123")).toBe("lab");
    expect(sectionOf("/baller")).toBeNull();
    expect(sectionOf("/profile-edit")).toBeNull();
  });
});

describe("smartBack", () => {
  it("goes one step back when the previous screen is a different kind", () => {
    const { router, visit } = fakeRouter();
    trackNavigation(router);
    visit("/live", 0); visit("/live/team/nfl/kc", 1); visit("/live/player/nfl/401671", 2);
    smartBack(router);
    expect(router.history.go).toHaveBeenCalledWith(-1);
  });

  it("skips a run of same-kind pages and tab changes", () => {
    const { router, visit } = fakeRouter();
    trackNavigation(router);
    visit("/live", 0); visit("/live/player/nfl/111111", 1); visit("/live/player/nfl/222222", 2); visit("/live/player/nfl/222222?tab=log", 3);
    smartBack(router);
    expect(router.history.go).toHaveBeenCalledWith(-3);
  });

  it("stays inside the section: skips screens from other sections", () => {
    const { router, visit } = fakeRouter();
    trackNavigation(router);
    visit("/", 0); visit("/trades", 1); visit("/live", 2); visit("/live/game/nfl/401671", 3); visit("/trades?tab=build", 4); visit("/roster", 5);
    smartBack(router);
    expect(router.history.go).toHaveBeenCalledWith(-1); // roster → trades
    router.history.go.mockClear();
    visit("/trades?tab=build", 4);
    smartBack(router);
    expect(router.history.go).toHaveBeenCalledWith(-4); // trades → fantasy home, not the game
  });

  it("goes to the section home when the section's trail runs out", () => {
    const { router, visit } = fakeRouter();
    trackNavigation(router);
    visit("/", 0); visit("/lab/player/111111", 1);
    smartBack(router);
    expect(router.history.push).toHaveBeenCalledWith("/lab");
    expect(router.history.go).not.toHaveBeenCalled();
  });

  it("from a section home, returns to where you were before", () => {
    const { router, visit } = fakeRouter();
    trackNavigation(router);
    visit("/trades", 0); visit("/live", 1);
    smartBack(router);
    expect(router.history.go).toHaveBeenCalledWith(-1);
  });

  it("from a global screen, returns to the screen it was opened from", () => {
    const { router, visit } = fakeRouter();
    trackNavigation(router);
    visit("/lab", 0); visit("/lab/waivers", 1); visit("/baller", 2);
    smartBack(router);
    expect(router.history.go).toHaveBeenCalledWith(-1);
  });

  it("uses the caller's fallback at the start of history", () => {
    const { router, visit } = fakeRouter();
    trackNavigation(router);
    visit("/games/trivia", 0);
    const fallback = vi.fn();
    smartBack(router, fallback);
    expect(fallback).toHaveBeenCalled();
  });
});

describe("section memory", () => {
  const inScores = (p: string) => sectionOf(p) === "scores";
  const inFantasy = (p: string) => sectionOf(p) === "fantasy";

  it("remembers the last screen of each section, with its tab and scroll key", () => {
    const { router, visit, now } = fakeRouter();
    trackNavigation(router, now);
    visit("/trades?tab=build", 0); visit("/live", 1); visit("/live/game/nfl/401671?tab=stats", 2);
    const back = spotFor("/live/game/nfl/401671", inFantasy, now());
    expect(back).toMatchObject({ href: "/trades?tab=build", scrollKey: "k0" });
    visit("/trades?tab=build", 3);
    expect(spotFor("/trades", inScores, now())?.href).toBe("/live/game/nfl/401671?tab=stats");
  });

  it("returns nothing when you are already in that section (the tap goes to its home)", () => {
    const { router, visit, now } = fakeRouter();
    trackNavigation(router, now);
    visit("/live", 0); visit("/live/game/nfl/401671", 1);
    expect(spotFor("/live/game/nfl/401671", inScores, now())).toBeNull();
  });

  it("never remembers a live draft room, and forgets after hours away", () => {
    const { router, visit, now, wait } = fakeRouter();
    trackNavigation(router, now);
    visit("/roster", 0); visit("/draft", 1); visit("/live", 2);
    expect(spotFor("/live", inFantasy, now())?.href).toBe("/roster");
    wait(AWAY_RESET_MS + 1);
    expect(spotFor("/live", inFantasy, now())).toBeNull();
  });
});

describe("Rebuild is its own section (Dec 22, 2026)", () => {
  it("every Rebuild screen belongs to it, and Games keeps its own", async () => {
    const { sectionOf } = await import("./nav-history");
    for (const p of ["/rebuild", "/rebuild/0", "/rebuild/online"]) expect(sectionOf(p), p).toBe("rebuild");
    expect(sectionOf("/games")).toBe("games");
    expect(sectionOf("/roster")).toBe("fantasy");
  });
});
