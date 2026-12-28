/**
 * Career · Basketball engine — the builder tables, one per position.
 *
 * The builder sets CEILINGS. Three rules make every number here:
 * 1. The body sets how high each attribute can go (`max`): height, weight against what is normal for that
 *    height, and wingspan against height each push some attributes up and others down. Nothing is free.
 * 2. Points buy ceilings from a floor. A point costs more the higher the rating, and more again in the last few
 *    points before this body's limit (`cost`).
 * 3. Some attributes are tied (`links`): buying one lifts the floor of another, for nothing.
 * On top of those, how he cuts his two pies (slices.ts, career/pie.ts) limits every attribute and sets how many points
 * he has: that part is shared by both sports and lives in career/math.ts.
 *
 * Everyone gets the same pool. Position only decides which bodies are allowed and what overall is made of.
 * All pure and quick: the builder screen calls these on every slider move.
 */
import { HOOPS_ATTRS, HOOPS_ATTR_NAME, HOOPS_GROUPS, type Body, type Build, type BuilderTable, type HoopsAttr, type HoopsPos, type Pie, type Ratings } from "../../contract";
import { POS_NAME } from "@/lib/rebuild/nba/types";
import { ATTR_NOTE, FEEL, feelAt, overall22, to14 } from "./attrs";
import { LIKE } from "./like-data";
import { fill } from "../../math";
import { shapedStart } from "../../open";
import { openName } from "../../open-names";
import { BODY_SETS, skillSets } from "../../pie";
import { arcadeOn } from "@/lib/rebuild/arcade";
import { BODY as BODY_SLICES, effectsOf, FILLS, LASTS, LASTS_TAP, nameOf, SETS, SKILL } from "./slices";

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

// ---------------------------------------------------------------- the body

/** Height in inches each position may be. */
export const HEIGHT: Record<HoopsPos, [number, number]> = { PG: [69, 77], SG: [72, 79], SF: [75, 82], PF: [78, 84], C: [80, 88] };
/** What a player this tall normally weighs. */
export const normalWeight = (ht: number) => Math.round(195 + (ht - 75) * 6.5);
export const weightRange = (ht: number): [number, number] => [normalWeight(ht) - 25, normalWeight(ht) + 40];
/** Wingspan: from an inch shorter than he is tall to eight inches longer. */
export const armRange = (ht: number): [number, number] => [ht - 1, ht + 8];

/**
 * What the body does to each attribute's limit: [limit for a 6'6" player of normal weight with a wingspan four
 * inches past his height, change per inch taller, change per 10 lb heavier than normal, change per inch of
 * extra wingspan].
 */
const BODY: Record<HoopsAttr, [number, number, number, number]> = {
  cls: [94, 0.6, 0.5, 0.3],
  lay: [96, -0.8, -0.5, 0.3],
  dnk: [93, 0.7, -0.5, 0.8],
  pst: [84, 1.9, 1.5, 0.3],
  mid: [96, -0.5, 0, -0.7],
  tp: [96, -0.8, 0, -0.9],
  ft: [97, -0.4, 0, -0.5],
  hnd: [93, -1.8, -0.6, -0.4],
  swb: [91, -1.9, -1.2, -0.2],
  pac: [95, -0.7, 0, 0],
  vsn: [96, -0.5, 0, 0],
  idf: [84, 2.1, 1.2, 0.9],
  pdf: [95, -1.2, -0.8, 0.8],
  stl: [92, -1.1, -0.4, 1.2],
  blk: [80, 2.3, 0, 1.6],
  orb: [83, 1.9, 0.8, 1.0],
  drb: [86, 1.9, 0.8, 0.8],
  spd: [91, -1.5, -1.6, 0],
  acc: [91, -1.6, -1.5, 0],
  vrt: [92, -0.7, -1.4, 0],
  str: [80, 1.7, 3.2, 0],
  sta: [96, -0.3, -1.0, 0],
};

