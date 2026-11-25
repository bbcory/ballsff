/**
 * Jump In — play designs: where players line up and what they run. Plain data.
 *
 * The field is 40 yards wide on an upright phone (true NFL width is 53) so
 * every receiver is on screen and big enough to tap; downfield yards are true.
 * x runs 0–40 across, y is yards past the line of scrimmage (offense goes +y).
 * Route points are offsets from the player's start: `in` is toward the middle
 * of the field (negative = toward the sideline), `up` is downfield.
 */
export const FIELD_W = 40;
export const MID = FIELD_W / 2;

export type Slot = "WR1" | "WR2" | "SLOT" | "TE" | "RB";

export interface Route {
  /** Waypoints as [in, up] offsets from the start spot. */
  pts: [number, number][];
  /** After the last point: keep running that way ("go"), or sit down ("sit"). */
  end: "go" | "sit";
  /** Short label for the play card and the field. */
  name: string;
}

/** A handoff or toss: who gets it, where the exchange happens and where the run is aimed. */
export interface RunDesign {
  carrier: Slot;
  /** Field spot he starts from when the play has him in motion at the snap. */
  start?: [number, number];
  /** Field spot of the handoff (x across, y past the line). */
  mesh: [number, number];
  /** Field spot the run is designed to hit. */
  aim: [number, number];
  /** Pitched right away instead of handed off. */
  toss?: boolean;
}

/** A screen: linemen let the rush through and get out in front of the catch. */
export interface ScreenDesign {
  /** Seconds after the snap the linemen leave. */
  release: number;
  /** Which linemen (0 = left tackle … 4 = right tackle). */
  linemen: number[];
  /** Field spot they set up at. */
  spot: [number, number];
}

/** Pre-snap motion: one player runs to a new spot, then the ball is snapped. His man follows him (a zone doesn't): a free read of the coverage. */
export interface Motion {
  slot: Slot;
  /** Field spot he motions to. */
  to: [number, number];
}

export interface Play {
  id: string;
  name: string;
  note: string;
  kind: "pass" | "run" | "screen";
  /** First read (pass plays and screens). */
  read?: Slot;
  /** Players without a route block. */
  routes: Partial<Record<Slot, Route>>;
  run?: RunDesign;
  screen?: ScreenDesign;
  /** Motion built into the play (Jet Sweep). */
  motion?: Motion;
}
export type PassPlay = Play;

/** Shotgun spread: where the offense lines up. */
export const ALIGN: Record<Slot | "QB", [number, number]> = {
  WR1: [4, -0.5],
  WR2: [36, -0.5],
  SLOT: [31, -1.2],
  TE: [25.2, -0.6],
  RB: [22.6, -5],
  QB: [MID, -5],
};
export const OL_X = [16.8, 18.4, 20, 21.6, 23.2];

const r = (name: string, end: Route["end"], ...pts: [number, number][]): Route => ({ name, end, pts });

export const PASS_PLAYS: Play[] = [
  {
    id: "slants",
    kind: "pass",
    name: "Slants",
    note: "Quick in-breakers. Beats the blitz and off coverage.",
    read: "WR1",
    routes: { WR1: r("Slant", "go", [0, 3], [9, 10]), WR2: r("Slant", "go", [0, 3], [9, 10]), SLOT: r("Flat", "go", [-4, 2], [-8, 3]), TE: r("Stick", "sit", [0, 6]), RB: r("Swing", "go", [-4, 0], [-9, 2]) },
  },
  {
    id: "mesh",
    kind: "pass",
    name: "Mesh",
    note: "Two crossers rub off each other. Great against man.",
    read: "WR2",
    routes: { WR1: r("Cross", "go", [3, 2], [26, 5]), WR2: r("Cross", "go", [3, 3.5], [26, 6.5]), SLOT: r("Corner", "go", [0, 10], [-6, 19]), TE: r("Sit", "sit", [0, 8]), RB: r("Wheel", "go", [-5, 1], [-7, 14]) },
  },
  {
    id: "verts",
    kind: "pass",
    name: "Four Verticals",
    note: "Everybody deep. Find the one the safeties can't cover.",
    read: "SLOT",
    routes: { WR1: r("Go", "go", [0, 40]), WR2: r("Go", "go", [0, 40]), SLOT: r("Seam", "go", [2, 10], [2, 40]), TE: r("Seam", "go", [-1, 10], [-1, 40]), RB: r("Check", "sit", [-3, 3]) },
  },
  {
    id: "curls",
    kind: "pass",
    name: "Curl-Flat",
    note: "Receivers stop at 12 and turn. Beats soft zones.",
    read: "WR1",
    routes: { WR1: r("Curl", "sit", [0, 13], [1.5, 11.5]), WR2: r("Curl", "sit", [0, 13], [1.5, 11.5]), SLOT: r("Flat", "go", [-4, 2], [-8, 3]), TE: r("Hook", "sit", [0, 7]), RB: r("Flat", "go", [-4, 0], [-9, 2]) },
  },
  {
    id: "smash",
    kind: "pass",
    name: "Smash",
    note: "Corner route over a short hitch. Makes the corner choose.",
    read: "SLOT",
    routes: { WR1: r("Hitch", "sit", [0, 6], [0.5, 5]), WR2: r("Hitch", "sit", [0, 6], [0.5, 5]), SLOT: r("Corner", "go", [0, 10], [-7, 20]), TE: r("Dig", "go", [0, 10], [-12, 11]), RB: r("Check", "sit", [-3, 3]) },
  },
];

