import { readFileSync } from "node:fs";
import { brotliDecompressSync, constants } from "node:zlib";
import { beforeAll, describe, expect, it } from "vitest";
import type { CareerSave, CareerSport, Todo } from "./contract";
import { act, badgesFree, reply, simGame, type Kit } from "./core";
import { loadScenes } from "./story";
import { fill } from "./story/engine";
import { followersFrom, newsOf, worthAsking } from "./week";

const old = JSON.parse(brotliDecompressSync(readFileSync("src/lib/career/old/careers.br"), { params: { [constants.BROTLI_DECODER_PARAM_LARGE_WINDOW]: 1 } }).toString()) as Record<string, CareerSave>;
const kits = {} as Record<CareerSport, Kit>;
beforeAll(async () => {
  const [ne, nw, be, bw, bset, w] = await Promise.all([import("./nfl/engine"), import("./nfl/world"), import("./nba/engine"), import("./nba/world"), import("./nba/world/league"), import("./nfl/world/world")]);
  bset.givePack(JSON.parse(readFileSync("public/rebuild-data/nba.v1.json", "utf8")));
  w.setPack(JSON.parse(readFileSync("public/rebuild-data/nfl.v7.json", "utf8")));
  kits.nfl = { engine: ne.engine!, world: nw.world!, scenes: await loadScenes("nfl", nw.world!.scenes) };
  kits.nba = { engine: be.engine!, world: bw.world!, scenes: await loadScenes("nba", bw.world!.scenes) };
}, 60_000);

/** The old school career, on its next free day. */
function day(name: string): { k: Kit; s: CareerSave; t: Todo } {
  let s = structuredClone(old[name]!);
  const k = kits[s.sport];
  while (s.story.queue[0]) s = reply(k, s, s.story.queue[0].id);
  const todos = () => k.world.now(s.world, s.player).todos, week = () => todos().find((x) => /^(choice:week|hs:choice:)/.test(x.id));
  for (let i = 0; i < 4 && !week(); i++) {
    const t = todos().find((x) => x.kind === "game")!;
    s = simGame(k, s, t.id).save;
  }
  while (s.story.queue[0]) s = reply(k, s, s.story.queue[0].id);
  return { k, s, t: week()! };
}
const shown = (k: Kit, s: CareerSave) => JSON.stringify([s.story.followers, s.player.points, Math.round(s.player.wear), k.world.people(s.world).map((p) => Math.round(p.trust ?? 0)), (s.world as { hs?: { camps?: string[]; offers: unknown[] } }).hs?.camps, (s.world as { hs?: { offers: unknown[] } }).hs?.offers.length, (s.world as { tp?: number }).tp]);

