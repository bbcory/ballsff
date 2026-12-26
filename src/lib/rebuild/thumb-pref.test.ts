import { beforeEach, describe, expect, it, vi } from "vitest";
import { keepThumb, thumbPicked, thumbPref } from "./thumb-pref";

const box = new Map<string, string>();
beforeEach(() => {
  box.clear();
  vi.stubGlobal("localStorage", { getItem: (k: string) => box.get(k) ?? null, setItem: (k: string, v: string) => void box.set(k, v) });
});
describe("swipes or buttons", () => {
  it("isn't picked until he picks, and keeps what a sport's settings said", () => {
    expect(thumbPicked()).toBe(null);
    expect(thumbPref(undefined)).toBe("swipe");
    expect(thumbPref("buttons")).toBe("buttons");
  });
  it("one answer holds for both sports", () => {
    keepThumb("buttons");
    expect(thumbPicked()).toBe("buttons");
    expect(thumbPref("swipe")).toBe("buttons");
    keepThumb("swipe");
    expect(thumbPref("buttons")).toBe("swipe");
  });
});
