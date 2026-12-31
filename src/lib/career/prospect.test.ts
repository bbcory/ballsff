/** Nobody picks what kind of prospect he is any more (prospect.ts): his play does, in careers made in the arcade look. The ones made before stay as they were. */
import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import type { CareerSave, CareerSport, GameResult } from "./contract";
import { act, askFor, finishGame, newCareer, simGame, type Kit } from "./core";
import { nameAfterCollege, nameLine, nameOf, nightOf, OFFERS_NEW, OPEN, PROSPECT, starsFrom } from "./prospect";
import { startAt } from "./start-at";
import { newsOf } from "./week";

const kits = {} as Record<CareerSport, Kit>;
beforeAll(async () => {
  const [ne, nw, be, bw, bset, w] = await Promise.all([import("./nfl/engine"), import("./nfl/world"), import("./nba/engine"), import("./nba/world"), import("./nba/world/league"), import("./nfl/world/world")]);
  bset.givePack(JSON.parse(readFileSync("public/rebuild-data/nba.v1.json", "utf8")));
  w.setPack(JSON.parse(readFileSync("public/rebuild-data/nfl.v7.json", "utf8")));
  kits.nfl = { engine: ne.engine!, world: nw.world!, scenes: [] };
  kits.nba = { engine: be.engine!, world: bw.world!, scenes: [] };
}, 60_000);
// (This file is the rule of Dec 28: the newer offers rule (offers.test.ts, more-games.test.ts) stays off here.)
OFFERS_NEW.on = false;
const SPORTS = ["nba", "nfl"] as const, BACK = ["bluechip", "smalltown", "latebloomer", "coachkid"];
const look = { skin: "#8d5524", head: "a", face: {}, hair: { style: "short", color: "#111111" }, beard: { style: "none", color: "#111111" }, shape: {}, tattoos: {} };
const make = (k: Kit, sport: CareerSport, origin: string, arcade: boolean, build = 0) =>
  newCareer(k, sport, 0, { first: "Test", last: "Player", num: "7", town: "Akron", origin, build: k.engine.tables[sport === "nba" ? "SG" : "WR"]!.starters[build]!.build, look: look as never, gear: {} }, 2026, 4711, 0, arcade);
/** A career of the arcade look as it was saved while the background was still picked. */
const saved = (sport: CareerSport, origin: string): CareerSave => {
  const k = kits[sport], create: Kit["world"]["create"] = (i) => k.world.create({ ...i, player: { ...i.player, origin } });
  const s = make({ ...k, world: { ...k.world, create } }, sport, origin, true);
  // (Nor could a kick of theirs be blocked.)
  const { blk: _, ...player } = s.player;
  return { ...s, player: { ...player, origin } };
};
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const W = (s: CareerSave) => s.world as any;
const starsAt = (s: CareerSave): number => W(s).hs.stars ?? W(s).hs.rs;
const fansAt = (s: CareerSave): number => W(s).fans ?? W(s).followers;
const next = (k: Kit, s: CareerSave) => k.world.now(s.world, s.player).todos[0]!;
/** On to the end of that stage, his games played by hand: `h` is how good a night it was, 0 to 1. */
function play(sport: CareerSport, s: CareerSave, h: number, to: "sign" | "draft") {
  const k = kits[sport], [lazy, good] = k.engine.growth.hand!.of[s.player.pos]!, notes: string[] = [];
  for (let i = 0; i < 400; i++) {
    const stage = k.world.now(s.world, s.player).stage, td = next(k, s);
    if (stage === "predraft" || (to === "sign" && stage === "hs" && W(s).prospect?.id)) break;
    if (td.kind === "game") {
      const ask = askFor(k, s, td.id, "sim"), r = k.world.sim(ask) as GameResult;
      const o = finishGame(k, s, td.id, ask, { ...r, mode: "moments", grade: Math.round(35 + h * 60), hand: { v: lazy + (good - lazy) * h, n: 60 } }, { show: true });
      (s = o.save), notes.push(...(stage === "hs" ? (o.notes ?? []) : []));
    } else {
      const open = (td.options ?? []).filter((x) => !(x as { locked?: string }).locked);
      s = act(k, s, td.id, { option: (open.find((x) => x.id === "declare") ?? open[0])?.id, score: 60 } as never, { show: true }).save;
    }
  }
  return { s, notes };
}
const mock = (s: CareerSave): number => {
  const l = (W(s).mocks ?? W(s).mock) as { pick: number | null }[];
  return (l[s.sport === "nba" ? 1 : 0] ?? { pick: null }).pick ?? 999;
};

