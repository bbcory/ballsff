import { describe, expect, it } from "vitest";
import { DEFAULT_LAUNCH, LAUNCHES, launchShowsOn, normalizeLaunch } from "../src/lib/launches";

describe("launch settings", () => {
  it("starts off, on Cards 3.0, with the launch's own box size", () => {
    expect(normalizeLaunch(undefined)).toEqual(DEFAULT_LAUNCH);
    expect(DEFAULT_LAUNCH.live).toBe(false);
    expect(DEFAULT_LAUNCH.boxSize).toBe(LAUNCHES.cards3.defaultBox);
  });
  it("keeps valid values and clamps the box size", () => {
    expect(normalizeLaunch({ id: "cards3", live: true, boxSize: 7, liveSince: "2026-11-20T00:00:00Z" })).toEqual({ id: "cards3", live: true, boxSize: 7, liveSince: "2026-11-20T00:00:00Z" });
    expect(normalizeLaunch({ boxSize: 99 }).boxSize).toBe(30);
    expect(normalizeLaunch({ boxSize: -3 }).boxSize).toBe(0);
    expect(normalizeLaunch({ boxSize: 4.6 }).boxSize).toBe(5);
  });
  it("drops unknown launches back to the default, but keeps an explicit none", () => {
    expect(normalizeLaunch({ id: "cards9" }).id).toBe("cards3");
    expect(normalizeLaunch({ id: null }).id).toBe(null);
    expect(normalizeLaunch({ live: "yes" }).live).toBe(false);
  });
});

describe("where a launch pop-up shows", () => {
  it("a Cards launch only shows in Cards", () => {
    expect(launchShowsOn({ where: "cards" }, "/cards")).toBe(true);
    expect(launchShowsOn({ where: "cards" }, "/live")).toBe(false);
  });
  it("an app launch shows anywhere except drafts and sign-in", () => {
    expect(launchShowsOn({ where: "app" }, "/live")).toBe(true);
    expect(launchShowsOn({ where: "app" }, "/draft")).toBe(false);
    expect(launchShowsOn({ where: "app" }, "/login")).toBe(false);
  });
});
