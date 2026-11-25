/**
 * Rebuild — schemes and playbooks. Pure.
 *
 * A scheme (set by the coordinator) is a philosophy: it wants certain player
 * styles (archetypes) at each position. A player's fit runs from +3 (exactly
 * what the scheme wants) to −2 (wrong style); the game engine adds it to his
 * unit, so a scheme change can lift or sink half a roster.
 *
 * A playbook is what the team is good at calling: a 1–99 grade per area. The
 * engine adds (grade − 75) to plays of that type, so a 92 play-action team
 * should live on play action. Playbooks grow while a coordinator stays and
 * reset (lower) when a new one arrives.
 */
import type { Player, Pos } from "./types";

export type OffScheme = "west" | "spread" | "air" | "vertical" | "pro" | "power" | "wide" | "inside" | "shoot" | "option" | "multi" | "te";
export type DefScheme = "43over" | "43under" | "34two" | "34one" | "tampa" | "c3press" | "quarters" | "manblitz" | "nickel" | "multi";

export const OFF_SCHEMES: OffScheme[] = ["west", "spread", "air", "vertical", "pro", "power", "wide", "inside", "shoot", "option", "multi", "te"];
export const DEF_SCHEMES: DefScheme[] = ["43over", "43under", "34two", "34one", "tampa", "c3press", "quarters", "manblitz", "nickel", "multi"];

export const OFF_LABEL: Record<OffScheme, string> = {
  west: "West Coast",
  spread: "Spread",
  air: "Air Raid",
  vertical: "Vertical",
  pro: "Pro Style",
  power: "Power Run",
  wide: "Wide Zone",
  inside: "Inside Zone",
  shoot: "Run and Shoot",
  option: "Option / QB Run",
  multi: "Multiple",
  te: "Tight End Heavy",
};

export const DEF_LABEL: Record<DefScheme, string> = {
  "43over": "4-3 Over",
  "43under": "4-3 Under",
  "34two": "3-4 Two-Gap",
  "34one": "3-4 One-Gap",
  tampa: "Tampa 2",
  c3press: "Cover 3 Press",
  quarters: "Quarters",
  manblitz: "Man Blitz",
  nickel: "Nickel Base",
  multi: "Multiple",
};

/** [great fits, good fits] by position. Positions not listed don't care. */
type Wants = Partial<Record<Pos, [string[], string[]]>>;

const OFF_WANTS: Record<OffScheme, Wants> = {
  west: { QB: [["Field General"], ["Strong Arm"]], RB: [["Receiving Back"], ["Elusive Back"]], WR: [["Route Runner"], ["Physical"]], TE: [["Possession"], ["Vertical Threat"]], OT: [["Pass Protector"], []], IOL: [["Agile"], ["Pass Protector"]] },
  spread: { QB: [["Scrambler"], ["Field General"]], RB: [["Elusive Back"], ["Receiving Back"]], WR: [["Route Runner", "Deep Threat"], []], TE: [["Vertical Threat"], ["Possession"]], OT: [["Pass Protector"], []], IOL: [["Agile"], ["Pass Protector"]] },
  air: { QB: [["Field General"], ["Strong Arm"]], RB: [["Receiving Back"], []], WR: [["Route Runner"], ["Deep Threat"]], TE: [["Vertical Threat"], ["Possession"]], OT: [["Pass Protector"], []], IOL: [["Pass Protector"], []] },
  vertical: { QB: [["Strong Arm"], ["Field General"]], RB: [["Elusive Back"], ["Power Back"]], WR: [["Deep Threat"], ["Route Runner"]], TE: [["Vertical Threat"], []], OT: [["Pass Protector"], []], IOL: [["Pass Protector"], ["Power"]] },
  pro: { QB: [["Field General", "Strong Arm"], []], RB: [["Power Back"], ["Receiving Back"]], WR: [["Route Runner"], ["Physical"]], TE: [["Possession"], ["Blocking"]], OT: [["Power"], ["Pass Protector"]], IOL: [["Power"], ["Pass Protector"]] },
  power: { QB: [["Strong Arm"], ["Field General"]], RB: [["Power Back"], []], WR: [["Physical"], []], TE: [["Blocking"], ["Possession"]], OT: [["Power"], []], IOL: [["Power"], []] },
  wide: { QB: [["Field General"], ["Scrambler"]], RB: [["Elusive Back"], ["Receiving Back"]], WR: [["Physical"], ["Route Runner"]], TE: [["Blocking"], ["Possession"]], OT: [["Pass Protector"], []], IOL: [["Agile"], []] },
  inside: { QB: [["Field General"], []], RB: [["Power Back"], ["Elusive Back"]], WR: [["Route Runner"], ["Physical"]], TE: [["Blocking"], []], OT: [["Power"], []], IOL: [["Power"], ["Agile"]] },
  shoot: { QB: [["Field General"], ["Strong Arm"]], RB: [["Receiving Back"], []], WR: [["Route Runner", "Deep Threat"], []], TE: [["Vertical Threat"], []], OT: [["Pass Protector"], []], IOL: [["Pass Protector"], []] },
  option: { QB: [["Scrambler"], []], RB: [["Elusive Back"], ["Power Back"]], WR: [["Physical"], []], TE: [["Blocking"], []], OT: [["Power"], []], IOL: [["Agile"], ["Power"]] },
  multi: {},
  te: { QB: [["Field General"], []], RB: [["Power Back"], []], WR: [["Physical"], ["Route Runner"]], TE: [["Possession", "Vertical Threat"], ["Blocking"]], OT: [["Power"], []], IOL: [["Power"], []] },
};

