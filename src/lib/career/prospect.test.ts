/** Nobody picks what kind of prospect he is any more (prospect.ts): his play does, in careers made in the arcade look. The ones made before stay as they were. */
import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import type { CareerSave, CareerSport, GameResult } from "./contract";
import { act, askFor, finishGame, newCareer, simGame, type Kit } from "./core";
import { nameAfterCollege, nameLine, nameOf, OPEN, PROSPECT, starsFrom } from "./prospect";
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
const SPORTS = ["nba", "nfl"] as const, BACK = ["bluechip", "smalltown", "latebloomer", "coachkid"];
const look = { skin: "#8d5524", head: "a", face: {}, hair: { style: "short", color: "#111111" }, beard: { style: "none", color: "#111111" }, shape: {}, tattoos: {} };
const make = (k: Kit, sport: CareerSport, origin: string, arcade: boolean, build = 0) =>
  newCareer(k, sport, 0, { first: "Test", last: "Player", num: "7", town: "Akron", origin, build: k.engine.tables[sport === "nba" ? "SG" : "WR"]!.starters[build]!.build, look: look as never, gear: {} }, 2026, 4711, 0, arcade);
/** A career of the arcade look as it was saved while the background was still picked. */
const saved = (sport: CareerSport, origin: string): CareerSave => {
  const k = kits[sport], create: Kit["world"]["create"] = (i) => k.world.create({ ...i, player: { ...i.player, origin } });
  const s = make({ ...k, world: { ...k.world, create } }, sport, origin, true);
  return { ...s, player: { ...s.player, origin } };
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
    expect(a.s.story.followers).toBeGreaterThan(b.s.story.followers * 4);
    // Said once, with the result.
    expect(a.notes.filter((x) => /-star now\.$/.test(x))).toEqual(["Blue chip: Two big nights. You're a five-star now."]);
    expect(b.notes.filter((x) => /-star now\.$/.test(x))).toEqual(["Under the radar: Nobody wrote much down. You're a two-star now."]);
    const [x, y] = [play(sport, a.s, 0.9, "draft").s, play(sport, b.s, 0.1, "draft").s];
    expect(mock(x)).toBeLessThan(mock(y));
    expect([x.player.origin, y.player.origin]).toEqual(["bluechip", "smalltown"]);
    // Nobody is shut out: whoever plays well from college on is found.
    const late = play(sport, b.s, 0.95, "draft").s;
    expect(late.player.origin).toBe("latebloomer");
    expect(mock(late)).toBeLessThan(mock(y));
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

describe("careers from before stay as they were", () => {
  /** Where he starts and what comes of the same nights: the numbers these saves gave before the choice went away. */
  const trace = (sport: CareerSport, s: CareerSave) => {
    const k = kits[sport], show = !!s.player.climb, out: (number | string)[] = [];
    const see = () => out.push(Math.round(starsAt(s) * 100) / 100, W(s).hs.offers.length, fansAt(s), W(s).hs.trust ?? W(s).hs.coach.trust);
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
  it("basketball, made in the arcade look", () => expect(BACK.map((o) => trace("nba", saved("nba", o)))).toMatchInlineSnapshot());
  it("football, made in the arcade look", () => expect(BACK.map((o) => trace("nfl", saved("nfl", o)))).toMatchInlineSnapshot());
  it("basketball, arcade off", () => expect(BACK.map((o) => trace("nba", make(kits.nba, "nba", o, false)))).toMatchInlineSnapshot());
  it("football, arcade off", () => expect(BACK.map((o) => trace("nfl", make(kits.nfl, "nfl", o, false)))).toMatchInlineSnapshot());
});

describe("the name for it", () => {
  const n = (q: number, clean = false) => ({ q, clean });
  it("huge twice, good then better, quiet, or sees everything", () => {
    expect(nameOf([n(18), n(14)], 5)).toBe("bluechip");
    expect(nameOf([n(2), n(14)], 4)).toBe("latebloomer");
    expect(nameOf([n(-9), n(-12)], 2)).toBe("smalltown");
    expect(nameOf([n(4, true), n(5, true)], 3)).toBe("coachkid");
    expect(nameOf([n(6), n(1)], 3)).toBe(OPEN);
    for (let q = -40; q < 30; q++) expect(starsFrom(n(q + 1))).toBeGreaterThanOrEqual(starsFrom(n(q)));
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
