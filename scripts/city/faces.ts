/**
 * City — what makes each face theirs, laid over the look in people.ts and crowd-full.ts: eyes, noses, mouths, brows, lines and freckles.
 * Every slider is -1…1. Nobody's skin tone or hair changes here.
 */
import type { FullPerson } from "./people";

type Hero = NonNullable<FullPerson["look"]["hero"]>;
interface Face { face: Record<string, number>; marks?: Record<string, number>; brow?: number; beard?: string; }

const FACES: Record<string, Face> = {
  "city-near-grandpa": { face: { eyes: -0.4, lids: 0.5, age: 1, fold: 1, smile: 1, browa: 0.8, browy: 0.3, cheeks: 0.8, nball: 0.5 }, marks: { blush: 1, sun: 1, rough: 0.4 }, brow: 8, beard: "mustache" },
  "city-pell": { face: { eyes: -0.6, lids: 0.3, nlen: 0.5, nose: -0.3, ntip: 0.7, mouth: 0.2, lips: -0.4, smile: 0.9, fold: 1, bags: 0.6, age: 1, cheeks: 0.6, chin: -0.3 }, marks: { blush: 0.9 } },
  "city-moe": { face: { eyes: -0.6, gap: 0.3, nose: 0.6, nball: 0.5, flare: 0.3, mouth: 0.8, lips: 0.5, cheeks: 0.8, brow: 0.2, headw: 0.6, jaw: 0.6 }, brow: 8 },
  "city-leaner": { face: { jaw: 0.9, chin: 0.2, smile: 1, lips: 0.2, eyes: -0.4, browy: 0.4 }, brow: 1, beard: "none" },
  "city-renata": { face: { lids: 0.4, lips: 0.8, ulip: 0.5, bones: 0.4, smile: 0.8, age: 0, fold: -1, cheeks: -0.5, browa: 0.6 }, marks: { blush: 0.2, moles: 0 }, brow: 3 },
  "city-kid": { face: { eyes: 0.8, open: 0.6, ears: 0.9, earsz: 0.6, smile: 0.5, browy: 0.8, fold: -1, cheeks: -0.6 }, marks: { freckles: 0, blush: 0.2 } },
  "city-chair1": { face: { eyes: -0.8, lids: 0.6, bags: 1, age: 1, fold: 1, nose: 0.8, nball: 1, flare: 0.5, mouth: 0.5, smile: 0.8, cheeks: 0.8, brow: 0.2 }, brow: 8, marks: { moles: 0.8 } },
  "city-shopper": { face: { eyes: -0.2, eyea: 0.6, nose: -0.5, nhump: -0.8, ntip: 0.8, mouth: -0.2, lips: 0.7, bow: 0.9, browy: 0.6, chin: -0.2 }, marks: { freckles: 1, blush: 0.5 } },
  "city-busker": { face: { eyes: -0.6, gap: -0.5, age: 1, fold: 0.8, bags: 0.7, nlen: 0.5, nhump: 0.5, cheeks: -0.4, bones: 0.5, headl: 0.5, smile: 0.5 }, marks: { rough: 1, sun: 0.6 } },
  "city-dee": { face: { eyes: 0.3, gap: -0.3, eyea: 0.4, nose: 0.5, nlen: -0.2, mouth: 0.4, lips: 0.9, cheeks: 0.6, jaw: -0.6, chin: -0.3, smile: 0.3, bags: 0.4 } },
  "city-looker": { face: { eyes: -0.4, brow: 0.8, nlen: 0.5, nose: 0.3, jaw: 0.6, smile: -0.3 }, brow: 9 },
  "city-turned": { face: { eyes: -0.6, nose: 0.7, mouth: 0.6, headw: 0.6, cheeks: 0.6 }, brow: 8 },
  "city-hooper": { face: { eyes: -0.3, headl: 0.5, nlen: -0.3, mouth: 0.3, lips: 0.6, bones: 0.6, ears: 0.6 }, brow: 3 },
};
/** The plain ones who come near: one of these each, by their name. */
const PLAIN: readonly Face[] = [
  { face: { eyes: -0.7, nose: 0.7, nball: 0.6, mouth: 0.4, jaw: 0.5 }, brow: 8 },
  { face: { eyes: 0.3, nlen: 0.7, nhump: 0.6, lips: -0.5, chin: 0.5, cheeks: -0.5, headl: 0.5 }, brow: 0 },
  { face: { eyes: -0.3, nose: -0.5, ntip: 0.7, cheeks: 0.7, smile: 0.7 }, marks: { freckles: 0.9 }, brow: 1 },
  { face: { eyes: -0.6, lids: 0.7, bags: 0.8, mouth: -0.4, smile: -0.5, brow: 0.5 }, brow: 9 },
  { face: { eyes: 0.1, gap: 0.6, lips: 0.8, mouth: 0.5, bones: 0.7, ears: 0.8 }, marks: { moles: 0.9 }, brow: 3 },
];

/** How far of the way the sliders above are taken: all the way, they stop being somebody one wants to meet again. */
const HALF = 0.55;

export function faced(p: FullPerson): FullPerson["look"] {
  const n = p.id.split("").reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 997, 7);
  const f = FACES[p.id] ?? (p.id.startsWith("city-near-") ? PLAIN[n % PLAIN.length] : undefined);
  const h = p.look.hero;
  if (!f || !h) return p.look;
  return { ...p.look, hero: { ...h, face: { ...h.face, ...Object.fromEntries(Object.entries(f.face).map(([k, v]) => [k, v * HALF])) }, marks: { ...h.marks, ...f.marks }, ...(f.brow !== undefined && h.brow ? { brow: { ...h.brow, style: f.brow } } : {}), ...(f.beard && h.beard ? { beard: { ...h.beard, style: f.beard } } : {}) } as Hero };
}
