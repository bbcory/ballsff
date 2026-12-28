import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { apartFrom, SPARES, theirs } from "./namesake";

const ray = { first: "Ray", last: "Dawes" };
/** Words in a speaker's name that are a title or a job, not a name. */
const PLAIN = new Set("A An The Your Coach Mr Mrs Ms Cousin Doc Head Scout Receiver Spotter Desk Woman Man Somebody Rookie Bus Teammate Voice GM Friend Painter Reporter Barber Chair Narrator Middle Left Right".split(" "));

describe("a name of the story's own that is his", () => {
  it("goes to somebody else, and his stays", () => {
    expect(apartFrom(ray, (me) => `Cousin Ray looks over at ${me.first}. "${me.first}!"`)).toBe('Cousin Boyce looks over at Ray. "Ray!"');
    expect(theirs("Lou's cart. LOU'S. Louder.", { first: "Lou", last: "Price" })).toBe("Gil's cart. GIL'S. Louder.");
  });
  it("changes nothing for anybody else", () => {
    expect(apartFrom({ first: "Deshawn", last: "Ortega" }, () => "Cousin Ray and Junie")).toBe("Cousin Ray and Junie");
  });
  it("has a spare for every speaker the new story names", () => {
    const missing = new Set<string>();
    for (const dir of ["src/lib/career/nba/tale", "src/lib/career/nfl/tale", "src/lib/career/tale"])
      for (const f of readdirSync(join(process.cwd(), dir))) {
        if (!f.endsWith(".ts") || f.includes(".test.")) continue;
        const s = readFileSync(join(process.cwd(), dir, f), "utf-8");
        for (const m of s.matchAll(/\bsays\("([^"]+)"\)|\[[A-Z_0-9]+, "([A-Z][^"]*)"\]/g))
          for (const w of (m[1] ?? m[2]!).replace(/\.(text|phone)$/, "").match(/\b[A-Z][a-z]{2,}\b/g) ?? []) if (!PLAIN.has(w) && !SPARES[w]) missing.add(w);
      }
    expect([...missing]).toEqual([]);
  });
  it("never hands out a name that is itself on the list", () => {
    expect(Object.values(SPARES).filter((v) => SPARES[v])).toEqual([]);
  });
});
