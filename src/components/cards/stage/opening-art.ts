/**
 * The opening's pre-made art (Cards 4): the stage's light, the foil's wrinkles and
 * the shapes, all worked out once in Blender (scripts/cards-bench/blender/bake.py)
 * so the phone only has to lay them on. Files are named by their contents.
 *
 * loadOpeningArt() resolves to null when anything is missing or the phone can't
 * read it; the opening then runs with its earlier look, so a pack always opens.
 */
import { cards4On } from "@/lib/cards4";
import { ART_FILES } from "./art-files";

export interface OpeningArt {
  /** Four brightness pictures in a 2×2 sheet: lamp, table ring, gates A, gates B. */
  stage: ImageBitmap;
  foil: ImageBitmap;
  /** Smoke rising from an opened pack: SMOKE_GRID × SMOKE_GRID frames. */
  smoke: ImageBitmap | null;
  /** Longitude reach, lowest and highest latitude of the stage pictures, in degrees. */
  pano: [number, number, number];
  peak: [number, number, number, number];
  pos: Int16Array; idx: Uint16Array; felt: Uint8Array;
  ledPos: Int16Array; ledIdx: Uint16Array; led: Uint8Array;
  /** The closed pack: front then back, rows top to bottom, 1/100000 m. */
  pack: Int16Array;
  packGrid: [number, number];
}

interface Head { parts: Record<string, [number, number, "i16" | "u16" | "u8"]>; pack: [number, number]; pano: [number, number, number]; peak: [number, number, number, number] }

export function readShapes(buf: ArrayBuffer): Omit<OpeningArt, "stage" | "foil" | "smoke"> {
  const n = new DataView(buf).getUint32(0, true);
  const head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))) as Head;
  const part = (k: string) => {
    const p = head.parts[k];
    if (!p) throw new Error(`cards art: ${k} is missing`);
    return { at: 4 + n + p[0], len: p[1] };
  };
  const i16 = (k: string) => { const p = part(k); return new Int16Array(buf, p.at, p.len); };
  const u16 = (k: string) => { const p = part(k); return new Uint16Array(buf, p.at, p.len); };
  const u8 = (k: string) => { const p = part(k); return new Uint8Array(buf, p.at, p.len); };
  return { pano: head.pano, peak: head.peak, packGrid: head.pack, pos: i16("pos"), idx: u16("idx"), felt: u8("felt"), ledPos: i16("ledPos"), ledIdx: u16("ledIdx"), led: u8("led"), pack: i16("pack") };
}

let loading: Promise<OpeningArt | null> | null = null;

/** Loads once and is shared by every opening after that. A failed load can be tried again. */
export function loadOpeningArt(): Promise<OpeningArt | null> {
  if (!cards4On()) return Promise.resolve(null);
  loading ??= (async () => {
    const get = async (f: string) => { const r = await fetch(`/cards-art/${f}`); if (!r.ok) throw new Error(`${f}: ${r.status}`); return r; };
    const pic = async (f: string, flip = false) => createImageBitmap(await (await get(f)).blob(), { premultiplyAlpha: "none", colorSpaceConversion: "none", imageOrientation: flip ? "flipY" : "from-image" });
    const [shapes, stage, foil, smoke] = await Promise.all([
      get(ART_FILES.shapes).then((r) => r.arrayBuffer()).then(readShapes),
      pic(ART_FILES.stage), pic(ART_FILES.foil, true),
      ART_FILES.smoke ? pic(ART_FILES.smoke).catch(() => null) : null,
    ]);
    return { ...shapes, stage, foil, smoke };
  })().catch(() => { loading = null; return null; });
  return loading;
}