const DEF_WANTS: Record<DefScheme, Wants> = {
  "43over": { EDGE: [["Speed Rusher"], ["Power Rusher"]], IDL: [["Penetrator"], ["Power Rusher"]], LB: [["Field General"], ["Pass Coverage"]], CB: [["Zone"], ["Man to Man"]], S: [["Zone"], ["Run Support"]] },
  "43under": { EDGE: [["Power Rusher"], ["Speed Rusher"]], IDL: [["Run Stopper"], ["Penetrator"]], LB: [["Run Stopper"], ["Field General"]], CB: [["Man to Man"], []], S: [["Run Support"], []] },
  "34two": { EDGE: [["Power Rusher"], ["Run Stopper"]], IDL: [["Run Stopper"], ["Power Rusher"]], LB: [["Run Stopper"], ["Field General"]], CB: [["Man to Man"], []], S: [["Zone"], []] },
  "34one": { EDGE: [["Speed Rusher"], []], IDL: [["Penetrator"], []], LB: [["Field General"], ["Pass Coverage"]], CB: [["Zone"], ["Man to Man"]], S: [["Hybrid"], ["Zone"]] },
  tampa: { EDGE: [["Speed Rusher"], []], IDL: [["Penetrator"], []], LB: [["Pass Coverage"], ["Field General"]], CB: [["Zone"], []], S: [["Zone"], []] },
  c3press: { EDGE: [["Speed Rusher"], ["Power Rusher"]], IDL: [["Power Rusher"], []], LB: [["Field General"], []], CB: [["Man to Man"], ["Ballhawk"]], S: [["Run Support"], ["Zone"]] },
  quarters: { EDGE: [["Power Rusher"], []], IDL: [["Run Stopper"], []], LB: [["Pass Coverage"], []], CB: [["Zone"], ["Ballhawk"]], S: [["Hybrid"], ["Zone"]] },
  manblitz: { EDGE: [["Speed Rusher"], ["Power Rusher"]], IDL: [["Penetrator"], []], LB: [["Pass Coverage"], ["Run Stopper"]], CB: [["Man to Man"], []], S: [["Hybrid"], []] },
  nickel: { EDGE: [["Speed Rusher"], []], IDL: [["Penetrator"], []], LB: [["Pass Coverage"], []], CB: [["Man to Man", "Zone"], []], S: [["Hybrid"], []] },
  multi: {},
};

export const OFF_NOTE: Record<OffScheme, string> = {
  west: "Short, timed throws to route runners; backs who catch.",
  spread: "Space and tempo; a mobile QB and quick receivers.",
  air: "Throw it 40 times; protection and route runners.",
  vertical: "Big arm, burners and shots down the field.",
  pro: "Balanced, under center; power backs and possession tight ends.",
  power: "Downhill runs behind maulers; play action off it.",
  wide: "Stretch runs, cutback backs and agile linemen.",
  inside: "Between the tackles with a strong interior line.",
  shoot: "Four receivers reading the coverage on the move.",
  option: "The QB is the run game.",
  multi: "Fits anyone, great at nothing in particular.",
  te: "Two-tight-end sets built on the tight ends.",
};

export const DEF_NOTE: Record<DefScheme, string> = {
  "43over": "Four-man rush with speed off the edge.",
  "43under": "Stout up front, run first.",
  "34two": "Big linemen who take on blocks for the linebackers.",
  "34one": "Attacking three-man front with fast edges.",
  tampa: "Zone behind a speed rush; the middle linebacker drops deep.",
  c3press: "Press corners and a run-stopping safety in the box.",
  quarters: "Two-deep safeties who play the run and the pass.",
  manblitz: "Man coverage and pressure from everywhere.",
  nickel: "Five defensive backs as the base defense.",
  multi: "Fits anyone, great at nothing in particular.",
};

