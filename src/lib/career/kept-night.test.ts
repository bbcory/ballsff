import { beforeEach, describe, expect, it } from "vitest";
import { forceArcade } from "@/lib/rebuild/arcade";
import { pausesWhenAway } from "@/lib/rebuild/away";
import { dropKept, readKept, writeKept } from "./kept-night";

const box = new Map<string, string>();
globalThis.localStorage = { getItem: (k: string) => box.get(k) ?? null, setItem: (k: string, v: string) => void box.set(k, v), removeItem: (k: string) => void box.delete(k) } as unknown as Storage;
const night = (of: string, at = 0) => JSON.stringify({ of, at });

describe("a kept career game", () => {
  beforeEach(() => box.clear());
  it("old look: one a sport, as it was", () => {
    forceArcade(false);
    writeKept("n", "a", night("a"));
    writeKept("n", "b", night("b"));
    expect(readKept("n", "a")).toBe(night("b"));
    expect([...box.keys()]).toEqual(["n"]);
  });
  it("new look: a second career doesn't write over the first", () => {
    forceArcade(true);
    writeKept("n", "a", night("a"));
    writeKept("n", "b", night("b"));
    expect(readKept("n", "a")).toBe(night("a"));
    expect(readKept("n", "b")).toBe(night("b"));
    expect(readKept("n")).toBe(night("b"));
    dropKept("n", "b");
    expect(readKept("n", "b")).toBeNull();
    expect(readKept("n", "a")).toBe(night("a"));
  });
  it("new look: a game written before this is still had back, and three are kept", () => {
    forceArcade(true);
    box.set("n", night("was"));
    expect(readKept("n", "was")).toBe(night("was"));
    expect(readKept("n", "other")).toBeNull();
    for (const x of ["a", "b", "c", "d"]) writeKept("n", x, night(x));
    expect(readKept("n", "a")).toBeNull();
    expect(readKept("n", "b")).toBe(night("b"));
    dropKept("n", "was");
    expect(readKept("n", "was")).toBeNull();
  });
});

describe("a call or another app", () => {
  it("stands a game against the computer still, new look only", () => {
    forceArcade(true);
    expect(pausesWhenAway(true, false)).toBe(true);
    expect(pausesWhenAway(false, false)).toBe(false);
    expect(pausesWhenAway(true, true)).toBe(false);
    forceArcade(false);
    expect(pausesWhenAway(true, false)).toBe(false);
  });
});
