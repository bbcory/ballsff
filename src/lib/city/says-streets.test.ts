import { describe, expect, it } from "vitest";
import { SAYS_MAX, STREET_VOICES } from "./says";
import { CHAT_VOICES } from "./says-streets";

describe("who talks on the other streets", () => {
  it("is on every one of them, each only once, and nobody from Coral Street", () => {
    expect(new Set(CHAT_VOICES.map((v) => v.street))).toEqual(new Set(["hoops", "gym", "field"]));
    const all = [...CHAT_VOICES, ...CHAT_VOICES.flatMap((v) => (v.back ? [v.back] : [])), ...STREET_VOICES];
    expect(new Set(all.map((v) => v.id)).size).toBe(all.length);
    expect(new Set(all.map((v) => v.name)).size).toBe(all.length);
  });
  it("says short lines", () => {
    for (const v of CHAT_VOICES) for (const line of v.back ? [v.back.day, v.back.night] : []) expect(line.length, line).toBeLessThanOrEqual(SAYS_MAX.pass);
    for (const v of CHAT_VOICES) for (const [pass, tap] of [v.day, v.night]) {
      expect(pass.length, pass).toBeLessThanOrEqual(SAYS_MAX.pass);
      expect(tap.length, tap).toBeLessThanOrEqual(SAYS_MAX.tap);
    }
  });
});
