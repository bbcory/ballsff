import { afterEach, describe, expect, it } from "vitest";
import { forceArcade } from "@/lib/rebuild/arcade";
import { OFFERS_NEW, OPEN } from "../../prospect";
import { createHs, moreGames } from "./hs";
import type { NflWorld } from "./state";
import { testPlayer } from "./testkit";

/** A save like the one that started it: a short school, both games played big, two offers, nothing signed. */
function old(signed: string | null) {
  const p = testPlayer("QB", 60, { seed: 3 });
  const w = { v: 1, seed: 5, start: 2026, year: 2026, stage: "hs", origin: OPEN, n: 0, followers: 1200, hist: [], cast: [], mocks: [], short: true } as unknown as NflWorld;
  const hs = createHs(w, p);
  w.hs = hs;
  for (const g of hs.run.games) {
    g.res = { us: 49, them: 14, won: true, grade: 80, mode: "moments", line: "" };
    (hs.run.boxes ??= {})[g.id] = { us: [{ id: "me", name: "Me", pos: "QB", me: true, stats: { pyd: 500, ptd: 7, att: 34, cmp: 28 } }], them: [] };
  }
  w.prospect = { nights: [{ q: -0.2, clean: false }, { q: -0.3, clean: false }], id: "smalltown" };
  hs.stars = 2;
  hs.offers = ["AKR", "KENT"];
  hs.signed = signed;
  return { w, p, hs };
}

afterEach(() => {
  OFFERS_NEW.on = false;
  forceArcade(false);
});

describe("a career already in high school, onto the new offers", () => {
  it("gets three more games, its played ones judged again, stars and offers up, once", () => {
    forceArcade(true);
    OFFERS_NEW.on = false;
    const { w, p, hs } = old(null);
    expect(hs.run.games.length).toBe(2);
    OFFERS_NEW.on = true;
    const before = [...hs.offers];
    moreGames(w, p);
    expect(hs.run.games.length).toBe(5);
    expect(hs.run.games.filter((g) => g.res).length).toBe(2);
    expect(new Set(hs.run.games.map((g) => g.id)).size).toBe(5);
    expect(hs.stars).toBeGreaterThanOrEqual(4.4);
    expect(hs.offers.length).toBeGreaterThan(before.length);
    for (const ab of before) expect(hs.offers).toContain(ab);
    const once = JSON.stringify(w);
    moreGames(w, p);
    expect(JSON.stringify(w)).toBe(once);
  });
  it("uses the season's totals where a box score is missing, and leaves college and the pros alone", () => {
    forceArcade(true);
    OFFERS_NEW.on = false;
    const a = old(null);
    delete a.hs.run.boxes;
    a.hs.run.gp = 2;
    a.hs.run.stats = { pyd: 1000, ptd: 14, att: 68, cmp: 56 };
    OFFERS_NEW.on = true;
    moreGames(a.w, a.p);
    expect(a.hs.stars).toBeGreaterThanOrEqual(4.4);
    for (const stage of ["college", "predraft", "pro"] as const) {
      OFFERS_NEW.on = false;
      const b = old("AKR");
      b.w.stage = stage;
      const was = JSON.stringify(b.w);
      OFFERS_NEW.on = true;
      moreGames(b.w, b.p);
      expect(JSON.stringify(b.w)).toBe(was);
    }
  });
  it("leaves a signed one, and everybody with the switch off, exactly as they were", () => {
    forceArcade(true);
    for (const [signed, on] of [["AKR", true], [null, false]] as const) {
      OFFERS_NEW.on = false;
      const { w, p } = old(signed);
      const was = JSON.stringify(w);
      OFFERS_NEW.on = on;
      moreGames(w, p);
      expect(JSON.stringify(w)).toBe(was);
    }
  });
});
