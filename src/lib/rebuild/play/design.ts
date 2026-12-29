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
  /** A double move off this route: it only works if the corner bites on the first cut, and he bites more often when he has been seeing the real one. */
  double?: "Slant" | "Out";
}

/** A handoff or toss: who gets it, where the exchange happens and where the run is aimed. */
export interface RunDesign {
  /** "QB" = the quarterback keeps it (a sneak, a draw). */
  carrier: Slot | "QB";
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

/** Where everybody lines up. Under center the quarterback takes the snap from the line, so he drops (or turns and hands off). */
export type FormId = "spread" | "trips" | "ace" | "empty" | "bunch" | "heavy" | "iform" | "twote";
export type Spots = Record<Slot | "QB", [number, number]>;
export interface Formation {
  id: FormId;
  name: string;
  hint: string;
  at: Spots;
  under?: boolean;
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
  /** Formation (spread when not given). */
  form?: FormId;
  /** Play action: a fake handoff first. Linebackers who buy it are late getting back. */
  pa?: boolean;
  /** Turned around left to right (flipPlay). */
  flip?: boolean;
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

/** The formations, in the order the call sheet lists them. Spread is the one every older play uses. */
export const FORMS: Formation[] = [
  { id: "spread", name: "Spread", hint: "Two receivers wide, one in the slot. Balanced.", at: ALIGN },
  { id: "trips", name: "Trips", hint: "Three receivers to one side.", at: { WR1: [4, -0.5], WR2: [36, -1.2], SLOT: [31.6, -0.5], TE: [27.4, -1.2], RB: [17.4, -5], QB: [MID, -5] } },
  { id: "bunch", name: "Bunch", hint: "Three receivers packed together. They rub defenders off each other.", at: { WR1: [4, -0.5], WR2: [31.4, -1.4], SLOT: [29.2, -0.5], TE: [27, -1.4], RB: [17.4, -5], QB: [MID, -5] } },
  { id: "empty", name: "Empty", hint: "Five receivers out, nobody left to block.", at: { WR1: [4, -0.5], WR2: [36, -0.5], SLOT: [31, -1.2], TE: [26.6, -1], RB: [10, -1.2], QB: [MID, -5] } },
  { id: "ace", name: "Singleback", hint: "Under center. The home of the run and the play fake.", under: true, at: { WR1: [5, -0.5], WR2: [35, -0.5], SLOT: [10.5, -1.2], TE: [25.2, -0.6], RB: [MID, -6.6], QB: [MID, -1.3] } },
  { id: "heavy", name: "Goal line", hint: "Everyone in tight. For a yard or two.", under: true, at: { WR1: [12.6, -1.2], WR2: [27.8, -1.2], SLOT: [14.8, -0.6], TE: [25.2, -0.6], RB: [MID, -6.2], QB: [MID, -1.3] } },
];
/**
 * Two more, with men of their own in the slot's place: a fullback, a second tight end. Only where the game brings those men (PlaySim `men`: a franchise or Play Now against the computer, the new look).
 * Kept apart from FORMS and ALL_PLAYS, so every other game draws, calls and rolls exactly as it did.
 */
export const EXTRA_FORMS: Formation[] = [
  { id: "iform", name: "I-form", hint: "A fullback leads the back through the hole.", under: true, at: { WR1: [5, -0.5], WR2: [35, -0.5], SLOT: [21.9, -4.3], TE: [25.2, -0.6], RB: [19.2, -6.7], QB: [MID, -1.3] } },
  { id: "twote", name: "Two tight ends", hint: "A tight end on each side. Strong to both, and both go out for passes.", under: true, at: { WR1: [5, -0.5], WR2: [35, -0.5], SLOT: [14.8, -0.6], TE: [25.2, -0.6], RB: [MID, -6.6], QB: [MID, -1.3] } },
];
const FORM_BY = Object.fromEntries([...FORMS, ...EXTRA_FORMS].map((f) => [f.id, f])) as Record<FormId, Formation>;
/** Who is out there in the slot's place. A change at the line can only be to a play for the same men. */
export const groupOf = (p: Play): "wr" | "fb" | "te" => (p.form === "iform" ? "fb" : p.form === "twote" ? "te" : "wr");
export const formOf = (p: Play): Formation => FORM_BY[p.form ?? "spread"];
const mx = (x: number) => Math.round((FIELD_W - x) * 100) / 100;
/** Where a play lines everybody up, turned around when the play is flipped. */
export function spotsOf(p: Play): Spots {
  const at = formOf(p).at;
  if (!p.flip) return at;
  return Object.fromEntries(Object.entries(at).map(([k, [x, y]]) => [k, [mx(x), y]])) as Spots;
}
/** The same play run the other way: every spot is mirrored (routes turn around by themselves, they run "in" and "out"). */
export function flipPlay(p: Play): Play {
  const m = ([x, y]: [number, number]): [number, number] => [mx(x), y];
  return {
    ...p,
    flip: !p.flip,
    ...(p.run ? { run: { ...p.run, mesh: m(p.run.mesh), aim: m(p.run.aim), ...(p.run.start ? { start: m(p.run.start) } : {}), ...(p.run.via ? { via: m(p.run.via) } : {}) } } : {}),
    ...(p.screen ? { screen: { ...p.screen, spot: m(p.screen.spot), linemen: p.screen.linemen.map((i) => 4 - i) } } : {}),
    ...(p.motion ? { motion: { ...p.motion, to: m(p.motion.to) } } : {}),
  };
}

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