export function maxOf(k: string, body: Body): number {
  const b = BODY[k as HoopsAttr];
  if (!b) return k === FEEL ? 99 : 25;
  const v = b[0] + b[1] * (body.ht - 78) + (b[2] * (body.wt - normalWeight(body.ht))) / 10 + b[3] * (body.arm - body.ht - 4);
  return clamp(Math.round(v), 45, 99);
}

/**
 * Floors by position. Wings and bigs are asked to do more different things for the same overall, so they start a
 * little higher everywhere; tuned so the best build at each position reaches about the same overall
 * (scripts/career-nba/builder-check.ts).
 */
export const FLOOR_LIFT: Record<HoopsPos, number> = { PG: 0, SG: 4, SF: 8, PF: 11, C: 5 };

/** Where an attribute starts: 44 under what this body can reach (less the position's lift), never under 25. */
export function floorOf(k: string, body: Body, pos: HoopsPos = "PG"): number {
  if (k === FEEL) return 25;
  return clamp(maxOf(k, body) - 44 + FLOOR_LIFT[pos], 25, 66);
}

/** Legs and lungs are the body's: cheaper to buy, but the body's limit on them is hard. */
const CHEAP = new Set<string>(["spd", "acc", "vrt", "str", "sta", "ft"]);
/** Points for one point of ceiling, to reach rating `r`. */
const TIER = (r: number, cheap: boolean) => (cheap ? (r <= 80 ? 1 : r <= 92 ? 2 : r <= 96 ? 3 : 5) : r <= 70 ? 1 : r <= 80 ? 2 : r <= 87 ? 3 : r <= 92 ? 4 : r <= 96 ? 6 : 9);
/** The last points before the body's own limit cost more: +1 inside six of it, +2 inside three. */
const NEAR = (r: number, max: number) => (max - r < 3 ? 2 : max - r < 6 ? 1 : 0);

export function costOf(k: string, from: number, to: number, body: Body): number {
  const max = maxOf(k, body);
  const hi = Math.min(to, max);
  const cheap = CHEAP.has(k);
  let c = 0;
  for (let r = Math.max(from, 25) + 1; r <= hi; r++) c += TIER(r, cheap) + NEAR(r, max);
  return c;
}

/** Tied attributes: every point of `a` bought above its floor lifts `b`'s floor by `ratio` (the biggest lift wins). */
export const LINKS: { a: HoopsAttr; b: HoopsAttr; ratio: number }[] = [
  { a: "tp", b: "mid", ratio: 0.5 },
  { a: "tp", b: "ft", ratio: 0.5 },
  { a: "mid", b: "ft", ratio: 0.4 },
  { a: "lay", b: "cls", ratio: 0.4 },
  { a: "pst", b: "cls", ratio: 0.4 },
  { a: "pst", b: "str", ratio: 0.3 },
  { a: "dnk", b: "vrt", ratio: 0.5 },
  { a: "blk", b: "vrt", ratio: 0.3 },
  { a: "hnd", b: "swb", ratio: 0.5 },
  { a: "swb", b: "spd", ratio: 0.5 },
  { a: "spd", b: "acc", ratio: 0.5 },
  { a: "acc", b: "spd", ratio: 0.4 },
  { a: "pac", b: "vsn", ratio: 0.4 },
  { a: "idf", b: "str", ratio: 0.3 },
  { a: "orb", b: "drb", ratio: 0.4 },
];

/** Every attribute's floor for this build, tied attributes included. */
export function floorsOf(b: Build): Ratings {
  const out: Ratings = {};
  const pos = b.pos as HoopsPos;
  for (const k of HOOPS_ATTRS) out[k] = floorOf(k, b.body, pos);
  for (const l of LINKS) {
    const base = floorOf(l.a, b.body, pos);
    // Rounded the way the shared builder math rounds it (src/lib/career/math.ts floorOf), so both agree to the point.
    const lift = Math.max(0, (b.ceil[l.a] ?? base) - base) * l.ratio;
    out[l.b] = Math.min(maxOf(l.b, b.body), Math.max(out[l.b]!, Math.round(floorOf(l.b, b.body, pos) + lift)));
  }
  return out;
}

