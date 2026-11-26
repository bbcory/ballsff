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
  /** Seconds the back waits before going for the ball (a draw: it looks like a pass first). */
  delay?: number;
  /** A first step somewhere else before the handoff (a counter). */
  via?: [number, number];
  /** How much longer the second level takes to read it, in seconds (misdirection). */
  fake?: number;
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

export type Cat = "short" | "medium" | "deep" | "screen" | "inside" | "outside";
/** The call sheet's sections, in order. */
export const CATS: { k: Cat; label: string; hint: string }[] = [
  { k: "short", label: "Short", hint: "Quick throws, under 8 yards" },
  { k: "medium", label: "Medium", hint: "10 to 18 yards downfield" },
  { k: "deep", label: "Deep", hint: "Shots, 20 yards and more" },
  { k: "screen", label: "Screen", hint: "Throws behind the line with blockers" },
  { k: "inside", label: "Inside run", hint: "Between the tackles" },
  { k: "outside", label: "Outside run", hint: "To the edge" },
];

export interface Play {
  id: string;
  name: string;
  note: string;
  kind: "pass" | "run" | "screen";
  /** Section of the call sheet. */
  cat: Cat;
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
    cat: "short",
    name: "Slants",
    note: "Quick in-breakers. Beats the blitz and off coverage.",
    read: "WR1",
    routes: { WR1: r("Slant", "go", [0, 3], [9, 10]), WR2: r("Slant", "go", [0, 3], [9, 10]), SLOT: r("Flat", "go", [-4, 2], [-8, 3]), TE: r("Stick", "sit", [0, 6]), RB: r("Swing", "go", [-4, 0], [-9, 2]) },
  },
  {
    id: "mesh",
    kind: "pass",
    cat: "short",
    name: "Mesh",
    note: "Two crossers rub off each other. Great against man.",
    read: "WR2",
    routes: { WR1: r("Cross", "go", [3, 2], [26, 5]), WR2: r("Cross", "go", [3, 3.5], [26, 6.5]), SLOT: r("Corner", "go", [0, 10], [-6, 19]), TE: r("Sit", "sit", [0, 8]), RB: r("Wheel", "go", [-5, 1], [-7, 14]) },
  },
  {
    id: "verts",
    kind: "pass",
    cat: "deep",
    name: "Verticals",
    note: "Everybody deep. Find the one they can't cover.",
    read: "SLOT",
    routes: { WR1: r("Go", "go", [0, 40]), WR2: r("Go", "go", [0, 40]), SLOT: r("Seam", "go", [2, 10], [2, 40]), TE: r("Seam", "go", [-1, 10], [-1, 40]), RB: r("Check", "sit", [-3, 3]) },
  },
  {
    id: "curls",
    kind: "pass",
    cat: "medium",
    name: "Curl-Flat",
    note: "Receivers stop at 12 and turn. Beats soft zones.",
    read: "WR1",
    routes: { WR1: r("Curl", "sit", [0, 13], [1.5, 11.5]), WR2: r("Curl", "sit", [0, 13], [1.5, 11.5]), SLOT: r("Flat", "go", [-4, 2], [-8, 3]), TE: r("Hook", "sit", [0, 7]), RB: r("Flat", "go", [-4, 0], [-9, 2]) },
  },
  {
    id: "smash",
    kind: "pass",
    cat: "medium",
    name: "Smash",
    note: "Corner route over a hitch. Makes the corner choose.",
    read: "SLOT",
    routes: { WR1: r("Hitch", "sit", [0, 6], [0.5, 5]), WR2: r("Hitch", "sit", [0, 6], [0.5, 5]), SLOT: r("Corner", "go", [0, 10], [-7, 20]), TE: r("Dig", "go", [0, 10], [-12, 11]), RB: r("Check", "sit", [-3, 3]) },
  },
  {
    id: "stick",
    kind: "pass",
    cat: "short",
    name: "Stick",
    note: "Tight end sits at 5, the slot runs to the flat. Take what's open.",
    read: "TE",
    routes: { TE: r("Stick", "sit", [0, 5.5]), SLOT: r("Flat", "go", [-3, 2], [-7, 3]), WR2: r("Go", "go", [0, 40]), WR1: r("Slant", "go", [0, 3], [9, 10]), RB: r("Swing", "go", [4, 0], [9, 2]) },
  },
  {
    id: "drive",
    kind: "pass",
    cat: "short",
    name: "Drive",
    note: "A shallow crosser under a dig. Hit the drag on the run.",
    read: "WR1",
    routes: { WR1: r("Drag", "go", [2, 2], [22, 4]), TE: r("Dig", "go", [0, 10], [12, 10.5]), SLOT: r("Corner", "go", [0, 10], [-6, 19]), WR2: r("Go", "go", [0, 40]), RB: r("Check", "sit", [-3, 3]) },
  },
  {
    id: "dagger",
    kind: "pass",
    cat: "medium",
    name: "Dagger",
    note: "The seam clears out the safety, the dig comes in behind it.",
    read: "WR2",
    routes: { WR2: r("Dig", "go", [0, 13], [14, 14]), SLOT: r("Seam", "go", [1, 40]), WR1: r("Drag", "go", [2, 2], [20, 4]), TE: r("Flat", "go", [-3, 2], [-8, 3]), RB: r("Check", "sit", [3, 3]) },
  },
  {
    id: "flood",
    kind: "pass",
    cat: "medium",
    name: "Flood",
    note: "Three levels to the right: deep, the out at 12, the flat.",
    read: "SLOT",
    routes: { SLOT: r("Out", "go", [0, 12], [-7, 12.5]), WR2: r("Go", "go", [0, 40]), TE: r("Flat", "go", [-3, 2], [-9, 3]), WR1: r("Post", "go", [0, 12], [8, 26]), RB: r("Check", "sit", [3, 3]) },
  },
  {
    id: "ycross",
    kind: "pass",
    cat: "medium",
    name: "Y-Cross",
    note: "The tight end crosses the whole field at 15. Beats man.",
    read: "TE",
    routes: { TE: r("Cross", "go", [0, 7], [20, 16]), WR1: r("Go", "go", [0, 40]), WR2: r("Curl", "sit", [0, 13], [1.5, 11.5]), SLOT: r("Flat", "go", [-3, 2], [-7, 3]), RB: r("Swing", "go", [4, 0], [9, 2]) },
  },
  {
    id: "mills",
    kind: "pass",
    cat: "deep",
    name: "Mills",
    note: "Two posts over a dig. If the safety jumps the dig, throw the post.",
    read: "WR1",
    routes: { WR1: r("Post", "go", [0, 14], [10, 32]), WR2: r("Post", "go", [0, 14], [10, 32]), SLOT: r("Dig", "go", [0, 12], [14, 12.5]), TE: r("Sit", "sit", [0, 5]), RB: r("Check", "sit", [3, 3]) },
  },
  {
    id: "shot",
    kind: "pass",
    cat: "deep",
    name: "Max Shot",
    note: "Seven stay in to block. Three go deep. Give it time.",
    read: "WR1",
    routes: { WR1: r("Deep over", "go", [0, 10], [24, 26]), WR2: r("Go", "go", [0, 40]), SLOT: r("Post", "go", [0, 12], [8, 30]) },
  },
  {
    id: "wheel",
    kind: "pass",
    cat: "deep",
    name: "Post-Wheel",
    note: "The post pulls the corner inside, the back wheels up the sideline.",
    read: "RB",
    routes: { RB: r("Wheel", "go", [9, -0.5], [15, 4], [16, 34]), WR1: r("Post", "go", [0, 10], [9, 28]), WR2: r("Go", "go", [0, 40]), SLOT: r("In", "go", [0, 10], [12, 10.5]), TE: r("Flat", "go", [-3, 2], [-8, 3]) },
  },
  {
    id: "hitches",
    kind: "pass",
    cat: "short",
    name: "Hitches",
    note: "Everybody stops at five yards and turns. Throw it on time to whoever has room.",
    read: "WR1",
    routes: { WR1: r("Hitch", "sit", [0, 6], [0.8, 5]), WR2: r("Hitch", "sit", [0, 6], [0.8, 5]), SLOT: r("Hitch", "sit", [0, 5], [1, 4.2]), TE: r("Sit", "sit", [0, 7]), RB: r("Swing", "go", [-4, 0], [-9, 2]) },
  },
  {
    id: "outs",
    kind: "pass",
    cat: "short",
    name: "Quick Outs",
    note: "The slot breaks to the sideline under a clear-out. Beats off coverage.",
    read: "SLOT",
    routes: { WR1: r("Hitch", "sit", [0, 6], [0.8, 5]), WR2: r("Go", "go", [0, 40]), SLOT: r("Out", "go", [0, 5], [-5, 5.5]), TE: r("Over", "go", [0, 5], [8, 7]), RB: r("Flat", "go", [3, 0], [9, 2]) },
  },
  {
    id: "texas",
    kind: "pass",
    cat: "short",
    name: "Texas",
    note: "The back starts wide, then cuts back inside the linebacker. Easy yards against man.",
    read: "RB",
    routes: { WR1: r("In", "go", [0, 12], [10, 12.5]), WR2: r("Go", "go", [0, 40]), SLOT: r("Out", "go", [0, 8], [-5, 8.5]), TE: r("Cross", "go", [2, 4], [18, 7]), RB: r("Angle", "go", [-4, 1.5], [3, 8]) },
  },
  {
    id: "levels",
    kind: "pass",
    cat: "medium",
    name: "Levels",
    note: "Two in-breakers at different depths on the same side. The linebacker can only take one.",
    read: "WR2",
    routes: { WR1: r("Go", "go", [0, 40]), WR2: r("In", "go", [0, 5], [14, 5.5]), SLOT: r("Dig", "go", [0, 11], [13, 11.5]), TE: r("Flat", "go", [-3, 2], [-9, 3]), RB: r("Swing", "go", [-4, 0], [-9, 2]) },
  },
  {
    id: "comebacks",
    kind: "pass",
    cat: "medium",
    name: "Comebacks",
    note: "Outside receivers sell deep, then stop and come back. Punishes a corner who bails.",
    read: "WR1",
    routes: { WR1: r("Comeback", "sit", [0, 13], [-1.5, 11]), WR2: r("Comeback", "sit", [0, 13], [-1.5, 11]), SLOT: r("Seam", "go", [0, 30]), TE: r("Sit", "sit", [0, 8]), RB: r("Flat", "go", [3, 0], [9, 2]) },
  },
];

