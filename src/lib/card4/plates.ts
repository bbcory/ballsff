/**
 * Loads the rendered card art (scripts/cards-bench/blender/beauty.py), one design and finish at
 * a time and only when a card needs it. A picture is around 100 KB to download but several MB
 * unpacked, so the unpacked copy is handed to the GPU and let go at once; if the GPU later drops
 * its copy, it's unpacked again from the download.
 *
 * art-*   the whole card, then its window without the front, stacked. Beside it, in grey, the
 *         light that the team colours add (none, one or two).
 * geo-*   which way every part faces (sideways, up) and where the front covers the window.
 * balls   a polished ball of each lettering material, photographed in the same studio.
 * pack    the sealed pack's foil (plates.py).
 */
import { hasTexture } from "../card-gl";
import { ART_FILES } from "./art-files";
import { FONTS4 } from "./faces";
import { PLATE_FILES } from "./plate-files";

interface Entry { blob: Promise<Blob | null>; failed: boolean; teams: number; bitmaps: Map<string, ImageBitmap>; busy: Map<boolean, Promise<boolean>> }
const entries = new Map<string, Entry>();
let fonts: Promise<unknown> | null = null;
/** The pack's outline as an alpha picture, kept from the first time its foil is unpacked. */
export let pouch: HTMLCanvasElement | null = null;

const fileOf = (id: string) => (id === "pack" ? PLATE_FILES.pack : ART_FILES[id]);
/** The balls are one small picture for every size. */
const sized = (id: string, small: boolean) => small && id !== "balls";
/** The GPU's name for a picture; "t" is the team light beside a piece of art. */
export const picKey = (id: string, small: boolean, part: "" | "t" = "") => `p4:${id}${part && `:${part}`}${sized(id, small) ? ":s" : ""}`;

function entry(id: string): Entry {
  let e = entries.get(id);
  if (e) return e;
  fonts ??= Promise.all(FONTS4.map((f) => document.fonts.load(f).catch(() => null)));
  const file = fileOf(id);
  const blob = Promise.all([file ? fetch(`/cards-art/${file}`) : Promise.reject(new Error(id)), fonts]).then(([r]) => { if (!r.ok) throw new Error(String(r.status)); return r.blob(); }).catch(() => {
    if (e) e.failed = true;
    // try again the next time a card asks, a little later
    setTimeout(() => entries.delete(id), 20_000);
    return null;
  });
  e = { blob, failed: false, teams: -1, bitmaps: new Map(), busy: new Map() };
  entries.set(id, e);
  return e;
}
const keys = (id: string, e: Entry, small: boolean) => (e.teams > 0 ? [picKey(id, small), picKey(id, small, "t")] : [picKey(id, small)]);
const have = (id: string, e: Entry, small: boolean) => e.teams >= 0 && keys(id, e, small).every((k) => hasTexture(k) || e.bitmaps.has(k));

/** Resolves true once this picture can be drawn at this size, false if it can't be loaded. */
export function loadPic(id: string, small = false): Promise<boolean> {
  const e = entry(id), s = sized(id, small);
  if (have(id, e, s)) return Promise.resolve(true);
  const hit = e.busy.get(s); if (hit) return hit;
  const p = e.blob.then(async (b) => {
    if (!b) return false;
    const o: ImageBitmapOptions = { premultiplyAlpha: "none", colorSpaceConversion: "none" };
    const all = await createImageBitmap(b, o), art = id.startsWith("art-"), w = art ? (id.startsWith("art-moment-") ? 1120 : 800) : all.width;
    e.teams = Math.round(all.width / w) - 1;
    if (id === "pack" && !pouch) cutPouch(all);
    const cut = async (key: string, x: number, cw: number) => { if (!hasTexture(key)) e.bitmaps.set(key, await createImageBitmap(all, x, 0, cw, all.height, s ? { ...o, resizeWidth: cw >> 1, resizeHeight: all.height >> 1, resizeQuality: "high" } : o)); };
    await cut(picKey(id, s), 0, w);
    if (e.teams > 0) await cut(picKey(id, s, "t"), w, all.width - w);
    all.close();
    return true;
  }).catch(() => { e.failed = true; setTimeout(() => entries.delete(id), 20_000); return false; }).finally(() => { e.busy.delete(s); });
  e.busy.set(s, p);
  return p;
}
/** "ready" when every picture is on the GPU or unpacked beside it. Asks for the missing ones otherwise. */
export function pics(ids: string[], small: boolean): "ready" | "loading" | "failed" {
  let r: "ready" | "loading" = "ready";
  for (const id of ids) { const e = entry(id); if (have(id, e, sized(id, small))) continue; if (e.failed) return "failed"; void loadPic(id, small); r = "loading"; }
  return r;
}
export const teamsIn = (id: string) => Math.max(0, entry(id).teams);
export const bitmap = (id: string, small: boolean, part: "" | "t" = "") => entry(id).bitmaps.get(picKey(id, small, part))!;
/** The GPU has its copies: let go of ours. */
export function release(ids: string[], small: boolean) {
  for (const id of ids) { const e = entries.get(id); if (e?.bitmaps.size) for (const k of keys(id, e, sized(id, small))) { const b = e.bitmaps.get(k); if (b && hasTexture(k)) { b.close(); e.bitmaps.delete(k); } } }
}

function cutPouch(b: ImageBitmap) {
  const w = b.width / 3, h = b.height / 2, c = document.createElement("canvas"); c.width = w; c.height = h;
  const g = c.getContext("2d"); if (!g) return;
  g.drawImage(b, w * 2, 0, w, h, 0, 0, w, h);
  const d = g.getImageData(0, 0, w, h); for (let i = 0; i < d.data.length; i += 4) d.data[i + 3] = d.data[i]!;
  g.putImageData(d, 0, 0); pouch = c;
}