/** The ceilings a build really has: nothing under its floor, nothing over the body's limit. */
export function tidy(b: Build): Build {
  const ceil: Ratings = {};
  // Ties can chain (handle lifts speed with ball, which lifts speed): settle in a few passes.
  let cur: Build = { ...b, ceil: { ...b.ceil } };
  for (let pass = 0; pass < 4; pass++) {
    const fl = floorsOf(cur);
    for (const k of HOOPS_ATTRS) ceil[k] = clamp(Math.round(cur.ceil[k] ?? 0), fl[k]!, maxOf(k, b.body));
    cur = { ...b, ceil: { ...ceil } };
  }
  return cur;
}

/** Points a build has used. */
export function spentOf(b: Build): number {
  const t = tidy(b);
  const fl = floorsOf(t);
  let c = 0;
  for (const k of HOOPS_ATTRS) c += costOf(k, fl[k]!, t.ceil[k]!, b.body);
  return c;
}

/** Points a build without a pie gets (players made before pies). With one, career/math.ts `poolOf` decides. */
export const POOL = 700;

// ---------------------------------------------------------------- archetypes

type Facet = "shoot" | "slash" | "post" | "make" | "lock" | "rim" | "glass" | "ath";
const FACETS: Record<Facet, HoopsAttr[]> = {
  shoot: ["tp", "mid"],
  slash: ["lay", "dnk"],
  post: ["pst", "cls", "str"],
  make: ["hnd", "pac", "vsn"],
  lock: ["pdf", "stl"],
  rim: ["idf", "blk"],
  glass: ["orb", "drb"],
  ath: ["spd", "acc", "vrt"],
};
const FACET_KEYS = Object.keys(FACETS) as Facet[];
const NOUN: Record<Facet, string> = { shoot: "Sharpshooter", slash: "Slasher", post: "Post Scorer", make: "Playmaker", lock: "Lockdown Defender", rim: "Rim Protector", glass: "Glass Cleaner", ath: "High Flyer" };
const ADJ: Record<Facet, string> = { shoot: "Sharpshooting", slash: "Slashing", post: "Inside-Out", make: "Playmaking", lock: "Two-Way", rim: "Shot-Blocking", glass: "Rebounding", ath: "Athletic" };
const WORDS: Record<Facet, string> = { shoot: "shooting", slash: "finishing on the drive", post: "post play", make: "handling and passing", lock: "perimeter defense", rim: "rim protection", glass: "rebounding", ath: "speed and leaping" };
const SIZE: Record<HoopsPos, "Guard" | "Wing" | "Big"> = { PG: "Guard", SG: "Guard", SF: "Wing", PF: "Big", C: "Big" };
/** Mixes with a name of their own (either order). */
const PAIRS: Partial<Record<string, string | ((size: string) => string)>> = {
  "shoot+slash": "Three-Level Scorer",
  "make+shoot": (s) => (s === "Big" ? "Playmaking Stretch Big" : "Shot Creator"),
  "glass+rim": "Paint Anchor",
  "lock+rim": "Defensive Anchor",
  "glass+post": "Paint Beast",
  "ath+slash": "High-Flying Slasher",
  "lock+shoot": (s) => `3-and-D ${s}`,
  "rim+shoot": (s) => (s === "Big" ? "Stretch Rim Protector" : "Two-Way Sharpshooter"),
  "glass+shoot": (s) => (s === "Big" ? "Stretch Big" : "Rebounding Sharpshooter"),
  "post+shoot": (s) => (s === "Big" ? "Inside-Out Big" : "Inside-Out Scorer"),
  "make+post": (s) => (s === "Big" ? "Playmaking Big" : "Point Forward"),
  "lock+make": "Two-Way Playmaker",
  "ath+lock": "Athletic Stopper",
  "post+rim": "Two-Way Big",
  "ath+rim": (s) => (s === "Big" ? "Rim Runner" : "Athletic Shot Blocker"),
  "ath+glass": (s) => (s === "Big" ? "Rim Runner" : "Rebounding High Flyer"),
  "rim+slash": (s) => (s === "Big" ? "Rim Runner" : "Two-Way Slasher"),
  "glass+slash": (s) => (s === "Big" ? "Rim Runner" : "Rebounding Slasher"),
};

