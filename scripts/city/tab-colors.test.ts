import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { tabOf } from "@/components/career/tab-color";
import { STREET_VOICES } from "@/lib/city/says";
import { colorOf, PEOPLE, personOf } from "@/lib/city/tab-colors";
import { colorOf as inTheStreet } from "./speech";

const career = (l: { who: string; name?: string; id?: string }) => (tabOf(l) as Record<string, string>)["--tab"];

describe("one color a person, everywhere", () => {
  it("has the street, its stories and the career read one table", () => {
    // (The bubble over a head, and the story told in the street, which takes it from there.)
    expect(inTheStreet).toBe(colorOf);
    expect(readFileSync("scripts/city/tale-talk.ts", "utf8")).toMatch(/import \{ colorOf \} from "\.\/speech"/);
    for (const f of ["scripts/city/speech.ts", "src/components/career/tab-color.ts"]) expect(readFileSync(f, "utf8"), f).not.toMatch(/#[0-9a-f]{6}", "#/i);
  });
  it("gives Dad and Lou the same in all three", () => {
    for (const [street, story, name] of [["city-dad", "parent", "Dad"], ["city-lou", "lou", "Lou"], ["city-junie", "junie", "Junie"]] as const) {
      expect(new Set([inTheStreet(street), colorOf(story), career({ who: "anon", id: story, name }), career({ who: "anon", name })]).size, name).toBe(1);
    }
    expect(colorOf("parent")).toBe("#2f7a46");
  });
  it("has a row for everybody who speaks in the street", () => {
    for (const v of STREET_VOICES) expect(PEOPLE[personOf(v.id)], v.id).toBeDefined();
  });
});
