/**
 * Loads the sculpted reliefs (scripts/cards-bench/blender/plates.py), one per design and
 * only when a card needs it. A relief is about 100 KB to download but 14 MB unpacked, so
 * the unpacked picture is handed to the GPU and let go at once; if the GPU later drops its
 * copy, it's unpacked again from the download.
 */
import { hasTexture } from "../card-gl";
import { FONTS4 } from "./faces";
import type { PlateName } from "./looks";
import { PLATE_FILES } from "./plate-files";

interface Size { bitmap: ImageBitmap | null; busy: Promise<boolean> | null }
interface Plate { blob: Promise<Blob | null>; failed: boolean; full: Size; half: Size }
const plates = new Map<PlateName, Plate>();
let fonts: Promise<unknown> | null = null;
/** The pack's outline as an alpha picture, kept from the first time its relief is unpacked. */
export let pouch: HTMLCanvasElement | null = null;

export const plateKey = (name: PlateName, small: boolean) => `p4:${name}${small ? ":s" : ""}`;

function entry(name: PlateName): Plate {
  let p = plates.get(name);
  if (p) return p;
  fonts ??= Promise.all(FONTS4.map((f) => document.fonts.load(f).catch(() => null)));
  const blob = Promise.all([fetch(`/cards-art/${PLATE_FILES[name]}`), fonts]).then(([r]) => { if (!r.ok) throw new Error(String(r.status)); return r.blob(); }).catch(() => {
    if (p) p.failed = true;
    // try again the next time a card asks, a little later
    setTimeout(() => plates.delete(name), 20_000);
    return null;
  });
  p = { blob, failed: false, full: { bitmap: null, busy: null }, half: { bitmap: null, busy: null } };
  plates.set(name, p);
  return p;
}

/** Resolves true once the design can be drawn at this size, false if it can't be loaded. */
export function loadPlate(name: PlateName, small = false): Promise<boolean> {
  const p = entry(name), s = small ? p.half : p.full;
  if (s.bitmap || hasTexture(plateKey(name, small))) return Promise.resolve(true);
  s.busy ??= p.blob.then(async (b) => {
    if (!b) return false;
    const o: ImageBitmapOptions = { premultiplyAlpha: "none", colorSpaceConversion: "none" };
    let bm = await createImageBitmap(b, o);
    if (name === "pack" && !pouch) cutPouch(bm);
    if (small) { const f = bm; bm = await createImageBitmap(f, { ...o, resizeWidth: f.width >> 1, resizeHeight: f.height >> 1, resizeQuality: "high" }); f.close(); }
    s.bitmap = bm;
    return true;
  }).catch(() => { p.failed = true; return false; }).finally(() => { s.busy = null; });
  return s.busy;
}
/** The relief, unpacked and waiting for the GPU; "gpu" when it's already there. Asks for it otherwise. */
export function plate(name: PlateName, small: boolean): ImageBitmap | "gpu" | "loading" | "failed" {
  if (hasTexture(plateKey(name, small))) return "gpu";
  const p = entry(name), s = small ? p.half : p.full;
  if (s.bitmap) return s.bitmap;
  if (p.failed) return "failed";
  void loadPlate(name, small);
  return "loading";
}
/** The GPU has its copy: let go of ours. */
export function release(name: PlateName, small: boolean) {
  const p = plates.get(name), s = p && (small ? p.half : p.full);
  if (s?.bitmap) { s.bitmap.close(); s.bitmap = null; }
}

function cutPouch(b: ImageBitmap) {
  const w = b.width / 3, h = b.height / 2, c = document.createElement("canvas"); c.width = w; c.height = h;
  const g = c.getContext("2d"); if (!g) return;
  g.drawImage(b, w * 2, 0, w, h, 0, 0, w, h);
  const d = g.getImageData(0, 0, w, h); for (let i = 0; i < d.data.length; i += 4) d.data[i + 3] = d.data[i]!;
  g.putImageData(d, 0, 0); pouch = c;
}
