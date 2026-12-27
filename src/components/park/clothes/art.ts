/**
 * What is printed on the Park's clothes: drawings for a chest, a back or the front of a hat, and patterns for a whole garment. All made up
 * here (scripts/athlete/cloth-art.ts draws them onto one sheet), nobody's logo. Each is three layers of color laid over each other, so the
 * same drawing comes in any colors and stays sharp close up. Data only: the paint is in wear.ts.
 */
export const ART_COLS = 10;
/** The sheet (scripts/athlete/cloth-pack.ts puts it there). */
export const CLOTH_FILE = "cloth-704e4a20.webp";
export interface Art {
  v: string;
  label: string;
}
const list = (s: string): Art[] => s.split(";").map((x) => ({ v: x.split(":")[0]!.trim(), label: x.split(":")[1]!.trim() }));
/** Chest and back, in the order they lie on the sheet. */
export const PRINTS: readonly Art[] = list("bolt:Lightning;flames:Flames;bear:Bear;star:Falling star;hoops:HOOPS;skull:Skull;wings:Wings;panther:Panther;wolf:Wolf;rose:Rose;sun:Sunrise;wave:Big wave;eye:Eye;smile:Wink;crown:Crown;heart:Broken heart;ghost:Ghost;alien:Alien;palm:Palm tree;peaks:Mountains;rocket:Rocket;planet:Planet;butterfly:Butterfly;fuse:Short fuse;net:Nothing but net;cherries:Cherries;cactus:Cactus;bones:Fish bones;buckets:BUCKETS;nolook:NO LOOK;allnet:ALL NET;night:NIGHT SHIFT;locked:LOCKED IN;splash:SPLASH;clutch:CLUTCH;daysix:SIXTH MAN;drip:Drip drop");
/** Tiles that go on for ever, after the prints. */
export const TILES: readonly Art[] = list("camo:Camo;plaid:Plaid;checks:Checks;splatter:Splatter;dye:Tie-dye;leopard:Leopard;zebra:Zebra;starry:Stars;zigzag:Zigzag;dots:Dots;bandana:Bandana;marble:Marble;pixels:Pixels;argyle:Diamonds;bolts:Lightning all over;blaze:Flames from the hem;rips:Ripped;patch:Patches");
/** Worked out by the paint, without a drawing. */
export const SHADES: readonly Art[] = list("fade:Fade;split:Half and half;bars:Wide bars");
/** The same for his legs. */
export const LEGS: readonly Art[] = list("fade:Fade;split:Two legs, two colors;twin:Two side stripes;band:Wide side stripe;knee:Knee blocks;front:Front and back");
/** A shoe's other colors (not the classic one, whose paint is his uniform's). */
export const SHOES: readonly Art[] = list("toe:Toe cap;heel:Heel;half:Inside and outside;dip:Dipped");
/** How his number is colored. */
export const NUMBERS: readonly Art[] = list("solid:One color;fade:Fading;half:Top and bottom;bars:Striped;slant:Slanted");
/** Which number the paint knows them by. */
export const FORM: Record<string, number> = { fade: 0, split: 1, bars: 2, twin: 3, band: 4, knee: 5, front: 6, toe: 7, heel: 8, half: 9, dip: 10 };
export const cellOf = (v: string | undefined): number => {
  const i = PRINTS.findIndex((x) => x.v === v);
  if (i >= 0) return i;
  const j = TILES.findIndex((x) => x.v === v);
  return j < 0 ? -1 : PRINTS.length + j;
};
/** How big a tile is on him (his height = 1), and which of his colors each layer takes: a, b = the garment's two, c = the third, a- = darker, m = between, p = pale as worn cloth, p- = the hole in it, d = dark thread. */
export const TILE: Record<string, { size: number; ink: [string, string, string] }> = {
  camo: { size: 0.22, ink: ["b", "a-", "m"] },
  plaid: { size: 0.13, ink: ["m", "b", "c"] },
  checks: { size: 0.1, ink: ["b", "b", "b"] },
  splatter: { size: 0.26, ink: ["b", "c", "c"] },
  dye: { size: 0.5, ink: ["b", "c", "m"] },
  leopard: { size: 0.2, ink: ["a-", "b", "a-"] },
  zebra: { size: 0.24, ink: ["b", "b", "b"] },
  starry: { size: 0.15, ink: ["b", "c", "c"] },
  zigzag: { size: 0.11, ink: ["b", "c", "c"] },
  dots: { size: 0.085, ink: ["b", "b", "b"] },
  bandana: { size: 0.14, ink: ["b", "a-", "b"] },
  marble: { size: 0.3, ink: ["m", "b", "c"] },
  pixels: { size: 0.17, ink: ["b", "a-", "c"] },
  argyle: { size: 0.12, ink: ["b", "m", "c"] },
  bolts: { size: 0.16, ink: ["b", "c", "c"] },
  blaze: { size: 0.34, ink: ["c", "b", "a-"] },
  rips: { size: 0.24, ink: ["p", "p-", "p"] },
  patch: { size: 0.2, ink: ["b", "c", "d"] },
};
