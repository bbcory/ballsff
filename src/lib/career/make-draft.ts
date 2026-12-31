/**
 * Career — somebody half made, as kept on the phone, and the six screens he is made on (open-create.tsx). Also reads what was kept
 * while it was eleven screens (version 2), so nobody loses a player he had begun.
 */
import { halfOk } from "./build";
import type { Build, BuilderTable, CareerLook, CareerPos } from "./contract";
import { openBody } from "./open";
import type { StartWhere } from "./start-at";

export const STEPS = ["who", "strengths", "size", "ratings", "game", "him"] as const;
/** Off to the side of the six: styles from the first screen, looks and Compare from the last. */
export type At = (typeof STEPS)[number] | "style" | "look" | "compare";
export const TITLE: Record<At, string> = { who: "Who he is", strengths: "His strengths", size: "Size", ratings: "Ratings", game: "His game", him: "Your player", style: "Start from a style", look: "His looks", compare: "Compare" };
/** Each of the old screens, as the one of these that does its job. */
export const WAS: Record<string, At> = { start: "who", pos: "who", name: "who", skill: "strengths", body: "strengths", size: "size", ratings: "ratings", moves: "game", take: "game", compare: "him", done: "him", look: "him" };

export type Half = Partial<Record<"skill" | "body", Record<string, number>>>;
export interface Draft {
  v: 3;
  at: At;
  build: Build;
  look: CareerLook;
  gear: Record<string, Record<string, string>>;
  moves: Record<string, string>;
  two: string[];
  base: Build | null;
  who: { first: string; last: string; num: string; town: string };
  origin: string;
  where?: StartWhere;
  /** A pie he was still cutting, with some of the 100 free. The build beside it has the last whole one. */
  half?: Half;
}

/** What was kept, as it is read back; null if there is nobody in it. */
export function readMake(raw: string | null, tables: Partial<Record<CareerPos, BuilderTable>>): Draft | null {
  try {
    const d = JSON.parse(raw ?? "null") as (Omit<Draft, "v" | "at"> & { v: 2 | 3; at?: At; way?: string[] }) | null;
    const t = d && tables[d.build.pos];
    // (Version 2 kept the way through the old screens: the furthest of them is where he goes on.)
    const at = d?.v === 3 ? d.at : d?.v === 2 ? WAS[d.way?.at(-1) ?? ""] : undefined;
    if (!d || !t || !d.build.pie?.open || !at || !(at in TITLE) || !d.look || !d.who) return null;
    // (The rules may have moved since: whatever his size doesn't hold any more comes down.)
    const half: Half = {};
    for (const k of ["skill", "body"] as const) if (halfOk(t, k, d.half?.[k])) half[k] = d.half![k]!;
    const { way: _old, ...kept } = d;
    return { ...kept, v: 3, at, half, build: openBody(t, d.build, d.build.body) };
  } catch {
    return null;
  }
}
