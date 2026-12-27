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

export function glassOnly<T extends THREE.Texture>(t: T): T {
  t.onUpdate = () => {
    const cv = t.image as HTMLCanvasElement;
    if (!cv.width) return;
    live.set(t, cv);
    if (saved.has(cv)) return void (cv.width = cv.height = 0);
    // (Emptied only once the copy is there: no moment when the picture is nowhere. No copy to be had: the canvas stays.)
    cv.toBlob((b) => {
      if (!b) return;
      saved.set(cv, b);
      cv.width = cv.height = 0;
    });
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
