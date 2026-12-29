import { describe, expect, it } from "vitest";
import { TAKE_LINE, takeLine, takeOf } from ".";

describe("the takeovers with a rule of their own", () => {
  it("belong to the quarterback who has them, and to nobody else", () => {
    expect(["main.arm", "pure.arm", "hot.arm"].map((id) => takeOf("QB", id))).toEqual([
      "rocket",
      "moon",
      "xray",
    ]);
    expect([takeOf("WR", "main.arm"), takeOf("QB", "two.acc"), takeOf("QB", undefined)]).toEqual([
      undefined,
      undefined,
      undefined,
    ]);
  });

  it("leaves the old look's line as it is", () => {
    expect(takeLine("QB", "main.arm", "as it was")).toBe("as it was");
    expect(Object.keys(TAKE_LINE)).toHaveLength(12);
  });
});
