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

export interface PassPlay {
  id: string;
  name: string;
  note: string;
  /** First read. */
  read: Slot;
  routes: Record<Slot, Route>;
}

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

export const PASS_PLAYS: PassPlay[] = [
  {
    id: "slants",
    name: "Slants",
    note: "Quick in-breakers. Beats the blitz and off coverage.",
    read: "WR1",
    routes: { WR1: r("Slant", "go", [0, 3], [9, 10]), WR2: r("Slant", "go", [0, 3], [9, 10]), SLOT: r("Flat", "go", [-4, 2], [-8, 3]), TE: r("Stick", "sit", [0, 6]), RB: r("Swing", "go", [-4, 0], [-9, 2]) },
  },
  {
    id: "mesh",
    name: "Mesh",
    note: "Two crossers rub off each other. Great against man.",
    read: "WR2",
    routes: { WR1: r("Cross", "go", [3, 2], [26, 5]), WR2: r("Cross", "go", [3, 3.5], [26, 6.5]), SLOT: r("Corner", "go", [0, 10], [-6, 19]), TE: r("Sit", "sit", [0, 8]), RB: r("Wheel", "go", [-5, 1], [-7, 14]) },
  },
  {
    id: "verts",
    name: "Four Verticals",
    note: "Everybody deep. Find the one the safeties can't cover.",
    read: "SLOT",
    routes: { WR1: r("Go", "go", [0, 40]), WR2: r("Go", "go", [0, 40]), SLOT: r("Seam", "go", [2, 10], [2, 40]), TE: r("Seam", "go", [-1, 10], [-1, 40]), RB: r("Check", "sit", [-3, 3]) },
  },
  {
    id: "curls",
    name: "Curl-Flat",
    note: "Receivers stop at 12 and turn. Beats soft zones.",
    read: "WR1",
    routes: { WR1: r("Curl", "sit", [0, 13], [1.5, 11.5]), WR2: r("Curl", "sit", [0, 13], [1.5, 11.5]), SLOT: r("Flat", "go", [-4, 2], [-8, 3]), TE: r("Hook", "sit", [0, 7]), RB: r("Flat", "go", [-4, 0], [-9, 2]) },
  },
  {
    id: "smash",
    name: "Smash",
    note: "Corner route over a short hitch. Makes the corner choose.",
    read: "SLOT",
    routes: { WR1: r("Hitch", "sit", [0, 6], [0.5, 5]), WR2: r("Hitch", "sit", [0, 6], [0.5, 5]), SLOT: r("Corner", "go", [0, 10], [-7, 20]), TE: r("Dig", "go", [0, 10], [-12, 11]), RB: r("Check", "sit", [-3, 3]) },
  },
];

export type DefLook = "man" | "zone" | "deep" | "blitz";
export const DEF_LOOKS: DefLook[] = ["man", "zone", "deep", "blitz"];
export const LOOK_NAME: Record<DefLook, string> = { man: "Man coverage", zone: "Zone (3 deep)", deep: "Deep zone (4 deep)", blitz: "Blitz" };

/** Zone spots by defender role for each zone look: [x, y, deep?]. */
export const ZONES: Record<"zone" | "deep", Record<string, [number, number, boolean]>> = {
  zone: { CB1: [6, 13, true], CB2: [34, 13, true], S1: [MID, 16, true], S2: [7, 5, false], CB3: [32, 6, false], LB1: [15, 6, false], LB2: [25, 6, false] },
  deep: { CB1: [5, 13, true], CB2: [35, 13, true], S1: [14, 16, true], S2: [26, 16, true], CB3: [31, 6, false], LB1: [13, 6, false], LB2: [21.5, 6, false] },
};
