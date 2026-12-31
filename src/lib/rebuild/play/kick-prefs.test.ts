import { describe, expect, it } from "vitest";
import { CARD, cleanPrefs, important, KICK_DEFAULTS, shows, takes } from "./kick-prefs";

describe("kicking choices", () => {
  it("starts with him kicking and every kick seen", () => {
    expect(cleanPrefs(null)).toEqual(KICK_DEFAULTS);
    expect(cleanPrefs({ who: "nobody", show: 3, xpKicker: "yes" })).toEqual(KICK_DEFAULTS);
  });
  it("leaves the extra points to the kicker when asked", () => {
    expect([takes("xp", KICK_DEFAULTS), takes("xp", { ...KICK_DEFAULTS, xpKicker: true }), takes("fg", { ...KICK_DEFAULTS, xpKicker: true }), takes("fg", { ...KICK_DEFAULTS, who: "kicker" })]).toEqual([true, false, true, false]);
  });
  it("shows the ones that matter", () => {
    const at = { q: 2, left: 400 };
    expect([important({ ...at, kind: "punt" }), important({ ...at, kind: "fg", far: 52 }), important({ ...at, kind: "fg", far: 30 }), important({ kind: "fg", far: 30, q: 4, left: 90 }), important({ ...at, kind: "ko", td: true })]).toEqual([false, true, false, true, true]);
    expect([shows({ ...at, kind: "punt" }, KICK_DEFAULTS), shows({ ...at, kind: "punt" }, { ...KICK_DEFAULTS, show: "important" }), shows({ ...at, kind: "ko", onside: true }, { ...KICK_DEFAULTS, show: "note" })]).toEqual([true, false, false]);
  });
  it("has one sentence for each kick", () => {
    for (const line of Object.values(CARD)) expect(line.split(". ").length).toBe(1);
  });
});
