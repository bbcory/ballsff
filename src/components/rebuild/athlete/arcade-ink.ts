import type { InkWhere } from "@/lib/rebuild/ink";

/**
 * The arcade look's tattoos, as data: a sheet of small drawings (scripts/athlete/flash.ts draws them, all made up here) and
 * how they are laid on an arm, a leg, his neck or his chest. A sleeve is many drawings with a soft background round them,
 * so two players with the same kind of sleeve still never match. The six designs old careers have keep their ids, a to f.
 */
export const FLASH_COLS = 10;
type Named = { v: string; label: string };
const list = (s: string): Named[] => s.split(";").map((x) => { const [v, label] = x.split(":"); return { v: v!.trim(), label: label!.trim() }; });
/** Groups in the order they lie on the sheet. */
export const FLASH_GROUPS = [
  { k: "animals", label: "Animals", list: list("lion:Lion;wolf:Wolf;bear:Bear;tiger:Tiger;panther:Panther;bull:Bull;ram:Ram;gorilla:Gorilla;elephant:Elephant;eagle:Eagle;phoenix:Phoenix;owl:Owl;swallow:Swallow;snake:Snake;dragon:Dragon;koi:Koi;shark:Shark;turtle:Turtle;spider:Spider;scorpion:Scorpion;butterfly:Butterfly;paw:Paw print") },
  { k: "nature", label: "Flowers and nature", list: list("rose:Rose;roses:Two roses;longstem:Long-stem rose;lotus:Lotus;sunflower:Sunflower;daisy:Daisy;blossom:Blossom branch;leaves:Leaves;laurel:Laurel;tree:Tree;pines:Pines;palm:Palm tree;mountains:Mountains;wave:Wave;sun:Sun;moon:Moon") },
  { k: "faith", label: "Faith", list: list("cross:Cross;crosswings:Winged cross;crossrose:Cross and rose;wings:Wings;halo:Angel heart;dove:Dove;sacredheart:Burning heart;hands:Praying hands;eye:Eye;allseeing:Pyramid eye;yinyang:Yin and yang") },
  { k: "warriors", label: "Warriors", list: list("skull:Skull;skullcrown:Skull king;skullrose:Skull and rose;sugarskull:Sugar skull;bones:Crossbones;oni:Demon mask;samurai:Samurai;spartan:Spartan;gladiator:Gladiator;sword:Sword;swords:Crossed swords;daggerheart:Dagger and heart;shield:Shield;arrows:Arrows;fist:Fist") },
  { k: "sports", label: "Sports", list: list("hoopball:Basketball;ballfire:Ball on fire;ballwings:Winged ball;ballcrown:Ball and crown;net:Net;pigskin:Football;pigfire:Football on fire;posts:Goal posts;trophy:Trophy;medal:Medal;barbell:Barbell") },
  { k: "street", label: "Street", list: list("crown:Crown;crownscript:King;heart:Heart;heartbanner:Mom;brokenheart:Broken heart;bolt:Lightning;bolts:Two bolts;flame:Flame;stars:Stars;nautical:Star;anchor:Anchor;compass:Compass;clock:Clock;hourglass:Hourglass;lock:Lock;key:Key;diamond:Diamond;mic:Microphone;headphones:Headphones;cassette:Tape;city:City;feather:Feather;dreamcatcher:Dreamcatcher;tags:Dog tags;globe:Globe;mask:Two masks;smiley:Smiley;peace:Peace;bandage:Bandage") },
  { k: "shapes", label: "Shapes", list: list("mandala:Mandala;mandala2:Round mandala;web:Web;cube:Cube;triangles:Triangles;infinity:Infinity;tribalflame:Tribal flame;tribalsun:Tribal sun") },
  { k: "words", label: "Words", list: list("w1:Family;w2:Only the strong;w3:Loyalty;w4:Stay humble;w5:Blessed;w6:No fear;w7:Self made;w8:Dream big;w9:Faith;w10:Hustle;w11:Legacy;w12:Trust the work;w13:Honor;w14:All heart;w15:Roman date;w16:Against all odds;w17:Patience;w18:Forever;w19:God first;w20:Grateful") },
] as const;
export const FLASH: Named[] = FLASH_GROUPS.flatMap((g) => g.list);

