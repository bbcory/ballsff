/**
 * Career · every way a new one begins, in both sports, with the arcade look and without it: its stories load and its first three scenes can be answered.
 * (A story list that asked for a part that wasn't there crashed new football careers, and nothing else noticed.)
 */
import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it, vi } from "vitest";
import type { CareerSave, CareerSport } from "./contract";
import { act, beforeGame, newCareer, reply, simGame, type Kit } from "./core";
import { loadKit } from "./kit";
import { startAt, START_WHERE } from "./start-at";
import { loadPacks } from "./tale/packs";

const look = vi.hoisted(() => ({ arcade: false }));
vi.mock("@/lib/rebuild/arcade", async (real) => ({ ...(await real<object>()), arcadeOn: () => look.arcade }));

beforeAll(() => {
  // (The league's data is asked for over the web: handed over from the folder it is served from.)
  vi.stubGlobal("fetch", async (u: string) => ({ ok: true, json: async () => JSON.parse(readFileSync("public" + String(u).replace(/^https?:\/\/[^/]+/, "").split("?")[0], "utf8")) }));
});

/** Plays on until three scenes have been in front of him, answering each with its first answer. */
function threeScenes(k: Kit, save: CareerSave): number {
  let s = save, seen = 0;
  for (let i = 0; i < 120 && seen < 3; i++) {
    for (let n = 0; n < 40 && s.story.queue.length; n++) {
      const q = s.story.queue[0]!;
      s = reply(k, s, q.id, q.choices?.[0]?.id);
      seen++;
    }
    const todo = k.world.now(s.world, s.player).todos[0];
    if (!todo || seen >= 3) break;
    if (todo.kind === "game") s = simGame(k, beforeGame(k, s, todo.id), todo.id).save;
    else {
      const open = (todo as { options?: { id: string; locked?: unknown }[] }).options?.find((x) => !x.locked);
      s = act(k, s, todo.id, { ...(open ? { option: open.id } : {}), score: 70 }).save;
    }
  }
  return seen;
}

describe.each(["nba", "nfl"] as CareerSport[])("%s: a new career", (sport) => {
  for (const arcade of [true, false])
    it.each(START_WHERE.map((w) => w.id))(`from %s, arcade ${arcade ? "on" : "off"}`, { timeout: 600_000 }, async (where) => {
      look.arcade = arcade;
      const kit = (await loadKit(sport))!;
      const k: Kit = { ...kit, tale: await loadPacks(sport) };
      expect(k.tale!.every(Boolean)).toBe(true);
      const t = k.engine.tables[sport === "nba" ? "SG" : "WR"]!;
      const body = { skin: "#8d5524", head: "a", face: {}, hair: { style: "short", color: "#111111" }, beard: { style: "none", color: "#111111" }, shape: {}, tattoos: {} };
      let s = newCareer(k, sport, 0, { first: "Test", last: "Player", num: "7", town: "Mill Creek", origin: "bluechip", build: t.starters[0]!.build, look: body as never, gear: {} }, 2026, 55433, 0, arcade);
      s = { ...s, storyMode: "full" };
      s = arcade ? startAt(k, s, where) : s;
      expect(threeScenes(k, s)).toBeGreaterThanOrEqual(3);
    });
});
