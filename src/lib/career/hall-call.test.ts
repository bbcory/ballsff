import { describe, expect, it } from "vitest";
import { fiveYears, speech, teammateCall } from "./hall-call";

describe("the call", () => {
  it("is the same life every time", () => {
    expect(fiveYears("nfl", "Harlan", 7)).toEqual(fiveYears("nfl", "Harlan", 7));
    expect(fiveYears("nba", "Harlan", 0).line).toContain("Harlan");
  });
  it("gives three ways to start the speech, with or without a coach", () => {
    expect(speech("Mom", null)).toHaveLength(3);
    expect(speech("Dad", "Coach Greer")[1]!.says).toContain("Coach Greer");
  });
  it("still calls a man who didn't get in", () => {
    expect(teammateCall(null).who).toBe("An old teammate");
  });
});
