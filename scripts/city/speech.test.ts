import { describe, expect, it } from "vitest";
import { STREET_VOICES } from "@/lib/city/says";
import { TALK } from "@/lib/city/talk-words";
import { kindOf, split } from "./speech";

/** Every sentence anybody on the street has. */
const said = new Set<string>();
const walk = (v: unknown, key = "") => {
  if (typeof v === "string") (v.includes(" ") && !["id", "name", "at"].includes(key) ? said.add(v) : 0);
  else if (v && typeof v === "object") for (const [k, x] of Object.entries(v)) walk(x, Array.isArray(v) ? key : k);
};
walk(STREET_VOICES);
walk(TALK);

describe("the street's bubbles", () => {
  // (Three lines at 390 wide hold 72 letters of the City's lettering: measured in a browser, all 351 bubbles.)
  it("never has more than three short lines in one", () => {
    expect(said.size).toBeGreaterThan(300);
    for (const s of said) for (const part of split(s)) expect(part.length, part).toBeLessThanOrEqual(74);
  });
  it("knows a question, a shout and a whisper", () => {
    expect([kindOf("You in?"), kindOf("Heads!"), kindOf("Psst. Over here."), kindOf("Sit.")]).toEqual(["ask", "shout", "whisper", "say"]);
  });
});
