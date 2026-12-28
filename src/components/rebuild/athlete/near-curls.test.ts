import { describe, expect, it } from "vitest";
import { choose, NEAR_CURLS, SLACK, TALL, type Head } from "./near-curls";

const head = (tall: number, close = false): Head => ({ tall, close, seen: 0 });

describe("small round curls on the nearest heads only", () => {
  it("never more than two, and the biggest", () => {
    const all = [0.25, 0.5, 0.3, 0.45, 0.22, 0.4].map((t) => head(t));
    choose(all);
    expect(all.filter((h) => h.close).map((h) => h.tall).sort()).toEqual([0.45, 0.5]);
    expect(all.filter((h) => h.close).length).toBe(NEAR_CURLS);
  });

  it("nobody who is small in the picture", () => {
    const all = [head(TALL - 0.01), head(0.05)];
    choose(all);
    expect(all.some((h) => h.close)).toBe(false);
  });

  it("a little slack in the size, so it doesn't flip at the edge", () => {
    const [had, had2, new1] = [head(TALL * (SLACK + 0.05), true), head(TALL * (SLACK - 0.05), true), head(TALL * (SLACK + 0.05))];
    choose([had, had2]);
    expect([had.close, had2.close]).toEqual([true, false]);
    choose([new1]);
    expect(new1.close).toBe(false);
  });

  it("who has them keeps them until another is clearly bigger", () => {
    const [a, c, d] = [head(0.5), head(0.3, true), head(0.31)];
    choose([a, c, d]);
    expect(c.close).toBe(true);
    expect(d.close).toBe(false);
  });
});
