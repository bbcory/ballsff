/**
 * Rebuild · Gameday (football) — what a real player looks like, from his line in looks-data.ts: skin, hair, beard, and the
 * few things he is known to wear. Looks only: ratings, results and online play never read this. Pure: no drawing in here.
 * A real man without a line (no photo) gets one steady, plain look: nothing is guessed. A made-up player (a franchise's later
 * rookies) borrows a line by his id, always the same one, so a team of them isn't a team of twins.
 */
import { inkFor } from "@/components/rebuild/athlete/arcade-ink";
import type { HeroLook } from "@/components/rebuild/athlete/hero-look";
import { arcadeSkin, HAIR_COLORS } from "../nba/play/appearance";
import { inkOf, inkSeed } from "../ink";
import type { Player } from "../types";
import { LOOKS } from "./looks-data";

export interface FootballLook {
  /** #rrggbb */
  skin: string;
  hero: HeroLook;
  /** A dark shield on his face mask. */
  visor: boolean;
  /** No gloves. */
  bare: boolean;
  /** Which arms have a long sleeve under the jersey. */
  sleeves: "none" | "left" | "right" | "both";
}

/** Letters to the hair and beard ids in hero-look.ts. */
export const HAIR_CODE: Record<string, string> = {
  b: "bald",
  z: "buzz",
  s: "short",
  h: "crew",
  m: "straight",
  q: "sidepart",
  i: "spiky",
  S: "swept",
  w: "messy",
  l: "long",
  n: "manbun",
  c: "curly",
  C: "bigcurl",
  f: "miniafro",
  a: "afro",
  A: "bigafro",
  H: "hightop",
  t: "sponge",
  T: "twists",
  k: "cornrows",
  r: "rowtails",
  v: "braids",
  d: "dreads",
  D: "longdreads",
  e: "locfade",
  p: "updreads",
};
export const FACE_CODE: Record<string, string> = {
  "0": "none",
  "1": "stubble",
  u: "mustache",
  g: "goatee",
  h: "circle",
  v: "vandyke",
  f: "beard",
  F: "full",
  X: "huge",
};
const COLOR: Record<string, string> = {
  N: HAIR_COLORS.brown,
  L: HAIR_COLORS.light,
  Y: HAIR_COLORS.blond,
  R: HAIR_COLORS.red,
  P: HAIR_COLORS.platinum,
  G: HAIR_COLORS.grey,
};
const TIPS: Record<string, string> = { y: "#b48a55", r: "#a83a1c", e: "#2f6b4a" };
const PLAIN = "#a87450";

let table: Map<string, string[]> | null = null;
function lineOf(id: string): string[] | undefined {
  if (!table)
    table = new Map(
      LOOKS.trim()
        .split("\n")
        .map((l) => l.split(" "))
        .map((f) => [`00-00${f[0]}`, f]),
    );
  return table.get(id);
}
/** His look was read off his photo. */
export const knownFootballLook = (id: string) => !!lineOf(id);
export const footballLooks = () => (lineOf(""), [...table!.keys()]);

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return (h ^ (h >>> 15)) >>> 0;
}
/** Ways men at a position are built (hero-look.ts FRAMES); his real height and weight do the rest. */
function frameOf(p: Pick<Player, "id" | "p" | "wt" | "ht">): string {
  const heavy = p.wt / (p.ht * p.ht);
  const pick = (l: string) => l.split(" ")[hash(p.id) % l.split(" ").length]!;
  if (p.p === "OT" || p.p === "IOL" || p.p === "IDL")
    return heavy > 0.0525 ? pick("thick barrel strong") : pick("thick strong");
  if (p.p === "EDGE" || p.p === "TE")
    return heavy > 0.046 ? pick("thick strong barrel") : pick("strong cut vshape");
  if (p.p === "LB" || p.p === "RB")
    return heavy > 0.0435 ? pick("strong legs thick") : pick("cut legs natural");
  if (p.p === "K" || p.p === "P") return heavy > 0.038 ? "natural" : "lean";
  return heavy > 0.0415
    ? "strong"
    : heavy > 0.0375
      ? pick("cut natural vshape")
      : pick("lean wiry");
}

type Man = Pick<Player, "id" | "p" | "wt" | "ht">;
/** The men on a kick (kick-unit.ts) are only a number and a spot on the field: nobody in particular, but not all the same man. */
function standIn(p: Partial<Man>, spot: string): Man {
  const at = /^OL/.test(spot) ? "IOL" : /^DL/.test(spot) ? "IDL" : /^(K|QB|CB)/.exec(spot)?.[0];
  const big = at === "IOL" || at === "IDL";
  return {
    id: p.id || `spot-${spot}`,
    p: p.p ?? ((at ?? "LB") as Player["p"]),
    ht: p.ht || (big ? 76 : 73),
    wt: p.wt || (big ? 305 : 210),
  };
}

/** Somebody made up who has a look of his own (the Lot's men: lib/park/football/lot-looks.ts); what it leaves out he has as everybody. */
export interface OwnLook {
  hero?: HeroLook | undefined;
  skin?: string | undefined;
}
/** `spot`: his place on the field, for somebody who is nothing more than that. */
export function footballLook(man: Partial<Man> & OwnLook, spot = ""): FootballLook {
  const p = standIn(man, spot);
  let line = lineOf(p.id);
  if (!line && !/^00-/.test(p.id)) {
    const all = [...table!.values()];
    line = all[hash(p.id) % all.length]!.slice(0, 3);
  }
  const t = line?.[1] ?? "s0";
  const flags = [...t.slice(2)];
  const note = line?.[3] ?? "";
  const color = COLOR[flags.find((c) => COLOR[c]) ?? ""] ?? HAIR_COLORS.black;
  const ink = inkOf(p.id);
  const tips = TIPS[flags.find((c) => TIPS[c]) ?? ""];
  return {
    skin: man.skin ?? arcadeSkin(line ? `#${line[2]}` : PLAIN),
    hero: {
      hair: { style: HAIR_CODE[t[0]!] ?? "short", color, ...(tips ? { tips } : {}) },
      // (A fair man's beard is darker than his hair.)
      beard: {
        style: FACE_CODE[t[1]!] ?? "none",
        color:
          color === HAIR_COLORS.blond || color === HAIR_COLORS.platinum ? HAIR_COLORS.light : color,
      },
      frame: frameOf(p),
      // (A photo this size doesn't say what color his eyes are.)
      eye: "#2a1509",
      // (Where and how much is his; what is drawn is made up.)
      ...(ink ? { ink: inkFor(ink, inkSeed(p.id)) } : {}),
      ...man.hero,
    },
    visor: note.includes("V"),
    // Quarterbacks and kickers go without gloves unless he is known for them.
    bare: note.includes("b") || (/^(QB|K|P)$/.test(p.p) && !note.includes("g")),
    sleeves: note.includes("B")
      ? "both"
      : note.includes("l")
        ? "left"
        : note.includes("r")
          ? "right"
          : "none",
  };
}