/** How much of what the body allows was bought, by facet (0…1). */
export function facetsOf(b: Build): Record<Facet, number> {
  const out = {} as Record<Facet, number>;
  for (const f of FACET_KEYS) {
    let got = 0;
    let room = 0;
    for (const k of FACETS[f]) {
      const lo = floorOf(k, b.body, b.pos as HoopsPos);
      const hi = maxOf(k, b.body);
      got += clamp((b.ceil[k] ?? lo) - lo, 0, hi - lo);
      room += hi - lo;
    }
    out[f] = room > 0 ? got / room : 0;
  }
  return out;
}

export function archetypeOf(b: Build): { name: string; note: string } {
  if (b.pie) return nameOf(b);
  // A player made before pies: named from where his points went.
  const f = facetsOf(b);
  const order = [...FACET_KEYS].sort((x, y) => f[y] - f[x]);
  const [a, c] = [order[0]!, order[1]!];
  const size = SIZE[b.pos as HoopsPos] ?? "Wing";
  if (f[a] < 0.2) return { name: "Blank Slate", note: "No points placed yet." };
  if (f[a] - f[order[4]!] < 0.14) return { name: `All-Around ${size}`, note: "Points spread evenly. No weakness, no calling card." };
  if (f[a] - f[c] >= 0.2) {
    const name = a === "make" ? (b.pos === "PG" ? "Floor General" : b.pos === "C" ? "Point Center" : b.pos === "SG" ? "Playmaker" : "Point Forward") : a === "post" && size === "Guard" ? "Bully Guard" : a === "ath" && size === "Big" ? "Rim Runner" : NOUN[a];
    return { name, note: `Built around ${WORDS[a]}.` };
  }
  const pair = PAIRS[[a, c].sort().join("+")];
  const name = typeof pair === "function" ? pair(size) : (pair ?? `${ADJ[c]} ${NOUN[a]}`);
  return { name, note: `Most points in ${WORDS[a]}, then ${WORDS[c]}.` };
}

// ---------------------------------------------------------------- plays like

const NEAR_POS: Record<HoopsPos, string[]> = { PG: ["PG", "SG"], SG: ["PG", "SG", "SF"], SF: ["SG", "SF", "PF"], PF: ["SF", "PF", "C"], C: ["PF", "C"] };
const K14 = ["ins", "mid", "tp", "ft", "hnd", "pas", "orb", "drb", "idf", "pdf", "stl", "blk", "ath"] as const;

/** The three real players whose shape of game is nearest (what they are good and bad at, and their size), names only. */
export function likeOf(b: Build): string[] {
  const a = to14(b.ceil) as unknown as Record<string, number>;
  const mean = K14.reduce((s, k) => s + a[k]!, 0) / K14.length;
  const scored: [number, string][] = [];
  for (const row of LIKE) {
    if (!NEAR_POS[b.pos as HoopsPos]?.includes(row[1])) continue;
    const vals = row.slice(3) as number[];
    const m = vals.slice(0, 13).reduce((s, v) => s + v, 0) / 13;
    let d = 0;
    K14.forEach((k, i) => {
      const x = a[k]! - mean - (vals[i]! - m);
      d += x * x;
    });
    const dh = b.body.ht - row[2];
    scored.push([d + dh * dh * 30 + (row[1] === b.pos ? 0 : 150), row[0]]);
  }
  return scored.sort((x, y) => x[0] - y[0]).slice(0, 3).map((s) => s[1]);
}

