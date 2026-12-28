/**
 * The parent is Mom or Dad, the career picks one (save.story.cast.parent). So in a scene the parent speaks in, no line
 * may call them Ma, Mom or Dad unless that scene asks which one it is.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = join(__dirname, "..");
const files = ["nba/tale", "nfl/tale"].flatMap((d) => readdirSync(join(ROOT, d)).filter((f) => f.endsWith(".ts") && !f.endsWith(".test.ts")).map((f) => `${d}/${f}`));
const SPOKEN = /"(?:[^"\\\n]|\\.)*"|`(?:[^`\\]|\\.)*`/g;

describe("the parent's scenes", () => {
  it("never call them Ma, Mom or Dad without asking which", () => {
    const wrong: string[] = [];
    for (const f of files) {
      for (const block of readFileSync(join(ROOT, f), "utf8").split(/\n(?=\s{2}(?:scene|moment)\()/)) {
        if (!/\bpar\(|\.parent\(/.test(block) || block.includes("cast.parent")) continue;
        for (const s of block.match(SPOKEN) ?? []) if (/\b(Ma|Mama|Momma|Mom|Dad)\b/.test(s)) wrong.push(`${f}: ${s}`);
      }
    }
    expect(wrong).toEqual([]);
  });
});
