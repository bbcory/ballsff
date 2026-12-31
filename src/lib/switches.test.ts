import { beforeEach, describe, expect, it, vi } from "vitest";

const look = vi.hoisted(() => ({ arcade: true }));
vi.mock("./rebuild/arcade", () => ({ arcadeOn: () => look.arcade }));

import { joinSwitches, setSwitches, soundKept, takeSwitchLine } from "./switches";

const store = new Map<string, string>();
const read = (k: string) => JSON.parse(store.get(k) ?? "{}") as { sound?: boolean; buzz?: boolean; cam?: string };
beforeEach(() => {
  store.clear();
  look.arcade = true;
  vi.stubGlobal("window", {});
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
  });
});

describe("one sound setting", () => {
  it.each([
    ["bb-jumpin-prefs", "bb-hoop-prefs"],
    ["bb-hoop-prefs", "bb-jumpin-prefs"],
  ])("starts quiet for both when %s had sound off, and says so once", (off, other) => {
    store.set(off, JSON.stringify({ sound: false }));
    store.set(other, JSON.stringify({ sound: true, cam: "close" }));
    joinSwitches();
    expect(read(off).sound).toBe(false);
    expect(read(other)).toEqual({ sound: false, cam: "close", buzz: true });
    expect(takeSwitchLine()).toContain("Sound is off");
    expect(takeSwitchLine()).toBe("");
  });
  it("never turns anything on, and says nothing to somebody with everything on", () => {
    joinSwitches();
    expect([soundKept("football"), soundKept("hoops")]).toEqual([true, true]);
    expect(takeSwitchLine()).toBe("");
  });
  it("joins once: a choice made afterwards stands, for both", () => {
    store.set("bb-hoop-prefs", JSON.stringify({ sound: false }));
    joinSwitches();
    setSwitches({ sound: true });
    joinSwitches();
    expect([soundKept("football"), soundKept("hoops")]).toEqual([true, true]);
  });
  it("leaves the old look alone", () => {
    look.arcade = false;
    store.set("bb-hoop-prefs", JSON.stringify({ sound: false }));
    expect([soundKept("football"), soundKept("hoops")]).toEqual([true, false]);
  });
});
