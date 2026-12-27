/**
 * The court's drawing surface, kept from one game to the next (Play again, the next five). Each game used to make its own, and Safari holds a
 * surface long after it is given back: six games in a row climbed by half a gigabyte. Only the surface is kept; the court on it is built anew,
 * so nothing of the last game can be left over. No three.js here: the game screen asks for the canvas before the court's code is in.
 */
import type * as THREE from "three";

type Kept = { r: THREE.WebGLRenderer; lite: boolean; until: ReturnType<typeof setTimeout> };
let kept: Kept | null = null;
/** (Long enough for the next game to take it, short enough that a phone doesn't carry it around the menus.) */
export const KEPT_FOR = 10_000;

function drop(r: THREE.WebGLRenderer): void {
  r.dispose();
  r.forceContextLoss();
  r.domElement.width = r.domElement.height = 1;
}
const lost = (r: THREE.WebGLRenderer) => !!r.getContext?.().isContextLost();

/** The canvas for a court: the last one's, if it is waiting. */
export function courtCanvas(lite: boolean): HTMLCanvasElement {
  const k = kept;
  if (!k || k.lite !== lite || lost(k.r)) return document.createElement("canvas");
  const cv = k.r.domElement;
  // (The game screen sizes a court only when these differ, and the new court has to be sized.)
  delete cv.dataset["w"];
  delete cv.dataset["h"];
  return cv;
}

/** The renderer already on this canvas, if it is the kept one. It is the caller's from here on. */
export function courtRenderer(canvas: HTMLCanvasElement): THREE.WebGLRenderer | null {
  const k = kept;
  if (!k || k.r.domElement !== canvas) return null;
  clearTimeout(k.until);
  kept = null;
  return k.r;
}

/** A court is done with its surface: emptied and put as a new one would be, to wait for the next. */
export function keepCourtSurface(r: THREE.WebGLRenderer, lite: boolean): void {
  if (lost(r)) return drop(r);
  if (kept) {
    clearTimeout(kept.until);
    drop(kept.r);
  }
  r.renderLists.dispose();
  r.setRenderTarget(null);
  r.setScissorTest(false);
  r.shadowMap.autoUpdate = true;
  r.shadowMap.needsUpdate = true;
  r.setClearColor(0x07090d);
  r.clear();
  const mine: Kept = {
    r,
    lite,
    until: setTimeout(() => {
      if (kept !== mine) return;
      kept = null;
      drop(r);
    }, KEPT_FOR),
  };
  kept = mine;
}