/**
 * The second sheet of drawings (bolder ones, made to be seen from the game's camera), fetched only when somebody wears one. Each has its own place on
 * a limb. They are kept apart from FLASH: a player's mixed ink is picked by the length of that list, and must stay what it was.
 */
export type InkAt = "upper" | "fore" | "hand" | "neck" | "chest" | "back" | "leg" | "calf";
export const NEW_FLASH: (Named & { at: InkAt })[] = "octopus:Octopus:upper;hammerhead:Hammerhead:fore;whale:Whale:fore;jellyfish:Jellyfish:upper;comet:Comet:fore;planet:Ringed planet:upper;rocket:Rocket:fore;cactus:Cactus:calf;mushroom:Mushroom:calf;volcano:Volcano:calf;lighthouse:Lighthouse:leg;sailboat:Sailboat:leg;gecko:Gecko:leg;campfire:Campfire:upper;stag:Stag:chest;rook:Castle piece:fore;dice:Dice:hand;burst:Starburst:hand;bee:Bee:hand;plane:Paper plane:neck;arrowhead:Arrowhead:neck;knot:Knot:chest;thunderbird:Storm bird:back;sunburst:Rising sun:back"
  .split(";").map((x) => { const [v, label, at] = x.split(":"); return { v: v!, label: label!, at: at as InkAt }; });
/** Where the second sheet's drawings begin: the next whole row after the first's. */
export const NEW_AT = Math.ceil(FLASH.length / FLASH_COLS) * FLASH_COLS;
export const INK_ROWS = (NEW_AT + Math.ceil(NEW_FLASH.length / FLASH_COLS) * FLASH_COLS) / FLASH_COLS;
/** [how far along it starts, how tall] for each place. */
const PLACED: Record<InkAt, [number, number]> = { upper: [0.092, 0.17], fore: [0.218, 0.165], hand: [0.318, 0.066], neck: [0.866, 0.046], chest: [0.79, 0.14], back: [0.765, 0.19], leg: [0.215, 0.22], calf: [0.235, 0.2] };
/** Which limbs a place is on, and what a drawing made for another limb gets there instead. */
const ON: Record<"arm" | "leg" | "neck" | "chest", InkAt[]> = { arm: ["upper", "fore", "hand"], leg: ["leg", "calf"], neck: ["neck"], chest: ["chest", "back"] };
/** For the paint: 1 front of him only, 2 his back only, 3 the back of a leg, 4 out on his hand, 5 turned a little to the front of an arm. */
const SIDE: Partial<Record<InkAt, number>> = { upper: 5, fore: 5, chest: 1, back: 2, calf: 3, hand: 4 };