export const RUN_PLAYS: Play[] = [
  { id: "iz", kind: "run", cat: "inside", name: "Inside Zone", note: "Downhill behind the guards. Find the crease and go.", routes: {}, run: { carrier: "RB", mesh: [21.2, -4.4], aim: [19.5, 1.5] } },
  { id: "dive", kind: "run", cat: "inside", name: "Dive", note: "Straight ahead, right now. Short yardage.", routes: {}, run: { carrier: "RB", mesh: [21.8, -3.6], aim: [21.4, 1.5] } },
  { id: "power", kind: "run", cat: "inside", name: "Power", note: "Off the right tackle, behind the tight end.", routes: {}, run: { carrier: "RB", mesh: [22.2, -4.3], aim: [24.3, 1.5] } },
  { id: "draw", kind: "run", cat: "inside", name: "Draw", note: "Looks like a pass. The rush comes up the field and he slips under it.", routes: {}, run: { carrier: "RB", mesh: [21.4, -4.6], aim: [20, 1.5], delay: 0.3, fake: 0.95 } },
  { id: "toss", kind: "run", cat: "outside", name: "Toss Sweep", note: "Pitch to the right edge. Turn the corner.", routes: {}, run: { carrier: "RB", mesh: [23.6, -4.8], aim: [33.5, 0.5], toss: true } },
  { id: "stretch", kind: "run", cat: "outside", name: "Stretch", note: "Run wide right with the line, then cut it up when a lane opens.", routes: {}, run: { carrier: "RB", mesh: [22.8, -4.2], aim: [29.5, 0.8] } },
  { id: "counter", kind: "run", cat: "outside", name: "Counter", note: "One step left, then back to the right. Freezes the linebackers.", routes: {}, run: { carrier: "RB", via: [21.4, -5], mesh: [22.6, -4.3], aim: [31, 0.8], fake: 0.6 } },
  { id: "tossl", kind: "run", cat: "outside", name: "Toss Left", note: "Pitch to the left edge, the short side of the formation.", routes: {}, run: { carrier: "RB", mesh: [19, -5.2], aim: [6.5, 0.5], toss: true } },
  { id: "stretchl", kind: "run", cat: "outside", name: "Stretch Left", note: "Run wide left with the line, then cut it up when a lane opens.", routes: {}, run: { carrier: "RB", mesh: [19.6, -4.4], aim: [10.5, 0.8] } },
  { id: "jet", kind: "run", cat: "outside", name: "Jet Sweep", note: "Receiver motions in and takes it around the right end.", routes: {}, motion: { slot: "WR1", to: [14.5, -4] }, run: { carrier: "WR1", mesh: [19.4, -4.2], aim: [33.5, 1] } },
];

