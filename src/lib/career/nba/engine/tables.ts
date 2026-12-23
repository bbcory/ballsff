/**
 * Career · Basketball engine — the builder tables, one per position.
 *
 * The builder sets CEILINGS. Three rules make every number here:
 * 1. The body sets how high each attribute can go (`max`): height, weight against what is normal for that
 *    height, and wingspan against height each push some attributes up and others down. Nothing is free.
 * 2. Points buy ceilings from a floor. A point costs more the higher the rating, and more again in the last few
 *    points before this body's limit (`cost`).
 * 3. Some attributes are tied (`links`): buying one lifts the floor of another, for nothing.
 *
 * Everyone gets the same pool. Position only decides which bodies are allowed and what overall is made of.
 * All pure and quick: the builder screen calls these on every slider move.
 */
import { HOOPS_ATTRS, HOOPS_ATTR_NAME, HOOPS_GROUPS, type Body, type Build, type BuilderTable, type HoopsAttr, type HoopsPos, type Ratings } from "../../contract";
import { POS_NAME } from "@/lib/rebuild/nba/types";
import { ATTR_NOTE, FEEL, FEEL_AT_PEAK, overall22, overallF, to14 } from "./attrs";
import { LIKE } from "./like-data";
import { STARTERS } from "./starters-data";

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
export const FLOOR_LIFT: Record<HoopsPos, number> = { PG: 0, SG: 4, SF: 8, PF: 8, C: 4 };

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
    const lift = Math.floor(Math.max(0, (b.ceil[l.a] ?? base) - base) * l.ratio);
    out[l.b] = Math.min(maxOf(l.b, b.body), Math.max(out[l.b]!, floorOf(l.b, b.body, pos) + lift));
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

/** Points everyone gets. Set so the best a body can do tops out near a 95 overall at its ceilings (scripts/career-nba/builder-check.ts). */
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
/** Feel by age for a player who has only played (nothing studied): 17 → 42, about 5 a year to 22, then slower. */
export const feelAt = (age: number) => Math.round(clamp(age <= 22 ? 42 + (age - 17) * 5 : 67 + (age - 22) * 4.75, 38, FEEL_AT_PEAK));

/**
 * Ratings for this build at this age. A high school senior is about a fifth of the way from raw to his ceiling
 * in skills and six tenths in his legs; by 26 he is his ceilings.
 */
export function startOf(b: Build, age: number): Ratings {
  const t = tidy(b);
  const skill = clamp(0.1 + (age - 17) * 0.1, 0.05, 1);
  const body = clamp(0.55 + (age - 17) * 0.065, 0.45, 1);
  const out: Ratings = {};
  for (const k of HOOPS_ATTRS) {
    const lo = Math.max(25, floorOf(k, t.body, t.pos as HoopsPos) - 8);
    const f = PHYS.includes(k) ? body : k === "str" ? clamp(skill + 0.1, 0, 1) : skill;
    out[k] = Math.min(t.ceil[k]!, Math.round(lo + (t.ceil[k]! - lo) * f));
  }
  out[FEEL] = feelAt(age);
  return out;
}

// ---------------------------------------------------------------- starter builds

interface Recipe {
  note: string;
  /** Height in inches, pounds over (or under) normal for it, wingspan past height. */
  ht: number;
  wt: number;
  arm: number;
  /** His calling cards: how far toward the body's limit each goes (0…1) before anything else is bought. */
  core: Partial<Record<HoopsAttr, number>>;
  /** Attributes that are left near the floor whatever they would add. */
  skip?: HoopsAttr[];
  /** How far (0…1 of what the body allows) anything that isn't a calling card may go. */
  cap?: number;
}

/**
 * Spend the pool on a recipe. First the calling cards, evenly, until each is where the recipe wants it; then
 * the rest of the pool goes wherever it adds the most to his overall for its cost. Every starter build is
 * therefore both what its name says and a sound player.
 */