describe("a new career of the arcade look", () => {
  it.each(SPORTS)("%s: starts in the same place whatever was picked or built", (sport) => {
    const k = kits[sport], all = BACK.map((o) => make(k, sport, o, true));
    for (const s of all) expect(s).toEqual(all[0]);
    for (const s of [all[0]!, make(k, sport, "", true, 1), make(k, sport, "", true, 2)]) {
      expect([s.player.origin, W(s).origin, W(s).hs.offers.length, W(s).prospect]).toEqual([OPEN, OPEN, 0, undefined]);
      expect([starsAt(s), fansAt(s)]).toEqual([starsAt(all[0]!), fansAt(all[0]!)]);
      expect(k.world.season(s.world, s.player).standing).toContain("Not ranked yet");
      expect(k.world.card(s.world, s.player).line).toContain("Not ranked yet");
    }
  });
  it.each(SPORTS)("%s: two great games and two bad ones make two different prospects, up to the first mock draft", { timeout: 240_000 }, (sport) => {
    const s = make(kits[sport], sport, "", true), a = play(sport, s, 0.97, "sign"), b = play(sport, s, 0.1, "sign");
    const five = sport === "nba" ? 82 : 4.5, two = sport === "nba" ? 36 : 2.5;
    expect(starsAt(a.s)).toBeGreaterThanOrEqual(five);
    expect(starsAt(b.s)).toBeLessThan(two);
    expect(W(a.s).hs.offers.length).toBeGreaterThanOrEqual(W(b.s).hs.offers.length + 5);
    expect([a.s.player.origin, b.s.player.origin]).toEqual(["bluechip", "smalltown"]);
    // (Nobody is left without a school.)
    expect(W(b.s).hs.offers.length).toBeGreaterThan(0);
    expect(a.s.story.followers).toBeGreaterThan(b.s.story.followers * 4);
    // Said once, with the result.
    expect(a.notes.filter((x) => /-star now\.$/.test(x))).toEqual(["Blue chip: Two big nights. You're a five-star now."]);
    expect(b.notes.filter((x) => /-star now\.$/.test(x))).toEqual(["Under the radar: Nobody wrote much down. You're a two-star now."]);
    const [x, y] = [play(sport, a.s, 0.9, "draft").s, play(sport, b.s, 0.1, "draft").s];
    expect(mock(x)).toBeLessThanOrEqual(40);
    expect(mock(y)).toBe(999);
    expect([x.player.origin, y.player.origin]).toEqual(["bluechip", "smalltown"]);
    // Nobody is shut out: whoever plays well from college on is found.
    const late = play(sport, b.s, 0.95, "draft").s;
    expect(late.player.origin).toBe("latebloomer");
    const last = (z: CareerSave) => ((W(z).mocks ?? W(z).mock) as { pick: number | null }[]).at(-1)!.pick ?? 999;
    expect(last(late)).toBeLessThan(last(y));
  });
  it.each(SPORTS)("%s: whoever starts at college or the draft has the same rule on his simmed games", { timeout: 240_000 }, (sport) => {
    for (const where of ["college", "draft"] as const) {
      const s = startAt(kits[sport], make(kits[sport], sport, "bluechip", true), where);
      expect(kits[sport].world.now(s.world, s.player).stage).toBe(where === "college" ? "college" : "predraft");
      expect(W(s).prospect.nights).toHaveLength(2);
      expect(Object.keys(PROSPECT)).toContain(s.player.origin);
      expect(W(s).prospect.id).toBe(s.player.origin);
      expect(W(s).origin).toBe(OPEN);
    }
  });
});

