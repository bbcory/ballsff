import { describe, expect, it } from "vitest";
import { another, Cast, isWoman, kinOf, reads, unlike } from "./cast";
import { FIGURES } from "./people";

describe("nobody twice", () => {
  const many = () => { const c = new Cast(); return Array.from({ length: 40 }, (_, i) => c.at(FIGURES[(i * 7) % 5]!.id, (i % 2) * 30, -i * 6)); };
  it("the first of a look is that one, everybody after is somebody else", () => {
    const all = many();
    expect(all.filter((l) => FIGURES.includes(l)).length).toBe(5);
    expect(new Set(all.map((l) => l.id)).size).toBe(40);
  });
  it("no two in one view look alike", () => {
    const all = many();
    for (const [i, a] of all.entries()) for (const [j, b] of all.entries()) if (j > i && Math.abs(i - j) * 6 < 60 && !(FIGURES.includes(a) && FIGURES.includes(b))) expect(unlike(a, b), `${a.id} ${b.id}`).toBeGreaterThan(1);
  });
  it("the same people every day", () => expect(many()).toEqual(many()));
  it("stays who they are: age, and man or woman; a child stays a child", () => {
    for (const f of FIGURES) for (let n = 1; n < 20; n++) {
      const l = another(f, n);
      expect([l.age, l.pose, kinOf(l.id), isWoman(l.id), l.size < 0.8]).toEqual([f.age, f.pose, f.id, isWoman(f.id), f.size < 0.8]);
    }
  });
});

describe("shirts", () => {
  it("never read as bare skin", () => {
    for (const f of FIGURES)
      for (const l of [f, ...Array.from({ length: 200 }, (_, n) => another(f, n + 1))]) {
        expect([l.id, reads(l.shirt, l.skin)]).toEqual([l.id, true]);
        expect([l.id, reads(l.night.shirt, l.skin)]).toEqual([l.id, true]);
      }
  });
});