export function allocate(pos: HoopsPos, r: Recipe, pool = POOL, scale = 1): Build {
  const body: Body = { ht: r.ht, wt: normalWeight(r.ht) + r.wt, arm: r.ht + r.arm, hand: "right" };
  let b: Build = tidy({ pos, body, ceil: {} });
  let used = spentOf(b);
  const step = (k: HoopsAttr): boolean => {
    const next = tidy({ ...b, ceil: { ...b.ceil, [k]: b.ceil[k]! + 1 } });
    const c = spentOf(next);
    if (c > pool) return false;
    b = next;
    used = c;
    return true;
  };
  const core = Object.keys(r.core) as HoopsAttr[];
  for (let guard = 0; guard < 2000; guard++) {
    let pick: HoopsAttr | null = null;
    let top = 0.001;
    for (const k of core) {
      const lo = floorOf(k, body, pos);
      const hi = maxOf(k, body);
      if (b.ceil[k]! >= hi) continue;
      const behind = r.core[k]! * scale - (b.ceil[k]! - lo) / Math.max(1, hi - lo);
      if (behind > top && costOf(k, b.ceil[k]!, b.ceil[k]! + 1, body) <= pool - used) {
        top = behind;
        pick = k;
      }
    }
    if (!pick || !step(pick)) break;
  }
  const skip = new Set<string>(r.skip ?? []);
  // Outside his calling cards nothing goes past this share of what the body allows, so the build keeps its shape.
  let cap = r.cap ?? 0.7;
  for (let guard = 0; guard < 2000; guard++) {
    const base = overallF(b.ceil, pos);
    let pick: HoopsAttr | null = null;
    let top = 0;
    for (const k of HOOPS_ATTRS) {
      if (skip.has(k) || b.ceil[k]! >= maxOf(k, body)) continue;
      if (r.core[k] === undefined && b.ceil[k]! >= floorOf(k, body, pos) + (maxOf(k, body) - floorOf(k, body, pos)) * cap) continue;
      const c = costOf(k, b.ceil[k]!, b.ceil[k]! + 1, body);
      if (c > pool - used) continue;
      // Stamina adds nothing to overall and he still has to last a game: it is worth a little on its own.
      const gain = (overallF({ ...b.ceil, [k]: b.ceil[k]! + 1 }, pos) - base + (k === "sta" && b.ceil[k]! < 82 ? 0.05 : 0.004)) / c;
      if (gain > top) {
        top = gain;
        pick = k;
      }
    }
    if (!pick) {
      // Points left and everything at its cap: let the cap out a notch.
      if (cap >= 1 || pool - used < 2) break;
      cap += 0.05;
      continue;
    }
    if (!step(pick)) break;
  }
  return b;
}

