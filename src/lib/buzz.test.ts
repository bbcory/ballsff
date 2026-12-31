import { afterEach, expect, test, vi } from "vitest";
import { buzzOn, gameBuzz, soundKept } from "./buzz";
import { haptic } from "./haptics";
import { forceArcade } from "./rebuild/arcade";

vi.mock("./haptics", () => ({ haptic: vi.fn() }));

afterEach(() => vi.unstubAllGlobals());
const kept = (o: Record<string, string>) => vi.stubGlobal("localStorage", { getItem: (k: string) => o[k] ?? null });

test("off stays off, each sport by its own switch", () => {
  kept({ "bb-jumpin-prefs": '{"buzz":false}' });
  expect([buzzOn("football"), buzzOn("hoops")]).toEqual([false, true]);
});
test("on where nothing is kept, or what is kept cannot be read", () => {
  kept({ "bb-hoop-prefs": "not json" });
  expect([buzzOn("football"), buzzOn("hoops")]).toEqual([true, true]);
});
test("basketball's Sound is its own, whatever football's says", () => {
  kept({ "bb-jumpin-prefs": '{"sound":false}' });
  expect([soundKept("football"), soundKept("hoops")]).toEqual([false, true]);
});
test("off silences a buzz with the new version only; the old one is as it was", () => {
  kept({ "bb-jumpin-prefs": '{"buzz":false}' });
  forceArcade(false);
  gameBuzz("football", "light");
  forceArcade(true);
  gameBuzz("football", "medium");
  forceArcade(false);
  expect(vi.mocked(haptic).mock.calls).toEqual([["light"]]);
});
