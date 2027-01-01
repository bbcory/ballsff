/**
 * City · one town: Coral Street (corner.ts), the basketball part (hoops.ts) and the football part (football.ts) in one page, walked from one into the other with nothing loaded on the way.
 * One picture maker, one player: he keeps on what he put on at DRIP SHOP. Coral Street is there first and can be walked at once; the other two streets are
 * built behind it, then the football part. Where the streets meet is here, pure and tested (town.test.ts); the page is town-page.ts.
 */
import { softly } from "./soft";
import { takesSun } from "./sun";
import type * as THREE from "three";
import type { Picture } from "@/components/rebuild/nba/gameday/picture";

export type Part = "coral" | "hoops" | "field";
/** The street he is on: which (1 Hoops, 2 Gym, 3 football), its picture and ground, and the gate he stands at ("" none). */
export interface Spot {
  street: 1 | 2 | 3;
  scene: THREE.Scene;
  ground(x: number, z: number): number;
  gate: "" | "cage" | "lot";
}
/** He himself, whichever street he is in. */
export interface Walker {
  put(x: number, y: number, z: number, heading: number): void;
  step(dt: number, speed: number): void;
  into(s: THREE.Scene): void;
  /** Who moves him, for what his arms do besides walking (street-ball-play.ts). */
  hands?(): import("./you-body").Body;
}
export interface Town {
  /** Where he stands, told by the street he is on: asked for as he starts something that takes him away (next-mark.ts). */
  where?: Partial<Record<Part, () => import("../../src/lib/park/town").CitySpot>>;
  /** All parts are in this page (else each is a page of its own, as before). */
  on: boolean;
  at: Part;
  /** What hour it is, for every street that is built from now on: Coral Street says so (the phone's clock, or its button). */
  night?: boolean;
  /** The hour it begins at (0 to 24); it runs on from there (town-clock.ts). Not set: it stands, as `night` says. */
  hour?: number;
  /** A scene that needs an hour asks for it (a morning after a game: 7). It comes with the next blink of dark, never before his eyes. */
  wants?: (hour: number) => void;
  /** The hour has been turned on Coral Street: what stands beside it is built again in the new one, out of sight. */
  turned?: () => Promise<void>;
  /** Coral Street's, used by both. */
  r?: THREE.WebGLRenderer;
  env?: THREE.Texture;
  picture?: Picture | null;
  you?: () => Walker | undefined;
  /** New colours on his shoes (SOLE DOCTOR): dressed anew, in the dark of the room he is leaving. */
  shoes?: (change: (o: import("@/components/park/clothes/wear").Outfit) => import("@/components/park/clothes/wear").Outfit) => Promise<void>;
  /** The other streets as a friend is drawn on them (friends-town.ts): the basketball part's two, and the football one. */
  court?: () => Spot | null;
  lot?: () => Spot | null;
  /** Coral Street itself. */
  scene?: THREE.Scene;
  /** One picture of it, and its new size. */
  draw?: () => void;
  size?: (w: number, h: number) => void;
  /** Coral Street as one of at most two streets that stand: built again piece by piece, `rest` between them, and let go. (hoops.ts says when.) */
  coral?: { build(rest: () => Promise<void>): Promise<void>; gone(): void };
  /** The football part, the same way. (Only its own first piece of the page is there before somebody walks toward it.) */
  field?: { build(rest: () => Promise<void>): Promise<void>; gone(): void; /** Off the graphics chip while he is in a room, and up again after: not built anew. */ aside(): void; back(): void; };
  /** Beside Coral Street stands Hoops Street or the football part: the one he walks toward (hoops.ts builds it, and lets the other go). */
  beside?: (part: Part) => Promise<void>;
  /** He is walking up toward this part: its code is fetched now, and not before. */
  fetch?: (part: Part) => void;
  /** Coral Street's eight people in full: after he can walk. */
  later?: () => Promise<void>;
  /** Whether a part stands just now. (Not asked for: it does.) */
  there: Partial<Record<Part, () => boolean>>;
  /** Set while the cover is up for a start on another street: Coral Street, which nobody sees, is not drawn under it. */
  covered?: boolean;
  /** The cover has lifted on somebody who has just come in: his street may have a look round first (arrival.ts). */
  look?: () => void;
  /** He comes in on another street than Coral: Coral, walked to later, leaves his way of facing alone. */
  elsewhere?: boolean;
  /** A start on Hoops Street or the Field: everything goes as on the live City, Coral Street made first (town-page.ts). */
  asLive?: boolean;
  /** On such a start, Coral Street's own people, left for after the cover. Until they are in (and this is gone), one waits at its end. */
  folk?: (() => Promise<void>) | undefined;
  /** A start on Gym Street: Coral Street is put up behind play (hoops.ts). Asked for again where one who failed is still not there. */
  behind?: () => void;
  /** He stands before a way that is not open yet: what is being built goes in large pieces (slice.ts). */
  hurry?: boolean;
  /** The picture of where he stands, drawn again: a street's first picture has just gone over it (football.ts). */
  redraw?: () => void;
  /** A part that stands and can be come into: at x across the street, the thumb pushed that way on the screen (radians; null: not pushed). */
  come: Partial<Record<Part, (x: number, push: number | null) => void>>;
  /** He goes into a room: it counts as the second street in memory, so the other one gives up what it holds on the graphics chip. */
  aside?: () => void;
  /** Out of the room again: the other one is put back, out of sight, before anybody walks there. */
  back?: () => void;
  /** When what was ready while it opened (ms since the page was asked for): window.TOWN.steps, town-speed.ts prints it. */
  steps: [string, number][];
  mark(what: string): void;
  /** Seconds of paint worked out beside the picture so far (the phone report). */
  paint: number;
  /** From one part into the other: a blink of dark. */
  cross(to: Part, x: number, push: number | null): void;
}
/** He is in a room or a game, which has its own way out in that corner: Park's Back arrow (town-screen.tsx, watching the page) stands aside. */
export const within = (on: boolean): void => void (document.documentElement.dataset["within"] = on ? "1" : "");
export const town: Town = { on: false, at: "coral", paint: 0, there: {}, come: {}, cross: () => undefined, steps: [], mark: (what) => void (town.on && town.steps.push([what, Math.round(performance.now())])) };

