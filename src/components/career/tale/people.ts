/**
 * Career, the new story — who stands in a scene and what he looks like. Everybody is the game's own player model, as still pictures (one drawn once
 * per person, so a talk never runs a second live model on a phone): the story's own people as they were made (career/tale/faces.ts), the parent like
 * whoever he built, everybody else with a look of their own. Away from the game (home, the bus) people wear their own clothes, him too. Only a
 * phone that can't draw them shows flat shapes (`Extra` in extra.tsx). A person looks the same every time: it all comes from his id and the seed.
 */
import { useEffect, useState } from "react";
import { BEARDS, HAIRS, HEADS, SKINS } from "@/components/rebuild/athlete/hero-look";
import { myOutfit } from "@/components/park/clothes/mine";
import { READY_FITS } from "@/components/park/clothes/ready-fits";
import { gearOfOutfit, loadStreet, type Outfit, piecesOf } from "@/components/park/clothes/wear";
import { figurePlayer, type TaleFace } from "@/lib/career/tale/faces";
import { whoIs } from "@/lib/career/tale/who";
import type { CareerLook, CareerPlayer, CareerSave } from "@/lib/career/contract";
import { makeRng, mixSeed } from "@/lib/games/rng";

export type Colors = { c: string; c2: string; word: string };
export type ExtraKind = "mom" | "dad" | "coach" | "writer" | "light" | "kid" | "man";
export interface Someone {
  id: string;
  name: string;
  seed: number;
  skin: string;
  /** Drawn flat, as this; without it he is a player and gets the model. */
  flat?: ExtraKind;
  /** On his team: in his colors. */
  mate: boolean;
  /** One of the story's own people, as they were made. */
  face?: TaleFace;
}
/** Where nobody is in a uniform: at home, at Lou's cart after the game, on the bus, in the car. */
export const awayFromTheGame = (scene: { id: string; place?: string }) => ["home", "bus", "campus"].includes(scene.place ?? "") || /^(nba|nfl|all)\.(home|parent)\./.test(scene.id);
/** Ids and names that are no players. A sport's own people are players unless their id or name says otherwise: name a coach "…coach" or "Coach …". */
const FLAT: [RegExp, ExtraKind][] = [
  [/coach|promiser/i, "coach"],
  [/^writer$|reporter|press/i, "writer"],
  [/^other$/, "light"],
  [/^mom$|mother/i, "mom"],
  [/^dad$|father/i, "dad"],
  [/scout|agent|doctor|teacher|owner|driver|janitor|principal|\bgm\b/i, "man"],
];
export function someone(save: CareerSave, id: string, name: string, team?: string): Someone {
  const seed = mixSeed(save.seed, `tale-face-${id}`), r = makeRng(seed);
  // (Family has his skin, near enough.)
  const mine = SKINS.reduce((best, s, i) => (far(s, save.player.look.skin) < far(SKINS[best]!, save.player.look.skin) ? i : best), 0);
  const skin = SKINS[id === "parent" ? Math.max(0, Math.min(SKINS.length - 1, mine + r.int(3) - 1)) : r.int(SKINS.length)]!;
  const young = id === "kid" && save.player.age < 22;
  const flat = id === "parent" ? (/dad/i.test(name) ? "dad" : "mom") : young ? "kid" : FLAT.find(([re]) => re.test(id) || re.test(name))?.[1];
  // (The coaches, the reporters, the rival, the friend, the kid: who.ts knows them all. Somebody it doesn't gets a look of their own below.)
  const face = whoIs(save, id, name, undefined, team)?.face;
  return { id, name, seed, skin, mate: save.tale?.people[id]?.where === "team" || (id === "kid" && save.player.age >= 29), ...(flat ? { flat } : {}), ...(face ? { face } : {}) };
}
/** What somebody who is no player and was never made by hand has on, by what they are, and how old they look. */
const PLAIN: Record<ExtraKind, { age: number; ht: number; wt: number; top: Outfit["top"]; low: Outfit["low"]; tops: readonly string[] }> = {
  coach: { age: 48, ht: 73, wt: 205, top: "polo", low: "track", tops: [] },
  writer: { age: 36, ht: 69, wt: 165, top: "jacket", low: "jeans", tops: ["#69704a", "#5d6673", "#6d4a35"] },
  light: { age: 30, ht: 71, wt: 180, top: "hoodie", low: "joggers", tops: ["#3a3f49", "#27324f"] },
  man: { age: 45, ht: 71, wt: 195, top: "zipped", low: "cargo", tops: ["#27324f", "#3a3f49", "#7d332c"] },
  kid: { age: 10, ht: 54, wt: 80, top: "tee", low: "shorts", tops: ["#f0b84a", "#1f8f95", "#e8735a"] },
  mom: { age: 45, ht: 66, wt: 145, top: "jacket", low: "jeans", tops: ["#4b2142"] },
  dad: { age: 47, ht: 71, wt: 190, top: "polo", low: "jeans", tops: ["#27324f"] },
};
const outfit = (top: Outfit["top"], low: Outfit["low"], a: string, b: string): Outfit => ({ top, topA: a, topB: b, topP: "plain", low, lowA: low === "jeans" ? "#4a6f9e" : "#3a3f49", lowB: "#8b919c", shoes: "court", shoe: "#f4f4f0", shoeB: "#3a3f49", sole: "#d8c39a", hat: "none", hatA: a, hatB: b });
/** Somebody's own clothes, the same every time. */
const ownClothes = (seed: number): Outfit => READY_FITS[seed % READY_FITS.length]!.outfit;
const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const far = (a: string, b: string) => rgb(a).reduce((n, v, i) => n + Math.abs(v - (rgb(b)[i] ?? 0)), 0);

