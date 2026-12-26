/**
 * Football Park for two: a person's own football player, said to the other phone and checked there.
 *
 * His phone says who he is in the Lot (football/you.ts: the stand-in's ratings, a little better where his career trained
 * him, never more than LOT_YOU.most away). The other phone believes none of it unseen: a number, a height and weight a
 * person can have, every rating within what you.ts itself can make, and a look made only of short plain words, colors
 * and small numbers. Anything else and he plays as the stand-in. The same check runs on his own phone, so both phones
 * build the very same man (the two games must be the same game, net/foot-kit.ts).
 */
import type { CareerLook } from "@/lib/career/contract";
import { stand } from "@/lib/park/football/lot/game";
import { LOT_YOU, type LotYou } from "@/lib/park/football/you";
import type { Attrs } from "@/lib/rebuild/types";

export const FOOT_MAN = { text: 3000, ht: [62, 84], wt: [150, 380], keys: 40 } as const;
export interface FootCard {
  j: string;
  ht: number;
  wt: number;
  a: Record<string, number>;
  look?: unknown;
}

const obj = (v: unknown): Record<string, unknown> | null =>
  v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
const whole = (v: unknown, lo: number, hi: number): v is number =>
  typeof v === "number" && Number.isInteger(v) && v >= lo && v <= hi;
const WORD = /^[A-Za-z0-9_-]{1,24}$/;
const HEX = /^#[0-9a-f]{6}$/i;
const word = (v: unknown) =>
  typeof v === "string" && (WORD.test(v) || HEX.test(v)) ? v : undefined;

/** His man, ready to be said. (His name travels with the room; his career stays at home.) */
export function footOut(p: LotYou): FootCard {
  return {
    j: p.j,
    ht: Math.round(p.ht),
    wt: Math.round(p.wt),
    a: p.a as unknown as Record<string, number>,
    ...(p.look ? { look: p.look } : {}),
  };
}

/** Short plain words, colors and small numbers, two levels deep at most; everything else is left out. */
function cleanLook(v: unknown): CareerLook | undefined {
  const l = obj(v);
  if (!l) return undefined;
  const leaf = (x: unknown): string | number | undefined =>
    typeof x === "number" && Number.isFinite(x) ? Math.max(-2, Math.min(3, x)) : word(x);
  const out: Record<string, unknown> = {};
  for (const [k, x] of Object.entries(l).slice(0, FOOT_MAN.keys)) {
    if (!WORD.test(k)) continue;
    const inner = obj(x);
    if (!inner) {
      const y = leaf(x);
      if (y !== undefined) out[k] = y;
      continue;
    }
    const part: Record<string, string | number> = {};
    for (const [k2, x2] of Object.entries(inner).slice(0, FOOT_MAN.keys)) {
      const y = leaf(x2);
      if (WORD.test(k2) && y !== undefined) part[k2] = y;
    }
    out[k] = part;
  }
  // What every drawing reads without asking: these have to be there and of the right kind.
  const has = (k: string, kind: "string" | "object") => typeof out[k] === kind;
  const styled = (k: string) => {
    const h = obj(out[k]);
    return !!h && typeof h["style"] === "string" && typeof h["color"] === "string";
  };
  if (!has("skin", "string") || !HEX.test(out["skin"] as string) || !has("head", "string"))
    return undefined;
  if (!has("face", "object") || !styled("hair") || !styled("beard")) return undefined;
  if (!has("shape", "object") || !has("tattoos", "object")) return undefined;
  return out as unknown as CareerLook;
}

/**
 * What a phone said his football man is, checked: a Lot player with this `id` and `name`, or null (he then plays as the
 * stand-in). Never throws, whatever it is given.
 */
export function footIn(v: unknown, id: string, name: string): LotYou | null {
  try {
    const m = obj(v);
    if (!m || JSON.stringify(m).length > FOOT_MAN.text) return null;
    const j = m["j"];
    if (typeof j !== "string" || !/^\d{1,2}$/.test(j)) return null;
    if (!whole(m["ht"], FOOT_MAN.ht[0], FOOT_MAN.ht[1])) return null;
    if (!whole(m["wt"], FOOT_MAN.wt[0], FOOT_MAN.wt[1])) return null;
    const said = obj(m["a"]);
    if (!said) return null;
    const base = stand();
    const std = base.a as unknown as Record<string, number>;
    const a: Record<string, number> = {};
    // Exactly the stand-in's ratings, each no further from his than a career can put it.
    for (const [k, was] of Object.entries(std)) {
      const n = said[k];
      if (!whole(n, 40, 99) || Math.abs(n - was) > LOT_YOU.most) return null;
      a[k] = n;
    }
    if (Object.keys(said).length !== Object.keys(std).length) return null;
    const look = m["look"] === undefined ? undefined : cleanLook(m["look"]);
    if (m["look"] !== undefined && !look) return null;
    return {
      ...base,
      id,
      n: name,
      j,
      ht: m["ht"],
      wt: m["wt"],
      a: a as unknown as Attrs,
      ...(look ? { look } : {}),
    };
  } catch {
    return null;
  }
}