  // ---- added Dec 22, 2026: trips, bunch, empty, singleback and goal line
  { id: "snag", kind: "pass", cat: "short", form: "bunch", name: "Snag", note: "The inside man sits at 5 while the corner route and the flat stretch his defender both ways.", read: "SLOT",
    routes: { SLOT: r("Snag", "sit", [0, 3], [2.5, 5.5]), WR2: r("Corner", "go", [1, 10], [-6, 19]), TE: r("Flat", "go", [-3, 2], [-9, 3]), WR1: r("Slant", "go", [0, 3], [9, 10]), RB: r("Check", "sit", [-3, 3]) } },
  { id: "spacing", kind: "pass", cat: "short", form: "trips", name: "Spacing", note: "Three sit down at six yards across the field. A zone can't cover all three spots.", read: "SLOT",
    routes: { WR2: r("Hitch", "sit", [0, 6.5], [0.8, 5.5]), SLOT: r("Sit", "sit", [2.5, 6]), TE: r("Over", "sit", [5, 6]), WR1: r("Slant", "go", [0, 3], [9, 10]), RB: r("Swing", "go", [-4, 0], [-9, 2]) } },
  { id: "rub", kind: "pass", cat: "short", form: "bunch", name: "Bunch Rub", note: "The outside man runs under a pick and out to the flat. Built for man coverage near the goal line.", read: "WR2",
    routes: { WR2: r("Under", "go", [2, 1.5], [14, 3.5]), SLOT: r("Fade", "go", [-1, 5], [-5, 16]), TE: r("Out", "go", [-1, 4], [-9, 4.5]), WR1: r("Slant", "go", [0, 3], [9, 10]), RB: r("Check", "sit", [-3, 3]) } },
  { id: "dslants", kind: "pass", cat: "short", form: "empty", name: "Double Slants", note: "Slants on both sides with nobody in the backfield. The ball has to be out fast.", read: "SLOT",
    routes: { WR1: r("Slant", "go", [0, 3], [9, 10]), RB: r("Slant", "go", [0, 2.5], [8, 8]), WR2: r("Slant", "go", [0, 4], [9, 11]), SLOT: r("Slant", "go", [0, 2.5], [8, 8]), TE: r("Sit", "sit", [0, 7]) } },
  { id: "tepop", kind: "pass", cat: "short", form: "heavy", pa: true, name: "TE Pop", note: "Everyone looks like a run block, then the tight end slips behind the linebackers.", read: "TE",
    routes: { TE: r("Pop", "go", [0, 2], [3, 9]), WR2: r("Flat", "go", [-3, 1.5], [-9, 3]), WR1: r("Corner", "go", [0, 7], [-6, 14]) } },
  { id: "tripsquick", kind: "pass", cat: "short", form: "trips", name: "Trips Outs", note: "The two inside men break out at five and the sideline man clears. Pick the leverage.", read: "SLOT",
    routes: { WR2: r("Go", "go", [0, 40]), SLOT: r("Out", "go", [0, 5], [-6, 5.5]), TE: r("Out", "go", [0, 3], [-9, 3.5]), WR1: r("Hitch", "sit", [0, 6], [0.8, 5]), RB: r("Check", "sit", [-3, 3]) } },
  { id: "sail", kind: "pass", cat: "medium", form: "trips", name: "Sail", note: "Trips floods one side: deep, the sail route at 14, the flat. Read it top to bottom.", read: "SLOT",
    routes: { WR2: r("Go", "go", [0, 40]), SLOT: r("Sail", "go", [0, 11], [-8, 15]), TE: r("Flat", "go", [-3, 2], [-9, 3]), WR1: r("Dig", "go", [0, 12], [14, 13]), RB: r("Check", "sit", [3, 3]) } },
  { id: "pacross", kind: "pass", cat: "medium", form: "ace", pa: true, name: "PA Crossers", note: "Fake the run, then two crossers run into the space the linebackers left.", read: "TE",
    routes: { TE: r("Cross", "go", [0, 7], [20, 15]), WR1: r("Post", "go", [0, 13], [8, 30]), WR2: r("Comeback", "sit", [0, 14], [-1.5, 12]), SLOT: r("Drag", "go", [2, 2], [22, 5]), RB: r("Check", "sit", [3, 8]) } },
  { id: "doublein", kind: "pass", cat: "medium", form: "ace", name: "Double In", note: "Both outside men break in at 12. Throw behind the linebackers, in front of the safety.", read: "WR2",
    routes: { WR1: r("In", "go", [0, 12], [13, 12.5]), WR2: r("In", "go", [0, 12], [13, 12.5]), SLOT: r("Seam", "go", [0, 34]), TE: r("Flat", "go", [-3, 2], [-9, 3]), RB: r("Check", "sit", [-3, 8]) } },
  { id: "bunchcorner", kind: "pass", cat: "medium", form: "bunch", name: "Bunch Corner", note: "The corner route comes free off the pack while the under man holds the flat defender.", read: "SLOT",
    routes: { SLOT: r("Corner", "go", [0, 10], [-9, 19]), WR2: r("Dig", "go", [0, 10], [13, 11]), TE: r("Flat", "go", [-3, 2], [-10, 3]), WR1: r("Go", "go", [0, 40]), RB: r("Swing", "go", [-4, 0], [-9, 2]) } },
  { id: "emptyopt", kind: "pass", cat: "medium", form: "empty", name: "Empty Digs", note: "Five out. The dig sits behind two short routes that pull the linebackers up.", read: "WR2",
    routes: { WR2: r("Dig", "go", [0, 12], [14, 13]), SLOT: r("Hitch", "sit", [0, 6], [0.8, 5]), TE: r("Sit", "sit", [0, 5]), RB: r("Out", "go", [0, 6], [-5, 6.5]), WR1: r("Go", "go", [0, 40]) } },
  { id: "boot", kind: "pass", cat: "medium", form: "ace", pa: true, name: "Boot Flood", note: "Fake one way, throw the other: a drag, an out and a post all coming open on the left.", read: "SLOT",
    routes: { TE: r("Drag", "go", [2, 2], [20, 6]), SLOT: r("Out", "go", [0, 11], [-7, 12]), WR1: r("Post", "go", [0, 12], [9, 30]), WR2: r("Dig", "go", [0, 13], [14, 14]) } },
  { id: "yankee", kind: "pass", cat: "deep", form: "ace", pa: true, name: "Yankee", note: "Play fake, a post over the top and a deep crosser under it. One safety can't have both.", read: "WR2",
    routes: { WR1: r("Post", "go", [0, 14], [9, 34]), WR2: r("Deep over", "go", [0, 10], [22, 23]), TE: r("Check", "sit", [-2, 5]) } },
  { id: "pashot", kind: "pass", cat: "deep", form: "ace", pa: true, name: "PA Shot", note: "It looks just like Duo. Then the slot runs right past everyone who came up for it.", read: "SLOT",
    routes: { SLOT: r("Seam", "go", [2, 10], [3, 40]), WR1: r("Comeback", "sit", [0, 15], [-1.5, 13]), WR2: r("Go", "go", [0, 40]), RB: r("Flat", "go", [4, 2], [11, 6]) } },
  { id: "switchverts", kind: "pass", cat: "deep", form: "trips", name: "Switch Verts", note: "The outside two trade lanes on the way up. Man defenders run into each other.", read: "SLOT",
    routes: { WR2: r("Switch in", "go", [4.5, 7], [6, 40]), SLOT: r("Switch out", "go", [-3.4, 7], [-3.8, 40]), TE: r("Hook", "sit", [3, 10], [3.6, 9]), WR1: r("Go", "go", [0, 40]), RB: r("Check", "sit", [-3, 3]) } },
  { id: "sluggo", kind: "pass", cat: "deep", name: "Sluggo", note: "Slant, then go. If they've been sitting on your slants this is the answer.", read: "WR1",
    routes: { WR1: { ...r("Slant & go", "go", [0, 4], [2, 6.5], [1.2, 40]), double: "Slant" }, WR2: r("Post", "go", [0, 12], [8, 30]), SLOT: r("Dig", "go", [0, 12], [13, 12.5]), TE: r("Flat", "go", [-3, 2], [-8, 3]), RB: r("Check", "sit", [-3, 3]) } },
  { id: "outup", kind: "pass", cat: "deep", form: "trips", name: "Out & Up", note: "Sell the quick out, then turn it up the sideline past a corner who bites.", read: "SLOT",
    routes: { SLOT: { ...r("Out & up", "go", [0, 5], [-3.5, 6.5], [-4, 40]), double: "Out" }, WR2: r("Post", "go", [0, 10], [10, 26]), TE: r("Sit", "sit", [2, 6]), WR1: r("Dig", "go", [0, 12], [14, 13]), RB: r("Check", "sit", [-3, 3]) } },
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
  { id: "duo", kind: "run", cat: "inside", form: "ace", name: "Duo", note: "Two double teams and a back coming downhill. Press the line, then pick a side.", routes: {}, run: { carrier: "RB", mesh: [20.6, -4], aim: [21.2, 1.5] } },
  { id: "cutback", kind: "run", cat: "inside", form: "ace", name: "Split Zone", note: "Everybody flows right and the back cuts it behind them.", routes: {}, run: { carrier: "RB", mesh: [20.6, -4], aim: [18.6, 1.5], fake: 0.16 } },
  { id: "slam", kind: "run", cat: "inside", form: "heavy", name: "Slam", note: "Nine men blocking for one yard. Put your head down.", routes: {}, run: { carrier: "RB", mesh: [20.7, -3.6], aim: [22.4, 1.5] } },
  { id: "tripsdraw", kind: "run", cat: "inside", form: "trips", name: "Trips Draw", note: "Three receivers pull the defense wide, then the back slips up the middle.", routes: {}, run: { carrier: "RB", mesh: [18.8, -4.6], aim: [20, 1.5], delay: 0.3, fake: 0.8 } },
  { id: "sneak", kind: "run", cat: "inside", form: "heavy", name: "QB Sneak", note: "The quarterback follows his center. A yard, maybe two.", routes: {}, run: { carrier: "QB", mesh: [20, -1.3], aim: [20.8, 1.5] } },
  { id: "qbdraw", kind: "run", cat: "inside", form: "empty", name: "QB Draw", note: "Nobody in the backfield, so nobody expects a run. The quarterback takes off up the middle.", routes: {}, run: { carrier: "QB", mesh: [20, -5], aim: [20, 1.5], delay: 0.35, fake: 0.95 } },
  { id: "widezone", kind: "run", cat: "outside", form: "ace", name: "Wide Zone", note: "The whole line runs right. Stay patient and cut it up when it opens.", routes: {}, run: { carrier: "RB", mesh: [21.4, -4.3], aim: [27.4, 0.9], fake: 0.16 } },
  { id: "cracktoss", kind: "run", cat: "outside", form: "bunch", name: "Crack Toss", note: "The bunch blocks down on the edge and the back runs around all of it.", routes: {}, run: { carrier: "RB", start: [22.6, -5], mesh: [23.8, -4.8], aim: [34, 0.5], toss: true, fake: 0.12 } },
  { id: "endaround", kind: "run", cat: "outside", form: "ace", name: "End Around", note: "Looks like a run up the middle, but the slot already has it going the other way.", routes: {}, motion: { slot: "SLOT", to: [15.5, -3.6] }, run: { carrier: "SLOT", mesh: [19.6, -3.6], aim: [33.5, 1], fake: 0.15 } },
  { id: "tripssweep", kind: "run", cat: "outside", form: "trips", name: "Trips Sweep", note: "Run it behind three receivers who are already outside to block.", routes: {}, run: { carrier: "RB", start: [22.6, -5], mesh: [23, -4.4], aim: [31.5, 0.7], fake: 0.02 } },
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
  { id: "tripsbubble", kind: "screen", cat: "screen", form: "trips", name: "Trips Bubble", note: "Out to the wide man fast with two blockers right in front of him.", read: "WR2",
    routes: { WR2: r("Bubble", "sit", [-1.5, -1]), WR1: r("Slant", "go", [0, 3], [9, 10]), RB: r("Swing", "go", [-4, 0], [-9, 2]) } },
  { id: "smoke", kind: "screen", cat: "screen", name: "Smoke", note: "One step and throw. Free yards when the corner is playing way off.", read: "WR1",
    routes: { WR1: r("Smoke", "sit", [0.8, -0.8]), WR2: r("Go", "go", [0, 40]), SLOT: r("Slant", "go", [0, 3], [9, 10]) } },
  { id: "midscreen", kind: "screen", cat: "screen", form: "empty", name: "Middle Screen", note: "Five wide, then the tight end turns around behind three linemen in the middle.", read: "TE",
    routes: { TE: r("Middle", "sit", [3.4, -1.4]), WR1: r("Go", "go", [0, 40]), WR2: r("Go", "go", [0, 40]), SLOT: r("Go", "go", [0, 40]), RB: r("Go", "go", [0, 40]) },
    screen: { release: 0.55, linemen: [2, 3, 4], spot: [22.5, 0] } },
  { id: "pascreen", kind: "screen", cat: "screen", form: "ace", pa: true, name: "PA Screen", note: "Fake it right, turn around and dump it left to the back with a wall in front.", read: "RB",
    routes: { RB: r("Screen", "sit", [-4, 1.6], [-9, 3.6]), WR1: r("Go", "go", [0, 40]), WR2: r("Go", "go", [0, 40]), SLOT: r("Seam", "go", [0, 34]) },
    screen: { release: 0.75, linemen: [0, 1, 2], spot: [11.5, -2] } },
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

/** Routes you can give a player before the snap (null = stay in and block). Order matters: online sends the position in this list, so only add to the end. */
export const HOT_ROUTES: { id: string; name: string; route: Route | null }[] = [
  { id: "go", name: "Go", route: r("Go", "go", [0, 40]) },
  { id: "slant", name: "Slant", route: r("Slant", "go", [0, 3], [9, 10]) },
  { id: "out", name: "Out", route: r("Out", "go", [0, 8], [-9, 8]) },
  { id: "in", name: "In", route: r("In", "go", [0, 10], [12, 10.5]) },
  { id: "curl", name: "Curl", route: r("Curl", "sit", [0, 12], [1.5, 10.5]) },
  { id: "drag", name: "Drag", route: r("Drag", "go", [2, 2], [22, 4]) },
  { id: "flat", name: "Flat", route: r("Flat", "go", [-4, 1.5], [-9, 2.5]) },
  { id: "block", name: "Block", route: null },
  { id: "post", name: "Post", route: r("Post", "go", [0, 12], [9, 28]) },
  { id: "corner", name: "Corner", route: r("Corner", "go", [0, 10], [-7, 20]) },
  { id: "hitch", name: "Hitch", route: r("Hitch", "sit", [0, 6], [0.6, 5]) },
  { id: "comeback", name: "Comeback", route: r("Comeback", "sit", [0, 14], [-1.5, 12]) },
  { id: "wheel", name: "Wheel", route: r("Wheel", "go", [-6, 1], [-8, 7], [-8.5, 34]) },
  { id: "angle", name: "Angle", route: r("Angle", "go", [-4, 5], [4, 11]) },
  { id: "swing", name: "Swing", route: r("Swing", "go", [-4, 0], [-9, 2]) },
  { id: "sitdown", name: "Sit", route: r("Sit", "sit", [0, 10]) },
];
/** Worth showing near the front of its section from here? (A goal line set at midfield or a go route from the 5 isn't.) */
export const fitsCat = (p: Play, togo: number, yl: number) => (p.form !== "heavy" || togo <= 3 || yl >= 92 || yl <= 3) && (p.cat !== "deep" || yl < 78);

export type Hot = Partial<Record<Slot, string>>;
export const SLOTS: Slot[] = ["WR1", "WR2", "SLOT", "TE", "RB"];
/** The eight routes offered to a player: a back gets back's routes, everyone else gets the route tree. */
export const hotFor = (slot: Slot) => (slot === "RB" ? ["block", "flat", "swing", "angle", "wheel", "sitdown", "go", "drag"] : ["go", "post", "corner", "in", "out", "slant", "curl", "drag", "hitch", "comeback", "flat", "block"]).map((id) => HOT_ROUTES.find((h) => h.id === id) as (typeof HOT_ROUTES)[number]);

/** Who stays in to help block. */
export type Protect = "base" | "back" | "max";
export const PROTECTS: { id: Protect; name: string; hint: string }[] = [
  { id: "base", name: "As drawn", hint: "Everyone runs his route" },
  { id: "back", name: "Back stays", hint: "The back picks up a blitzer" },
  { id: "max", name: "Max", hint: "Back and tight end both block" },
];

/** Everything the offense decides about one down. It travels between phones as `callCode`. */
export interface Call {
  play: Play;
  /** Id from MOTIONS. */
  motion: string;
  hot: Hot;
  protect: Protect;
}
export const callFor = (play: Play): Call => ({ play, motion: "none", hot: {}, protect: "base" });
/** The routes actually run: the play's, then the protection, then any hot routes on top. Null = he blocks. */
export function routesOf(c: Call): Partial<Record<Slot, Route>> {
  const out = { ...c.play.routes };
  if (c.play.kind === "run") return out;
  if (c.protect !== "base") delete out.RB;
  if (c.protect === "max") delete out.TE;
  for (const slot of SLOTS) {
    const id = c.hot[slot];
    const h = id ? HOT_ROUTES.find((x) => x.id === id) : undefined;
    if (!h) continue;
    if (h.route) out[slot] = h.route;
    else delete out[slot];
  }
  return out;
}
/** A call as one short string: play, flipped, motion, protection, hot routes (slot number + route letter). */
export const callCode = (c: Call): string => [c.play.id, c.play.flip ? "f" : "", c.motion === "none" ? "" : c.motion, c.protect === "base" ? "" : c.protect, SLOTS.map((s, i) => (c.hot[s] ? `${i}${String.fromCharCode(97 + HOT_ROUTES.findIndex((h) => h.id === c.hot[s]))}` : "")).join("")].join(".").replace(/\.+$/, "");
/** Read one back. Anything that isn't a real play is refused (null); anything else that isn't real is dropped. `extra`: the plays of EXTRA_FORMS count too (never online). */
export function readCall(code: string, extra = false): Call | null {
  const [id = "", f, motion, protect, hots = ""] = code.split(".");
  const base = extra ? playById(id) : ALL_PLAYS.find((p) => p.id === id);
  if (!base) return null;
  const hot: Hot = {};
  for (let i = 0; i + 1 < hots.length; i += 2) {
    const slot = SLOTS[Number(hots[i])];
    const h = HOT_ROUTES[hots.charCodeAt(i + 1) - 97];
    if (slot && h) hot[slot] = h.id;
  }
  return { play: f === "f" ? flipPlay(base) : base, motion: MOTIONS.some((m) => m.id === motion) ? (motion as string) : "none", protect: PROTECTS.some((p) => p.id === protect) ? (protect as Protect) : "base", hot };
}
/** The motions a play can use: not the designed runner's, and only where the formation leaves room. */
export function motionsFor(p: Play): typeof MOTIONS {
  if (p.motion) return [];
  const at = spotsOf(p);
  return MOTIONS.filter((m) => {
    if (!m.motion) return true;
    if (p.run?.carrier === m.motion.slot) return false;
    const to = motionTo(m.motion, p);
    // Somewhere new, and not on top of a teammate.
    return Math.abs(at[m.motion.slot][0] - to[0]) > 3 && SLOTS.every((s) => s === m.motion?.slot || Math.hypot(at[s][0] - to[0], at[s][1] - to[1]) > 1.4);
  });
}
/** Where a motion ends in this play (mirrored with the play). */
export const motionTo = (m: Motion, p: Play): [number, number] => (p.flip ? [mx(m.to[0]), m.to[1]] : m.to);

export const ALL_PLAYS: Play[] = [...PASS_PLAYS, ...RUN_PLAYS, ...SCREEN_PLAYS];

/** The plays of EXTRA_FORMS. */
export const FORM_PLAYS: Play[] = [
  { id: "iso", kind: "run", cat: "inside", form: "iform", name: "Iso", note: "The fullback goes first and takes the linebacker. Follow him.", routes: {}, run: { carrier: "RB", mesh: [20.4, -4], aim: [21.4, 1.5] } },
  { id: "leadpower", kind: "run", cat: "inside", form: "iform", name: "Lead Power", note: "Behind the fullback, off the right tackle.", routes: {}, run: { carrier: "RB", mesh: [21.8, -4], aim: [22.4, 1.5], fake: 0.25 } },
  { id: "weaklead", kind: "run", cat: "inside", form: "iform", name: "Weak Lead", note: "Away from the tight end, where they have fewer men.", routes: {}, run: { carrier: "RB", mesh: [19, -4.1], aim: [18.2, 1.5], fake: 0.36 } },
  { id: "fbdive", kind: "run", cat: "inside", form: "iform", name: "Fullback Dive", note: "The fullback gets it himself, right now. Short yardage.", routes: {}, run: { carrier: "SLOT", mesh: [21, -2.9], aim: [21.6, 1.4], fake: 0.15 } },
  { id: "leadtoss", kind: "run", cat: "outside", form: "iform", name: "Lead Toss", note: "Pitched wide, with the fullback out in front.", routes: {}, run: { carrier: "RB", mesh: [23.8, -5.2], aim: [30.5, 0.6], toss: true, fake: 0.5 } },
  { id: "fbflat", kind: "pass", cat: "short", form: "iform", name: "Fullback Flat", note: "Nobody looks at the fullback. He slips out to the right.", read: "SLOT",
    routes: { SLOT: r("Flat", "go", [-4, 4], [-9, 6.5]), TE: r("Corner", "go", [0, 9], [-6, 18]), WR2: r("Go", "go", [0, 40]), WR1: r("Slant", "go", [0, 3], [9, 10]) } },
  { id: "ipaflood", kind: "pass", cat: "medium", form: "iform", pa: true, name: "PA Flood", note: "Fake the lead run, then three of them at three depths on the right.", read: "TE",
    routes: { TE: r("Out", "go", [0, 11], [-9, 11.5]), SLOT: r("Flat", "go", [-4, 4], [-9, 6.5]), WR2: r("Go", "go", [0, 40]), WR1: r("Dig", "go", [0, 12], [14, 12.5]) } },
  { id: "ipapost", kind: "pass", cat: "deep", form: "iform", pa: true, name: "PA Post", note: "It looks like Iso until the receiver is past everybody. Two men stay in to block.", read: "WR1",
    routes: { WR1: r("Post", "go", [0, 13], [9, 30]), WR2: r("Comeback", "sit", [0, 15], [-1.5, 13]), TE: r("Drag", "go", [2, 2], [16, 5]) } },
  { id: "doubleteam", kind: "run", cat: "inside", form: "twote", name: "Double Team", note: "Straight at them, a tight end sealing each edge.", routes: {}, run: { carrier: "RB", mesh: [20, -4], aim: [19.2, 1.5] } },
  { id: "tepower", kind: "run", cat: "inside", form: "twote", name: "Tight End Power", note: "Left, behind the second tight end.", routes: {}, run: { carrier: "RB", mesh: [18.6, -4.2], aim: [15.8, 1.5] } },
  { id: "edgezone", kind: "run", cat: "outside", form: "twote", name: "Edge Zone", note: "Stretch it to the right end. Either side has a tight end to run behind.", routes: {}, run: { carrier: "RB", mesh: [21.4, -4.3], aim: [27.2, 0.9], fake: 0.12 } },
  { id: "doublestick", kind: "pass", cat: "short", form: "twote", name: "Double Stick", note: "Both tight ends turn at six yards. One of them is alone.", read: "TE",
    routes: { TE: r("Stick", "sit", [0, 6]), SLOT: r("Stick", "sit", [0, 6]), WR1: r("Slant", "go", [0, 3], [9, 10]), WR2: r("Slant", "go", [0, 3], [9, 10]), RB: r("Swing", "go", [4, 1.5], [9, 4]) } },
  { id: "tecross", kind: "pass", cat: "medium", form: "twote", pa: true, name: "Tight End Cross", note: "Play fake, then the two tight ends cross behind the linebackers.", read: "TE",
    routes: { TE: r("Cross", "go", [2, 7], [20, 11]), SLOT: r("Cross", "go", [2, 4], [20, 6.5]), WR1: r("Go", "go", [0, 40]), WR2: r("Comeback", "sit", [0, 14], [-1.5, 12]) } },
  { id: "twoseams", kind: "pass", cat: "deep", form: "twote", name: "Two Seams", note: "The tight ends run up both sides of the middle. One safety can't have both.", read: "TE",
    routes: { TE: r("Seam", "go", [-1, 10], [-1, 40]), SLOT: r("Seam", "go", [-1, 10], [-1, 40]), WR1: r("Comeback", "sit", [0, 14], [-1.5, 12]), WR2: r("Comeback", "sit", [0, 14], [-1.5, 12]), RB: r("Check", "sit", [-3, 7]) } },
];
/** A play by its id, these included. */
export const playById = (id: string): Play | undefined => ALL_PLAYS.find((p) => p.id === id) ?? FORM_PLAYS.find((p) => p.id === id);

/**
 * Defensive calls. The first four are the ones the computer uses (DEF_LOOKS: every balance number is measured
 * against them, so they never change); the rest are extra calls for a person on defense.
 */
export type DefLook = "man" | "zone" | "deep" | "blitz" | "cover2" | "twoman" | "zblitz" | "allout" | "box";
export const DEF_LOOKS: DefLook[] = ["man", "zone", "deep", "blitz"];
export const ALL_LOOKS: DefLook[] = ["zone", "cover2", "deep", "man", "twoman", "box", "blitz", "zblitz", "allout"];
export const LOOK_NAME: Record<DefLook, string> = { man: "Man coverage", zone: "Zone (3 deep)", deep: "Deep zone (4 deep)", blitz: "Blitz", cover2: "Cover 2", twoman: "Two-man", zblitz: "Zone blitz", allout: "All-out blitz", box: "Stack the box" };

type Zone = [number, number, boolean];
/** Zone spots by defender role for each zone look: [x, y, deep?]. */
export const ZONES: Partial<Record<DefLook, Record<string, Zone>>> = {
  zone: { CB1: [6, 13, true], CB2: [34, 13, true], S1: [MID, 16, true], S2: [7, 5, false], CB3: [32, 6, false], LB1: [15, 6, false], LB2: [25, 6, false] },
  deep: { CB1: [5, 13, true], CB2: [35, 13, true], S1: [14, 16, true], S2: [26, 16, true], CB3: [31, 6, false], LB1: [13, 6, false], LB2: [21.5, 6, false] },
  cover2: { CB1: [4.5, 5.5, false], CB2: [35.5, 5.5, false], S1: [11, 17, true], S2: [29, 17, true], CB3: [28.5, 7, false], LB1: [12.5, 7, false], LB2: [20, 8, false] },
  twoman: { S1: [11, 17, true], S2: [29, 17, true] },
  zblitz: { CB1: [6, 13, true], CB2: [34, 13, true], S1: [MID, 16, true], S2: [9, 6, false], CB3: [31, 6, false], LB1: [MID, 6, false] },
};
/** How each call plays: man or zone underneath, who rushes besides the four linemen, corners up at the line or off. */
export const LOOKS: Record<DefLook, { man: boolean; rush: string[]; press: boolean; S1: [number, number]; S2: [number, number] }> = {
  man: { man: true, rush: [], press: true, S1: [MID, 13], S2: [24, 9] },
  zone: { man: false, rush: [], press: false, S1: [MID, 13], S2: [9, 9] },
  deep: { man: false, rush: [], press: false, S1: [14, 13], S2: [26, 13] },
  blitz: { man: true, rush: ["LB1"], press: true, S1: [MID, 13], S2: [24, 9] },
  cover2: { man: false, rush: [], press: true, S1: [12, 13], S2: [28, 13] },
  twoman: { man: true, rush: [], press: true, S1: [12, 14], S2: [28, 14] },
  zblitz: { man: false, rush: ["LB2"], press: false, S1: [MID, 13], S2: [10, 8] },
  allout: { man: true, rush: ["LB1", "S2"], press: true, S1: [22, 8], S2: [13, 4.5] },
  box: { man: true, rush: [], press: true, S1: [MID, 11], S2: [20, 5] },
};
