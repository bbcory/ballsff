/** The new story's engine, on a small made-up pack. */
import { describe, expect, it } from "vitest";
import type { CareerSave } from "../contract";
import { checkPack, fakeCareer, fakeWorld } from "./check";
import { answerTale, isTale, readsOn, startTale, taleBefore, taleStep, type TaleKit } from "./engine";
import type { Moment, TalePack } from "./types";

const ok = () => true;
const base = { stage: ["hs"] as Moment["stage"], when: "after-game" as const, if: ok };
const PACK: TalePack = {
  people: () => [
    { id: "gus", name: "Gus Vale", close: 0, respect: 0, where: "team", memory: [] },
    { id: "ray", name: "Ray Holt", close: 0, respect: 0, where: "other", memory: [] },
  ],
  quiet: ["all.hs.gone"],
  moments: [
    { ...base, id: "all.gus.door", thread: "all.gus", kind: "talk", place: "locker", lines: [{ who: "gus", t: "You left the door open again." }, { who: "gus", t: (n) => `By ${n.last?.margin ?? 0}, too.` }], choices: [{ id: "sorry", t: "Close it", do: [{ close: "gus", by: 8 }, { mark: "gus.closed" }] }, { id: "leave", t: "Leave it", do: [{ close: "gus", by: -8 }, { silent: "gus", is: true }] }] },
    { ...base, id: "all.gus.text", thread: "all.gus", kind: "phone", lines: [{ who: "gus", t: "The door's still shut. Thanks." }] },
    { ...base, id: "all.gus.end", thread: "all.gus", kind: "talk", place: "locker", end: "shut", if: (n) => !!n.tale.marks["gus.closed"] && n.games > 3, lines: [{ who: "narrator", t: "The door is shut when you get there." }] },
    { ...base, id: "all.gus.end-open", thread: "all.gus", kind: "moment", end: "open", if: (n) => !n.tale.marks["gus.closed"] && !!n.tale.seen["all.gus.door"] && n.games > 3, lines: [{ who: "narrator", t: "The door is open. Nobody is there." }] },
    { ...base, id: "all.ray.stare", thread: "all.ray", kind: "faceoff", when: "before-game", lines: [{ who: "ray", t: "I watched your film. It was short." }], choices: [{ id: "a", t: "Say nothing", do: [{ respect: "ray", by: 3 }] }, { id: "b", t: "\"So was yours\"", do: [{ followers: 5 }] }] },
    { ...base, id: "all.ray.end", thread: "all.ray", kind: "headline", title: "Holt picks a school", end: "gone", if: (n) => n.games > 2 && !!n.tale.seen["all.ray.stare"], lines: [{ who: "narrator", t: "It isn't yours." }] },
  ],
};
const PACKS = [PACK], K: TaleKit = { world: fakeWorld, tale: PACKS };
const make = (mode: CareerSave["storyMode"] = "full") => startTale(PACKS, { ...fakeCareer(3), storyMode: mode });
const game = { won: true, margin: 4, stats: {}, started: true };
const step = (s: CareerSave, games = 1) => {
  const r = taleStep(PACKS, K, s, { games, last: game });
  return { ...r.save, story: { ...r.save.story, step: r.save.story.step + 1 } };
};
const ids = (s: CareerSave) => s.story.queue.map((q) => q.id);

