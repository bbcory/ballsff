import { describe, expect, it } from "vitest";
import pack from "@/components/rebuild/athlete/packs/nba-lobs";
import { passPool, POOLS } from "./acts2";
import { Finishes, LOBBED } from "./finishes";

const man = (over: object = {}) => ({ id: "p1", ht: 78, wt: 215, a: { ins: 75, mid: 75, tp: 70, ft: 75, hnd: 75, pas: 75, orb: 60, drb: 60, idf: 60, pdf: 60, stl: 60, blk: 60, ath: 80, iq: 75 }, ...over });
const ents = (t: number) => [{ pl: man(), x: 25, y: 10, shot: { t, read: { dist: 5 } } }] as never;
const finish = (first: object | null, kind: string, t: number, n = 100) => {
  const f = new Finishes();
  if (first) f.see({ n: n - 20, ...first } as never, ents(t), () => true, true);
  if (t > 5) f.see({ k: "lob", n: n - 1, e: 0, how: "lay" } as never, ents(t), () => true, true);
  return f.see({ k: "gather", n, e: 0, kind } as never, ents(t), () => true, true)!.id as string;
};

describe("a ball in the air on purpose", () => {
  const lob = { k: "pass", e: 1, to: 0, lob: true };
  const glass = { k: "glass", e: 0, to: 0, hit: 12, x: 25, y: 5, z: 11.5 };
  it("is dunked as a lob, off the backboard too", () => {
    for (const from of [lob, glass]) for (let n = 100; n < 130; n++) expect(LOBBED).toContain(finish(from, "dunk", 11, n));
  });
  it("is laid in from over his head only if he went up with it there and then", () => {
    for (let n = 100; n < 130; n++) expect(finish(lob, "layup", 11, n)).toMatch(/^l_oop/);
    expect(finish(lob, "layup", 0)).not.toMatch(/^l_oop/);
  });
  it("has a throw of its own up off the glass, and every move is in the pack", () => {
    expect(passPool(1.2, 10, 70, "glass")).toBe("passGlass");
    for (const id of [...POOLS.passGlass, ...POOLS.takeLob, "l_oop", "l_ooptip", "x_blown"]) expect(Object.keys(pack.like)).toContain(id);
  });
});
