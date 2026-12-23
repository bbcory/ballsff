import { describe, expect, it } from "vitest";
import type { CareerPlayer, Stage } from "../../contract";
import { eligible, advance, newStory } from "../../story/engine";
import { checkScenes } from "../../story/check";
import type { Cond, Scene, StoryNow, StorySave } from "../../story/types";
import { NBA_CHAPTER } from "../../story/chapter-nba";
import { SHARED_CHAPTER } from "../../story/chapter-shared";
import { SCENES } from "./scenes";

/** Builds a career in which everything a scene asks for is true, or says which two things can't both be. */
function world(sc: Scene, stage: Stage): { save: StorySave; now: StoryNow } {
  const story = { ...newStory(5, "Player"), step: 400 };
  const player = { first: "Test", last: "Player", num: "7", town: "Morristown", pos: "SF", age: 24, origin: "smalltown", wear: 30, persona: { me: 0, loud: 0, brand: 0 } } as unknown as CareerPlayer;
  const facts: StorySave["facts"] = [];
  const stats: Record<string, number> = { min: 30, pts: 14, reb: 5, ast: 4, stl: 1, blk: 1, tov: 2, fgm: 5, fga: 11, tpm: 1, tpa: 4, ftm: 3, fta: 4, pf: 2, orb: 1 };
  let grade = 65;
  let margin: number | null = null;
  let won: boolean | null = null;
  let game = false;
  let ovr = 80;
  const labels: string[] = [];
  const mid = (c: { gte?: number; lte?: number }, d: number) => (c.gte !== undefined && c.lte !== undefined ? Math.round((c.gte + c.lte) / 2) : (c.gte ?? c.lte ?? d));
  const make = (c: Cond) => {
    if ("any" in c) make(c.any[0]!);
    else if ("fact" in c) facts.push({ k: c.fact, v: c.is ?? (c.gte !== undefined || c.lte !== undefined ? mid(c, 1) : "Kansas"), t: "It happened", s: 2030, at: 401 });
    else if ("count" in c) for (let i = facts.filter((f) => f.k === c.count).length; i < (c.gte ?? 0); i++) facts.unshift({ k: c.count, v: "KU", s: 2030, at: 100 });
    else if ("last" in c) {
      game = true;
      const v = mid(c, 1);
      if (c.last === "grade") grade = v;
      else if (c.last === "margin") margin = v;
      else if (c.last === "won") won = v >= 1;
      else stats[c.last] = v;
    } else if ("flag" in c) story.flags[c.flag] = c.is ?? true;
    else if ("rel" in c) story.rel[c.rel] = mid(c, 0);
    else if ("persona" in c) player.persona[c.persona] = mid(c, 0);
    else if ("me" in c) {
      if (c.me === "age") player.age = mid(c, 24);
      else if (c.me === "wear") player.wear = mid(c, 30);
      else if (c.me === "ovr") ovr = mid(c, 80);
      else story.followers = mid(c, 1000);
    } else if ("pos" in c) player.pos = c.pos[0]!;
    else if ("origin" in c) player.origin = c.origin[0]!;
    else if ("label" in c) labels.push(c.label);
    else if ("after" in c) story.seen[c.after] = { at: 400 - (c.gap ?? 1) - 1, ...(c.choice ? { pick: c.choice } : {}) };
  };
  sc.if.forEach(make);
  const m = margin ?? (won === false ? -5 : 5);
  const score: [number, number] = m > 0 ? [90, 90 - m] : [90 + m, 90];
  return {
    save: { sport: "nba", seed: 5, facts, storyMode: "full", player, story },
    now: { stage, when: "Now", season: 2030, team: { name: "Utah Jazz", ab: "UTAH" }, people: [], ovr, labels, ...(game ? { last: { stats, grade, won: won ?? m > 0, score, opp: "Kansas" } } : {}) },
  };
}

describe("basketball scenes", () => {
  it("follow the guide, with no line used anywhere else", () => {
    expect(checkScenes([...SHARED_CHAPTER, ...NBA_CHAPTER, ...SCENES])).toEqual([]);
  });
  it("number about 150 and cover every stage", () => {
    expect(SCENES.length).toBeGreaterThanOrEqual(150);
    const n = (s: Stage) => SCENES.filter((x) => x.stage.includes(s)).length;
    expect(n("college")).toBeGreaterThan(60);
    expect(n("predraft")).toBeGreaterThanOrEqual(10);
    expect(n("pro")).toBeGreaterThan(65);
  });
  it("can every one of them happen", () => {
    const stuck: string[] = [];
    for (const sc of SCENES) {
      const { save, now } = world(sc, sc.stage[0]!);
      const ready = { ...save, story: { ...save.story, step: 401 } };
      if (!eligible(sc, ready, now)) stuck.push(`${sc.id}: its conditions can't all be true`);
      // Rank 1 scenes play about every other step; a few tries on different seeds are plenty.
      else if (![5, 6, 7, 8, 9, 10, 11, 12].some((seed) => advance([sc], { ...save, seed }, now).queue.length === 1)) stuck.push(`${sc.id}: a word in it can't be filled in`);
    }
    expect(stuck).toEqual([]);
  });
  it("only posts and headlines come back, and not for years", () => {
    for (const s of SCENES) if (s.again !== undefined) expect([["feed", "headline"].includes(s.kind), s.again >= 500], s.id).toEqual([true, true]);
  });
  it("every flag a scene waits for is set somewhere, and every scene it follows exists", () => {
    const all = [...SHARED_CHAPTER, ...NBA_CHAPTER, ...SCENES];
    const flags = new Set(all.flatMap((s) => [...(s.do ?? []), ...(s.choices ?? []).flatMap((c) => c.do ?? [])]).flatMap((e) => ("flag" in e ? [`${e.flag}`, `${e.flag}=${e.is}`] : [])));
    const ids = new Set(all.map((s) => s.id));
    const missing: string[] = [];
    const look = (id: string, c: Cond) => {
      if ("any" in c) c.any.forEach((x) => look(id, x));
      else if ("flag" in c && !flags.has(c.is === undefined ? c.flag : `${c.flag}=${c.is}`)) missing.push(`${id}: ${c.flag}`);
      else if ("after" in c && !ids.has(c.after)) missing.push(`${id}: ${c.after}`);
    };
    for (const s of SCENES) s.if.forEach((c) => look(s.id, c));
    expect(missing).toEqual([]);
  });
});
