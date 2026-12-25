/**
 * Which real players have tattoos anybody watching can see, where, and how much (ink-data.ts). Never what they are: the arcade look
 * draws a mix of its own (inkFor in arcade-ink.ts). Nobody without a line gets any. Looks only: no rating or result reads this.
 */
import { NBA_INK, NFL_INK } from "./ink-data";

export type InkMuch = "dark" | "full" | "upper" | "lower" | "few";
export type InkWhere = Partial<
  Record<"armL" | "armR" | "neck" | "chest" | "legL" | "legR", InkMuch>
>;
const ARM: Record<string, InkMuch> = { d: "dark", s: "full", u: "upper", l: "lower", m: "few" };

let table: Map<string, InkWhere> | null = null;
/** "ss", "0u", "smnL"…: his left arm, his right arm, then n neck, c top of the chest, L/R a few on that leg. */
export function readInk(code: string): InkWhere {
  const w: InkWhere = {};
  const [l, r, ...more] = code;
  if (ARM[l!]) w.armL = ARM[l!]!;
  if (ARM[r!]) w.armR = ARM[r!]!;
  if (more.includes("n")) w.neck = "few";
  if (more.includes("c")) w.chest = "few";
  if (more.includes("L")) w.legL = "few";
  if (more.includes("R")) w.legR = "few";
  return w;
}
function all() {
  if (!table) {
    table = new Map();
    for (const [text, before] of [
      [NBA_INK, ""],
      [NFL_INK, "00-00"],
    ] as const)
      for (const l of text.trim().split("\n").filter(Boolean)) {
        const [id, code] = l.split(" ");
        table.set(before + id, readInk(code!));
      }
  }
  return table;
}
export const inkOf = (id: string): InkWhere | null => all().get(id) ?? null;
export const inkIds = () => [...all().keys()];
/** A steady number from his id, so his mix is the same in every game. */
export function inkSeed(id: string): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  return (h ^ (h >>> 15)) >>> 0;
}
