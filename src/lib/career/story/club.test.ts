/** A new pro club has a veteran and a teammate of its own (found by playing an old career, Dec 29, 2026: the old club's veteran greeted him at the new one as a rookie). */
import { describe, expect, it } from "vitest";
import { atClub, eligible, newStory } from "./engine";
import type { Scene, StoryNow, StorySave } from "./types";

const story = () => ({ ...newStory(7, "Rivers"), step: 50, rel: { mentor: 30, teammate: 12, parent: 40 }, flags: { cactus: true, "trash.bag": true }, seen: { "all.pro.mentor-meets": { at: 10 }, "nfl.pro.rookie-room": { at: 8 } } });
const now = { stage: "pro", when: "Week 3", season: 2030, team: { name: "X", ab: "ARI", c: "#000000", c2: "#ffffff" }, people: [], ovr: 80, labels: [] } as unknown as StoryNow;
const save = (s: ReturnType<typeof newStory>) => ({ sport: "nfl", seed: 7, facts: [], player: { first: "Jay", last: "Rivers", age: 26, wear: 0, pos: "WR", origin: "open", persona: { me: 0, loud: 0, brand: 0 } }, story: s }) as unknown as StorySave;
const says = (id: string, from: string, after?: string) => ({ id, kind: "scene", stage: ["pro"], from, if: after ? [{ after, gap: 1 }] : [], beats: [] }) as unknown as Scene;

describe("moving to another club", () => {
  it("brings two new men who don't know him yet; family and friend stay who they are", () => {
    const s = atClub(story(), 7, "Rivers", "TB"), m = atClub(s, 7, "Rivers", "ARI");
    expect([s.cast, s.moved]).toEqual([story().cast, undefined]);
    expect([m.club, m.moved]).toEqual(["ARI", 50]);
    for (const r of ["mentor", "teammate"] as const) {
      expect(m.cast[r]).not.toBe(s.cast[r]);
      expect(m.cast[r]).toMatch(/^\w+ \w+$/);
      expect(m.rel[r]).toBeUndefined();
    }
    for (const r of ["friend", "rival", "parent", "agent"] as const) expect(m.cast[r]).toBe(s.cast[r]);
    expect([m.rel.parent, m.flags["cactus"], m.flags["trash.bag"]]).toEqual([40, undefined, true]);
    const words = Object.values(m.cast).flatMap((x) => x!.split(" ")).filter((x) => x !== "Coach");
    expect(new Set(words).size).toBe(words.length);
  });
  it("asks once, and the same club changes nothing", () => {
    const m = atClub(atClub(story(), 7, "Rivers", "TB"), 7, "Rivers", "ARI");
    expect(atClub(m, 7, "Rivers", "ARI")).toBe(m);
  });
  it("a career that didn't keep his club yet: only one that has moved since its last season gets new men", () => {
    expect(atClub(story(), 7, "Rivers", "ARI", "TB").cast.mentor).not.toBe(story().cast.mentor);
    expect(atClub(story(), 7, "Rivers", "ARI", "ARI").cast).toEqual(story().cast);
    expect(atClub(story(), 7, "Rivers", "ARI").cast).toEqual(story().cast);
  });
  it("what began with the old one doesn't go on with the new one, everything else does", () => {
    const here = save(atClub(story(), 7, "Rivers", "TB")), there = save(atClub(here.story, 7, "Rivers", "ARI"));
    const cactus = says("nfl.pro.cactus-late", "mentor", "nfl.pro.rookie-room"), bye = says("nfl.pro.mentor-retires", "mentor"), other = says("a", "friend", "nfl.pro.rookie-room"), fresh = says("b", "mentor");
    expect([cactus, bye, other, fresh].map((x) => eligible(x, here, now))).toEqual([true, true, true, true]);
    expect([cactus, bye, other, fresh].map((x) => eligible(x, there, now))).toEqual([false, false, true, true]);
  });
});