// ---------------------------------------------------------------- a new player's ratings

const PHYS: HoopsAttr[] = ["spd", "acc", "vrt", "sta"];
/**
 * Ratings for this build at this age. A high school senior is about a fifth of the way from raw to his ceiling
 * in skills and six tenths in his legs; by 26 he is his ceilings.
 */
export function startOf(b: Build, age: number): Ratings {
  // (An open build has no floors and no ties: what he didn't buy, he doesn't have.)
  const t = b.open ? b : tidy(b);
  const skill = clamp(0.1 + (age - 17) * 0.1, 0.05, 1);
  const body = clamp(0.55 + (age - 17) * 0.065, 0.45, 1);
  const out: Ratings = {};
  for (const k of HOOPS_ATTRS) {
    const lo = b.open ? 46 : Math.max(25, floorOf(k, t.body, t.pos as HoopsPos) - 8);
    const f = PHYS.includes(k) ? body : k === "str" ? clamp(skill + 0.1, 0, 1) : skill;
    out[k] = Math.min(t.ceil[k]!, Math.round(lo + (t.ceil[k]! - lo) * f));
  }
  out[FEEL] = feelAt(age);
  return out;
}

// ---------------------------------------------------------------- starter builds

/** Percent by slice, in the slices' own order: finishing, shooting, playmaking, defense, rebounding / speed, vertical, strength, stamina. */
type Cut5 = [number, number, number, number, number];
type Cut4 = [number, number, number, number];
/** [note, height, pounds over normal for it, wingspan past height, skill pie, body pie] */
type Recipe = [string, number, number, number, Cut5, Cut4];
const RECIPES: Record<HoopsPos, Recipe[]> = {
  PG: [
    ["Runs the offense and sees everything. Won't scare anyone on defense.", 74, -5, 3, [15, 20, 45, 15, 5], [40, 15, 15, 30]],
    ["Pulls up from anywhere, with a handle that gets him there.", 75, -8, 0, [10, 45, 30, 10, 5], [40, 20, 10, 30]],
    ["Lives in the paint. First step, body control, finishes above people.", 76, 0, 5, [40, 10, 35, 10, 5], [40, 35, 10, 15]],
    ["Takes the other team's best guard out of the game and hits the open three.", 76, 0, 7, [10, 35, 10, 40, 5], [40, 15, 20, 25]],
    ["Fills up every column in the box score.", 77, 5, 5, [15, 10, 40, 10, 25], [35, 20, 20, 25]],
    ["A bit of everything. Coaches trust him anywhere.", 75, 0, 3, [20, 20, 25, 20, 15], [35, 25, 20, 20]],
  ],
  SG: [
    ["Off screens, in the corners, in transition: a shot nobody can leave.", 77, -8, 1, [15, 50, 15, 15, 5], [30, 15, 15, 40]],
    ["Attacks the rim and finishes above it.", 77, 5, 5, [50, 10, 20, 15, 5], [35, 40, 15, 10]],
    ["Guards the best scorer every night and makes the open three.", 78, 2, 7, [10, 35, 10, 40, 5], [40, 15, 20, 25]],
    ["Gets a bucket from anywhere, with a hand in his face.", 78, 0, 3, [35, 40, 15, 5, 5], [35, 30, 15, 20]],
    ["A second point guard who can score.", 77, 0, 3, [15, 35, 40, 5, 5], [40, 15, 15, 30]],
    ["Does every job on the floor well enough to start.", 77, 0, 4, [20, 25, 20, 20, 15], [30, 25, 20, 25]],
  ],
  SF: [
    ["Defends three positions and spaces the floor.", 79, 0, 7, [10, 40, 5, 35, 10], [35, 20, 20, 25]],
    ["Downhill, above the rim, and a problem on defense too.", 79, 8, 6, [40, 10, 10, 30, 10], [30, 40, 20, 10]],
    ["A tall shooter who gets his shot off over anyone.", 81, -8, 2, [15, 50, 15, 10, 10], [25, 20, 20, 35]],
    ["The offense runs through him from the wing.", 80, 5, 4, [20, 10, 45, 15, 10], [35, 20, 25, 20]],
    ["Scores at the rim, from the elbow and from the arc.", 80, 5, 4, [40, 35, 10, 10, 5], [30, 30, 25, 15]],
    ["No holes in his game, and no superpower.", 79, 0, 4, [20, 20, 20, 20, 20], [25, 25, 25, 25]],
  ],
  PF: [
    ["Pulls the other team's big man out to the arc and still rebounds.", 82, -5, 3, [15, 40, 5, 10, 30], [20, 25, 30, 25]],
    ["Screens, rolls, dunks and blocks. Runs the floor like a guard.", 81, 0, 7, [40, 5, 5, 35, 15], [30, 45, 15, 10]],
    ["Switches onto anyone and ends the trip with the rebound.", 81, 5, 7, [15, 10, 5, 40, 30], [30, 25, 25, 20]],
    ["Back to the basket, then the face-up jumper.", 82, 15, 5, [45, 30, 5, 5, 15], [15, 20, 45, 20]],
    ["Grabs it and goes. A big man with a guard's handle.", 81, 0, 5, [15, 5, 40, 10, 30], [40, 25, 20, 15]],
    ["Fits next to any center.", 81, 0, 5, [25, 20, 15, 20, 20], [25, 25, 25, 25]],
  ],
  C: [
    ["Nothing easy at the rim while he is on the floor.", 85, 5, 8, [15, 5, 5, 45, 30], [15, 35, 35, 15]],
    ["Catches lobs, finishes rolls, beats his man down the floor.", 84, -5, 7, [45, 5, 5, 30, 15], [30, 45, 15, 10]],
    ["Every missed shot is his, and he puts it back in.", 84, 20, 7, [30, 5, 5, 15, 45], [10, 30, 45, 15]],
    ["Footwork, hooks and counters, and strong enough to get to them.", 84, 25, 5, [45, 10, 5, 10, 30], [10, 15, 55, 20]],
    ["Shoots it like a guard and still protects the paint.", 84, -5, 4, [10, 40, 5, 35, 10], [20, 30, 30, 20]],
    ["The offense runs through him at the elbow.", 83, 15, 4, [30, 5, 35, 10, 20], [20, 15, 45, 20]],
  ],
};

