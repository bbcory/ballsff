import { describe, expect, it } from "vitest";
import type { CareerSave } from "@/lib/career/contract";
import { loadScenes } from "@/lib/career/story";
import type { Played, Scene } from "@/lib/career/story/types";
import type { WorldKit } from "@/lib/career/contract";
import { whoIs } from "@/lib/career/tale/who";
import { asTalk, idOf, TALKS } from "./old-talk";

const name = (who: string) => (who === "me" || who === "narrator" ? "" : who === "parent" ? "Dad" : `Lee ${who}`);
const play = (s: Scene): Played => ({ id: s.id, kind: s.kind, from: s.from, name: name(s.from), at: 3, when: "Week 1", ...(s.place ? { place: s.place } : {}), ...(s.title ? { title: s.title } : {}), beats: s.beats.map((b) => ({ who: b.who, name: name(b.who), t: b.t })), ...(s.choices ? { choices: s.choices.map((c, i) => ({ id: c.id, t: c.t, ...(i ? {} : { act: "You do it." }), ...(c.then ? { then: c.then.map((b) => ({ who: b.who, name: name(b.who), t: b.t })) } : {}) })) } : {}) });
const sports = ["nfl", "nba"] as const;
const all = (await Promise.all(sports.map(async (sport) => (await loadScenes(sport, ((await import(`../../../lib/career/${sport}/world/index.ts`)) as { world: WorldKit }).world.scenes)).filter((s) => TALKS.has(s.kind)).map((s) => ({ sport, p: play(s) }))))).flat();

const of = (sport: "nfl" | "nba", people = {}) => ({ seed: 5, tale: { people, notes: {} }, player: { sport, age: 19, look: { skin: "#8d5524", head: "a", face: {}, hair: { style: "fade", color: "#111" }, beard: { style: "none", color: "#111" }, shape: {}, tattoos: {} }, body: { ht: 76, wt: 200 } } }) as unknown as CareerSave;
describe("the scenes from before the new story, on its screen", () => {
  it("there are hundreds of them, of every kind that is a talk", () => {
    expect(all.length).toBeGreaterThan(300);
    expect(new Set(all.map((x) => x.p.kind))).toEqual(new Set(TALKS));
  });
  it("keep every word, every answer and its id, in their order", () => {
    for (const { sport, p } of all) {
      const t = asTalk(p, of(sport));
      expect(t.beats.map((b) => [b.t, b.name, b.who === "me" || b.who === "narrator" ? b.who : "somebody"])).toEqual(p.beats.map((b) => [b.t, b.name, b.who === "me" || b.who === "narrator" ? b.who : "somebody"]));
      expect(t.choices?.map((c) => [c.id, c.t, c.then?.map((b) => b.t)])).toEqual(p.choices?.map((c) => [c.id, c.t, [...(c.act ? [c.act] : []), ...(c.then ?? []).map((b) => b.t)]]));
      expect([t.id, t.at, t.when, t.title, t.kind]).toEqual([p.id, p.at, p.when, p.title, p.kind]);
    }
  });
  it("have somebody to see for everybody who speaks: made by hand, or a player of the team", () => {
    for (const { sport, p } of all) for (const id of asTalk(p, of(sport)).tale.with) expect(/^(teammate|mentor|rookie|anon|friend|rival):/.test(id) || !!whoIs(of(sport), id, "Lee Moss"), `${p.id}: ${id}`).toBe(true);
  });
  it("two coaches in one scene are two men, and two teammates two", () => {
    const save = { seed: 5, world: { stage: "pro" }, player: { sport: "nfl", age: 24 } } as unknown as CareerSave;
    expect(whoIs(save, "coach", "Coach A")!.face.id).not.toBe(whoIs(save, "posCoach", "Coach B")!.face.id);
    expect(idOf("teammate", "Dee Cole", save)).not.toBe(idOf("teammate", "Ty Reed", save));
  });
  it("the rival and the friend are the new story's only where they carry its names", () => {
    const save = of("nba", { bell: { name: "Marcus Bell" }, tay: { name: "Tay" } });
    expect([idOf("rival", "Marcus Bell", save), idOf("friend", "Tay Moss", save), idOf("rival", "Dre Coles", save), idOf("friend", "Gus Pearce", of("nba"))]).toEqual(["bell", "tay", "rival:Dre Coles", "friend:Gus Pearce"]);
  });
  it("whoever is on the phone or on television is never in the room", () => {
    for (const { sport, p } of all) expect(asTalk(p, of(sport)).tale.apart).toBe(p.kind === "call" ? "call" : p.kind === "show" ? "show" : undefined);
  });
});
