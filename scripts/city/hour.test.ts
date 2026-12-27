import { describe, expect, it } from "vitest";
import { nightAt } from "./hour";

const at = (h: number) => new Date(2026, 11, 27, h, 30);
describe("the city's hour", () => {
  it("goes by the phone's clock: night from seven in the evening to six in the morning", () => {
    expect([0, 5, 6, 12, 18, 19, 23].map((h) => nightAt(null, at(h)))).toEqual([true, true, false, false, false, true, true]);
  });
  it("is what the address asks for when it asks", () => {
    expect([nightAt("day", at(23)), nightAt("night", at(12)), nightAt("noon", at(23))]).toEqual([false, true, true]);
  });
});
