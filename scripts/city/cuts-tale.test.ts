import { describe, expect, it } from "vitest";
import { CHAIR_MOMENTS } from "@/lib/career/nba/tale/chair";
import type { TaleLine, TaleNow } from "@/lib/career/tale/types";
import { ACTS, actOf, shotOf, viewOf, whoOf } from "./cuts-tale";

const m = CHAIR_MOMENTS.find((x) => x.id === "nba.town.two-chairs")!;
const now = (pts: number) => ({ last: { stats: { pts } } }) as unknown as TaleNow;
const lines: TaleLine[] = [...m.lines, ...m.choices!.flatMap((c) => c.lines ?? [])];
const said = lines.map((l) => ({ id: l.who, t: typeof l.t === "string" ? l.t : l.t(now(19)) }));

describe("the scene in FRESH CUTS", () => {
  it("has a seat for everybody who speaks, and a picture for every line", () => {
    for (const b of said) {
      if (b.id !== "narrator") expect(whoOf(b), b.id).not.toBeNull();
      expect(shotOf(b), b.t).toBeTruthy();
    }
  });
  it("does what the lines say is done", () => {
    expect(said.filter((b) => actOf(b.t).write)).toHaveLength(1);
    expect(said.filter((b) => actOf(b.t).stops)).toHaveLength(1);
    expect(said.filter((b) => actOf(b.t).turn)).toHaveLength(1);
    // (Nothing told without a voice is only a caption over the wide picture, but the two that are about the whole shop.)
    expect(said.filter((b) => b.id === "narrator" && shotOf(b) === "all").map((b) => b.t)).toEqual(["Back at Fresh Cuts, the whole shop's arguing about whether you'll last.", "Nobody argues for a good while."]);
  });
  it("knows every one of its lines by the words they have now", () => {
    const all = m.lines.concat(m.choices!.flatMap((c) => c.lines ?? [])).flatMap((l) => [0, 9, 19].map((p) => (typeof l.t === "string" ? l.t : l.t(now(p)))));
    for (const a of ACTS) expect(all.some((t) => a.says.test(t)), String(a.says)).toBe(true);
  });
  it("stands before the mirror's wall for faces and behind him for the mirror", () => {
    const heads = { you: [0, 5, 2.3], barber: [-1.5, 6, 2.5], two: [5.2, 5, 2.3], three: [-5.2, 5, 2.3] } as Parameters<typeof viewOf>[1];
    for (const wide of [true, false]) for (const s of ["all", "you", "barber", "two", "three"] as const) expect(viewOf(s, heads, wide).from[2]).toBeLessThan(-2);
    expect(viewOf("mirror", heads, true).from[2]).toBeGreaterThan(8);
  });
});