/** A player's fit in a scheme: +3 great, +1 good, 0 doesn't matter, −2 wrong style. "Multiple" is +1 for everyone. */
export function fitOf(p: Player, scheme: OffScheme | DefScheme | undefined, side: "off" | "def"): number {
  if (!scheme) return 0;
  if (scheme === "multi") return 1;
  const wants = side === "off" ? OFF_WANTS[scheme as OffScheme] : DEF_WANTS[scheme as DefScheme];
  const w = wants?.[p.p];
  if (!w) return 0;
  if (w[0].includes(p.arch)) return 3;
  if (w[1].includes(p.arch)) return 1;
  return -2;
}

export const OFFENSE_POS: Pos[] = ["QB", "RB", "WR", "TE", "OT", "IOL"];
export const DEFENSE_POS: Pos[] = ["EDGE", "IDL", "LB", "CB", "S"];

export const fitLabel = (f: number) => (f >= 3 ? "Great fit" : f >= 1 ? "Good fit" : f <= -2 ? "Poor fit" : "Neutral");

// ---------------------------------------------------------------- playbooks

export const OFF_AREAS = ["Inside run", "Outside run", "Quick game", "Intermediate", "Deep passing", "Play action", "Screens", "QB run", "Red zone", "Two-minute"] as const;
export const DEF_AREAS = ["Run defense", "Pass rush", "Blitz packages", "Man coverage", "Zone coverage", "Red zone", "Disguise"] as const;

/** Index of each area in a playbook's arrays. */
export const O = { inside: 0, outside: 1, quick: 2, inter: 3, deep: 4, pa: 5, screen: 6, qbrun: 7, rz: 8, two: 9 } as const;
export const D = { run: 0, rush: 1, blitz: 2, man: 3, zone: 4, rz: 5, disguise: 6 } as const;

export interface Playbook {
  off: number[];
  def: number[];
}

export const AREA_MIN = 50;
export const AREA_MAX = 95;

/** Areas a scheme leans on (its playbook grows fastest there). */
export const OFF_FOCUS: Record<OffScheme, number[]> = {
  west: [O.quick, O.inter, O.screen],
  spread: [O.quick, O.qbrun, O.outside],
  air: [O.quick, O.inter, O.two],
  vertical: [O.deep, O.pa, O.two],
  pro: [O.inter, O.pa, O.inside],
  power: [O.inside, O.pa, O.rz],
  wide: [O.outside, O.pa, O.screen],
  inside: [O.inside, O.rz, O.pa],
  shoot: [O.inter, O.deep, O.two],
  option: [O.qbrun, O.outside, O.inside],
  multi: [O.inter, O.inside, O.rz],
  te: [O.inter, O.rz, O.inside],
};

export const DEF_FOCUS: Record<DefScheme, number[]> = {
  "43over": [D.rush, D.zone, D.run],
  "43under": [D.run, D.rush, D.rz],
  "34two": [D.run, D.rz, D.man],
  "34one": [D.rush, D.blitz, D.zone],
  tampa: [D.zone, D.rush, D.disguise],
  c3press: [D.man, D.run, D.rush],
  quarters: [D.zone, D.run, D.disguise],
  manblitz: [D.blitz, D.man, D.rush],
  nickel: [D.man, D.zone, D.rush],
  multi: [D.disguise, D.zone, D.run],
};

const clampArea = (v: number) => Math.max(AREA_MIN, Math.min(AREA_MAX, Math.round(v)));

/** A unit that stays together under the same coordinator gains in what it runs most (+2 a year in its focus areas). */
export function growBook(book: number[], focus: number[]): number[] {
  return book.map((v, i) => clampArea(focus.includes(i) ? v + 2 : v));
}

/** A new coordinator brings his own book, but the players start behind on it (−5, then it grows). */
export function newCoordinatorBook(coachBook: number[]): number[] {
  return coachBook.map((v) => clampArea(v - 5));
}

/**
 * Custom playbook: move points between areas, the total stays the same and
 * each area stays between 50 and 95 — you can't be great at everything.
 */
export function customBook(current: number[], next: number[]): number[] | null {
  if (next.length !== current.length) return null;
  if (next.some((v) => v < AREA_MIN || v > AREA_MAX)) return null;
  const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
  if (sum(next) > sum(current)) return null;
  return next.map(clampArea);
}

/** What the playbook is best at, for hints on the call screen. */
export function bestAreas(book: number[], labels: readonly string[], n = 2): string[] {
  return book
    .map((v, i) => ({ v, i }))
    .sort((a, b) => b.v - a.v)
    .slice(0, n)
    .map((x) => labels[x.i] ?? "");
}