export const SCREEN_PLAYS: Play[] = [
  {
    id: "rbscreen",
    kind: "screen",
    cat: "screen",
    name: "RB Screen",
    note: "Let the rush come, dump it to the back behind three linemen.",
    read: "RB",
    routes: { RB: r("Screen", "sit", [5, -0.4], [10.5, -0.8]), WR2: r("Go", "go", [0, 40]), SLOT: r("Slant", "go", [0, 3], [9, 10]) },
    screen: { release: 0.6, linemen: [0, 1, 2], spot: [12.5, -2.5] },
  },
  {
    id: "bubble",
    kind: "screen",
    cat: "screen",
    name: "Bubble",
    note: "Quick throw to the slot behind two blockers.",
    read: "SLOT",
    routes: { SLOT: r("Bubble", "sit", [-3, -1.3]), WR1: r("Slant", "go", [0, 3], [9, 10]), RB: r("Swing", "go", [4, 0], [9, 2]) },
  },
  {
    id: "tunnel",
    kind: "screen",
    cat: "screen",
    name: "Tunnel Screen",
    note: "The outside receiver comes back inside behind two linemen.",
    read: "WR1",
    routes: { WR1: r("Tunnel", "sit", [4.5, -1.2]), WR2: r("Go", "go", [0, 40]), SLOT: r("Go", "go", [0, 40]) },
    screen: { release: 0.45, linemen: [0, 1], spot: [10.5, -0.5] },
  },
  {
    id: "tescreen",
    kind: "screen",
    cat: "screen",
    name: "TE Screen",
    note: "The tight end blocks, then slips out to the right with a convoy.",
    read: "TE",
    routes: { TE: r("Slip", "sit", [0, 0.3], [-3.5, -1.6]), WR1: r("Go", "go", [0, 40]), RB: r("Swing", "go", [4, 0], [9, 2]) },
    screen: { release: 0.6, linemen: [3, 4], spot: [27.5, -1] },
  },
];

/** Motions you can add to a play before the snap. */
export const MOTIONS: { id: string; name: string; motion: Motion | null }[] = [
  { id: "none", name: "None", motion: null },
  { id: "slotin", name: "Slot in tight", motion: { slot: "SLOT", to: [27.2, -1.2] } },
  { id: "slot", name: "Slot across", motion: { slot: "SLOT", to: [13.5, -1.4] } },
  { id: "rb", name: "Back wide", motion: { slot: "RB", to: [31.5, -1.6] } },
  { id: "te", name: "TE across", motion: { slot: "TE", to: [14.8, -0.6] } },
  { id: "wr", name: "WR in tight", motion: { slot: "WR2", to: [29.5, -1.2] } },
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
