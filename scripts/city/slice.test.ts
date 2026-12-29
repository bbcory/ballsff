import { describe, expect, it } from "vitest";
import { sliced } from "./slice";

describe("long work in pieces", () => {
  it("lets a picture through only when the time is used up, and counts anew from there", async () => {
    let t = 0, pictures = 0;
    const rest = sliced(30, () => t, async () => void pictures++);
    for (let i = 0; i < 100; i++) {
      t += 10;
      await rest();
    }
    expect(pictures).toBe(33);
  });
});