/** Every street ends at its top, behind where one starts: past `out` one leaves, and one comes in at `into`, walking down the street. */
export const MEET = { coral: { out: 28.6, into: 24 }, hoops: { out: 31, into: 26 }, field: { out: 38, into: 30 } } as const;
/**
 * Every crossing's one rule: over only once the street beyond stands. Till then he is held this side of it, turning back is always free, and the sign says
 * "one moment"; after LONG ms of it, that he may turn back (a street that failed or is very slow never leaves him before a sign that says nothing).
 * One of these for each walking; `t` in ms. Left for a while, its clock begins again.
 */
export const LONG = 8000;
export function waiter(): (stands: boolean, t: number) => "over" | "wait" | "long" {
  let [since, last] = [0, -Infinity];
  return (stands, t) => {
    if (stands) return (last = -Infinity), "over";
    if (t - last > 3000) since = t;
    last = t;
    return t - since < LONG ? "wait" : "long";
  };
}
/** What the sign says at a street that isn't there yet. */
export const waitSays = (to: Part | "gym" | "street", how: "wait" | "long"): string =>
  `${to === "gym" ? "GYM STREET" : NAMES[to === "street" ? "hoops" : to]} · ${how === "long" ? "not ready yet, you can turn back" : "one moment"}`;
/** How far up a street the sign says where it goes on. */
const SAYS_FROM = 7;
/** The top of Coral Street is where the town parts: basketball on the west side, football on the east. (The camera there keeps looking at the sea: west is the right of the screen.) The other two only lead back. */
export const wayTo = (part: Part, x: number): Part => (part !== "coral" ? "coral" : x >= 0 ? "hoops" : "field");
const NAMES: Record<Part, string> = { coral: "CORAL STREET", hoops: "HOOPS STREET", field: "FOOTBALL" };
export const leaves = (part: Part, z: number): boolean => z > MEET[part].out;
/**
 * The thumb held through a crossing carries him straight on, whichever way the new street lies on the screen (`bend`: how far the push is turned): until it is
 * lifted, or clearly turned from how it was pushed then (`by`); from there on it means what the screen shows. `now`: how it is pushed (null: not).
 */
