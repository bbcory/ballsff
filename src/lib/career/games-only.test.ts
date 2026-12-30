/**
 * Career · whoever only plays games gets through to the end (Cory, Dec 28): no story scene is ever opened or answered,
 * every game is played, and only what the career itself asks for is decided. Both sports, a new arcade career, start to the vote.
 */
import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it, vi } from "vitest";
import type { CareerSport } from "./contract";
import { act, beforeGame, newCareer, reply, simGame, type Kit } from "./core";
import { decideFor, goesOn, LEAVES } from "./decide";
import type { Todo } from "./contract";
import { loadKit } from "./kit";
import { mainStory } from "./main-story";
import { isTale } from "./tale/engine";
import { seasonOf } from "./tale/season";
import { loadPacks } from "./tale/packs";

vi.mock("@/lib/rebuild/arcade", async (real) => ({ ...(await real<object>()), arcadeOn: () => true }));
beforeAll(() => {
  vi.stubGlobal("fetch", async (u: string) => ({ ok: true, json: async () => JSON.parse(readFileSync("public" + String(u).replace(/^https?:\/\/[^/]+/, "").split("?")[0]!, "utf8")) }));
});

/** The rule "Decide for me" holds, on any page: nothing given up for good while something else is open. */
function holds(todo: Todo) {
  const open = (todo.options ?? []).filter((o) => !o.locked), picks = decideFor(todo);
  for (const id of picks) {
    // (Done looking at schools gives nothing up.)
    if (todo.id === "visit" && id === "done") continue;
    // (The draft where the story goes on there is no loss either.)
    if (id === "declare" && goesOn(todo)) continue;
    if (LEAVES.includes(id)) expect(open.map((o) => o.id), `${todo.id} "${todo.title}" took ${id}`).toEqual([id]);
  }
  if (/retire/.test(todo.id) && open.some((o) => o.id === "play")) expect(picks, `${todo.id} "${todo.title}"`).toEqual(["play"]);
}

describe.each(["nba", "nfl"] as CareerSport[])("%s with games only", (sport) => {
  it.each(["games only", "reads all"])("%s: from the first game to the goodbye and the vote", { timeout: 900_000 }, async (way) => {
    const kit = (await loadKit(sport))!;
    const k: Kit = { ...kit, tale: await loadPacks(sport) };
    const t = k.engine.tables[sport === "nba" ? "SG" : "WR"]!;
    const body = { skin: "#8d5524", head: "a", face: {}, hair: { style: "short", color: "#111111" }, beard: { style: "none", color: "#111111" }, shape: {}, tattoos: {} };
    let s = newCareer(k, sport, 0, { first: "Test", last: "Player", num: "7", town: "Mill Creek", origin: "bluechip", build: t.starters[0]!.build, look: body as never, gear: {} }, 2026, 55433, 0, true);
    s = { ...s, storyMode: "full" };
    const seen = { steps: 0, games: 0, waiting: 0, taleWaiting: 0, bar: 0, chapters: [] as string[], stages: [] as string[] };
    let kept: (typeof s)[] = [];
    for (; seen.steps < 4000; seen.steps++) {
      const now = k.world.now(s.world, s.player);
      if (!seen.stages.includes(now.stage)) seen.stages.push(now.stage);
      const bar = mainStory(s, k.world.history(s.world), now.stage);
      expect(bar.pct, `the bar went back at step ${seen.steps}`).toBeGreaterThanOrEqual(seen.bar);
      seen.bar = bar.pct;
      if (!seen.chapters.includes(bar.chapter)) seen.chapters.push(bar.chapter);
      seen.waiting = Math.max(seen.waiting, s.story.queue.length);
      // (Three wait; only what the chapter turns on may make it more, and never a growing pile.)
      expect(s.story.queue.length, `waiting at step ${seen.steps}`).toBeLessThanOrEqual(30);
      seen.taleWaiting = Math.max(seen.taleWaiting, s.story.queue.filter(isTale).length);
      // (The other way of playing: everything that waits is read and answered.)
      if (way === "reads all") for (const q of s.story.queue.slice()) s = reply(k, s, q.id, q.choices?.[0]?.id);
      const todo = now.todos.find((x) => x.kind === "game") ?? now.todos[0];
      // (Every page the world offers, opened or not: the order of its options is the world's own.)
      for (const t of now.todos) holds(t);
      if (!todo) break;
      // (A summer of his pro years, kept for the pages asked about after.)
      if (now.stage === "pro" && /^(review|p:season-end|p:camp)$/.test(todo.id) && !kept.length) kept = [s];
      if (todo.kind === "game") {
        s = simGame(k, beforeGame(k, s, todo.id), todo.id).save;
        seen.games++;
      } else {
        // (Only what "Decide for me" would tap; a drill or a test is skipped, with no score given.)
        // (Basketball never retires him by itself: at thirty-six this man taps it.)
        const picks = todo.id === "retire" && s.player.age >= 36 ? ["done"] : decideFor(todo);
        for (const option of picks.length ? picks : [undefined]) s = act(k, s, todo.id, option ? { option } : {}).save;
      }
    }
    const end = k.world.now(s.world, s.player);
    // (The pages this man never gets to, asked of the world itself: his own "last one", both sports.)
    for (const then of kept) {
      const w = structuredClone(then.world) as { season?: number; pro: { ph?: string; retired?: boolean; decided?: string[]; league: { season: number } }; tale?: { bye?: number } };
      w.tale = { ...w.tale, bye: (sport === "nba" ? w.season! : { y: w.pro.league.season, more: false }) as never };
      if (sport === "nba") w.pro.ph = "retire";
      else Object.assign(w.pro, { phase: "decide", decided: [] });
      const page = k.world.now(w as never, then.player).todos.find((t) => /retire/.test(t.id));
      expect(page, `no page for his last one (${sport})`).toBeTruthy();
      holds(page!);
      expect(decideFor(page!)).toEqual(page!.options!.some((o) => o.id === "play") ? ["play"] : ["retire"]);
    }
    const last = (k.tale ?? []).flatMap((p) => p!.moments).filter((m) => m.stage.includes("retired") || [m.tag?.chapter].flat().includes("last"));
    const got = [...new Set(last.map((m) => m.id))].filter((id) => s.tale!.seen[id]);
    const d = seasonOf(s.tale);
    console.log(`LAST ${sport} ${way} ${JSON.stringify({ ch: d?.ch, n: d?.n, pro: k.world.history(s.world).filter((l) => l.stage === "pro").length, retire: s.facts.filter((f) => f.k === "retire" || f.k === "cut").map((f) => f.t), got })}`);
    console.log(`GAMES-ONLY ${sport} ${JSON.stringify({ ...seen, end: end.stage, age: s.player.age, left: end.todos.map((x) => x.id), hof: s.facts.filter((f) => f.k === "hof").map((f) => f.v), queue: s.story.queue.length })}`);
    expect(end.stage).toBe("retired");
    expect(end.todos, "something is still in the way").toEqual([]);
    expect(s.facts.some((f) => f.k === "hof")).toBe(true);
    expect(seen.bar).toBe(100);
    expect(s.story.queue.length, "left waiting at the end").toBeLessThanOrEqual(8);
    // (Whoever's career ends before the last chapter gets its short ending; both ways of playing.)
    expect(d!.ch === "last" || !!s.tale!.seen["all.ending.short"] || !!s.tale!.seen["nba.lastone.speech"] || !!s.tale!.seen["nfl.sign.a"], "no last chapter").toBe(true);
  });
});
