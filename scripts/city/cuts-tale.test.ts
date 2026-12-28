import { describe, expect, it } from "vitest";
import { CHAIR_MOMENTS } from "@/lib/career/nba/tale/chair";
import { PACK as FOOTBALL } from "@/lib/career/nfl/tale";
import { YEARS } from "@/lib/career/nfl/tale/years";
import { SOMEBODY } from "@/lib/career/nba/tale/somebody";
import { IN_TOWN } from "@/lib/career/tale/in-town";
import type { TaleLine, TaleNow } from "@/lib/career/tale/types";
import { ACTS, actOf, shotOf, viewOf, whoOf } from "./cuts-tale";

const m = CHAIR_MOMENTS.find((x) => x.id === "nba.town.two-chairs")!;
const now = (pts: number) => ({ last: { stats: { pts } } }) as unknown as TaleNow;
const lines: TaleLine[] = [...m.lines, ...m.choices!.flatMap((c) => c.lines ?? [])];
const said = lines.map((l) => ({ id: l.who, t: typeof l.t === "string" ? l.t : l.t(now(19)) }));

const football = [...FOOTBALL.moments, ...YEARS.moments].filter((x) => IN_TOWN[x.id]?.room === "FRESH CUTS"), week = SOMEBODY.moments.find((x) => x.id === "nba.shop.that-week")!;
describe("the scene in FRESH CUTS", () => {
  it("has football's scenes too: a seat for everybody who speaks, a picture for every line, one thing done for each", () => {
    expect(football.map((x) => x.id).sort()).toEqual(Object.keys(IN_TOWN).filter((id) => id.startsWith("nfl.") && IN_TOWN[id]!.room === "FRESH CUTS").sort());
    for (const x of [week, ...football]) for (const l of [...x.lines, ...(x.choices ?? []).flatMap((c) => c.lines ?? [])]) {
      const b = { id: l.who, t: typeof l.t === "string" ? l.t : l.t(now(9)) };
      if (b.id !== "narrator") expect(whoOf(b), `${x.id}: ${b.id}`).not.toBeNull();
      // (Told without a voice: it says where to look.)
      else expect(ACTS.some((a) => a.says.test(b.t)), `${x.id}: ${b.t}`).toBe(true);
      expect(ACTS.filter((a) => a.says.test(b.t)).length, b.t).toBeLessThan(3);
    }
  });
  it("has a seat for everybody who speaks, and a picture for every line", () => {
    for (const b of said) {
      if (b.id !== "narrator") expect(whoOf(b), b.id).not.toBeNull();
      expect(shotOf(b), b.t).toBeTruthy();
    }
  });
  it("looks up at the set when the first thing told is that his game is on", () => {
    expect(shotOf({ id: "narrator", t: football.find((x) => x.id === "nfl.tape.not-him")!.lines[0]!.t as string })).toBe("tv");
    expect(shotOf({ id: "narrator", t: football.find((x) => x.id === "nfl.whonow.a")!.lines[0]!.t as string })).toBe("tv");
  });
  it("does what the lines say is done", () => {
    expect(said.filter((b) => actOf(b.t).write)).toHaveLength(1);
    expect(said.filter((b) => actOf(b.t).stops)).toHaveLength(1);
    expect(said.filter((b) => actOf(b.t).turn)).toHaveLength(1);
    // (Nothing told without a voice is only a caption over the wide picture, but the two that are about the whole shop.)
    expect(said.filter((b) => b.id === "narrator" && shotOf(b) === "all").map((b) => b.t)).toEqual(["Back at Fresh Cuts, the whole shop's arguing about whether you'll last.", "Nobody argues for a good while."]);
  });
  it("knows every one of its lines by the words they have now", () => {
    const all = [m, week, ...football].flatMap((x) => [...x.lines, ...(x.choices ?? []).flatMap((c) => c.lines ?? [])]).flatMap((l) => (typeof l.t === "string" ? [l.t] : [0, 9, 19].map((p) => (l.t as (n: TaleNow) => string)(now(p)))));
    for (const a of ACTS) expect(all.some((t) => a.says.test(t)), String(a.says)).toBe(true);
  });
  it("stands before the mirror's wall for faces and behind him for the mirror", () => {
    const heads = { you: [0, 5, 2.3], barber: [-1.5, 6, 2.5], two: [5.2, 5, 2.3], three: [-5.2, 5, 2.3] } as Parameters<typeof viewOf>[1];
    for (const wide of [true, false]) for (const s of ["all", "you", "barber", "two", "three"] as const) expect(viewOf(s, heads, wide).from[2]).toBeLessThan(-2);
    for (const s of ["mirror", "tv"] as const) expect(viewOf(s, heads, true).from[2]).toBeGreaterThan(8);
  });
});
