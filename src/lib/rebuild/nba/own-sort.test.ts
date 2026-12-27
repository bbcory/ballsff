import { describe, expect, it } from "vitest";
import { ownSort } from "./own-sort";

describe("ownSort", () => {
  it("is what sort gives for a real order, and keeps equals as they came", () => {
    const list = Array.from({ length: 40 }, (_, i) => ({ i, v: (i * 17) % 7 }));
    const by = (a: { v: number }, b: { v: number }) => a.v - b.v;
    expect(ownSort(list.slice(), by)).toEqual(list.slice().sort(by));
  });
  it("teams that beat each other in a circle come out the same every time, however often it runs", () => {
    const won = ["AB", "BC", "CA"];
    const head = (a: string, b: string) => Number(won.includes(b + a)) - Number(won.includes(a + b));
    const first = ownSort(["A", "B", "C"], head);
    for (let k = 0; k < 20000; k++) expect(ownSort(["A", "B", "C"], head)).toEqual(first);
  });
});
