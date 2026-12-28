import { describe, expect, it } from "vitest";
import { exchange, hourOf, nothing, PASS_MAX, pick, said, told, type Now } from "./talk";
import { TALK, type Hour, type News, type Season } from "./talk-words";

const HOURS: Hour[] = ["morning", "day", "evening", "night"];
const NEWS: News[] = ["won", "lost", "big", "sat", "traded", "start"];
const SEASONS: Season[] = ["hs", "college", "rookie", "vet"];
const lines = Object.entries(TALK).flatMap(([who, x]) => [
  ...HOURS.flatMap((h) => x.hour[h]), ...NEWS.map((n) => x.news[n]), ...SEASONS.map((s) => x.season[s]), ...x.stories.flat(), ...x.to.map((t) => t[1]),
  ...Object.values(TALK).flatMap((y) => y.to.filter((t) => t[0] === who).map((t) => t[2])),
].map((t) => ({ who, t })));

describe("what the people of Coral Street have to say", () => {
  it("gives each of them 25 to 32 lines, none twice, none too long, nothing about cash", () => {
    for (const who of Object.keys(TALK)) {
      const n = lines.filter((l) => l.who === who).length;
      expect(n, who).toBeGreaterThanOrEqual(25);
      expect(n, who).toBeLessThanOrEqual(32);
    }
    expect(new Set(lines.map((l) => l.t.toLowerCase())).size).toBe(lines.length);
    for (const l of lines) {
      expect(l.t.length, l.t).toBeLessThanOrEqual(120);
      expect(/[\u2013\u2014]/.test(l.t), l.t).toBe(false);
      expect(/\b(bet|bets|betting|odds|wager|cash|money|dollars?|bucks?|paid|pay|price|coins?|NBA|NFL|NCAA)\b|\$/i.test(l.t), l.t).toBe(false);
    }
    for (const x of Object.values(TALK)) {
      expect(x.stories).toHaveLength(3);
      for (const h of HOURS) expect(x.hour[h].some((t) => t.length <= 48), h).toBe(true);
      for (const [to] of x.to) expect(to in TALK).toBe(true);
    }
  });

  it("never repeats in one visit, and runs out before it does", () => {
    const now: Now = { hour: "day", told: { news: "won", season: "rookie" } };
    let heard = nothing();
    const visit = new Set<string>(), got: string[] = [];
    for (let turn = 0; turn < 20; turn++) {
      const l = pick("city-dad", now, heard, visit, false, turn);
      if (!l) break;
      got.push(l.t);
      heard = said(heard, visit, l.id);
    }
    expect(new Set(got).size).toBe(got.length);
    expect(got[0]).toBe("Hey. Good game.");
    expect(got.length).toBe(7);
  });

  it("tells the next part of a story on the next visit, and a new line before an old one", () => {
    const now: Now = { hour: "day", told: null };
    let heard = nothing();
    const visits: string[][] = [];
    for (let v = 0; v < 4; v++) {
      const visit = new Set<string>(), got: string[] = [];
      for (let turn = 0; turn < 3; turn++) {
        const l = pick("city-lou", now, heard, visit, false, turn);
        if (!l) break;
        got.push(l.id);
        heard = said(heard, visit, l.id);
      }
      visits.push(got);
    }
    expect(visits[0]![0]).toBe("city-lou.t.0.0");
    expect(visits[1]![0]).toBe("city-lou.t.0.1");
    expect(visits[2]![0]).toBe("city-lou.t.0.2");
    // (The first story is told out: another goes on, with a part not heard before.)
    expect(visits[3]![0]).toMatch(/^city-lou\.t\.[12]\./);
    expect(visits.slice(0, 3).flat()).not.toContain(visits[3]![0]);
  });

  it("keeps a long line for a tap", () => {
    for (const who of Object.keys(TALK)) {
      let heard = nothing();
      const visit = new Set<string>();
      for (let turn = 0; turn < 30; turn++) {
        const l = pick(who, { hour: "night", told: { news: "traded", season: "vet" } }, heard, visit, true, turn);
        if (!l) break;
        expect(l.t.length).toBeLessThanOrEqual(PASS_MAX);
        heard = said(heard, visit, l.id);
      }
    }
  });

  it("talks to whoever stands near, once a visit", () => {
    const visit = new Set<string>();
    const a = exchange("city-dad", ["city-lou"], nothing(), visit)!;
    expect(a.to).toBe("city-lou");
    said(nothing(), visit, a.id);
    expect(exchange("city-dad", ["city-lou"], nothing(), visit)).toBeNull();
    expect(exchange("city-dad", [], nothing(), new Set())).toBeNull();
  });

  it("reads the last thing that happened and where the career is", () => {
    const f = (k: string, s: number, at: number) => ({ k, s, at });
    expect(told({ facts: [] })).toEqual({ news: null, season: "hs" });
    expect(told({ facts: [f("commit", 1, 1), f("game.loss", 2, 2), f("game.win", 2, 3), f("game.big", 2, 3)] })).toEqual({ news: "big", season: "college" });
    expect(told({ facts: [f("draft.pick", 4, 1), f("trade", 6, 9)] })).toEqual({ news: "traded", season: "vet" });
    expect(told({ facts: [], storyMode: "off" })).toBeNull();
    expect([hourOf(8, false), hourOf(8, true), hourOf(22, false), hourOf(19, true)]).toEqual(["morning", "night", "day", "evening"]);
  });
});
