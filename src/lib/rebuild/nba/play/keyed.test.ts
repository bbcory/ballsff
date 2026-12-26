import { describe, expect, it } from "vitest";
import { KEY, keyedCost, keying, usualPro } from "./keyed";

describe("how a defense keys on him", () => {
  const u = usualPro(80);
  it("looks at how he scores: the same points on more shots bring more of it, on fewer less", () => {
    const at = (fga: number) => keying(u, 21, fga, 32);
    expect(at(26)).toBeGreaterThan(at(21));
    expect(at(21)).toBeGreaterThan(at(15));
    expect(keying(u, 6, 8, 20)).toBe(0);
  });
  it("but it is no hiding place: a man who needs few shots is still guarded for most of what he scores (his season stays under the best there have been)", () => {
    const star = usualPro(97);
    // Twenty points on ten shots at the half: far more than usual for ten shots, and they mind nearly all of them.
    expect((20 - star.shot * 10) * KEY.how).toBeLessThan(4);
    expect(keying(star, 20, 10, 16)).toBeGreaterThan(keying(star, 14, 10, 16));
    expect(keying(star, 20, 10, 16)).toBeGreaterThan(0.4);
  });
  it("costs him most over a man, little when he is open, and a star more than a starter", () => {
    expect(keyedCost(u, 1, -0.8)).toBeGreaterThan(keyedCost(u, 1, 0) * 1.5);
    expect(keyedCost(u, 1, 0.8)).toBeLessThan(keyedCost(u, 1, 0) * 0.4);
    expect(keyedCost(usualPro(97), 1, 0)).toBeGreaterThan(keyedCost(u, 1, 0) * 1.8);
    expect(keyedCost(u, 0, -1)).toBe(0);
    expect(KEY.pass).toBeGreaterThan(0.1);
  });
  it("expects more of a better man, and never more than one of the best seasons there has been", () => {
    const pts = [60, 70, 80, 90, 97, 99].map((o) => usualPro(o).pts * 32);
    for (let i = 1; i < pts.length; i++) expect(pts[i]!).toBeGreaterThan(pts[i - 1]!);
    expect(pts.at(-1)!).toBeLessThanOrEqual(35);
  });
});
