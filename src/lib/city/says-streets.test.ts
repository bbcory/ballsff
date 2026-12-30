import { describe, expect, it } from "vitest";
import { SAYS_MAX, STREET_VOICES } from "./says";
import { CHAT_VOICES } from "./says-streets";

describe("who talks on the other streets", () => {
  it("is on every one of them, each only once, and nobody from Coral Street", () => {
    expect(new Set(CHAT_VOICES.map((v) => v.street))).toEqual(new Set(["hoops", "gym", "field"]));
    expect(new Set([...CHAT_VOICES, ...STREET_VOICES].map((v) => v.id)).size).toBe(CHAT_VOICES.length + STREET_VOICES.length);
    expect(new Set([...CHAT_VOICES, ...STREET_VOICES].map((v) => v.name)).size).toBe(CHAT_VOICES.length + STREET_VOICES.length);
  });
  it("says short lines", () => {
    for (const v of CHAT_VOICES) for (const [pass, tap] of [v.day, v.night]) {
      expect(pass.length, pass).toBeLessThanOrEqual(SAYS_MAX.pass);
      expect(tap.length, tap).toBeLessThanOrEqual(SAYS_MAX.tap);
    }
  });
});