// ── what can be picked ──────────────────────────────────────────────────────
/** Ids: a–f old patterns, p… new patterns, s… sleeves, u… upper half, l… lower half, m… a few small ones, x-… one drawing. */
const KINDS = [{ k: "mix", label: "Everything" }, ...FLASH_GROUPS.map(({ k, label }) => ({ k, label }))];
const FILLS = ["smoke", "dots", "scales", "waves", "black", "none"] as const;
export const PATTERNS: Named[] = list("a:Mixed sleeve;b:Tribal bands;c:Script and stars;d:Geometric;e:Feathers;f:Roses;p6:Scales;p7:Armbands;p8:Island pattern;p9:Honeycomb;p10:Chevrons;p11:Water;p12:Tiger stripes;p13:Blackout;p14:Chain;p15:Barbed wire");
export const SLEEVES: Named[] = KINDS.flatMap((g) => [{ v: `s-${g.k}-0`, label: g.label }, { v: `s-${g.k}-1`, label: `${g.label} 2` }, { v: `s-${g.k}-4`, label: `${g.label}, dark` }]);
export const HALVES: Named[] = KINDS.flatMap((g) => [{ v: `u-${g.k}-0`, label: `${g.label}, top` }, { v: `l-${g.k}-0`, label: `${g.label}, bottom` }]);
export const SMALLS: Named[] = KINDS.map((g) => ({ v: `m-${g.k}-5`, label: g.label }));
export const SINGLES = FLASH_GROUPS.map((g) => ({ k: g.k, label: g.label, list: g.list.map((x) => ({ v: `x-${x.v}`, label: x.label })) }));
/** The same sleeves with scales behind the drawings. */
export const BACKED: Named[] = KINDS.map((g) => ({ v: `s-${g.k}-2`, label: `${g.label}, scales` }));
/** Three whole sleeves unlike each other and unlike the rest: solid black cut with waves, wide woven bands, and one of the sea. */
export const NEW_SLEEVES: Named[] = list("p16:Black waves;p17:Wide bands;s-sea-3:Deep sea");
/** Every pick that is drawn on him for its picture, in the order of that sheet. (New ones go at the end.) */
export const WORN: Named[] = [...SLEEVES, ...HALVES, ...SMALLS, ...PATTERNS, ...BACKED, ...NEW_SLEEVES];
export const NEW_SINGLES: Named[] = NEW_FLASH.map((x) => ({ v: `x-${x.v}`, label: x.label }));
/** This ink needs the second sheet. */
export const needsNew = (spec: readonly number[]): boolean => spec[0]! > 1 && spec[3]! >= NEW_AT;
export const ALL_INKS: Named[] = [...WORN, ...SINGLES.flatMap((g) => g.list), ...NEW_SINGLES];

const hash = (s: string) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822519);
  return (h ^ (h >>> 13)) >>> 0;
};
/** The old look has six designs: a new one lands on one of those, always the same. */
export const oldInk = (id: string | undefined): string | undefined => (!id || (id.length === 1 && "abcdef".includes(id)) ? id : "abcdef"[hash(id) % 6]);

export const INK_AT = ["armL", "armR", "legL", "legR", "neck", "chest"] as const;
/** For the paint: [kind, seed, background, first drawing] and [from, to, how many drawings, how tall one is]. */
export type InkSpec = [number, number, number, number, number, number, number, number];
const OFF: InkSpec = [0, 0, 0, 0, 0, 0, 1, 1];
/** From the shoulder down for an arm, from the floor up for the rest. */
const SPAN = { arm: [0.006, 0.31, 0.142], leg: [0.075, 0.36, 0.22], neck: [0.846, 0.888, 0.866], chest: [0.62, 0.85, 0.78] } as const;
export function inkSpec(id: string | undefined, place: (typeof INK_AT)[number]): InkSpec {
  if (!id) return OFF;
  const [name, own] = id.split("#");
  const part = place.startsWith("arm") ? "arm" : place.startsWith("leg") ? "leg" : (place as "neck" | "chest");
  const [from, to, mid] = SPAN[part];
  const old = "abcdef".indexOf(name!);
  if (name!.length === 1 && old >= 0) return [1, 0, 0, old, -1, 9, 1, 1];
  if (name![0] === "p") return [1, 0, 0, Number(name!.slice(1)) || 0, from, to, 1, 1];
  const seed = (own ? Number(own) : hash(name! + place)) % 997;
  if (name![0] === "x") {
    const n = NEW_FLASH.findIndex((x) => x.v === name!.slice(2));
    if (n >= 0) {
      const own = NEW_FLASH[n]!.at;
      const spot = ON[part].includes(own) ? own : ON[part][0]!;
      const [along, tall] = PLACED[spot];
      return [3, SIDE[spot] ?? 0, 5, NEW_AT + n, along, 0, 1, tall];
    }
    const i = FLASH.findIndex((x) => x.v === name!.slice(2));
    const [at, h] = { arm: [0.082, 0.1], leg: [0.225, 0.14], neck: [0.864, 0.04], chest: [0.795, 0.09] }[part] as [number, number];
    return i < 0 ? OFF : [3, 0, 5, i, at, 0, 1, h];
  }
  const [kind, group, fill] = name!.split("-");
  if (group === "sea") {
    // (The first four of the second sheet are of the sea.)
    return [2, seed, Number(fill) || 0, NEW_AT, from, to, 4, (to - from) / Math.max(1, Math.round((to - from) / 0.1))];
  }
  let [base, n] = [0, FLASH.length];
  if (group !== "mix") {
    base = 0;
    for (const g of FLASH_GROUPS) { if (g.k === group) { n = g.list.length; break; } base += g.list.length; }
    if (base >= FLASH.length) return OFF;
  }
  // (Arms run down, the rest up: his upper half is the first part of an arm and the last part of a leg.)
  const top = (kind === "u") === (part === "arm");
  const [a, b] = kind === "u" || kind === "l" ? (top ? [from, mid] : [mid + 0.012, to]) : [from, to];
  const rows = Math.max(1, Math.round((b - a) / { arm: 0.084, leg: 0.1, neck: 0.042, chest: 0.09 }[part]));
  return [kind === "m" ? 4 : 2, seed, Math.max(0, Number(fill) || 0), base, a, b, n, (b - a) / rows];
}
export const inkFills = FILLS;

