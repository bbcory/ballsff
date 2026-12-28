/** The mends from two whole readings (Dec 28, 2026): what a new career sees in order, and once. */
import { describe, expect, it } from "vitest";
import type { CareerSave, HoopsPos } from "./contract";
import { newCareer, opensAtOnce } from "./core";
import { turn } from "./nba/world/week";
import { begin, run, stageOf, testKit } from "./nba/world/testkit";
import { PACK } from "./nba/tale";
import { CALL_MOMENTS as NBA_CALL } from "./nba/tale/call";
import { CHAIR } from "./nba/tale/chair";
import { CALL as NFL_CALL } from "./nfl/tale/call";
import { FIVE } from "./nfl/tale/five";
import { loadScenes } from "./story";
import { fakeCareer } from "./tale/check";
import { badYear, SHARED } from "./tale/shared";
import type { TaleNow } from "./tale/types";

const NIGHTS = ["night-first", "night-second", "night-third", "night-none"];

describe("draft night and camp come before their news", () => {
  it("the screen opens every draft night and the way into camp by itself", () => {
    for (const m of [...NFL_CALL, ...NBA_CALL]) if (/\.(night-[a-z]+|bus|door|drive)$/.test(m.id)) expect([m.id, opensAtOnce(m.id)]).toEqual([m.id, true]);
    expect(opensAtOnce("nfl.call.hm")).toBe(false);
  });
  for (const [seed, up] of [[41, 6], [7, -8]] as const)
    it(`draft night is waiting in the very step that files the draft (${seed})`, () => {
      const kit = testKit(), k = { ...kit, tale: [PACK, SHARED, CHAIR] };
      let s: CareerSave = { ...begin(k, { seed, pos: "SG" as HoopsPos, up }), storyMode: "full" };
      // (The chapter is the arcade look's: the same career, made as one.)
      s = { ...s, player: { ...s.player, sight: true } };
      let at: string[] | null = null;
      s = run(k, s, (x) => stageOf(k, x) === "pro", {}, (x) => {
        if (!at && x.facts.some((f) => f.k === "draft.undrafted" || f.k === "draft.pick")) at = x.story.queue.map((q) => q.id);
      });
      const seen = at as string[] | null;
      // (A career the chapter isn't in has no night to put first.)
      if (seen?.some((id) => id.startsWith("nba.call."))) expect(seen.some((id) => NIGHTS.some((n) => id.endsWith(n)) && opensAtOnce(id))).toBe(true);
    }, 280_000);
});

describe("nobody introduces himself twice", () => {
  const scene = SHARED.moments.find((m) => m.id === "all.kid.two-stalls-down")!;
  const man = (sight: boolean, t: number, seen: Record<string, { at: number }>) => {
    const b = fakeCareer(3, "nba");
    return { ...b, player: { ...b.player, age: 29, ...(sight ? { sight: true as const } : {}) }, world: { pro: { t } } as never, tale: { v: 1, people: {}, marks: {}, open: [], threads: {}, notes: {}, seen } } as unknown as CareerSave;
  };
  const camp = { "all.kid.marker": { at: 1 }, "all.kid.camp": { at: 2 } };
  const now = (s: CareerSave): TaleNow => ({ save: s, tale: s.tale!, stage: "pro", step: 100, games: 5 });
  it("no locker scene while unsigned", () => {
    expect(scene.if(now(man(true, -1, camp)))).toBe(false);
    expect(scene.if(now(man(true, 4, camp)))).toBe(true);
    expect(scene.if(now(man(false, -1, camp)))).toBe(true);
  });
  it("the story's rookie waits until the kid has said hello", async () => {
    const theirs = (await loadScenes("nba", (await import("./nba/world")).world!.scenes)).filter((x) => x.from === "rookie" || x.beats.some((b) => b.who === "rookie"));
    expect(theirs.length).toBeGreaterThan(0);
    for (const x of theirs) {
      expect([x.id, SHARED.aside!(x, man(true, 4, camp))]).toEqual([x.id, true]);
      expect(SHARED.aside!(x, man(true, 4, { ...camp, "all.kid.two-stalls-down": { at: 3 } }))).toBe(false);
      expect(SHARED.aside!(x, man(false, 4, camp))).toBe(false);
    }
  });
});

describe("the rest", () => {
  it("a losing year is a record under four in ten", () => {
    const at = (won: number, lost: number) => ({ ...fakeCareer(1, "nba"), world: { pro: { t: 0 }, lg: { games: Array.from({ length: won + lost }, (_, i) => ({ h: 0, a: 1, hs: i < won ? 100 : 90, as: i < won ? 90 : 100 })) } } }) as unknown as CareerSave;
    expect([badYear(at(58, 24)), badYear(at(20, 40)), badYear(at(1, 5))]).toEqual([false, true, false]);
  });
  it("a little news line comes back only ten years on", () => {
    const w = { season: 2030, seed: 1, lines: {}, sight: true } as never as Parameters<typeof turn>[0];
    expect([turn(w, "x", ["a"]), turn(w, "x", ["a"])]).toEqual(["a", ""]);
    w.season = 2039;
    expect(turn(w, "x", ["a"])).toBe("");
    w.season = 2040;
    expect(turn(w, "x", ["a"])).toBe("a");
  });
  it("the friend's table stops before the pen, in new careers only", () => {
    const table = FIVE.find((m) => m.id === "nfl.friend.the-table")!;
    const b = fakeCareer(1, "nfl");
    const n = (sight: boolean) => ({ save: { ...b, player: { ...b.player, ...(sight ? { sight: true } : {}) } } }) as never as TaleNow;
    // (Who reads the paper he has signed, and what they say of it.)
    const paper = (lines: { if?: (x: TaleNow) => boolean; t: unknown }[], sight: boolean) => lines.filter((l) => String(l.t).includes("spelled your name right") && (!l.if || l.if(n(sight)))).length;
    const signs = table.choices!.flatMap((c) => c.lines ?? []);
    expect(paper(signs, false)).toBeGreaterThan(0);
    expect(paper(signs, true)).toBe(0);
  });
  it("new careers carry the mark, the old look doesn't", () => {
    const kit = testKit(), s = begin(kit, { seed: 5 });
    expect(s.player.sight).toBeUndefined();
    const t = newCareer(kit, "nba", 0, { first: "A", last: "B", num: "1", town: s.player.town, origin: s.player.origin, build: kit.engine.tables["SG"]!.starters[0]!.build, look: s.player.look, gear: {} }, 2026, 5, 0, true);
    expect([t.player.sight, t.story.flags["sight"]]).toEqual([true, true]);
  });
});
