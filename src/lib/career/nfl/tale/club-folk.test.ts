import { describe, expect, it } from "vitest";
import type { Moment, TaleNow } from "../../tale/types";
import { YEARS } from "./years";
import { ROOKIE } from "./rookie";
import { clubFolk } from "./later";

/** A career of so many finished seasons at these clubs, now at `at` ("" = let go, last by `by`), whose first scene with the coaches came in season `met`. */
const now = (clubs: string[], at: string, met: number, id: string, by = "Aces"): TaleNow => {
  const teams = [{ ab: "AAA", n: "Aces" }, { ab: "BBB", n: "Bears" }, { ab: "CCC", n: "Crows" }];
  return {
    save: { player: { id: "me" }, facts: [...clubs.map((_, i) => ({ k: "season.over", s: 2026 + i, at: (i + 1) * 100 })), { k: "cut", t: `Released by the ${by}`, s: 2030, at: 999 }], world: { hist: clubs.map((ab) => ({ stage: "pro", ab })), pro: { league: { teams, players: [{ id: "me-me", t: teams.findIndex((t) => t.ab === at) }] } } } },
    tale: { seen: { [id]: { at: met * 100 + 50 } }, people: {}, threads: {}, marks: {} },
  } as unknown as TaleNow;
};
const said = (who: string, o: Partial<Moment> = {}): Moment => ({ id: `t.${who}`, thread: "t", kind: "moment", when: "between", stage: ["pro"], if: () => true, lines: [{ who, t: "Hi." }], ...o });
const ok = (m: Moment, n: TaleNow) => clubFolk([m])[0]!.if(n);

describe("who works for a club stays with it", () => {
  for (const who of ["mulgrew", "hollings", "harold", "Dooley"])
    it(`${who} only speaks at the club they met at`, () => {
      const m = said(who), id = m.id;
      expect(ok(m, now([], "AAA", 0, id))).toBe(true);
      expect(ok(m, now(["AAA", "AAA"], "AAA", 0, id))).toBe(true);
      expect(ok(m, now(["AAA", "AAA"], "BBB", 0, id))).toBe(false);
      // (Not after a season at the new club either; but back at the old one he is there.)
      expect(ok(m, now(["AAA", "BBB", "BBB"], "BBB", 0, id))).toBe(false);
      expect(ok(m, now(["AAA", "BBB"], "AAA", 0, id))).toBe(true);
      // Met only at the second club.
      expect(ok(m, now(["AAA", "BBB"], "BBB", 1, id))).toBe(true);
      expect(ok(m, now(["AAA", "BBB"], "CCC", 1, id))).toBe(false);
      expect(ok(m, now(["AAA", "BBB"], "BBB", 1, "another"))).toBe(true);
    });
  it("is let go by his own coach, not by the one he left", () => {
    const m = said("hollings");
    expect(ok(m, now(["AAA"], "", 0, m.id, "Aces"))).toBe(true);
    expect(ok(m, now(["AAA"], "", 0, m.id, "Bears"))).toBe(false);
  });
  it("hears from Dooley at home wherever he plays, and from the others in the story as before", () => {
    const home = said("Dooley", { place: "home" }), mom = said("parent"), away = now(["AAA"], "BBB", 0, home.id);
    expect(ok(home, away)).toBe(true);
    expect(ok(mom, away)).toBe(true);
  });
  it("holds for the story's own scenes", () => {
    const find = (id: string) => YEARS.moments.find((m) => m.id.startsWith(`nfl.${id}`))!, camp = ROOKIE.find((m) => m.lines.some((l) => l.who === "mulgrew"))!.id;
    for (const id of ["final.after", "round.you", "table.quiet", "samesize", "thisplay", "nineoclock"]) {
      const m = find(id);
      expect(m, id).toBeTruthy();
      expect(m.if(now(["AAA", "BBB"], "BBB", 0, camp)), id).toBe(false);
    }
  });
});