describe("careers from before stay as they were", { timeout: 120_000 }, () => {
  const WAS = {
    nbaOn: [
      "bluechip: 71.2 3 24000 60 62.35 7 24000 59.9 64.41 11 25855 60.8 1 50",
      "smalltown: 25.2 0 600 60 32.31 4 665 61.3 31.11 8 692 61.7 1 50",
      "latebloomer: 33.2 0 1500 60 39.51 4 1677 61.4 50.51 8 1852 62.7 1 50",
      "coachkid: 41.2 0 2200 72 47.57 4 2450 73.4 42.77 8 2483 73.4 1 58",
    ],
    nflOn: [
      "bluechip: 3.93 9 6000 60 4.04 10 6000 67 3.92 13 6000 70 6 50",
      "smalltown: 2.63 7 300 62 2.75 7 300 69 2.91 10 300 76 10 59",
      "latebloomer: 2.93 5 900 55 2.97 6 900 61 3 9 900 66 9 55.5",
      "coachkid: 3.23 5 1200 72 3.28 7 1200 78 3.22 12 1200 82 7 64",
    ],
    nbaOff: [
      "bluechip: 71.2 3 24000 60 67.66 5 24000 59.9 63.04 7 24000 59.6 64.06 10 25418 60.2 65.23 12 27498 63 66.54 14 29498 63.8 3 50",
      "smalltown: 25.2 0 600 60 28.04 3 665 61.3 30.37 5 713 62.2 34.71 7 768 63.1 39.7 10 848 66.1 38.66 12 867 66.3 3 50",
      "latebloomer: 33.2 0 1500 60 35.72 3 1677 61.4 36.48 6 1791 62.2 34.86 7 1840 62.5 41.03 10 2091 65.9 41.34 12 2167 66.3 3 50",
      "coachkid: 41.2 0 2200 72 43.75 4 2450 73.4 46.52 6 2684 74.5 41.3 8 2684 74 42.01 10 2879 76.7 40.97 12 2944 76.9 3 58",
    ],
    nflOff: [
      "bluechip: 3.93 9 6000 60 4.04 10 6000 67 3.92 13 6000 70 4.12 17 6000 78 4.28 19 6000 85 4.37 24 6000 91 6 58",
      "smalltown: 2.63 7 300 62 2.75 7 300 69 2.91 10 300 76 2.82 12 300 80 2.83 15 300 85 2.82 18 300 90 10 59",
      "latebloomer: 2.93 5 900 55 2.97 6 900 61 3 9 900 66 2.91 12 900 70 2.77 15 900 73 2.82 19 900 79 9 55.5",
      "coachkid: 3.23 5 1200 72 3.28 7 1200 78 3.22 12 1200 82 3.4 15 1200 89 3.46 17 1200 95 3.43 20 1200 100 7 64",
    ],
  };
  /** Where he starts and what comes of the same nights: the numbers these saves gave before the choice went away. */
  const trace = (sport: CareerSport, s: CareerSave) => {
    const k = kits[sport], show = !!s.player.climb, out: (number | string)[] = [];
    const see = () => out.push(Math.round(starsAt(s) * 100) / 100, W(s).hs.offers.length, fansAt(s), Math.round((W(s).hs.trust ?? W(s).hs.coach.trust) * 10) / 10);
    see();
    for (let i = 0; i < 40 && k.world.now(s.world, s.player).stage === "hs"; i++) {
      const td = next(k, s);
      s = td.kind === "game" ? simGame(k, s, td.id, { show }).save : act(k, s, td.id, { option: td.options?.find((x) => !(x as { locked?: string }).locked)?.id, score: 60 } as never, { show }).save;
      if (td.kind === "game") see();
    }
    out.push(s.player.points, W(s).col.tr?.hc ?? W(s).col.coach.trust);
    expect(W(s).prospect).toBeUndefined();
    expect(s.player.origin).toBe(W(s).origin);
    return `${s.player.origin}: ${out.join(" ")}`;
  };
  it("basketball, made in the arcade look", () => expect(BACK.map((o) => trace("nba", saved("nba", o)))).toEqual(WAS.nbaOn));
  it("football, made in the arcade look", () => expect(BACK.map((o) => trace("nfl", saved("nfl", o)))).toEqual(WAS.nflOn));
  it("basketball, arcade off", () => expect(BACK.map((o) => trace("nba", make(kits.nba, "nba", o, false)))).toEqual(WAS.nbaOff));
  it("football, arcade off", () => expect(BACK.map((o) => trace("nfl", make(kits.nfl, "nfl", o, false)))).toEqual(WAS.nflOff));
});

