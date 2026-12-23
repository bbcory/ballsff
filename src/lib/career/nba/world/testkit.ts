/** Career · Basketball world — plays careers through the shared core for tests and checks. Not used by the app. */
import { readFileSync } from "node:fs";
import type { NbaPack } from "@/lib/rebuild/nba/pack";
import { HOOPS_ATTRS, type CareerSave, type HoopsPos, type Ratings, type Todo } from "../../contract";
import { act, finishGame, newCareer, simGame, type Kit } from "../../core";
import { place as train } from "../../math";
import { mockEngine } from "../../mock";
import { world } from "./index";
import { givePack } from "./league";

export const readPack = () => JSON.parse(readFileSync("public/rebuild-data/nba.v1.json", "utf8")) as NbaPack;

/** Where each position is above or below its own average. */
const SHAPE: Record<HoopsPos, Ratings> = {
  PG: { hnd: 10, swb: 8, pac: 8, vsn: 8, tp: 3, orb: -18, drb: -8, idf: -14, blk: -20, str: -6, pst: -15 },
  SG: { tp: 7, mid: 5, lay: 4, orb: -16, idf: -10, blk: -15, pst: -10 },
  SF: { lay: 4, dnk: 4, pdf: 4, orb: -8 },
  PF: { cls: 6, dnk: 5, orb: 5, drb: 8, idf: 6, hnd: -10, pac: -7, tp: -6 },
  C: { cls: 9, dnk: 8, orb: 12, drb: 13, idf: 12, blk: 12, hnd: -18, pac: -9, vsn: -8, tp: -16, mid: -9, ft: -8 },
};
const TALL: Record<HoopsPos, number> = { PG: 75, SG: 77, SF: 79, PF: 81, C: 83 };
export const shape = (pos: HoopsPos, base: number): Ratings => Object.fromEntries(HOOPS_ATTRS.map((k) => [k, Math.round(Math.max(25, Math.min(99, base + (SHAPE[pos][k] ?? 0))))]));

export interface Start { seed?: number; pos?: HoopsPos; origin?: string; now?: number; ceil?: number; town?: string }
export const testKit = (): Kit => {
  givePack(readPack());
  return { engine: mockEngine("nba"), world: world!, scenes: [] };
};
export function begin(k: Kit, o: Start = {}): CareerSave {
  const pos = o.pos ?? "SG";
  const body = { ht: TALL[pos], wt: 205, arm: TALL[pos] + 4, hand: "right" as const };
  const s = newCareer(k, "nba", 0, { first: "Test", last: "Player", num: "7", town: o.town ?? "Morristown, TN", origin: o.origin ?? "smalltown", build: { pos, body, ceil: shape(pos, o.ceil ?? 82) }, look: {} as CareerSave["player"]["look"], gear: {} }, 2026, o.seed ?? 11, 0);
  return { ...s, player: { ...s.player, now: shape(pos, o.now ?? 48) }, storyMode: "off" };
}

/** What a person would pick: play every game by sim, do the first thing on the list, spend points as they come. */
export function choose(k: Kit, s: CareerSave, t: Todo, how: { stay?: number; skip?: boolean } = {}): string | undefined {
  const yr = k.world.history(s.world).filter((l) => l.stage === "college").length;
  if (t.id === "decide") return yr >= (how.stay ?? 1) && t.options!.some((o) => o.id === "declare") ? "declare" : "stay";
  if (t.id === "stayin") return "in";
  if (t.id === "retire") return s.player.age >= 36 ? "done" : "play";
  return t.options?.[0]?.id;
}
export function step(k: Kit, s: CareerSave, how: { stay?: number; skip?: boolean } = {}): CareerSave {
  const now = k.world.now(s.world, s.player);
  const skip = how.skip ? now.todos.find((t) => t.id === "skip") : undefined;
  let out: CareerSave;
  if (skip) out = act(k, s, "skip", { option: skip.options![skip.options!.length - 1]!.id }).save;
  else {
    const t = now.todos[0];
    if (!t) throw new Error(`Nothing to do: ${now.stage}, ${now.when}`);
    const option = choose(k, s, t, how);
    out = t.kind === "game" ? simGame(k, s, t.id).save : act(k, s, t.id, { ...(option ? { option } : {}), ...(t.kind === "drill" || t.kind === "combine" ? { score: 65 } : {}) }).save;
  }
  let p = out.player;
  for (let i = 0; p.points >= 1 && i < 60; i++) p = train(p, [...HOOPS_ATTRS].sort((a, b) => (p.ceil[b] ?? 0) - (p.now[b] ?? 0) - (p.ceil[a] ?? 0) + (p.now[a] ?? 0))[i % 6]!);
  return { ...out, player: p };
}
/** Runs until `stop` says so. Throws if the career gets stuck. */
export function run(k: Kit, s: CareerSave, stop: (s: CareerSave) => boolean, how: { stay?: number; skip?: boolean } = {}, each?: (s: CareerSave) => void): CareerSave {
  let last = "";
  let same = 0;
  for (let i = 0; i < 6000; i++) {
    if (stop(s)) return s;
    s = step(k, s, how);
    each?.(s);
    const now = k.world.now(s.world, s.player);
    const at = JSON.stringify([now.stage, now.season, now.when, now.todos.map((t) => t.id + (t.note ?? ""))]);
    same = at === last ? same + 1 : 0;
    last = at;
    if (same > 4) throw new Error(`Stuck: ${at}`);
  }
  throw new Error("The career never got there");
}
export { finishGame };
export const stageOf = (k: Kit, s: CareerSave) => k.world.now(s.world, s.player).stage;
