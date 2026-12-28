/**
 * City · the pictures every street shares: the first corner's walls and signs, its sheet of things with holes (palms, wire, nets), and Hoops' own signs.
 * Painted once and sent to the graphics chip once, however many streets stand; a street that is let go leaves them alone. What is a street's own is
 * its ground. (Before, each street had all of it to itself: 51 MB.) Another street takes them the same way: `sheets()`, then `textures(aniso)`.
 */
import type * as THREE from "three";
import { Atlas } from "./corner-kit";
import { cuts, walls } from "./corner-paint";
import { tonight } from "./hoops-boss";
import { signs } from "./hoops-paint";
import { doorPictures } from "./street-doors";

const forever = <T extends { dispose(): void }>(o: T): T => o;
const make = () => {
  // (Whichever street is built first: the wall is painted once for all of them, so it has to be known now who is on it.)
  tonight();
  const [sheet, holes, own] = [new Atlas(2048, 2048), new Atlas(1024, 512), new Atlas(2048, 1536)];
  return { sheet, holes, own, L: walls(sheet), K: cuts(holes), M: signs(own), D: doorPictures(own) };
};
let all: ReturnType<typeof make> | null = null;
let up: { walls: THREE.Texture; cuts: THREE.Texture; own: THREE.Texture } | null = null;
export const sheets = () => (all ??= make());
/** A copy of both of a sheet's pictures at half the width and height; the places on it are told in parts of the whole, so nothing moves. */
function halfOf(a: Atlas): Atlas {
  const small = new Atlas(a.w / 2, a.h / 2);
  for (const [from, to] of [[a.cv, small.cv], [a.gv, small.gv]] as const) to.getContext("2d")!.drawImage(from, 0, 0, to.width, to.height);
  return small;
}
export const textures = (aniso: number) => {
  const { sheet, holes, own } = sheets();
  return (up ??= { walls: halfOf(sheet).solid(forever, aniso), cuts: holes.cut(forever, aniso), own: own.solid(forever, aniso) });
};
/** Another team's night: Hoops' own signs painted anew, in the places they had, in the picture the graphics chip already has. */
export function repaint(aniso: number) {
  if (!all || !up) return;
  const own = new Atlas(all.own.w, all.own.h);
  signs(own);
  doorPictures(own);
  Object.assign(up.own, { image: own.solid(forever, aniso).image, needsUpdate: true });
  all.own = own;
}
