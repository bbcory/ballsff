/**
 * City · one town: Coral Street (corner.ts) and the basketball part (hoops.ts) in one page, walked from one into the other with nothing loaded on the way.
 * One picture maker, one player: he keeps on what he put on at DRIP SHOP. Coral Street is there first and can be walked at once; the other two streets are
 * built behind it. Where the streets meet is here, pure and tested (town.test.ts); the page is town-page.ts.
 */
import type * as THREE from "three";
import type { Picture } from "@/components/rebuild/nba/gameday/picture";

export type Part = "coral" | "hoops";
/** He himself, whichever street he is in. */
export interface Walker {
  put(x: number, y: number, z: number, heading: number): void;
  step(dt: number, speed: number): void;
  into(s: THREE.Scene): void;
}
export interface Town {
  /** Both parts are in this page (else each is a page of its own, as before). */
  on: boolean;
  at: Part;
  /** Coral Street's, used by both. */
  r?: THREE.WebGLRenderer;
  env?: THREE.Texture;
  picture?: Picture | null;
  you?: () => Walker | undefined;
  /** Coral Street itself. */
  scene?: THREE.Scene;
  /** One picture of it, and its new size. */
  draw?: () => void;
  size?: (w: number, h: number) => void;
  /** Coral Street as one of at most two streets that stand: built again piece by piece, `rest` between them, and let go. (hoops.ts says when.) */
  coral?: { build(rest: () => Promise<void>): Promise<void>; gone(): void };
  /** Whether a part stands just now. (Not asked for: it does.) */
  there: Partial<Record<Part, () => boolean>>;
  /** A part that stands and can be come into: at x across the street, the thumb pushed that way on the screen (radians; null: not pushed). */
  come: Partial<Record<Part, (x: number, push: number | null) => void>>;
  /** He goes into a room: it counts as the second street in memory, so the other one gives up what it holds on the graphics chip. */
  aside?: () => void;
  /** Out of the room again: the other one is put back, out of sight, before anybody walks there. */
  back?: () => void;
  /** From one part into the other: a blink of dark. */
  cross(to: Part, x: number, push: number | null): void;
}
export const town: Town = { on: false, at: "coral", there: {}, come: {}, cross: () => undefined };

/** Both streets end at their top, behind where one starts: past `out` one leaves, and one comes in at `into`, walking down the street. */
export const MEET = { coral: { out: 28.6, into: 24 }, hoops: { out: 31, into: 26 } } as const;
/** How far up a street the sign says where it goes on. */
const SAYS_FROM = 21;
export const leaves = (part: Part, z: number): boolean => z > MEET[part].out;
/** What the sign says near the end of the street, to somebody who faces it. */
export const saysWay = (part: Part, z: number, heading: number, there: boolean): string =>
  z > SAYS_FROM && !leaves(part, z) && Math.cos(heading) > 0.5 ? `${part === "coral" ? "HOOPS STREET" : "CORAL STREET"} · ${there ? "straight on" : "one moment"}` : "";
/** Where across the street he comes out: as far over as he was, off the pavements' lamps and signs. */
export const across = (x: number): number => Math.max(-11, Math.min(11, x));