/** How much further his position's own work is pushed when points are spent for him (career/math.ts `fill`). */
export const LEAN: Record<HoopsPos, Partial<Record<HoopsAttr, number>>> = {
  PG: { hnd: 1.08, pac: 1.05, pst: 0.4, blk: 0.6, cls: 0.8 },
  SG: { tp: 1.05, pst: 0.4, blk: 0.7, cls: 0.8 },
  SF: { pst: 0.5, tp: 1.03 },
  PF: { swb: 0.8, stl: 0.9 },
  C: { swb: 0.7, stl: 0.8, idf: 1.05, pdf: 0.8, tp: 0.9 },
};

let startersCache: Partial<Record<HoopsPos, BuilderTable["starters"]>> = {};
function startersOf(pos: HoopsPos): BuilderTable["starters"] {
  return (startersCache[pos] ??= RECIPES[pos].map(([note, ht, wt, arm, skill, body]) => {
    const pie: Pie = { skill: Object.fromEntries(SKILL.map((s, i) => [s.k, skill[i]!])), body: Object.fromEntries(BODY_SLICES.map((s, i) => [s.k, body[i]!])) };
    const build = TABLES[pos].fill({ pos, body: { ht, wt: normalWeight(ht) + wt, arm: ht + arm, hand: "right" }, ceil: {}, pie });
    return { name: archetypeOf(build).name, note, build };
  }));
}

