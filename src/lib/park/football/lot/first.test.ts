import { describe, expect, it } from "vitest";
import { LOT_FIRST, LOT_SAYS, lotFirstCount, lotFirstDid, lotFirstNeeds, sackWhy } from "./first";

const store = (start: Record<string, string> = {}) => {
  const kept = { ...start };
  return { getItem: (k: string) => kept[k] ?? null, setItem: (k: string, v: string) => void (kept[k] = v), kept };
};

describe("the Lot: somebody's first downs as the passer", () => {
  it("says tap to snap until he has snapped twice", () => {
    const s = store();
    expect(lotFirstNeeds(s, "snap")).toBe(true);
    lotFirstDid(s, "snap");
    expect(lotFirstNeeds(s, "snap")).toBe(true);
    lotFirstDid(s, "snap");
    expect(lotFirstNeeds(s, "snap")).toBe(false);
    expect(LOT_FIRST.snap).toBe(2);
  });

  it("counts each thing by itself, and keeps counting on the same phone", () => {
    const s = store();
    lotFirstDid(s, "throw");
    expect([lotFirstCount(s, "snap"), lotFirstCount(s, "throw"), lotFirstCount(s, "sack")]).toEqual([0, 1, 0]);
    for (let i = 0; i < 5; i++) lotFirstDid(s, "throw");
    expect(lotFirstNeeds(s, "throw")).toBe(false);
    expect(lotFirstNeeds(s, "sack")).toBe(true);
  });

  it("reads rubbish as nothing known, and no store as everything known", () => {
    for (const junk of ["", "null", "[1]", "{\"snap\":\"x\"}", "{\"snap\":-3}", "{oops"]) expect(lotFirstCount(store({ "bb-lot-first": junk }), "snap")).toBe(0);
    expect(lotFirstNeeds(null, "snap")).toBe(false);
    expect(() => lotFirstDid(null, "snap")).not.toThrow();
    const full = { getItem: () => null, setItem: () => { throw new Error("full"); } };
    expect(() => lotFirstDid(full, "snap")).not.toThrow();
  });

  it("says why he was sacked, with the side only when it is plain", () => {
    expect(sackWhy(-4)).toBe("He came free on the left. Watch the lights.");
    expect(sackWhy(3)).toBe("He came free on the right. Watch the lights.");
    expect(sackWhy(0.4)).toBe("He came free. Watch the lights.");
  });

  it("keeps the words short enough for one line or two on a phone held sideways", () => {
    expect(LOT_SAYS.snap).toBe("Tap the field to snap");
    for (const t of Object.values(LOT_SAYS)) expect(t.length).toBeLessThanOrEqual(72);
  });
});