describe("the week's choice", () => {
  it.each(["open: nba school", "open: nfl school", "plain: nfl school", "v0: nba school"])("%s: every answer he is asked for moves something he can see, and says so", (name) => {
    const { k, s, t } = day(name);
    const asked = worthAsking(t, "hs", s.player.wear);
    expect(asked.options!.length).toBeGreaterThan(1);
    expect(asked.options!.map((o) => o.id)).not.toContain("class");
    for (const o of asked.options!) {
      const out = act(k, s, t.id, { option: o.id }, { show: true });
      expect(shown(k, out.save), o.label).not.toBe(shown(k, s));
      expect(out.notes[0], o.label).toBeTruthy();
      if (/post|media|camp/.test(o.id)) expect(out.save.story.followers, o.label).toBeGreaterThan(s.story.followers);
    }
  });
  it("without the arcade look it is what it was", () => {
    for (const name of ["open: nba school", "open: nfl school"]) {
      const { k, s, t } = day(name);
      for (const o of t.options!) {
        const out = act(k, s, t.id, { option: o.id });
        expect(out.save.story.followers).toBe(s.story.followers);
        expect(out.notes.join(" ")).not.toMatch(/ to \d|up close and/);
        expect((out.save.world as { hs: { camps?: string[] } }).hs.camps).toBeUndefined();
      }
    }
  });
  it("a camp puts one school on to him, another one next time, and it stays", () => {
    const { k, s, t } = day("open: nfl school");
    const out = act(k, s, t.id, { option: "camp" }, { show: true });
    const hs = (out.save.world as { hs: { camps: string[]; interest: Record<string, number> } }).hs, was = (s.world as typeof out.save.world & { hs: { interest: Record<string, number> } }).hs;
    expect(hs.camps).toHaveLength(1);
    expect(hs.interest[hs.camps[0]!]!).toBeGreaterThanOrEqual(was.interest[hs.camps[0]!]!);
    expect(out.notes[0]).toMatch(/saw you up close and (offered|is watching you now)\./);
  });
  it("nobody talks his way to a star's following", () => {
    let f = 1000;
    for (let i = 0; i < 300; i++) f = followersFrom("nfl", "post", f, 5000);
    expect(f).toBeGreaterThan(9000);
    expect(f).toBeLessThan(40_000);
    expect(followersFrom("nba", "film", 700, 5000)).toBe(700);
  });
  it("rest is not offered to a man who isn't tired, and one answer is never left alone", () => {
    const t = { id: "hs:choice:0", kind: "choice", title: "", options: ["film", "rest", "post"].map((id) => ({ id, label: id })) } as Todo;
    expect(worthAsking(t, "hs", 0).options!.map((o) => o.id)).toEqual(["film", "post"]);
    expect(worthAsking(t, "hs", 5)).toBe(t);
    const two = { ...t, options: t.options!.slice(0, 2) };
    expect(worthAsking(two, "hs", 0)).toBe(two);
    expect(worthAsking({ ...t, id: "hs:sign" }, "hs", 0).options).toHaveLength(3);
  });
});

describe("what he is told", () => {
  it("a school by its name, never by its letters", () => {
    const { s } = day("open: nfl school");
    const x = { ...s, facts: [...s.facts, { k: "offer", v: "FRES", t: "Fresno State offered", s: 1, at: 1 }, { k: "commit", v: "FRES", t: "Signed with Fresno State", s: 1, at: 1 }] };
    const now = { people: [], stage: "hs", when: "", season: 1, team: null, ovr: 60, labels: [] } as never;
    expect(fill("you got a {v:offer} offer?", x, now)).toBe("you got a Fresno State offer?");
    expect(fill("under {v:commit}.", x, now)).toBe("under Fresno State.");
    const b = { ...x, facts: [{ k: "offer", v: "Virginia", t: "Virginia offered a scholarship", s: 1, at: 1 }] };
    expect(fill("a {v:offer} offer", b, now)).toBe("a Virginia offer");
  });
  it("a new star and the schools come first; after a beating the offer stays quiet; losing a star isn't news", () => {
    const { news, rest } = newsOf(["Scouts wrote his name down.", "New offers: Louisville, TCU and 2 more.", "Up to 4 stars."], false);
    expect(news.map((x) => x.k)).toEqual(["stars", "offer"]);
    expect(news[0]!.stars).toBe(4);
    expect(rest).toEqual(["Scouts wrote his name down."]);
    expect(newsOf(["A college wants you: Virginia has offered you a place. You choose one on signing day."], true).news).toEqual([]);
    expect(newsOf(["You're a 4-star now. About No. 120 in the country."], false).news[0]).toMatchObject({ stars: 4, text: "About No. 120 in the country." });
    expect(newsOf(["Down to 3 stars.", "You slipped to 3 stars."], false).news).toEqual([]);
  });
  it("badge points: never below nothing, and with a skill pie not the one number everybody had", () => {
    const n = Object.keys(old).map((x) => badgesFree(kits[old[x]!.sport], old[x]!));
    expect(Math.min(...n)).toBeGreaterThanOrEqual(0);
    expect(new Set(n).size).toBeGreaterThan(2);
  });
});
