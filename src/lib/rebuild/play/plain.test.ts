import { describe, expect, it } from "vitest";
import { ALL_LOOKS, ALL_PLAYS, FORM_PLAYS } from "./design";
import { PLAIN, PLAIN_LOOK } from "./plain";

describe("calls in everyday words", () => {
  it("has a short line for every play and every coverage", () => {
    for (const p of [...ALL_PLAYS, ...FORM_PLAYS]) expect(PLAIN[p.id]?.length ?? 99, p.id).toBeLessThan(95);
    for (const l of ALL_LOOKS) expect(PLAIN_LOOK[l].length, l).toBeLessThan(95);
  });
});