const RECIPES: Record<HoopsPos, Recipe[]> = {
  PG: [
    { note: "Runs the offense. Sees everything, gets the ball where it should go.", ht: 74, wt: -5, arm: 3, core: { hnd: 0.95, pac: 0.98, vsn: 1, swb: 0.85, tp: 0.7, mid: 0.62, lay: 0.7, pdf: 0.6, stl: 0.62, spd: 0.8, acc: 0.8, sta: 0.8 } },
    { note: "Pulls up from anywhere. Handle good enough to get to his spot.", ht: 75, wt: -8, arm: 0, core: { tp: 1, mid: 0.95, ft: 0.95, hnd: 0.88, swb: 0.7, pac: 0.6, vsn: 0.55, lay: 0.6, spd: 0.7, acc: 0.75, sta: 0.8 } },
    { note: "Lives in the paint. First step, body control, finishes over size.", ht: 75, wt: 5, arm: 4, core: { lay: 1, dnk: 0.88, cls: 0.7, hnd: 0.9, swb: 0.95, spd: 0.98, acc: 1, vrt: 0.9, pac: 0.62, vsn: 0.55, mid: 0.5, str: 0.6 } },
    { note: "Takes the other team's best guard out of the game and hits the open three.", ht: 76, wt: 0, arm: 7, core: { pdf: 1, stl: 1, tp: 0.82, ft: 0.6, spd: 0.85, acc: 0.9, sta: 0.9, hnd: 0.68, pac: 0.6, vsn: 0.55, drb: 0.6, str: 0.6, lay: 0.55 } },
    { note: "Scores at all three levels off the dribble.", ht: 76, wt: 0, arm: 2, core: { mid: 0.98, tp: 0.86, lay: 0.86, hnd: 0.95, swb: 0.85, ft: 0.8, acc: 0.85, spd: 0.8, dnk: 0.5, pac: 0.55, vsn: 0.5 } },
    { note: "A bit of everything. Coaches trust him anywhere.", ht: 75, wt: 0, arm: 3, cap: 0.6, core: {} },
  ],
  SG: [
    { note: "Off screens, in the corners, in transition: a shot nobody wants to leave.", ht: 77, wt: -8, arm: 1, cap: 0.5, core: { tp: 1, mid: 0.92, ft: 0.95, sta: 0.92, spd: 0.75, acc: 0.72, hnd: 0.6, pdf: 0.62, pac: 0.5, lay: 0.55 } },
    { note: "Attacks the rim and finishes above it.", ht: 77, wt: 5, arm: 5, core: { lay: 0.98, dnk: 1, vrt: 1, spd: 0.92, acc: 0.95, hnd: 0.8, swb: 0.88, cls: 0.65, str: 0.65, mid: 0.52, tp: 0.45 } },
    { note: "Guards the best scorer every night and makes the open three.", ht: 78, wt: 2, arm: 7, core: { pdf: 1, stl: 0.95, tp: 0.88, ft: 0.6, sta: 0.9, spd: 0.82, acc: 0.85, drb: 0.6, str: 0.62, blk: 0.5, lay: 0.5 } },
    { note: "Gets a bucket from anywhere, with a hand in his face.", ht: 78, wt: 0, arm: 3, cap: 0.55, core: { mid: 1, tp: 0.9, lay: 1, dnk: 0.9, hnd: 0.8, swb: 0.7, ft: 0.8, acc: 0.8, spd: 0.75, vrt: 0.8 } },
    { note: "A second point guard who can score.", ht: 77, wt: 0, arm: 3, core: { hnd: 0.92, pac: 0.9, vsn: 0.9, swb: 0.8, tp: 0.8, mid: 0.72, lay: 0.7, spd: 0.75, acc: 0.78 } },
    { note: "Does every job on the floor well enough to start.", ht: 77, wt: 0, arm: 4, cap: 0.6, core: {} },
  ],
  SF: [
    { note: "Defends three positions and spaces the floor.", ht: 79, wt: 0, arm: 7, core: { pdf: 1, stl: 0.85, tp: 0.9, idf: 0.6, blk: 0.55, drb: 0.65, sta: 0.9, spd: 0.8, acc: 0.8, str: 0.65, ft: 0.6 } },
    { note: "Downhill, above the rim, through contact.", ht: 79, wt: 8, arm: 6, core: { dnk: 1, lay: 0.95, vrt: 1, spd: 0.9, acc: 0.9, str: 0.8, cls: 0.75, hnd: 0.72, swb: 0.8, drb: 0.55, mid: 0.5 } },
    { note: "A tall shooter who gets his shot off over anyone.", ht: 81, wt: -8, arm: 2, cap: 0.5, core: { tp: 1, mid: 0.98, ft: 0.92, hnd: 0.66, lay: 0.6, sta: 0.85, drb: 0.55, pdf: 0.55, acc: 0.65, spd: 0.65 } },
    { note: "The offense runs through him from the wing.", ht: 80, wt: 5, arm: 4, core: { pac: 0.98, vsn: 1, hnd: 0.92, swb: 0.8, lay: 0.78, mid: 0.72, tp: 0.66, drb: 0.7, str: 0.62 } },
    { note: "Scores from the post, the elbow and the arc.", ht: 80, wt: 5, arm: 4, core: { mid: 1, tp: 0.8, lay: 0.84, dnk: 0.72, cls: 0.76, pst: 0.6, hnd: 0.78, ft: 0.8, acc: 0.72, vrt: 0.72, str: 0.62 } },
    { note: "No holes in his game.", ht: 79, wt: 0, arm: 4, cap: 0.6, core: {} },
  ],
  PF: [
    { note: "Pulls the other team's big man out to the arc.", ht: 82, wt: -5, arm: 3, cap: 0.5, core: { tp: 1, mid: 0.9, ft: 0.85, drb: 0.8, idf: 0.65, cls: 0.7, pac: 0.55, sta: 0.8, blk: 0.5, str: 0.55 } },
    { note: "Screens, rolls, dunks and blocks. Runs the floor like a guard.", ht: 81, wt: 0, arm: 7, core: { dnk: 1, vrt: 1, cls: 0.86, blk: 0.86, idf: 0.8, orb: 0.84, drb: 0.8, spd: 0.9, acc: 0.88, str: 0.72, lay: 0.72, sta: 0.8 } },
    { note: "Switches onto anyone and ends possessions with the rebound.", ht: 81, wt: 5, arm: 7, core: { idf: 0.95, pdf: 1, blk: 0.82, stl: 0.75, drb: 0.9, str: 0.82, spd: 0.78, acc: 0.78, sta: 0.9, cls: 0.6, orb: 0.6 } },
    { note: "Back to the basket, face-up jumper, lives at the line.", ht: 82, wt: 15, arm: 5, cap: 0.64, core: { pst: 1, cls: 1, str: 0.95, mid: 0.6, ft: 0.6, pac: 0.5 } },
    { note: "Grabs it and goes. A big man with a guard's handle.", ht: 81, wt: 0, arm: 5, core: { hnd: 0.98, pac: 0.95, vsn: 0.95, swb: 0.9, lay: 0.84, drb: 0.84, dnk: 0.74, mid: 0.62, spd: 0.8, tp: 0.5 } },
    { note: "Fits next to any center.", ht: 81, wt: 0, arm: 5, cap: 0.6, core: {} },
  ],
  C: [
    { note: "Nothing easy at the rim while he is on the floor.", ht: 85, wt: 5, arm: 8, core: { blk: 1, idf: 1, drb: 0.95, orb: 0.8, vrt: 0.85, str: 0.85, cls: 0.72, dnk: 0.72, sta: 0.8, pdf: 0.55 } },
    { note: "Catches lobs, finishes rolls, beats his man down the floor.", ht: 84, wt: -5, arm: 7, core: { dnk: 1, vrt: 1, cls: 0.9, orb: 0.9, blk: 0.84, idf: 0.76, drb: 0.8, spd: 0.92, acc: 0.9, sta: 0.85, str: 0.66 } },
    { note: "Every missed shot is his.", ht: 84, wt: 20, arm: 7, core: { orb: 1, drb: 1, str: 1, cls: 0.86, idf: 0.84, pst: 0.76, blk: 0.6, sta: 0.85, dnk: 0.6, ft: 0.5 } },
    { note: "Footwork, hooks and counters with his back to the basket.", ht: 84, wt: 25, arm: 5, cap: 0.64, core: { pst: 1, cls: 1, str: 0.98, mid: 0.72, ft: 0.72, pac: 0.62, vsn: 0.55 } },
    { note: "Shoots it like a guard and still protects the paint.", ht: 84, wt: -5, arm: 4, core: { tp: 1, mid: 0.86, ft: 0.86, idf: 0.82, blk: 0.76, drb: 0.86, cls: 0.72, str: 0.6, sta: 0.76 } },
    { note: "The offense runs through him at the elbow.", ht: 83, wt: 15, arm: 4, core: { pac: 1, vsn: 1, hnd: 0.84, cls: 0.92, pst: 0.82, drb: 0.92, mid: 0.72, str: 0.82, idf: 0.66, tp: 0.5 } },
  ],
};

