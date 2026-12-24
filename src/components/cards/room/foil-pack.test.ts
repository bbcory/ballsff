import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { ART_FILES } from "../stage/art-files";
import { readShapes } from "../stage/opening-art";
import { curl, jag } from "./foil-pack";
import { cardShape } from "./opening-parts";

const DIR = "public/cards-art/";

describe("the torn strip", () => {
  it("stays put until the tear reaches it", () => { expect(curl(0)).toEqual({ along: 0, out: 0, angle: 0 }); expect(curl(-1).out).toBe(0); });
  it("keeps the foil's length as it rolls up (it bends, it doesn't stretch)", () => {
    let len = 0, prev = curl(0.0001);
    for (let s = 0.0011; s < 0.22; s += 0.001) { const c = curl(s); len += Math.hypot(c.along - prev.along, c.out - prev.out); prev = c; }
    expect(len).toBeGreaterThan(0.215); expect(len).toBeLessThan(0.221);
  });
  it("tears inside the wrapper, clear of the sealed end", () => { for (let u = 0; u <= 1; u += 0.01) expect(Math.abs(jag(u))).toBeLessThan(0.02); });
});

describe("the art files", () => {
  const names = Object.values(ART_FILES).filter(Boolean) as string[];
  it("are all there, with nothing left over", () => { expect(readdirSync(DIR).filter((f) => !/^(plate|art|geo|balls)-/.test(f)).sort()).toEqual([...names].sort()); });
  it("stay small enough for a phone (under 600 KB together)", () => { expect(names.reduce((n, f) => n + readFileSync(DIR + f).length, 0)).toBeLessThan(600_000); });
  it("hold sound shapes", () => {
    const b = readFileSync(DIR + ART_FILES.shapes);
    const a = readShapes(b.buffer.slice(b.byteOffset, b.byteOffset + b.length) as ArrayBuffer);
    expect(Math.max(...a.idx)).toBeLessThan(a.pos.length / 3); expect(Math.max(...a.ledIdx)).toBeLessThan(a.ledPos.length / 3);
    expect(a.felt.length).toBe(a.pos.length / 3); expect(a.led.length).toBe((a.ledPos.length / 3) * 4);
    expect(a.pack.length).toBe((a.packGrid[0] + 1) * (a.packGrid[1] + 1) * 2 * 3);
    expect(a.peak.every((p) => p > 0)).toBe(true);
  });
});

it("a card's face, back and edge face outwards", () => {
  const g = cardShape(0.2, 0.28, 0.004, 0.0085), p = g.getAttribute("position"), n = g.getAttribute("normal"), ix = g.getIndex()!;
  for (let i = 0; i < ix.count; i += 3) {
    const v = (k: number) => [p.getX(ix.getX(i + k)), p.getY(ix.getX(i + k)), p.getZ(ix.getX(i + k))] as const;
    const [a, b, c] = [v(0), v(1), v(2)], u = b.map((x, k) => x - a[k]!), w = c.map((x, k) => x - a[k]!);
    const cross = [u[1]! * w[2]! - u[2]! * w[1]!, u[2]! * w[0]! - u[0]! * w[2]!, u[0]! * w[1]! - u[1]! * w[0]!], j = ix.getX(i);
    expect(cross[0]! * n.getX(j) + cross[1]! * n.getY(j) + cross[2]! * n.getZ(j)).toBeGreaterThan(0);
  }
});
