import { beforeEach, expect, test, vi } from "vitest";
import type { CareerSave, GameResult } from "./contract";
import { FEED, nightOf, PEOPLE, posted, VETERAN, weekOf } from "./posts";
import type { StoryNow } from "./story/types";

const look = vi.hoisted(() => ({ on: true }));
vi.mock("@/lib/rebuild/arcade", async (real) => ({ ...(await real<object>()), arcadeOn: () => look.on }));
beforeEach(() => (look.on = true));

const save = (step = 1, o: Partial<CareerSave> = {}) =>
  ({ sport: "nfl", seed: 5, storyMode: "full", facts: [], player: { first: "Jo", last: "Reed", num: "7", pos: "WR", town: "Mill Creek" }, story: { seed: 5, cast: { parent: "Dee Reed", friend: "Junie", teammate: "Moe", agent: "Ray Sol" }, step, log: [], queue: [], last: { foe: "Dallas Cowboys" } }, ...o }) as unknown as CareerSave;
const now = (when = "Week 1", season = 2031) => ({ stage: "pro", when, season, team: null, people: [] }) as unknown as StoryNow;
const game = (stats: Record<string, number>, won = true, moments: GameResult["moments"] = []) => ({ stats, won, moments, grade: 60, score: [20, 10] }) as unknown as GameResult;

test("nights are read off his numbers", () => {
  expect(nightOf("nfl", "WR", game({ recyd: 120 }), false)).toBe("big");
  expect(nightOf("nfl", "WR", game({ recyd: 9, rectd: 1 }), true)).toBe("first");
  expect(nightOf("nfl", "WR", game({ recyd: 9, snaps: 30 }, false), false)).toBe("quiet");
  expect(nightOf("nfl", "WR", game({ snaps: 0 }, false), false)).toBe(null);
  expect(nightOf("nfl", "QB", game({ pyd: 200 }, true, [{ k: "game.big", text: "9-yard touchdown with 0:12 left" }]), false)).toBe("winner");
  expect(nightOf("nba", "SG", game({ pts: 22 }), true)).toBe("first");
  expect(nightOf("nba", "SG", game({ pts: 14 }, true, [{ k: "clutch", text: "Hit the go-ahead three with 0:03 left" }]), false)).toBe("winner");
  expect(nightOf("nba", "SG", game({ pts: 4, min: 24 }, false), false)).toBe("quiet");
});

test("at most two a week, and no sentence twice in a season", () => {
  let s = save();
  const said: string[] = [];
  for (let w = 1; w <= 12; w++)
    for (let g = 0; g < 3; g++) {
      const before = s.story.log.length;
      s = posted(s, { ...s, story: { ...s.story, step: s.story.step + 1 } }, now(`Week ${w}`), [], game({ recyd: 130 }));
      said.push(...s.story.log.slice(before).flatMap((p) => p.beats.map((b) => b.t)));
      expect(s.story.posts!.n).toBeLessThanOrEqual(2);
    }
  expect(new Set(said).size).toBe(said.length);
  expect(said.length).toBe(FEED.nfl.big.length);
  expect(said.join(" ")).not.toMatch(/\{/);
});

test("hurt or traded: two or three who know him write", () => {
  for (const k of ["injury", "trade"] as const) {
    const s = posted(save(), save(2), now(), [{ k }]);
    expect(s.story.log.length).toBeGreaterThanOrEqual(2);
    expect(s.story.log.every((p) => p.kind === "text" && p.name)).toBe(true);
  }
  expect(posted(save(), save(2), now(), [{ k: "trade" }, { k: "draft.pick" }]).story.log).toEqual([]);
});

test("nothing in the old look or with the story off", () => {
  look.on = false;
  expect(posted(save(), save(2), now(), [{ k: "injury" }]).story.log).toEqual([]);
  look.on = true;
  expect(posted(save(), save(2, { storyMode: "off" }), now(), [{ k: "injury" }]).story.log).toEqual([]);
});

test("fourth season on: agent or parent after a season, and no line again until all of theirs are used", () => {
  const drafted = [{ k: "draft.pick", s: 2028, at: 0 }] as unknown as CareerSave["facts"];
  let s = save(1, { facts: drafted });
  const said: string[] = [];
  for (let y = 0; y < 5; y++) {
    s = posted(s, { ...s, story: { ...s.story, step: s.story.step + 1 } }, now("Offseason", 2031 + y), [{ k: "season.over" }]);
    said.push(s.story.log.at(-1)!.beats[0]!.t);
  }
  expect(s.story.log.length).toBe(5);
  expect(new Set(said).size).toBeGreaterThanOrEqual(4);
  const rookie = save(1, { facts: [{ k: "draft.pick", s: 2030, at: 0 }] as unknown as CareerSave["facts"] });
  expect(posted(rookie, save(2), now("Offseason"), [{ k: "season.over" }]).story.log).toEqual([]);
});

test("ninety-four lines a sport, none twice", () => {
  for (const sport of ["nba", "nfl"] as const) {
    const all = [...Object.values(FEED[sport]).flat(), ...Object.values(PEOPLE).flatMap((x) => Object.values(x).flat()), ...Object.values(VETERAN).flatMap((x) => Object.values(x).flat())];
    expect(all.length).toBe(94);
    expect(new Set(all).size).toBe(94);
  }
});

test("dates fall into weeks", () => {
  expect(weekOf("Week 3")).toBe("Week 3");
  expect(weekOf("Oct 22")).toBe(weekOf("Oct 23"));
});