/** What every starter build's ceilings add up to, overall. The calling cards are pushed as far as that allows. */
export const STARTER_OVERALL = 92;

/** The recipe with its calling cards as strong as they can be while the build still reaches the starter overall. */
export function starterBuild(pos: HoopsPos, r: Recipe): Build {
  let best: Build | null = null;
  let top = 0;
  for (let scale = 1; scale >= 0.4; scale -= 0.04) {
    const b = allocate(pos, r, POOL, scale);
    const o = overall22(b.ceil, pos);
    if (o >= STARTER_OVERALL) return b;
    if (o > top) {
      top = o;
      best = b;
    }
  }
  return best!;
}

/** Every recipe worked out fresh (slow: about a second a position). The app reads the saved copy in starters-data.ts. */
export const freshStarters = (pos: HoopsPos): Build[] => RECIPES[pos].map((r) => starterBuild(pos, r));

let startersCache: Partial<Record<HoopsPos, BuilderTable["starters"]>> = {};
function startersOf(pos: HoopsPos): BuilderTable["starters"] {
  return (startersCache[pos] ??= RECIPES[pos].map((r, i) => {
    const row = STARTERS[pos][i]!;
    const ceil: Ratings = {};
    HOOPS_ATTRS.forEach((k, j) => (ceil[k] = row[3 + j]!));
    const build: Build = { pos, body: { ht: row[0]!, wt: row[1]!, arm: row[2]!, hand: "right" }, ceil };
    return { name: archetypeOf(build).name, note: r.note, build };
  }));
}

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
    overall: (r) => overall22(r, pos),
    archetype: archetypeOf,
    unlocks: (k) => UNLOCKS[k] ?? [],
    like: likeOf,
    get starters() {
      return startersOf(pos);
    },
    start: startOf,
  };
}

export const TABLES: Record<HoopsPos, BuilderTable> = { PG: table("PG"), SG: table("SG"), SF: table("SF"), PF: table("PF"), C: table("C") };
