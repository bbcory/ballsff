/**
 * Arcade football: what time it is, what the weather looks like, and what makes one home field different from another. Pure
 * (no three.js), so it can be tested. Looks only: nothing here is known to the play.
 *
 * Both are worked out from the two teams' names, so a game keeps its evening from kick-off to the end and two phones playing
 * each other see the same one.
 */
type RGB = readonly [number, number, number];
export type HourId = "golden" | "dusk" | "night" | "overcast" | "rain" | "snow";

export interface Hour {
  id: HourId;
  /** The sky from straight up to the horizon, the color round the sun (or the last of it), stars, and how much cloud. */
  sky: { top: string; mid: string; low: string; sun: string; stars: number; cloud: number };
  /** What far things fade into, and how fast. */
  haze: string;
  thick: number;
  /** The grass: how bright the lamps make the middle, and how far it falls by the walls. */
  field: { mid: number; edge: number; shade: RGB };
  /** Everything that isn't the field: what little light it gets from the sky, from the lamps, and off the grass. */
  sky2: RGB;
  lamp: RGB;
  bounce: RGB;
  /** Low sun on the stands that face it (0 = down already), and where it comes from. */
  sun: RGB;
  /** The main light on the players: where from, color, strength; then the sky's share and the edge from behind. */
  key: { at: RGB; color: string; k: number };
  fill: { sky: string; ground: string; k: number };
  rim: { color: string; k: number };
  /** Beams, halos round the lamps, mist over the grass, phones held up in the stands. */
  beam: number;
  halo: number;
  mist: number;
  phones: number;
  wet: number;
  fall: "rain" | "snow" | null;
  /** Breath shows. */
  cold: boolean;
  glow: number;
  /** The color finish: what the darks lean to, how hard the contrast, how much color. */
  finish: { dark: RGB; contrast: number; color: number };
}
const OVER: RGB = [-26, 62, 30];

export const HOURS: Record<HourId, Hour> = {
  night: {
    id: "night",
    sky: { top: "#03051a", mid: "#0a1140", low: "#28307a", sun: "#3b3fa0", stars: 1, cloud: 0.35 },
    haze: "#1c2566",
    thick: 0.62,
    field: { mid: 1.24, edge: 0.3, shade: [0.2, 0.31, 0.58] },
    sky2: [0.075, 0.095, 0.26],
    lamp: [0.95, 0.95, 1.05],
    bounce: [0.1, 0.2, 0.16],
    sun: [0, 0, 0],
    key: { at: OVER, color: "#fff3df", k: 3.2 },
    fill: { sky: "#7f97ff", ground: "#2f7a55", k: 0.8 },
    rim: { color: "#b9d2ff", k: 4.2 },
    beam: 1,
    halo: 1,
    mist: 0.8,
    phones: 0.16,
    wet: 0,
    fall: null,
    cold: false,
    glow: 1.05,
    finish: { dark: [0.8, 0.86, 1.3], contrast: 0.42, color: 1.1 },
  },
  dusk: {
    id: "dusk",
    sky: {
      top: "#101445",
      mid: "#5b2a86",
      low: "#ff6d4d",
      sun: "#ffb067",
      stars: 0.45,
      cloud: 0.8,
    },
    haze: "#4a2f7e",
    thick: 0.6,
    field: { mid: 1.2, edge: 0.36, shade: [0.27, 0.34, 0.62] },
    sky2: [0.15, 0.11, 0.3],
    lamp: [0.95, 0.88, 0.95],
    bounce: [0.12, 0.2, 0.14],
    sun: [0.4, 0.14, 0.12],
    key: { at: OVER, color: "#ffeed6", k: 3.6 },
    fill: { sky: "#a593ff", ground: "#5b6a50", k: 1.05 },
    rim: { color: "#ffc2a8", k: 5 },
    beam: 0.8,
    halo: 0.9,
    mist: 0.7,
    phones: 0.05,
    wet: 0,
    fall: null,
    cold: false,
    glow: 1.2,
    finish: { dark: [0.95, 0.84, 1.22], contrast: 0.38, color: 1.12 },
  },
  golden: {
    id: "golden",
    sky: { top: "#2c5fb4", mid: "#e79a62", low: "#ffd98a", sun: "#fff0c0", stars: 0, cloud: 0.7 },
    haze: "#b9714f",
    thick: 0.46,
    field: { mid: 1.18, edge: 0.52, shade: [0.32, 0.36, 0.58] },
    sky2: [0.24, 0.2, 0.32],
    lamp: [0.42, 0.36, 0.34],
    bounce: [0.12, 0.18, 0.08],
    sun: [1.35, 0.72, 0.3],
    key: { at: [-58, 34, 14], color: "#ffd39a", k: 4.4 },
    fill: { sky: "#a9b8ff", ground: "#7c7a48", k: 1.1 },
    rim: { color: "#ffd59a", k: 3.4 },
    beam: 0.16,
    halo: 0.35,
    mist: 0.6,
    phones: 0,
    wet: 0,
    fall: null,
    cold: false,
    glow: 1,
    finish: { dark: [0.98, 0.88, 1.12], contrast: 0.34, color: 1.1 },
  },
  overcast: {
    id: "overcast",
    sky: { top: "#46586f", mid: "#7387a0", low: "#b4c0cc", sun: "#dfe6ec", stars: 0, cloud: 1 },
    haze: "#5f7391",
    thick: 0.6,
    field: { mid: 1.12, edge: 0.46, shade: [0.42, 0.5, 0.62] },
    sky2: [0.2, 0.23, 0.31],
    lamp: [0.6, 0.62, 0.66],
    bounce: [0.08, 0.14, 0.08],
    sun: [0, 0, 0],
    key: { at: [-14, 70, 16], color: "#f4f7ff", k: 3 },
    fill: { sky: "#c3d2ea", ground: "#55745a", k: 1.5 },
    rim: { color: "#d6e4ff", k: 3.6 },
    beam: 0.42,
    halo: 0.7,
    mist: 1,
    phones: 0,
    wet: 0,
    fall: null,
    cold: true,
    glow: 1,
    finish: { dark: [0.9, 0.95, 1.12], contrast: 0.32, color: 1.05 },
  },
  rain: {
    id: "rain",
    sky: { top: "#0b1328", mid: "#1f3152", low: "#46608a", sun: "#5c7aa8", stars: 0, cloud: 1 },
    haze: "#2b4068",
    thick: 0.75,
    field: { mid: 1.18, edge: 0.32, shade: [0.24, 0.35, 0.56] },
    sky2: [0.09, 0.12, 0.23],
    lamp: [0.85, 0.92, 1.05],
    bounce: [0.08, 0.16, 0.13],
    sun: [0, 0, 0],
    key: { at: OVER, color: "#eef4ff", k: 3.6 },
    fill: { sky: "#8fb0ee", ground: "#2f6a55", k: 1.1 },
    rim: { color: "#c6dcff", k: 5.6 },
    beam: 1.25,
    halo: 1.25,
    mist: 1.2,
    phones: 0.03,
    wet: 1,
    fall: "rain",
    cold: true,
    glow: 1.4,
    finish: { dark: [0.8, 0.92, 1.25], contrast: 0.4, color: 1.04 },
  },
  snow: {
    id: "snow",
    sky: { top: "#141d47", mid: "#3f518c", low: "#96a8d6", sun: "#c4d0f0", stars: 0, cloud: 0.9 },
    haze: "#5265a0",
    thick: 0.72,
    field: { mid: 1.16, edge: 0.44, shade: [0.3, 0.4, 0.66] },
    sky2: [0.15, 0.18, 0.33],
    lamp: [0.85, 0.88, 1],
    bounce: [0.12, 0.18, 0.18],
    sun: [0, 0, 0],
    key: { at: OVER, color: "#f7f6ff", k: 3.6 },
    fill: { sky: "#b0c4ff", ground: "#6f8a94", k: 1.25 },
    rim: { color: "#d2e2ff", k: 4.8 },
    beam: 1,
    halo: 1.1,
    mist: 0.9,
    phones: 0.03,
    wet: 0,
    fall: "snow",
    cold: true,
    glow: 1.25,
    finish: { dark: [0.86, 0.93, 1.22], contrast: 0.36, color: 1.06 },
  },
};

