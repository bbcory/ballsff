import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { reliefWords, sinceWords } from "./shifts";
import { tripWords } from "./trips";

const sources = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((d) => (d.isDirectory() ? sources(join(dir, d.name)) : /\.tsx?$/.test(d.name) && !d.name.includes(".test.") ? [join(dir, d.name)] : []));

describe("lines that name a score", () => {
  it("points gained while he sat are never said as the score", () => {
    expect(reliefWords(3)).toBe("Since you sat: +3.");
    expect(reliefWords(-6)).toBe("Since you sat: -6.");
    expect(reliefWords(0)).toBe("Since you sat: even.");
    expect(sinceWords("GAR", 4, "KIN", 9)).toBe("Since you last had the controls: GAR scored 4, KIN 9.");
  });
  it("up and down are said of the game as it stands, his side first", () => {
    expect(tripWords({ per: 3, from: 60, k: "off" }, -6, false).note).toMatch(/^Down 6\. /);
    expect(tripWords({ per: 3, from: 60, k: "def" }, 3, false).note).toMatch(/^Up 3\. /);
  });
  it('nobody writes "You\'re up 3" by hand', () => {
    const bad = [...sources("src/components/career"), ...sources("src/lib/career/nba")].filter((f) => /\b(You're|We're|They're) (\$\{[^}]*)?(up|down) (\$\{|\d)/.test(readFileSync(f, "utf8")));
    expect(bad).toEqual([]);
  });
});
