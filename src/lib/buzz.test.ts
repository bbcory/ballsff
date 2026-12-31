import { afterEach, expect, test, vi } from "vitest";
import { buzzOn } from "./buzz";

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