const hash = (s: string) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822519);
  h = Math.imul(h ^ (h >>> 13), 3266489917);
  return (h ^ (h >>> 16)) >>> 0;
};
/** Mostly nights and evenings, when the lights are the show; now and then weather. */
const OFTEN: readonly (readonly [HourId, number])[] = [
  ["night", 34],
  ["dusk", 26],
  ["golden", 16],
  ["rain", 9],
  ["snow", 7],
  ["overcast", 8],
];
export function hourOf(a: string, b: string): HourId {
  let n = hash([a, b].sort().join("|")) % 100;
  for (const [id, k] of OFTEN) if ((n -= k) < 0) return id;
  return "night";
}

/** One team's own place. */
export interface Home {
  /** Which sides have an upper deck: all round, open behind one goal, or only along the sidelines. */
  bowl: "round" | "horseshoe" | "sides";
  /** A roof over the stands with its lamps along the edge, instead of towers. */
  roof: boolean;
  /** Four big towers in the corners, or eight all round; and what their heads look like. */
  towers: 4 | 8;
  head: "wide" | "tall" | "round";
  /** Stripes: 0 = every five yards, 1 = every ten, 2 = squares, 3 = slanted. */
  mow: 0 | 1 | 2 | 3;
  /** End zones: 0 = slanted bars, 1 = squares, 2 = arrows, 3 = plain with a frame. */
  zone: 0 | 1 | 2 | 3;
  /** The shape under the letters at midfield. */
  crest: "shield" | "ring" | "diamond" | "star";
  /** What stands behind the open end: a city, hills, or nothing but sky. */
  beyond: 0 | 1 | 2;
  /** Beams: 0 = white, 1 = warm, 2 = the team's own color. */
  beam: 0 | 1 | 2;
  /** The walls and rails: in the team's color, or dark with its color as trim. */
  dark: boolean;
}
export function homeOf(name: string): Home {
  const pick = <T>(k: string, from: readonly T[]): T => from[hash(`${name}:${k}`) % from.length]!;
  const roof = pick("roof", [true, false, false, false]);
  return {
    bowl: roof ? "round" : pick("bowl", ["round", "horseshoe", "sides", "horseshoe"] as const),
    roof,
    towers: pick("towers", [4, 8] as const),
    head: pick("head", ["wide", "tall", "round"] as const),
    mow: pick("mow", [0, 1, 2, 3, 0] as const),
    zone: pick("zone", [0, 1, 2, 3] as const),
    crest: pick("crest", ["shield", "ring", "diamond", "star"] as const),
    beyond: pick("beyond", [0, 1, 2, 0] as const),
    beam: pick("beam", [0, 1, 2] as const),
    dark: pick("dark", [true, false] as const),
  };
}
