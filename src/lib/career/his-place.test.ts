import { readFileSync } from "node:fs";
import { brotliDecompressSync, constants } from "node:zlib";
import { beforeAll, describe, expect, it } from "vitest";
import type { CareerSave, CareerSport, SeasonLine, WorldKit } from "./contract";
import { hisPlace, saysOf, TROPHIES, WALL, when, type HisPlace } from "./his-place";

const old = JSON.parse(brotliDecompressSync(readFileSync("src/lib/career/old/careers.br"), { params: { [constants.BROTLI_DECODER_PARAM_LARGE_WINDOW]: 1 } }).toString()) as Record<string, CareerSave>;
const worlds = {} as Record<CareerSport, WorldKit>;
beforeAll(async () => {
  worlds.nba = (await import("./nba/world")).world as WorldKit;
  worlds.nfl = (await import("./nfl/world")).world as WorldKit;
}, 60_000);
const of = (s: CareerSave): [HisPlace, SeasonLine[]] => {
  const history = worlds[s.sport].history(s.world), p = s.player;
  return [hisPlace({ sport: s.sport, first: p.first, last: p.last, num: p.num, facts: s.facts, history, colors: () => null }), history];
};

describe("his own place, out of careers that were really played", () => {
  it("has every trophy a fact speaks of and no other, in all of them", () => {
    for (const [name, s] of Object.entries(old)) {
      const [h, history] = of(s), n = (k: string, v?: string) => s.facts.filter((f) => f.k === k && (v === undefined || f.v === v)).length, t = (id: string) => h.trophies.find((x) => x.id === id)!.years.length > 0;
      expect(h.trophies.length, name).toBe(TROPHIES);
      expect([t("mvp"), t("title"), t("national"), t("allstar"), t("award"), t("record"), t("hof")], name).toEqual([n("mvp") > 0, n("title", "pro") > 0, n("title", "national") > 0, n("allstar") > 0, n("award") > 0, n("record") > 0, n("hof", "in") > 0]);
      // (Every shirt was worn: there is a season behind it.)
      for (const x of h.shirts) expect(history.some((l) => l.ab === x.ab && l.stage === x.stage), `${name} ${x.ab}`).toBe(true);
      expect(h.shirts.length).toBeLessThanOrEqual(WALL);
      const text = JSON.stringify([h.trophies.map(saysOf.trophy), h.shirts.map(saysOf.shirt), h.shirts.map(saysOf.shoes)]);
      expect(text, name).not.toMatch(/undefined|null|NaN/);
    }
  });
  it("knows a long career and one that has just begun", () => {
    const [long] = of(old["open: nba retired"]!), mvp = long.trophies.find((x) => x.id === "mvp")!;
    expect(saysOf.trophy(mvp)[0]).toBe("Most Valuable Player · 2033 and 2036");
    expect([long.next, long.over]).toEqual([[], true]);
    const [young] = of(old["open: nba school"]!);
    expect(young.trophies.every((x) => !x.years.length)).toBe(true);
    expect(saysOf.trophy(young.trophies[2]!)).toEqual(["Championship · still to win", "Win the last game of the season."]);
    expect(young.next).toContain("Your first pro team");
    expect(young.over).toBe(false);
  });
  it("falls short of the Hall of Fame without a bust", () => {
    const s = old["open: nfl retired"]!;
    expect(s.facts.some((f) => f.k === "hof" && f.v === "out")).toBe(true);
    expect(of(s)[0].trophies.find((x) => x.id === "hof")!.years).toEqual([]);
  });
  it("hangs up where he is now from the first day, one shirt a team, and never more than fit", () => {
    const line = (ab: string, season: number, gp: number, stage: "hs" | "college" | "pro" = "pro") => ({ season, stage, team: ab, ab, gp, gs: 0, stats: {}, record: "", finish: "", awards: [], ovr: 70 });
    const h = (history: SeasonLine[], now?: string) => hisPlace({ sport: "nba", first: "A", last: "B", num: "7", facts: [], history, colors: () => ({ c: "#111111", c2: "#222222" }), now: now ? { ab: now, team: now, stage: "pro", season: 2040 } : undefined });
    expect(h([line("HS", 2027, 9, "hs")], "POR").shirts.map((x) => x.ab)).toEqual(["HS", "POR"]);
    expect(saysOf.shirt(h([], "POR").shirts[0]!)[1]).toBe("Number 7, 2040. It starts here.");
    const back = h([line("A", 2030, 50), line("B", 2031, 60), line("A", 2032, 70)]).shirts;
    expect([back.length, back[0]!.games, back[0]!.from, back[0]!.to]).toEqual([2, 120, 2030, 2032]);
    const many = h([line("HS", 2027, 9, "hs"), ...[..."ABCDEFG"].map((x, i) => line(x, 2030 + i, 10 + i))]);
    expect(many.shirts.map((x) => x.ab)).toEqual(["HS", "C", "D", "E", "F", "G"]);
    expect(many.more).toBe(2);
  });
  it("says years like a person", () => expect([when([]), when([2033]), when([2033, 2036]), when([2031, 2033, 2044])]).toEqual(["", "2033", "2033 and 2036", "3 times, 2031 to 2044"]));
});
