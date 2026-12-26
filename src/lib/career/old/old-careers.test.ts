/**
 * Old careers, opened on today's code and played on (made by scripts/career/old-careers.ts on versions of before): both sports, from high school to
 * retired, traded, benched, hurt, a star, a season skipped to its end. Whoever changes what a career keeps finds out here what it does to people's own.
 * Names in them are made up. `v0`: Dec 23, 2026, the oldest format that still makes careers, from before skill pies. `plain` and `open`: Dec 26, the
 * builder of before the arcade look, and the open builder with minutes he earns.
 */
import { readFileSync } from "node:fs";
import { brotliDecompressSync, constants } from "node:zlib";
import { beforeAll, describe, expect, it } from "vitest";
import type { CareerSave, CareerSport } from "../contract";
import { act, askFor, badgeBudget, ovrOf, reply, simGame, storyNow, type Kit } from "../core";
import { newGear } from "../gear-open";
import { legacyOf } from "../math";
import { castOf } from "../story/engine";
import { loadScenes } from "../story";
import { coachPool, mendCoachNames } from "@/lib/rebuild/nba/people";
import type { NbaSave } from "@/lib/rebuild/nba/save";

const old = JSON.parse(brotliDecompressSync(readFileSync("src/lib/career/old/careers.br"), { params: { [constants.BROTLI_DECODER_PARAM_LARGE_WINDOW]: 1 } }).toString()) as Record<string, CareerSave>;
const names = Object.keys(old);
const kits = {} as Record<CareerSport, Kit>;
const real = new Set<string>();
beforeAll(async () => {
  const [ne, nw, be, bw, bset, w] = await Promise.all([import("../nfl/engine"), import("../nfl/world"), import("../nba/engine"), import("../nba/world"), import("../nba/world/league"), import("../nfl/world/world")]);
  const hoops = JSON.parse(readFileSync("public/rebuild-data/nba.v1.json", "utf8")), ball = JSON.parse(readFileSync("public/rebuild-data/nfl.v7.json", "utf8"));
  bset.givePack(hoops);
  w.setPack(ball);
  kits.nfl = { engine: ne.engine!, world: nw.world!, scenes: await loadScenes("nfl", nw.world!.scenes) };
  kits.nba = { engine: be.engine!, world: bw.world!, scenes: await loadScenes("nba", bw.world!.scenes) };
  for (const x of [...hoops.players, ...hoops.coaches, ...ball.players]) if (typeof x.n === "string" && / /.test(x.n)) real.add(x.n);
}, 60_000);

