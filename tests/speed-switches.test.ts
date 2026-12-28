import { describe, expect, it } from "vitest";
import { cleanModes, DEFAULT_MODES, parseDeviceCopy, SPEED_SWITCH_NAMES, speedOn, switchOn } from "@/lib/speed-switches";

describe("speed switches", () => {
  it("start on for everyone (a value saved in Site Admin still wins)", () => {
    expect(DEFAULT_MODES).toEqual({ keepScreens: "everyone", fastSignIn: "everyone", lateStartup: "everyone", appCache: "everyone", warmTabs: "everyone", quickSaves: "everyone", fastLive: "everyone" });
  });
  it("off is off for everyone, admin only for the admin, everyone for all", () => {
    expect([switchOn("off", true), switchOn("admin", true), switchOn("admin", false), switchOn("everyone", false)]).toEqual([false, true, false, true]);
  });
  it("reads a saved value back safely", () => {
    expect(cleanModes(null)).toEqual(DEFAULT_MODES);
    expect(cleanModes({ keepScreens: "everyone", fastSignIn: "banana", extra: "everyone" })).toEqual({ ...DEFAULT_MODES, keepScreens: "everyone" });
    expect(parseDeviceCopy("{bad")).toBeNull();
    expect(parseDeviceCopy(JSON.stringify({ modes: { fastSignIn: "off" }, admin: "yes" }))).toEqual({ modes: { ...DEFAULT_MODES, fastSignIn: "off" }, admin: false });
  });
  it("a phone that has never heard the switches keeps the old behavior", () => {
    for (const name of SPEED_SWITCH_NAMES) expect(speedOn(name)).toBe(false);
  });
});
