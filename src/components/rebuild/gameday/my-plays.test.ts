import { beforeEach, expect, it, vi } from "vitest";
import { called, MOST, myPlays, withPlay } from "./my-plays";

const kept = new Map<string, string>();
beforeEach(() => {
  kept.clear();
  vi.stubGlobal("localStorage", { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v) });
});
it("newest first, each once, eight at most", () => {
  expect(withPlay(["a", "b", "c"], "c")).toEqual(["c", "a", "b"]);
  for (const id of "abcdefghij") called(id);
  called("e");
  expect(myPlays()).toEqual(["e", "j", "i", "h", "g", "f", "d", "c"]);
  expect(myPlays()).toHaveLength(MOST);
});
it("nothing kept, or something broken: no list", () => {
  expect(myPlays()).toEqual([]);
  kept.set("bb-my-plays", "{");
  expect(myPlays()).toEqual([]);
  kept.set("bb-my-plays", '[1,"slants",null]');
  expect(myPlays()).toEqual(["slants"]);
});