/** What a person can see of him, on every page: nothing may be missing, blank or not a number. */
function whole(k: Kit, s: CareerSave, at: string) {
  const now = k.world.now(s.world, s.player), card = k.world.card(s.world, s.player), season = k.world.season(s.world, s.player);
  const people = k.world.people(s.world), seen = { when: now.when, team: now.team, todos: now.todos, card, season, people, history: k.world.history(s.world), draft: k.world.draft?.(s.world, s.player), legacy: legacyOf(s.facts, k.world.history(s.world)) };
  const text = JSON.stringify(seen, (_, v) => (typeof v === "number" && !Number.isFinite(v) ? "NOT-A-NUMBER" : v));
  expect(text, at).not.toMatch(/NOT-A-NUMBER|undefined|\bNaN\b|\[object/);
  const ovr = ovrOf(k, s.player);
  expect(ovr, `${at} overall`).toBeGreaterThan(24);
  expect(ovr, `${at} overall`).toBeLessThan(100);
  expect(badgeBudget(k, s), at).toBeGreaterThanOrEqual(0);
  for (const [role, name] of Object.entries(castOf(s.story, { people }))) {
    expect(name, `${at} ${role}`).toBeTruthy();
    expect(real.has(name), `${at}: ${role} is a real person, ${name}`).toBe(false);
  }
  storyNow(k, s);
}
function on(k: Kit, s0: CareerSave, i: number, skip = false): CareerSave | null {
  let s = s0;
  for (let q = 0; s.story.queue[0] && q < 60; q++) s = reply(k, s, s.story.queue[0].id, s.story.queue[0].choices?.[0]?.id);
  const todos = k.world.now(s.world, s.player).todos, t = (skip ? todos.find((x) => x.id === "skip") : undefined) ?? todos[0];
  if (!t) return null;
  if (t.kind === "game") return simGame(k, s, t.id, i % 2 ? { earn: true } : undefined).save;
  const open = t.options?.filter((o) => !o.locked) ?? [], o = t.id === "skip" ? open.at(-1) : (open.find((x) => x.id === "declare") ?? open.find((x) => !/retire/.test(x.id)) ?? open[0]);
  return act(k, s, t.id, { ...(o ? { option: o.id } : {}), ...(t.kind === "drill" || t.kind === "combine" ? { score: 65 } : {}) }).save;
}

describe("old careers", () => {
  it("twenty years on, when the last real player has retired, new coaches still have a last name, and those without one get it", () => {
    const lg = structuredClone((old["open: nba retired"]!.world as { lg: NbaSave }).lg);
    const all = () => [...lg.fo.map((f) => f.coach), ...(lg.coaches ?? [])].map((c) => c.n);
    expect(all().some((n) => /undefined/.test(n)), "this save has the fault").toBe(true);
    mendCoachNames(lg);
    expect(all().filter((n) => /undefined/.test(n))).toEqual([]);
    expect(new Set(all()).size, "nobody twice").toBe(all().length);
    delete lg.coaches;
    expect(coachPool(lg).filter((c) => /undefined/.test(c.n))).toEqual([]);
  });
  it("there is one of every situation, both sports", () => {
    const all = ["school", "college", "draft", "rookie", "traded", "benched", "hurt", "star", "skipped", "retired"];
    const want = { "open: nba": all, "open: nfl": all, "plain: nba": ["school", "rookie", "benched", "star"], "plain: nfl": ["school", "rookie", "benched", "retired"], "v0: nba": ["school", "college", "rookie", "hurt"], "v0: nfl": ["school", "college", "rookie", "retired"] };
    expect([...names].sort()).toEqual(Object.entries(want).flatMap(([k, l]) => l.map((x) => `${k} ${x}`)).sort());
  });
  it.each(names)("%s: opens, loses nothing, and plays on", (name) => {
    const was = old[name]!, k = kits[was.sport], before = JSON.stringify(was);
    whole(k, was, name);
    expect(JSON.stringify(was), "looking at it changed it").toBe(before);
    const line = k.world.history(was.world).length, facts = was.facts.length, seen = Object.keys(was.story.seen).length;
    // Six steps the way he would take them, then a skip when there is one, then two more.
    let s: CareerSave = structuredClone(was), steps = 0;
    for (let i = 0; i < 9; i++) {
      const next = on(k, s, i, i === 6);
      if (!next) break;
      s = next;
      steps++;
      whole(k, s, `${name}, ${steps} steps on`);
    }
    if (!/retired/.test(name)) expect(steps, "he goes on").toBeGreaterThan(6);
    expect(k.world.history(s.world).length, "seasons").toBeGreaterThanOrEqual(line);
    expect(s.facts.length, "what has happened").toBeGreaterThanOrEqual(facts);
    expect(s.facts.slice(0, facts), "and nothing of it rewritten").toEqual(was.facts);
    expect(Object.keys(s.story.seen).length, "scenes seen").toBeGreaterThanOrEqual(seen);
    for (const key of ["first", "last", "num", "pos", "look"] as const) if (key !== "num") expect(s.player[key]).toEqual(was.player[key]);
    for (const [id, b] of Object.entries(was.player.badges)) expect(s.player.badges[id]?.tier ?? 0, `badge ${id}`).toBeGreaterThanOrEqual(Math.max(0, (b.tier ?? 0) - 1));
    // Saved and opened again, he is the same.
    expect(JSON.stringify(JSON.parse(JSON.stringify(s)))).toBe(JSON.stringify(s));
    // A game he plays by hand can be asked for, with the arcade look on and off.
    const g = k.world.now(s.world, s.player).todos.find((t) => t.kind === "game");
    if (g) for (const o of [undefined, { earn: true }]) for (const mode of ["full", "moments"] as const) {
      const a = askFor(k, s, g.id, mode, o);
      expect(a.us.roster.length, `${name} his team`).toBeGreaterThan(4);
      expect(a.them.roster.length, `${name} the other team`).toBeGreaterThan(4);
    }
    // Gear earned before it could open is said by now.
    if (steps) expect(newGear(k.world.gear, s.facts, s.gearTold ?? []), "earned gear, told").toBeNull();
  }, 60_000);
});
