import { describe, expect, it } from "vitest";
import { TAKE_LINE, takeLine, takeOf } from ".";

describe("the deep takeovers", () => {
  it("belong to a quarterback's three arm takeovers and nothing else", () => {
    expect(["main.arm", "pure.arm", "hot.arm"].map((id) => takeOf("QB", id))).toEqual([
      "rocket",
      "moon",
      "xray",
    ]);
    expect([takeOf("WR", "main.arm"), takeOf("QB", "main.acc"), takeOf("QB", undefined)]).toEqual([
      undefined,
      undefined,
      undefined,
    ]);
  });

  it("leaves the old look's line as it is", () => {
    expect(takeLine("QB", "main.arm", "as it was")).toBe("as it was");
    expect(Object.keys(TAKE_LINE).length).toBeGreaterThan(3);
  });
});
