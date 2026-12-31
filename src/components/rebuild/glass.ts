/**
 * A painted picture keeps its canvas only until the graphics chip has it: Safari holds a canvas' memory until its size is nothing. A small
 * compressed copy is kept instead, and drawn back into the canvas if the phone takes the graphics away (paintBack). Only for pictures nothing
 * draws on again: a scoreboard keeps its canvas.
 */
import type * as THREE from "three";

const saved = new WeakMap<HTMLCanvasElement, Blob>();
const live = new Map<THREE.Texture, HTMLCanvasElement>();
/** Being made anew by paintBack: not thrown away. */
let remaking: THREE.Texture | null = null;

/** Canvases being packed just now, and those whose picture is on the chip already, waiting for that. */
const packing = new WeakSet<HTMLCanvasElement>();
const spent = new WeakSet<HTMLCanvasElement>();

/** The copy costs its time (the call itself, up to a tenth of a second for a court's floor): taken as the picture is painted, never in play. */
function pack(cv: HTMLCanvasElement): void {
  if (!cv.width || saved.has(cv) || packing.has(cv)) return;
  packing.add(cv);
  cv.toBlob((b) => {
    packing.delete(cv);
    if (!b) return;
    saved.set(cv, b);
    if (spent.has(cv)) cv.width = cv.height = 0;
  });
}

/**
 * Before a court's first picture the copies wait: nobody sees one, and there is a wait coming with nothing to do in it
 * (the paints being built). Held from `holdPacks` until `packHeld`, then one at a time, the screen free between them.
 * One that goes to the chip before its turn is packed right then, as ever.
 */
let held: HTMLCanvasElement[] | null = null;
let fallback: ReturnType<typeof setTimeout> | undefined;
export function holdPacks(): void {
  held ??= [];
  clearTimeout(fallback);
  // (A court that never gets as far as its paints: they are packed anyway.)
  fallback = setTimeout(packHeld, 6000);
}
export function packHeld(): void {
  const list = held;
  if (!list) return;
  held = null;
  clearTimeout(fallback);
  const next = () => {
    const cv = list.shift();
    if (!cv) return;
    pack(cv);
    setTimeout(next, 0);
  };
  setTimeout(next, 0);
}

export function glassOnly<T extends THREE.Texture>(t: T): T {
  if (held) held.push(t.image as HTMLCanvasElement);
  else pack(t.image as HTMLCanvasElement);
  t.onUpdate = () => {
    const cv = t.image as HTMLCanvasElement;
    if (!cv.width) return;
    live.set(t, cv);
    if (saved.has(cv)) return void (cv.width = cv.height = 0);
    // (Emptied only once the copy is there: no moment when the picture is nowhere. No copy to be had: the canvas stays.)
    spent.add(cv);
    pack(cv);
  };
  // (Thrown away for good: its canvas too, which may have just been filled again.)
  t.addEventListener("dispose", () => {
    if (remaking === t) return;
    const cv = live.get(t);
    live.delete(t);
    if (cv) cv.width = cv.height = 0;
  });
  return t;
}

/** A painted picture painted over again (the Lot's ground in the home side's colors): the new canvas goes in, the old one is let go. */
export function repainted(t: THREE.Texture, cv: HTMLCanvasElement): void {
  const was = t.image as HTMLCanvasElement;
  t.image = cv;
  was.width = was.height = 0;
  pack(cv);
  t.needsUpdate = true;
}

/** On "webglcontextlost": every one of them back on its canvas, ready for when the graphics come back. */
export function paintBack(): void {
  for (const [t, cv] of live) {
    const b = saved.get(cv);
    if (!b) continue;
    void createImageBitmap(b).then((img) => {
      if (!live.has(t) || t.image !== cv) return;
      cv.width = img.width;
      cv.height = img.height;
      cv.getContext("2d")!.drawImage(img, 0, 0);
      img.close();
      // (Made anew on the chip: what is there now, if anything, is of no size.)
      remaking = t;
      t.dispose();
      remaking = null;
      t.needsUpdate = true;
    });
  }
}
