/**
 * Rebuild NBA · Gameday — what a player looks like from across the floor: skin, hair, beard. Read off his own
 * headshot (the same photo the app shows everywhere), never guessed: until the photo loads, or when there isn't
 * one, everyone gets the same plain middle tone.
 */
export interface Look {
  skin: string;
  hair: string;
  /** 0 = shaved head, 1 = short, 2 = big hair. */
  top: 0 | 1 | 2;
  beard: boolean;
}
export const PLAIN: Look = { skin: "#a87450", hair: "#1c1511", top: 1, beard: false };

const cache = new Map<string, Promise<Look>>();

function photoOf(id: string): string {
  const real = /^\d+$/.test(id);
  const college = /^c\d+$/.test(id);
  if (!real && !college) return "";
  const path = real ? `/i/headshots/nba/players/full/${id}.png` : `/i/headshots/mens-college-basketball/players/full/${id.slice(1)}.png`;
  return `https://a.espncdn.com/combiner/i?img=${path}&w=96&h=70&for=court`;
}

type Px = [number, number, number];
const lum = (p: Px) => 0.299 * p[0] + 0.587 * p[1] + 0.114 * p[2];
const hex = (p: Px) => `#${p.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("")}`;
const mid = (v: number[]) => v.sort((a, b) => a - b)[v.length >> 1] ?? 0;

/** Work the look out from the photo's pixels (RGBA, w × h). Exported for the test. */
export function readLook(d: ArrayLike<number>, w: number, h: number): Look {
  const at = (x: number, y: number): [Px, number] => {
    const i = (Math.round(y) * w + Math.round(x)) * 4;
    return [[d[i]!, d[i + 1]!, d[i + 2]!], d[i + 3]!];
  };
  /** Median color of a patch, solid pixels only. */
  const patch = (x0: number, x1: number, y0: number, y1: number): Px | null => {
    const r: number[] = [];
    const g: number[] = [];
    const b: number[] = [];
    for (let y = y0 * h; y <= y1 * h; y++)
      for (let x = x0 * w; x <= x1 * w; x++) {
        const [p, a] = at(Math.min(w - 1, x), Math.min(h - 1, y));
        if (a < 200) continue;
        r.push(p[0]);
        g.push(p[1]);
        b.push(p[2]);
      }
    return r.length < 6 ? null : [mid(r), mid(g), mid(b)];
  };
  // Forehead, eyes-to-nose, cheeks: whichever is brightest isn't hair, shadow or a beard (tall hair pushes a face down
  // the photo, so one fixed spot isn't enough).
  const skin = [patch(0.44, 0.56, 0.26, 0.38), patch(0.44, 0.56, 0.36, 0.46), patch(0.45, 0.55, 0.46, 0.56)].reduce<Px | null>((a, b) => (!a || (b && lum(b) > lum(a) * 1.12) ? b : a), null);
  if (!skin) return PLAIN;
  // Down the middle from the top of his head: how much hair before the skin starts?
  let top = -1;
  let face = -1;
  for (let y = 0; y < h * 0.5; y++) {
    const [p, a] = at(w * 0.5, y);
    if (a < 200) continue;
    if (top < 0) top = y;
    const off = Math.abs(p[0] - skin[0]) + Math.abs(p[1] - skin[1]) + Math.abs(p[2] - skin[2]);
    if (off < 75) {
      face = y;
      break;
    }
  }
  const tall = top >= 0 && face >= 0 ? (face - top) / h : 0.1;
  const hairPx = top >= 0 ? patch(0.46, 0.54, (top + 1) / h, (top + Math.max(2, (face - top) * 0.6)) / h) : null;
  const chin = patch(0.46, 0.54, 0.61, 0.67);
  // Photos are lit brighter than the building.
  const s = 0.86;
  return {
    skin: hex([skin[0] * s, skin[1] * s, skin[2] * s]),
    hair: hairPx && lum(hairPx) < lum(skin) * 0.8 ? hex([hairPx[0] * 0.8, hairPx[1] * 0.8, hairPx[2] * 0.8]) : "#1c1511",
    top: tall < 0.035 ? 0 : tall > 0.17 ? 2 : 1,
    beard: !!chin && lum(chin) < lum(skin) * 0.62,
  };
}

export function lookOf(id: string): Promise<Look> {
  const had = cache.get(id);
  if (had) return had;
  const p = new Promise<Look>((done) => {
    const src = photoOf(id);
    if (!src || typeof document === "undefined") return done(PLAIN);
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onerror = () => done(PLAIN);
    img.onload = () => {
      try {
        const cv = document.createElement("canvas");
        cv.width = img.naturalWidth;
        cv.height = img.naturalHeight;
        const c = cv.getContext("2d")!;
        c.drawImage(img, 0, 0);
        done(readLook(c.getImageData(0, 0, cv.width, cv.height).data, cv.width, cv.height));
      } catch {
        done(PLAIN);
      }
    };
    img.src = src;
  });
  cache.set(id, p);
  return p;
}
