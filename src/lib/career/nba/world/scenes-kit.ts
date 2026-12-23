/** Career · Basketball world — a short way to write a scene, so a file of them reads like a script. Format and rules: docs/career/STORY.md. */
import type { Stage } from "../../contract";
import type { Cond, Effect, Role, Scene, SceneKind, Voice, Place } from "../../story/types";

export type Say = [Voice, string];
export type Ans = [id: string, t: string, then: Say[], ...effects: Effect[]];
export interface More {
  title?: string;
  place?: Place;
  rank?: 1 | 2 | 3;
  again?: number;
  stage?: Stage[];
  do?: Effect[];
}
/** `id` is "<stage>.<name>"; the sport and the stage come from it. */
export function sc(id: string, kind: SceneKind, from: Role | "anon", cond: Cond[], beats: Say[], answers: Ans[] = [], more: More = {}): Scene {
  const { stage, ...rest } = more;
  return {
    id: `nba.${id}`, kind, stage: stage ?? [id.split(".")[0] as Stage], sport: "nba", from, if: cond,
    beats: beats.map(([who, t]) => ({ who, t })),
    ...(answers.length ? { choices: answers.map(([a, t, then, ...fx]) => ({ id: a, t, ...(then.length ? { then: then.map(([who, x]) => ({ who, t: x })) } : {}), ...(fx.length ? { do: fx } : {}) })) } : {}),
    ...rest,
  };
}
export const rel = (r: Role, by: number): Effect => ({ rel: r, by });
/** Selfish (+) or for the team (−); loud (+) or quiet (−); a brand (+) or a worker (−). */
export const me = (by: number): Effect => ({ persona: "me", by });
export const loud = (by: number): Effect => ({ persona: "loud", by });
export const brand = (by: number): Effect => ({ persona: "brand", by });
export const flag = (k: string, is: string | number | boolean = true): Effect => ({ flag: k, is });
export const fans = (n: number): Effect => ({ followers: n });
export const pts = (n: number): Effect => ({ points: n });
export const tired = (n: number): Effect => ({ wear: n });
export const xp = (badge: "leader" | "film" | "showman" | "iron" | "mentor" | "ice", n: number): Effect => ({ badge, xp: n });

export const now = (fact: string, is?: string | number): Cond => ({ fact, within: 1, ...(is === undefined ? {} : { is }) });
export const lately = (fact: string, within: number): Cond => ({ fact, within });
export const last = (k: string, gte?: number, lte?: number): Cond => ({ last: k, ...(gte === undefined ? {} : { gte }), ...(lte === undefined ? {} : { lte }) });
export const won: Cond = { last: "won", gte: 1 };
export const lost: Cond = { last: "won", lte: 0 };
export const season = (k: string, gte: number, lte?: number): Cond => ({ count: k, gte, season: true, ...(lte === undefined ? {} : { lte }) });
export const ever = (k: string, gte: number): Cond => ({ count: k, gte });
export const guard: Cond = { pos: ["PG", "SG"] };
export const wing: Cond = { pos: ["SG", "SF"] };
export const big: Cond = { pos: ["PF", "C"] };
export const set = (k: string, is?: string | number | boolean): Cond => ({ flag: k, ...(is === undefined ? {} : { is }) });
export const unset = (k: string): Cond => ({ noFlag: k });
export const likes = (r: Role, gte: number): Cond => ({ rel: r, gte });
export const sour = (r: Role, lte: number): Cond => ({ rel: r, lte });
