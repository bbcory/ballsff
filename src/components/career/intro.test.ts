import { afterEach, describe, expect, it, vi } from "vitest";
import { STEPS } from "./intro";

/** A page that has these selectors and nothing else. */
const page = (...has: string[]) => vi.stubGlobal("document", { querySelector: (s: string) => (has.includes(s) ? { parentElement: s } : null), querySelectorAll: () => [] });

describe("the name-your-player tip", () => {
  afterEach(() => vi.unstubAllGlobals());
  const tip = () => STEPS.find((s) => s.say.startsWith("Give your player a name"))!.at!();
  it("shows where a player is being made", () => {
    page(".ct-shuffle");
    expect(tip()).toBeTruthy();
  });
  it("stays away from every other screen, an old career's included", () => {
    page(".rx-page");
    expect(tip()).toBeNull();
  });
});