/** Badge id → the slice whose points pay for it. Filled by badges.ts, which knows them. */
export const BADGE_SLICE: Record<string, string> = {};

// ---------------------------------------------------------------- unlock markers

/** Filled by badges.ts and anims.ts as they load: what opens at which rating of which attribute. */
export type Unlock = { at: number; kind: "animation" | "badge" | "ability"; label: string };
const UNLOCKS: Record<string, Unlock[]> = {};
export function addUnlocks(k: string, list: Unlock[]) {
  const cur = (UNLOCKS[k] ??= []);
  for (const u of list) if (!cur.some((c) => c.at === u.at && c.label === u.label)) cur.push(u);
  cur.sort((a, b) => a.at - b.at);
}

// ---------------------------------------------------------------- the table

/** The open builder's points at each position (career/open.ts). Found by scripts/career-review/open-tune.ts. */
/*
 * Dec 28, 2026 (Cory: a finished build is "very good but not a do-it-all"): four fifths of what it was. With the old points a finished player had
 * about ten of his 22 ratings at 88 or more; now about six or seven, and seven or eight left at 62 or under. His overall no longer depends on it:
 * every finished build is a 95 (open.ts `overallFor`).
 */
const OPEN_POOL: Record<HoopsPos, number> = { PG: 2240, SG: 2360, SF: 2340, PF: 2400, C: 2280 };

function table(pos: HoopsPos): BuilderTable {
  return {
    pos,
    name: POS_NAME[pos],
    groups: HOOPS_GROUPS,
    attrName: HOOPS_ATTR_NAME,
    attrNote: ATTR_NOTE,
    height: HEIGHT[pos],
    weight: weightRange,
    arm: armRange,
    floor: (k, body) => floorOf(k, body, pos),
    max: maxOf,
    cost: costOf,
    links: LINKS,
    pool: POOL,
    open: { pool: OPEN_POOL[pos], lead: 1.3, rest: 0.85, side: 1.4, offside: 0.8, every: 0.2, body: 0.035, price: [1, 0.45], legs: 1, scale: [1.12, -1.6], ...(pos === "PG" ? { only: { vrt: { k: "dnk", at: 75 } } } : {}) },
    pies: { skill: SKILL, body: BODY_SLICES, sets: { skill: skillSets(SKILL.map((s) => s.k), SETS[pos].rest, SETS[pos].skip), body: BODY_SETS }, badges: BADGE_SLICE, soft: { least: 0, most: 0.2, aim: 91 } },
    fill(b) {
      return fill(this, b, LEAN[pos]);
    },
    overall: (r) => overall22(r, pos),
    archetype(b) {
      return b.pie?.open ? openName(this, b) : archetypeOf(b);
    },
    effects: effectsOf,
    fills: (slice) => FILLS[slice] ?? [],
    lasts: () => (arcadeOn() ? LASTS_TAP : LASTS),
    unlocks: (k) => UNLOCKS[k] ?? [],
    like: likeOf,
    get starters() {
      return startersOf(pos);
    },
    start(b, age) {
      const flat = startOf(b, age);
      if (!b.pie?.open) return flat;
      const out = shapedStart(this, b, flat);
      // Somebody built to dunk can dunk in his first game: the plainest one asks for 60 and 60.
      if ((b.ceil["dnk"] ?? 0) >= 84 && (b.ceil["vrt"] ?? 0) >= 66) for (const k of ["dnk", "vrt"]) out[k] = Math.max(out[k]!, 60);
      return out;
    },
  };
}

export const TABLES: Record<HoopsPos, BuilderTable> = { PG: table("PG"), SG: table("SG"), SF: table("SF"), PF: table("PF"), C: table("C") };