export const bent = (bend: number, by: number, now: number | null): number => (now === null || Math.cos(now - by) < 0.75 ? 0 : bend);
/** How fast he runs (walk-map.ts STICK). */
const RUN = 17;
/** Near the top of Coral Street, walking up, on that side of it: which part has to stand by the time he is there. Null: whatever stands is right. */
export const heads = (x: number, z: number, heading: number, speed: number = RUN): Part | null => {
  // (From halfway up, once he is clearly over on one side: at a run he was there before the football street was built.)
  // (Faster than a run, on a skateboard: from so much further down that he has the same time.)
  const k = Math.max(1, speed / RUN), from = (at: number) => MEET.coral.out - (MEET.coral.out - at) * k;
  return Math.cos(heading) > 0.5 && (z > from(-12) ? Math.abs(x) > 1 : z > from(-34) && Math.abs(x) > 6) ? wayTo("coral", x) : null;
};
/** What the sign says near the end of the street, to somebody who faces it. */
export const saysWay = (part: Part, x: number, z: number, heading: number, there: (p: Part) => boolean, long = false): string => {
  if (z < MEET[part].out - SAYS_FROM - 0.6 || leaves(part, z) || Math.cos(heading) <= 0.5) return "";
  const to = wayTo(part, x), on = there(to) ? `${NAMES[to]} · straight on` : waitSays(to, long ? "long" : "wait");
  // (There the other way is said too, on its own side.)
  return part !== "coral" ? on : to === "hoops" ? `← ${NAMES.field}   |   ${on}` : `${on}   |   ${NAMES.hoops} →`;
};
/** Where across the street he comes out: as far over as he was, off the pavements' lamps and signs. */
export const across = (x: number): number => Math.max(-11, Math.min(11, x));
/** The same from one part into another: back on Coral Street he is on the side he came from, so that turning round leads back there. */
/** And well inside the arch he came through (ends.ts): the camera is behind it, and farther out one of its brick posts stood in the picture. */
const THROUGH = 6;
export const comesOut = (from: Part, to: Part, x: number): number => (to !== "coral" ? across(x) : from === "field" ? Math.max(-THROUGH, Math.min(-3, across(x))) : Math.min(THROUGH, Math.max(3, across(x))));

/**
 * The shaders of something, worked out ahead of its first picture and beside it. For the buffer it will be drawn into: asked for as if for the screen
 * they are others, and all of them were worked out a second time in the first picture (court3d.ts `built` knows it from the game's courts).
 */
export async function shadersOf(r: THREE.WebGLRenderer, into: THREE.WebGLRenderTarget | null, what: THREE.Object3D, cam: THREE.Camera, scene: THREE.Scene, sunny = false): Promise<void> {
  const began = performance.now();
  // (Dark corners: the last line of every shader, put in before it is made. soft.ts)
  softly(what);
  // (By day the first picture gives the sun to every material, and each would be built a second time: so it is given here.)
  if (sunny) takesSun(what);
  r.setRenderTarget(into);
  const built = r.compileAsync(what, cam, scene);
  r.setRenderTarget(null);
  await built;
  town.paint += (performance.now() - began) / 1000;
}
