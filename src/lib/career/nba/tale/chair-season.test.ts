/** Chapter 2 in a real career: a rookie season from the first day to June, with the two team-mates on the floor. */
import { describe, expect, it } from "vitest";
import { askFor, beforeGame, simGame } from "../../core";
import { CareerGame } from "../engine/game";
import { meId } from "../world/ratings";
import { MATES, storyIn } from "./floor";
import { answerTale, isTale } from "../../tale/engine";
import { SHARED } from "../../tale/shared";
import type { CareerSave } from "../../contract";
import type { HoopsPos } from "../../contract";
import type { HoopsWorld } from "../world/state";
import { begin, run, stageOf, step, testKit } from "../world/testkit";
import { CHAIR } from "./chair";
import { PACK } from "./index";

const W = (s: CareerSave) => s.world as HoopsWorld;
const rookieOver = (s: CareerSave) => W(s).hist.filter((h) => h.stage === "pro").length > 0;

function season(seed: number, pos: HoopsPos, playsThem: boolean) {
  const k = { ...testKit(), tale: [PACK, SHARED, CHAIR] };
  let s: CareerSave = { ...begin(k, { seed, pos, up: 6 }), storyMode: "full" };
  s = run(k, s, (x) => stageOf(k, x) === "pro");
  const came: string[] = [];
  const nights = { games: 0, dz: 0, nk: 0, dzPts: 0, nkPts: 0, fed: 0 };
  const answer = () => {
    for (let i = 0; i < 40; i++) {
      const q = s.story.queue.find((x) => isTale(x) && x.tale.thread.startsWith("nba.") && x.choices) ?? s.story.queue.find(isTale);
      if (!q || !isTale(q)) return;
      s = answerTale(k.tale, k, s, q.id, q.choices?.[(seed + i) % q.choices.length]?.id);
    }
  };
  const chair = new Set(CHAIR.moments.map((m) => m.id));
  const note = () => { for (const id of Object.keys(s.tale!.seen)) if (chair.has(id) && !came.includes(id)) came.push(id); };
  for (let i = 0; i < 200 && !rookieOver(s); i++) {
    const t = k.world.now(s.world, s.player).todos[0]!;
    if (playsThem && t.kind === "game") s = beforeGame(k, s, t.id);
    note();
    answer();
    if (t.kind === "game") {
      const r = simGame(k, s, t.id);
      s = r.save;
      const st = (r.result as { story?: Record<string, number> }).story;
      nights.games++;
      if (st && st["dzMin"]! > 0) nights.dz++, (nights.dzPts += st["dzPts"]!);
      if (st && st["nkMin"]! > 0) nights.nk++, (nights.nkPts += st["nkPts"]!);
      if (st) nights.fed += (st["nkFed"] ?? 0) + (st["dzFed"] ?? 0);
    } else s = step(k, s);
    note();
    answer();
  }
  for (let i = 0; i < 6; i++) { note(); answer(); if (!rookieOver(s)) break; s = step(k, s); }
  note();
  const names = W(s).lg.players.filter((p) => p.id === "ch-dez" || p.id === "ch-nickel");
  return { came, nights, names: names.length, over: rookieOver(s) };
}

describe("a rookie season", () => {
  for (const [seed, pos] of [[41, "SG"], [7, "C"]] as [number, HoopsPos][])
    it(`plays start to end (${pos}, ${seed})`, () => {
      const played = season(seed, pos, true);
      const simmed = season(seed, pos, false);
      console.log(JSON.stringify({ pos, seed, played: { n: played.came.length, came: played.came, nights: played.nights }, simmed: { n: simmed.came.length, came: simmed.came } }));
      expect(played.over).toBe(true);
      expect(played.names).toBe(0);
      expect(played.nights.dz + played.nights.nk).toBeGreaterThan(0);
      expect(played.came).toContain("nba.chair.first-day");
      expect(played.came).toContain("nba.night.opening");
    }, 280_000);
});

describe("a night played by hand", () => {
  it("has the two on the floor and counts what happened with them", () => {
    const k = { ...testKit(), tale: [PACK, SHARED, CHAIR] };
    let s: CareerSave = { ...begin(k, { seed: 41, pos: "SG", up: 6 }), storyMode: "full" };
    s = run(k, s, (x) => W(x).pro?.ph === "season" && k.world.now(x.world, x.player).todos[0]?.kind === "game");
    const t = k.world.now(s.world, s.player).todos[0]!;
    const ask = askFor(k, s, t.id, "full");
    const ids = (ask.us.roster as { id: string }[]).map((p) => p.id);
    expect(ids).toContain(MATES.dz);
    expect(ids).toContain(MATES.nk);
    const g = new CareerGame(ask, {});
    while (g.carry()) g.simRest();
    const out = storyIn(ask, g.eng, meId(ask.player)).story!;
    expect(Object.keys(out).sort()).toEqual(["dzFed", "dzLast", "dzMin", "dzMissed", "dzPts", "lastMine", "nkFed", "nkLast", "nkMin", "nkMissed", "nkPts"]);
  }, 200_000);
});