describe("two nights that were nothing alike (Dec 28, 2026)", () => {
  const night = (g: number) => ({ q: 0, clean: false, g, had: 0 });
  it("says both, and only then", () => {
    expect(nameLine("open", 3, [night(78), night(30)], 3)).toBe("Solid prospect: One good night, one bad one. You're still a three-star.");
    expect(nameLine("open", 3, [night(78), night(30)], 4)).toBe("Solid prospect: One good night, one bad one. You're a three-star now.");
    expect(nameLine("open", 3, [night(30), night(78)], 2)).toBe("Solid prospect: You bounced back. You're a three-star now.");
    for (const g of [78, 30]) expect(nameLine("open", 3, [night(g), night(g)])).toBe(nameLine("open", 3));
    expect(newsOf([nameLine("open", 3, [night(78), night(30)])], true).news[0]).toMatchObject({ k: "name", stars: 3, title: "Solid prospect" });
  });
  /** His two games by hand at those grades: the offers he holds after each, and what was said. */
  function two(sport: CareerSport, grades: [number, number]) {
    const k = kits[sport], offers: number[] = [], notes: string[] = [];
    let s = make(k, sport, "", true);
    const [lazy, good] = k.engine.growth.hand!.of[s.player.pos]!;
    for (let i = 0; i < 60 && offers.length < 2; i++) {
      const td = next(k, s);
      if (td.kind === "game") {
        const g = grades[offers.length]!, ask = askFor(k, s, td.id, "sim"), r = k.world.sim(ask) as GameResult;
        const o = finishGame(k, s, td.id, ask, { ...r, mode: "moments", grade: g, hand: { v: g >= 63 ? good : lazy, n: 60 } }, { show: true });
        s = o.save;
        notes.push(...(o.notes ?? []));
        offers.push(W(s).hs.offers.length);
      } else s = act(k, s, td.id, { option: td.options?.find((x) => !(x as { locked?: string }).locked)?.id, score: 60 } as never, { show: true }).save;
    }
    return { offers, said: notes.find((x) => x.includes("-star") && Object.values(PROSPECT).some((p) => x.startsWith(`${p}: `))) };
  }
  it.each(SPORTS)("%s: a D or an F brings no new offer, and the line names both nights", { timeout: 240_000 }, (sport) => {
    const goodBad = two(sport, [80, 30]), badGood = two(sport, [30, 80]), goodGood = two(sport, [80, 80]), badBad = two(sport, [30, 30]);
    expect(goodBad.offers[0]).toBeGreaterThan(0);
    expect(goodBad.offers[1]).toBe(goodBad.offers[0]);
    expect(goodBad.said).toContain("One good night, one bad one.");
    expect(badGood.offers[0]).toBe(0);
    expect(badGood.offers[1]).toBeGreaterThan(0);
    expect(badGood.said).toContain("You bounced back.");
    expect(goodGood.offers[1]).toBeGreaterThan(goodGood.offers[0]!);
    expect(goodGood.said).not.toMatch(/bounced|bad one/);
    expect(badBad.offers).toEqual([0, 1]);
    expect(badBad.said).not.toMatch(/bounced|bad one/);
  });
});