describe("the new story's engine", () => {
  it("the pack it is tested with is a sound one", () => expect(checkPack(PACK, { careers: 300 })).toEqual([]));
  it("fills the words in when it plays, one moment a thread, and an answer is remembered", () => {
    let s = step(make());
    expect(ids(s)).toEqual(["all.gus.door"]);
    expect(s.story.queue[0]!.beats[1]!.t).toBe("By 4, too.");
    s = answerTale(PACKS, K, s, "all.gus.door", "sorry");
    expect(s.tale!.people["gus"]).toMatchObject({ close: 8, memory: [{ did: "all.gus.door:sorry" }] });
    expect(s.tale!.seen["all.gus.door"]!.pick).toBe("sorry");
    expect(ids(step(s))).toEqual(["all.gus.text"]);
  });
  it("who stopped talking doesn't text", () => {
    let s = answerTale(PACKS, K, step(make()), "all.gus.door", "leave");
    for (let i = 0; i < 6; i++) {
      s = step(s);
      expect(ids(s)).not.toContain("all.gus.text");
      for (const id of ids(s)) s = answerTale(PACKS, K, s, id);
    }
    expect(s.tale!.threads["all.gus"]!.end).toBe("open");
  });
  it("skipped, the choice stays and shows alone", () => {
    const s = answerTale(PACKS, K, step(make()), "all.gus.door");
    expect(s.tale!.open).toEqual(["all.gus.door"]);
    const q = s.story.queue[0]!;
    expect(isTale(q) && q.tale.brief).toBe(true);
    const done = answerTale(PACKS, K, s, "all.gus.door", "sorry");
    expect([done.tale!.open, done.story.queue]).toEqual([[], []]);
  });
  it("ten games skipped are one short thing a thread, and the story goes on after", () => {
    let s = step(make(), 10);
    expect(ids(s)).toEqual(["all.gus.door"]);
    expect(isTale(s.story.queue[0]) && s.story.queue[0].tale.brief).toBe(true);
    s = answerTale(PACKS, K, s, "all.gus.door", "sorry");
    s = step(s, 10);
    expect(s.story.queue.length).toBe(1);
    expect(s.tale!.threads["all.gus"]!.end).toBe("shut");
  });
  it("light keeps what asks and what ends; off keeps nothing", () => {
    let s = answerTale(PACKS, K, step(make("light")), "all.gus.door", "sorry");
    s = step(s);
    expect(ids(s)).toEqual([]);
    expect(s.story.log.map((p) => p.id)).toContain("all.gus.text");
    s = step(step(s));
    expect(ids(s)).toEqual(["all.gus.end"]);
    expect(ids(step(make("off")))).toEqual([]);
    expect(ids(taleBefore(PACKS, K, make("off"), "g1"))).toEqual([]);
  });
  it("before a game: once a game, in front of everything", () => {
    const s = taleBefore(PACKS, K, step(make()), "g1");
    expect(ids(s)).toEqual(["all.ray.stare", "all.gus.door"]);
    expect(taleBefore(PACKS, K, s, "g1")).toBe(s);
  });
  it("what comes of a step is headed with the week it was done in, not the week after", () => {
    const now = fakeWorld.now(make().world, make().player).when;
    const told = taleStep(PACKS, K, make(), { games: 1, last: game, when: "Rivalry night" }).save.story.queue[0]!;
    expect(told.when).toBe("Rivalry night");
    expect(step(make()).story.queue[0]!.when).toBe(now);
  });
  it("an answer that takes him somewhere else says so to the screen", () => {
    const away: TalePack = { ...PACK, moments: [{ ...base, id: "all.gus.gym", thread: "all.gus", kind: "talk", lines: [{ who: "gus", t: "He's hurt. Are you going over there?" }], choices: [{ id: "go", t: "Go", away: true, lines: [{ who: "ray", t: "It's the left one." }] }, { id: "stay", t: "Stay", lines: [{ who: "gus", t: "Good." }] }] }] };
    const q = taleStep([away], { world: fakeWorld, tale: [away] }, startTale([away], { ...fakeCareer(3), storyMode: "full" }), { games: 1, last: game }).save.story.queue[0]!;
    expect(isTale(q) && q.choices!.map((c) => c.away)).toEqual([true, undefined]);
  });
  it("an old scene that goes on from one of the new story's keeps its last line and its question, once he has been through that one", () => {
    const old = { id: "all.hs.signing", kind: "scene" as const, from: "parent" as const, name: "Dad", at: 4, when: "Signing day", beats: [{ who: "narrator" as const, name: "", t: "A table." }, { who: "narrator" as const, name: "", t: "You write your name." }], choices: [{ id: "a", t: "Thanks" }] };
    const s = make();
    expect(readsOn(old, s)).toBe(old);
    const been = readsOn(old, { tale: { ...s.tale!, seen: { "nfl.friend.the-table": { at: 3 } } } });
    expect([been.beats.map((b) => b.t), been.choices]).toEqual([["You write your name."], old.choices]);
  });
  it("a career made before it has none of it", () => {
    const old = fakeCareer(3);
    expect(taleBefore(PACKS, K, old, "g1")).toBe(old);
  });
});