export const RUN_PLAYS: Play[] = [
  { id: "iz", kind: "run", name: "Inside Zone", note: "Downhill behind the guards. Find the crease and go.", routes: {}, run: { carrier: "RB", mesh: [21.2, -4.4], aim: [19.5, 1.5] } },
  { id: "toss", kind: "run", name: "Toss Sweep", note: "Pitch to the right edge. Receivers block, you turn the corner.", routes: {}, run: { carrier: "RB", mesh: [23.6, -4.8], aim: [33.5, 0.5], toss: true } },
  { id: "jet", kind: "run", name: "Jet Sweep", note: "The outside receiver motions in, takes it at full speed and turns the right corner.", routes: {}, motion: { slot: "WR1", to: [14.5, -4] }, run: { carrier: "WR1", mesh: [19.4, -4.2], aim: [33.5, 1] } },
];

export const SCREEN_PLAYS: Play[] = [
  {
    id: "rbscreen",
    kind: "screen",
    name: "RB Screen",
    note: "Let the rush come, dump it to the back with three linemen out front.",
    read: "RB",
    routes: { RB: r("Screen", "sit", [5, -0.4], [10.5, -0.8]), WR2: r("Go", "go", [0, 40]), SLOT: r("Slant", "go", [0, 3], [9, 10]) },
    screen: { release: 0.6, linemen: [0, 1, 2], spot: [12.5, -2.5] },
  },
  {
    id: "bubble",
    kind: "screen",
    name: "Bubble Screen",
    note: "Quick throw to the slot behind two blockers. Get it out fast.",
    read: "SLOT",
    routes: { SLOT: r("Bubble", "sit", [-3, -1.3]), WR1: r("Slant", "go", [0, 3], [9, 10]), RB: r("Swing", "go", [4, 0], [9, 2]) },
  },
];

/** Motions you can add to a play before the snap. */
export const MOTIONS: { id: string; name: string; motion: Motion | null }[] = [
  { id: "none", name: "No motion", motion: null },
  { id: "slot", name: "Slot across", motion: { slot: "SLOT", to: [9, -1.2] } },
  { id: "rb", name: "Back out wide", motion: { slot: "RB", to: [8.5, -1.2] } },
  { id: "te", name: "Tight end across", motion: { slot: "TE", to: [14.8, -0.6] } },
  { id: "wr", name: "Receiver in tight", motion: { slot: "WR2", to: [28, -1.2] } },
];

/** Routes you can give a player before the snap (null = stay in and block). */
export const HOT_ROUTES: { id: string; name: string; route: Route | null }[] = [
  { id: "go", name: "Go", route: r("Go", "go", [0, 40]) },
  { id: "slant", name: "Slant", route: r("Slant", "go", [0, 3], [9, 10]) },
  { id: "out", name: "Out", route: r("Out", "go", [0, 8], [-9, 8]) },
  { id: "in", name: "In", route: r("In", "go", [0, 10], [12, 10.5]) },
  { id: "curl", name: "Curl", route: r("Curl", "sit", [0, 12], [1.5, 10.5]) },
  { id: "drag", name: "Drag", route: r("Drag", "go", [2, 2], [22, 4]) },
  { id: "flat", name: "Flat", route: r("Flat", "go", [-4, 1.5], [-9, 2.5]) },
  { id: "block", name: "Block", route: null },
];

export const ALL_PLAYS: Play[] = [...PASS_PLAYS, ...RUN_PLAYS, ...SCREEN_PLAYS];

export type DefLook = "man" | "zone" | "deep" | "blitz";
export const DEF_LOOKS: DefLook[] = ["man", "zone", "deep", "blitz"];
export const LOOK_NAME: Record<DefLook, string> = { man: "Man coverage", zone: "Zone (3 deep)", deep: "Deep zone (4 deep)", blitz: "Blitz" };

/** Zone spots by defender role for each zone look: [x, y, deep?]. */
export const ZONES: Record<"zone" | "deep", Record<string, [number, number, boolean]>> = {
  zone: { CB1: [6, 13, true], CB2: [34, 13, true], S1: [MID, 16, true], S2: [7, 5, false], CB3: [32, 6, false], LB1: [15, 6, false], LB2: [25, 6, false] },
  deep: { CB1: [5, 13, true], CB2: [35, 13, true], S1: [14, 16, true], S2: [26, 16, true], CB3: [31, 6, false], LB1: [13, 6, false], LB2: [21.5, 6, false] },
};