describe("the name for it", () => {
  const n = (q: number, clean = false) => ({ q, clean });
  it("huge twice, good then better, quiet, or sees everything", () => {
    expect(nameOf([n(0.9), n(0.7)], 5)).toBe("bluechip");
    expect(nameOf([n(0.1), n(0.6)], 4)).toBe("latebloomer");
    expect(nameOf([n(-0.6), n(-0.7)], 2)).toBe("smalltown");
    expect(nameOf([n(0.2, true), n(0.3, true)], 3)).toBe("coachkid");
    expect(nameOf([n(0.3), n(0)], 3)).toBe(OPEN);
    for (let q = -1.3; q < 1.3; q += 0.05) expect(starsFrom(n(q + 0.05))).toBeGreaterThanOrEqual(starsFrom(n(q)));
  });
  it("two great nights make five stars, good ones four, plain ones three, poor ones two, at every position", () => {
    for (const sport of SPORTS)
      for (const [pos, [lazy, good]] of Object.entries(kits[sport].engine.growth.hand!.of)) {
        const rule = kits[sport].engine.growth.hand, par = sport === "nba" ? 66 : 70;
        const stars = [0.92, 0.72, 0.5, 0.2].map((h) => Math.max(2, Math.round(2.3 + 2 * starsFrom(nightOf(sport, pos as never, { grade: par + (h - 0.5) * 24, mode: "moments", stats: {}, hand: { v: lazy + (good - lazy) * h, n: 60 } }, rule)))));
        expect(stars, pos).toEqual([5, 4, 3, 2]);
        // A simmed night has only its grade.
        const sim = (grade: number) => nightOf(sport, pos as never, { grade, mode: "sim", stats: {} }, rule).q;
        expect(sim(95), pos).toBeGreaterThan(sim(65) + 0.5);
      }
  });
  it("a big man's shots count with his thumb, and only his", () => {
    const night = (pos: "PF" | "C" | "PG", v: number, fgm: number, fga: number) => nightOf("nba", pos, { grade: 66, mode: "moments", stats: { fgm, fga, ast: 1, stl: 0 }, hand: { v, n: 60 } }, kits.nba.engine.growth.hand).q;
    for (const pos of ["PF", "C"] as const) {
      const [lazy, good] = kits.nba.engine.growth.hand!.of[pos]!, mid = (lazy + good) / 2;
      expect(night(pos, mid, 8, 11)).toBeGreaterThan(night(pos, mid, 3, 12) + 1);
      expect(starsFrom({ q: night(pos, good, 7, 11), clean: false })).toBe(1.5);
    }
    expect(night("PG", 0.77, 8, 11)).toBe(night("PG", 0.77, 3, 12));
  });
  it("changes in college only when the boards say something else", () => {
    expect(nameAfterCollege("bluechip", 4, "nba")).toBeNull();
    expect(nameAfterCollege("smalltown", 4, "nba")!.id).toBe("latebloomer");
    expect(nameAfterCollege("coachkid", 6, "nfl")!.id).toBe("bluechip");
    expect(nameAfterCollege("bluechip", 70, "nfl")!.id).toBe(OPEN);
    expect(nameAfterCollege("smalltown", null, "nfl")).toBeNull();
    expect(nameAfterCollege("latebloomer", null, "nfl")!.id).toBe("smalltown");
  });
  it("is one panel with his stars, before the offers", () => {
    const { news, rest } = newsOf(["You're a 5-star now. About No. 12 in the country.", nameLine("bluechip", 5), "New offers: Louisville, TCU and 2 more."], false);
    expect(news).toEqual([{ k: "name", stars: 5, title: "Blue chip", text: "Two big nights. You're a five-star now. About No. 12 in the country." }, { k: "offer", title: "New offers", text: "Louisville, TCU and 2 more." }]);
    expect(rest).toEqual([]);
  });
});
