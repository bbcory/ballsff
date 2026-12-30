import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { decode } from "./arcade";
import { ARCADE_FILES, ARCADE_UP as UP } from "./arcade-data";
import { BI } from "./athlete";

const skin = (level: number) => {
  const b = readFileSync(`public/rebuild-data/arcade/${ARCADE_FILES[level]}`);
  return decode(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer, level)["skin"]!;
};
const share = (d: ReturnType<typeof skin>, i: number, bone: number) => [0, 1, 2, 3].reduce((n, k) => n + (d.bi[i * 4 + k] === bone ? d.bw[i * 4 + k]! : 0), 0) / 255;

describe("an arcade face with its head tipped", () => {
  it("moves its chin and lower lip with the head, at every level", () => {
    for (const level of [0, 1, 2]) {
      const d = skin(level);
      let worst = 0, throat = 0;
      for (let i = 0; i < d.v; i++) {
        const y = d.rest[i * 3 + 1]! - UP, z = d.rest[i * 3 + 2]!;
        if (y > 0.866 && y < 0.9 && z > 0.048) worst = Math.max(worst, share(d, i, BI.neck));
        if (y > 0.83 && y < 0.855 && z > 0) throat = Math.max(throat, share(d, i, BI.neck));
        const all = [0, 1, 2, 3].reduce((n, k) => n + d.bw[i * 4 + k]!, 0);
        expect(Math.abs(all - 255)).toBeLessThanOrEqual(2);
      }
      expect(worst).toBeLessThan(0.05);
      // (The throat still bends with the neck.)
      expect(throat).toBeGreaterThan(0.4);
    }
  });
});
