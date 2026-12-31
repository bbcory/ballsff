import { describe, expect, it } from "vitest";
import { reasonsFor } from "./trade-why";

const no = { accept: false, short: 10, theyGet: 90, reasons: [] as string[] };

describe("why they say no", () => {
  it("always says something", () => {
    expect(reasonsFor(no)).toEqual(["Close. Add a little more and they'd do it."]);
    expect(reasonsFor({ ...no, short: 200 })[0]).toMatch(/isn't close/);
  });
  it("good news doesn't lead a No", () => {
    expect(reasonsFor({ ...no, reasons: ["Ray fills a need for them.", "They're already deep at Safety."] })).toEqual(["They're already deep at Safety.", "Ray fills a need for them."]);
    expect(reasonsFor({ ...no, short: 200, reasons: ["Ray fills a need for them."] })).toHaveLength(2);
  });
  it("leaves a yes and a hard rule alone", () => {
    expect(reasonsFor({ ...no, accept: true, reasons: ["x"] })).toEqual(["x"]);
    expect(reasonsFor({ ...no, blocked: "Trades are closed.", reasons: [] })).toEqual([]);
  });
});