/** A player nobody made by hand: a head, a cut and a beard that go together, always the same for the same person. */
export function lookFor(w: Someone, age: number): CareerLook {
  const r = makeRng(w.seed), pick = <T,>(xs: readonly T[]) => xs[r.int(xs.length)]!;
  const dark = (SKINS as readonly string[]).indexOf(w.skin) > 5;
  const heads = HEADS.filter((h) => ((h.w["euro"] ?? 0) > 0.5) !== dark);
  const cuts = HAIRS.filter((h) => (dark ? h.group !== "Long" && !["straight", "slick", "sidepart", "spiky", "crew"].includes(h.v) : h.group === "Short" && h.v !== "waves"));
  const color = dark ? "#17120f" : pick(["#17120f", "#3a2718", "#5b3a21"]);
  return { skin: w.skin, head: pick(heads.length ? heads : HEADS).v, face: {}, hair: { style: pick(cuts.length ? cuts : HAIRS).v, color }, beard: { style: age < 20 || r.next() < 0.4 ? "none" : pick(BEARDS.slice(1)).v, color }, shape: {}, tattoos: {}, brow: { style: 11 }, marks: {} };
}

const drawn = new Map<string, string>();
/** One picture after another: two models built at once is a stutter on a phone. */
let line: Promise<unknown> = Promise.resolve();
type Model = Pick<CareerPlayer, "id" | "last" | "num" | "body" | "look" | "gear" | "sport">;
const keyOf = (p: Model, colors: Colors) => JSON.stringify([p.id, p.sport, p.num, p.last, p.body.ht, p.body.wt, p.look, p.gear["home"], colors]);
async function still(p: Model, colors: Colors): Promise<string | null> {
  const key = keyOf(p, colors);
  const had = drawn.get(key);
  if (had) return had;
  const { PlayerView, lookPatch } = await import("../player3d-view");
  // (Clothes come down as small files of their own; without them he would be drawn in a plain uniform.)
  const worn = p.gear["home"];
  if (worn?.["clTop"]) await loadStreet(0, piecesOf({ top: worn["clTop"], low: worn["clLow"], chain: worn["clChain"], shoes: worn["clShoes"], bag: worn["clBag"] } as Parameters<typeof piecesOf>[0])).catch(() => undefined);
  const view = new PlayerView(document.createElement("canvas"), 560);
  try {
    const gear = p.gear["home"] ?? {};
    const pic = await view.snap({ id: p.id, last: p.last, num: p.num, ht: p.body.ht, wt: p.body.wt, look: lookPatch(p, gear), colors, sport: p.sport, wear: gear }, "body", 1);
    if (pic) drawn.set(key, pic);
    return pic;
  } finally {
    view.dispose();
  }
}
/** The pictures of these players, as they get ready. `null` = this phone can't draw him, and he is drawn flat instead. */
export function useStills(list: { id: string; model: Model; colors: Colors }[]): Record<string, string | null> {
  const [pics, setPics] = useState<Record<string, string | null>>(() => Object.fromEntries(list.flatMap((x) => (drawn.has(keyOf(x.model, x.colors)) ? [[x.id, drawn.get(keyOf(x.model, x.colors))!]] : []))));
  const key = list.map((x) => `${x.id}${keyOf(x.model, x.colors)}`).join("|");
  useEffect(() => {
    let gone = false;
    for (const x of list) {
      const job = line.then(() => (gone ? null : still(x.model, x.colors).catch(() => null)));
      line = job;
      void job.then((pic) => !gone && setPics((was) => ({ ...was, [x.id]: pic })));
    }
    return () => void (gone = true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return pics;
}
const plain = { c: "#4a5262", c2: "#d6d9df", word: "" };
type Drawn = { id: string; model: Model; colors: Colors };
const dressed = (model: Model, o: Outfit): Model => ({ ...model, sport: "nba", gear: { home: gearOfOutfit(o) } });
/** The player himself: as he is in uniform, or in the clothes picked in the closet. */
export const mine = (me: CareerPlayer, colors: Colors, street: boolean): Drawn => ({ id: "me", model: street ? dressed(me, myOutfit()) : me, colors });
/** The model of somebody who isn't him. `street`: away from the game, in their own clothes. */
export function modelOf(w: Someone, me: CareerPlayer, colors: Colors, street = false): Drawn {
  const shirt = w.mate ? colors : plain;
  if (w.face) {
    const f = w.face, num = f.game ? Object.values(f.game)[0]! : "";
    // (A player of the story is in uniform where the game is; everybody else, and he too away from it, in clothes.)
    const own = !f.game || street;
    const o = f.wear["usual"];
    return { id: w.id, model: own && o ? (dressed(figurePlayer(f) as unknown as Model, o) as Model) : { ...(figurePlayer(f) as unknown as Model), num, sport: me.sport }, colors: shirt };
  }
  if (w.flat) {
    const p = PLAIN[w.flat], r = makeRng(mixSeed(w.seed, "body"));
    // (The coach is in the team's colors wherever he stands.)
    const a = w.flat === "coach" ? colors.c : p.tops[r.int(p.tops.length)]!;
    const look = lookFor(w, p.age);
    return { id: w.id, model: dressed({ id: `tale-${w.id}`, last: "", num: "", sport: "nba", body: { ...me.body, ht: p.ht + r.int(3) - 1, wt: p.wt, arm: p.ht + 3 }, look: w.flat === "kid" ? { ...look, beard: { style: "none", color: "#17120f" } } : look, gear: {} }, outfit(p.top, p.low, a, colors.c2)), colors: shirt };
  }
  const r = makeRng(mixSeed(w.seed, "body"));
  const age = w.id === "kid" ? me.age - 11 : me.age;
  const ht = Math.round(me.body.ht + (r.next() - 0.5) * 5), wt = Math.round(me.body.wt + (r.next() - 0.5) * 24);
  const num = String((w.seed % 54) + 1);
  const model: Model = { id: `tale-${w.id}`, last: w.name.split(" ").at(-1) ?? "", num: num === me.num ? "8" : num, sport: me.sport, body: { ...me.body, ht, wt }, look: lookFor(w, age), gear: {} };
  return { id: w.id, model: street ? dressed(model, ownClothes(w.seed)) : model, colors: shirt };
}