/**
 * A real player's ink: his own mix, always the same for him. Made up, nobody's real tattoos. `where` says how much is known: which
 * arms have some, or (ink.ts) how much is on each place, and then nothing is put anywhere else.
 */
export function inkFor(where: "none" | "left" | "right" | "both" | InkWhere, seed: number): Record<string, string> {
  if (where === "none") return {};
  const r = (k: number) => (hash(`${seed}/${k}`) % 1000) / 1000;
  const of = (k: number) => (r(k) < 0.45 ? "mix" : KINDS[1 + Math.floor(r(k + 40) * (KINDS.length - 1))]!.k);
  // (Mostly shaded behind the drawings. The heavy one, 4, only for men marked for it.)
  const fill = r(1) < 0.7 ? 0 : r(1) < 0.83 ? 3 : r(1) < 0.94 ? 2 : 1;
  const own = (k: number) => `#${hash(`${seed}:${k}`) % 997}`;
  const arm = (k: number) => {
    const t = r(k);
    if (t < 0.6) return `s-${of(k + 1)}-${fill}${own(k)}`;
    if (t < 0.7) return `u-${of(k + 1)}-${fill}${own(k)}`;
    if (t < 0.8) return `l-${of(k + 1)}-${fill}${own(k)}`;
    if (t < 0.95) return `m-${of(k + 1)}-5${own(k)}`;
    return PATTERNS[6 + Math.floor(r(k + 2) * 10)]!.v;
  };
  const out: Record<string, string> = {};
  if (typeof where !== "string") {
    const kinds = { dark: "s", full: "s", upper: "u", lower: "l", few: "m" } as const;
    INK_AT.forEach((at, i) => {
      const much = where[at as keyof InkWhere];
      if (much) out[at] = `${kinds[much]}-${of(50 + i)}-${much === "few" ? 5 : much === "dark" ? 4 : fill}${own(50 + i)}`;
    });
    return out;
  }
  if (where !== "right") out["armL"] = arm(10);
  if (where !== "left") out["armR"] = arm(20);
  if (r(2) < 0.16) out["neck"] = `m-${of(30)}-5${own(3)}`;
  if (r(4) < 0.2) out[r(5) < 0.5 ? "legL" : "legR"] = r(6) < 0.5 ? `m-${of(31)}-5${own(4)}` : `x-${FLASH[Math.floor(r(7) * 112)]!.v}`;
  if (r(8) < 0.3) out["chest"] = `m-${of(32)}-5${own(5)}`;
  return out;
}
