/**
 * Career, the new story — who stands in a scene and what he looks like. Everybody is the game's own player model, as still pictures (one drawn once
 * per person, so a talk never runs a second live model on a phone): the story's own people as they were made (career/tale/faces.ts), the parent like
 * whoever he built, everybody else with a look of their own. Away from the game (home, the bus) people wear their own clothes, him too. Only a
 * phone that can't draw them shows flat shapes (`Extra` in extra.tsx). A person looks the same every time: it all comes from his id and the seed.
 */
import { type Show } from "@/lib/career/tale/feel";
import { useEffect, useState } from "react";
import { BEARDS, HAIRS, HEADS, SKINS } from "@/components/rebuild/athlete/hero-look";
import { myOutfit } from "@/components/park/clothes/mine";
import { READY_FITS } from "@/components/park/clothes/ready-fits";
import { gearOfOutfit, loadPrints, loadStreet, type Outfit, piecesOf } from "@/components/park/clothes/wear";
import { figurePlayer } from "@/lib/career/tale/faces";
import { keeper, lender } from "./stills";
import { type Person, whoIs } from "@/lib/career/tale/who";
import type { CareerLook, CareerPlayer, CareerSave } from "@/lib/career/contract";
import { wearNumber } from "@/lib/career/numbers";
import { makeRng, mixSeed } from "@/lib/games/rng";

export type Colors = { c: string; c2: string; word: string };
export type ExtraKind = "mom" | "dad" | "coach" | "writer" | "light" | "kid" | "man";
export interface Someone {
  id: string;
  name: string;
  seed: number;
  skin: string;
  /** What he is drawn as on a phone that can't draw the model (extra.tsx). */
  flat?: ExtraKind;
  /** On his team: in his colors. */
  mate: boolean;
  /** Who he is in this story: face, clothes (career/tale/who.ts). */
  who?: Person;
}
/** Where nobody is in a uniform: at home, at Lou's cart after the game, on the bus, in the car. */
export const awayFromTheGame = (scene: { id: string; place?: string }) => ["home", "bus", "campus"].includes(scene.place ?? "") || /^(nba|nfl|all)\.(home|parent)\./.test(scene.id);
/** Ids and names that are no players, for the flat stand-in. */
const FLAT: [RegExp, ExtraKind][] = [
  [/coach|promiser/i, "coach"],
  [/^writer$|reporter|press/i, "writer"],
  [/^other$/, "light"],
  [/^mom$|mother/i, "mom"],
  [/^dad$|father/i, "dad"],
  [/scout|agent|doctor|teacher|owner|driver|janitor|principal|\bgm\b/i, "man"],
];
/** By old-talk.ts: a teammate, an older one, a rookie. All of them on his team. */
const PLAYER = /^(teammate|mentor|rookie|friend|rival):/, MATE = /^(teammate|mentor|rookie):/;
export function someone(save: CareerSave, id: string, name: string, team?: string): Someone {
  const seed = mixSeed(save.seed, `tale-face-${id}`), r = makeRng(seed);
  const skin = SKINS[r.int(SKINS.length)]!;
  const flat = id === "parent" ? (/dad/i.test(name) ? "dad" : "mom") : id === "kid" && save.player.age < 22 ? "kid" : FLAT.find(([re]) => re.test(id) || re.test(name))?.[1];
  const who = whoIs(save, id, name, undefined, team) ?? undefined;
  return { id, name, seed, skin, mate: who?.mate ?? (MATE.test(id) || (id.startsWith("friend:") && (save.world as { stage?: string } | undefined)?.stage === "hs") || save.tale?.people[id]?.where === "team"), ...(flat ? { flat } : {}), ...(who ? { who } : {}) };
}

/** A player nobody made by hand: a head, a cut and a beard that go together, always the same for the same person. */
export function lookFor(w: Someone, age: number): CareerLook {
  const r = makeRng(w.seed), pick = <T,>(xs: readonly T[]) => xs[r.int(xs.length)]!;
  const dark = (SKINS as readonly string[]).indexOf(w.skin) > 5;
  const heads = HEADS.filter((h) => ((h.w["euro"] ?? 0) > 0.5) !== dark);
  const cuts = HAIRS.filter((h) => (dark ? h.group !== "Long" && !["straight", "slick", "sidepart", "spiky", "crew"].includes(h.v) : h.group === "Short" && h.v !== "waves"));
  const color = dark ? "#17120f" : pick(["#17120f", "#3a2718", "#5b3a21"]);
  return { skin: w.skin, head: pick(heads.length ? heads : HEADS).v, face: {}, hair: { style: pick(cuts.length ? cuts : HAIRS).v, color }, beard: { style: age < 20 || r.next() < 0.4 ? "none" : pick(BEARDS.slice(1)).v, color }, shape: {}, tattoos: {}, brow: { style: 11 }, marks: {} };
}

const drawn = keeper(32);
/** One picture after another: two models built at once is a stutter on a phone. */
let line: Promise<unknown> = Promise.resolve();
type Model = Pick<CareerPlayer, "id" | "last" | "num" | "body" | "look" | "gear" | "sport">;
/** How much of him is in the picture: down to his belt, or (a talk that fills the screen) head and chest. */
export type Near = "body" | "bust" | "full";
/** One of the pictures made of him in one go: a face he pulls, or him from behind. */
export type Pose = Show | "back";
const keyOf = (p: Model, colors: Colors, turn?: number, near?: Near, stage?: number) => JSON.stringify([p.id, p.sport, p.num, p.last, p.body.ht, p.body.wt, p.look, p.gear["home"], colors, turn, near, stage]);
/** His picture, and one more for each face he pulls in the scene (`id#show`), all from the one time he is made. */
async function still(p: Model, colors: Colors, turn?: number, faces: readonly Pose[] = [], near?: Near, stage?: number): Promise<Record<string, string> | null> {
  const key = keyOf(p, colors, turn, near, stage);
  const had = drawn.get(key), more = faces.map((f) => drawn.get(key + f));
  if (had && more.every(Boolean)) return Object.fromEntries([["", had], ...faces.map((f, i) => [f, more[i]!])]);
  const { PlayerView, lookPatch } = await import("../player3d-view");
  // (Clothes come down as small files of their own; without them he would be drawn in a plain uniform.)
  const worn = p.gear["home"];
  if (worn?.["clTop"]) await Promise.all([loadPrints().catch(() => undefined), loadStreet(0, piecesOf({ top: worn["clTop"], low: worn["clLow"], chain: worn["clChain"], shoes: worn["clShoes"], bag: worn["clBag"] } as Parameters<typeof piecesOf>[0])).catch(() => undefined)]);
  // (One painter for everybody, kept while there is somebody to paint: a new drawing surface for every person, scene after scene, is what a
  // phone runs out of.)
  const made: Record<string, string> = {};
  const pic = await painter.use(
    () => new PlayerView(560, true),
    (view) => {
      // (A child is framed as a grown man would be, and so stands small in his picture.)
      // (`stage`: head to foot, framed for somebody that tall, so he stands true beside them.)
      view.stageHt = stage ?? (near !== "bust" && p.body.ht < 62 ? 74 : 0);
      const gear = p.gear["home"] ?? {};
      return view.snap({ id: p.id, last: p.last, num: p.num, ht: p.body.ht, wt: p.body.wt, look: lookPatch(p, gear), colors, sport: p.sport, wear: gear }, near ?? "body", 1, turn, faces, (i, shot) => void (made[faces[i]!] = shot));
    },
  );
  if (!pic) return null;
  drawn.set(key, pic);
  for (const [f, shot] of Object.entries(made)) drawn.set(key + f, shot);
  return { "": pic, ...made };
}
const painter = lender<import("../player3d-view").PlayerView>(5000);
/** A game or the closet is opening: the painter gives the phone its graphics back now, not in a moment. */
export const freePainter = () => painter.free();
/** The pictures of these players (and `id#show` for each face asked of one), all of them at once as the last one is ready: until then nobody is there, only the place and the words. `null` = this phone can't draw him, and he is drawn flat instead. */
export function useStills(list: { id: string; model: Model; colors: Colors; /** How far he is turned to the picture's right (left below zero). */ turn?: number | undefined; faces?: readonly Pose[] | undefined; near?: Near; stage?: number | undefined | undefined }[]): Record<string, string | null> {
  const [pics, setPics] = useState<Record<string, string | null>>(() => {
    const had = list.flatMap((x) => ["" as const, ...(x.faces ?? [])].map((f) => [f ? `${x.id}#${f}` : x.id, drawn.get(keyOf(x.model, x.colors, x.turn, x.near, x.stage) + f)] as const));
    return had.every(([, pic]) => pic) ? Object.fromEntries(had as [string, string][]) : {};
  });
  const key = list.map((x) => `${x.id}${keyOf(x.model, x.colors, x.turn, x.near, x.stage)}${(x.faces ?? []).join()}`).join("|");
  useEffect(() => {
    let gone = false;
    // (On the screen from here on: none of these is thrown out to make room.)
    const leave = drawn.hold(list.flatMap((x) => ["", ...(x.faces ?? [])].map((f) => keyOf(x.model, x.colors, x.turn, x.near, x.stage) + f)));
    const jobs = list.map((x) => {
      const job = line.then(() => (gone ? null : still(x.model, x.colors, x.turn, x.faces, x.near, x.stage).catch(() => null)));
      line = job;
      return job.then(async (pics) => {
        // (Unpacked too, or the biggest picture would still come a moment after the others.)
        if (pics && !gone) await Promise.all(Object.values(pics).map((src) => Object.assign(new Image(), { src }).decode().catch(() => undefined)));
        return ["" as const, ...(x.faces ?? [])].map((f) => [f ? `${x.id}#${f}` : x.id, pics ? (pics[f] ?? pics[""]!) : null] as const);
      });
    });
    void Promise.all(jobs).then((all) => !gone && setPics(Object.fromEntries(all.flat())));
    return () => {
      gone = true;
      leave();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return pics;
}
const plain = { c: "#4a5262", c2: "#d6d9df", word: "" };
type Drawn = { id: string; model: Model; colors: Colors };
const dressed = (model: Model, o: Outfit): Model => ({ ...model, sport: "nba", gear: { home: gearOfOutfit(o) } });
/** Clothes of his own with no number on them, the same every time: for whoever has picked none. */
const ownClothes = (seed: number): Outfit => {
  const fits = READY_FITS.filter((x) => !x.outfit.number);
  return fits[seed % fits.length]!.outfit;
};
const picked = () => {
  try {
    return !!window.localStorage.getItem("bb-park-outfit");
  } catch {
    return false;
  }
};
/** The player himself: as he is in uniform, or away from the game in the clothes picked in the closet. */
export const mine = (me: CareerPlayer, colors: Colors, street: boolean, seed: number): Drawn => ({ id: "me", model: street ? dressed(me, picked() ? myOutfit() : ownClothes(seed)) : me, colors });
/** What he pulls on for a night out years later, if he never picked anything in the closet. */
const JACKET = { top: "jacket", topA: "#242a36", topB: "#c9b182", topP: "plain", low: "jeans", lowA: "#2f3b55", lowB: "#8b919c", hat: "none", hatA: "#242a36", hatB: "#f4f4f0", shoes: "court", shoe: "#f4f4f0", shoeB: "#8b919c", sole: "#f4f4f0" } as Outfit;
/** Him, years after: his own clothes, and a beard if he never wore one. */
export const older = (me: CareerPlayer): Drawn => {
  const beard = me.look.beard.style === "none" ? { style: BEARDS[1]!.v, color: me.look.hair.color } : me.look.beard;
  return { id: "later", model: dressed({ ...me, num: "", look: { ...me.look, beard } }, picked() ? myOutfit() : JACKET), colors: plain };
};
/** A number for a player nobody gave one, never the user's: one that is worn where the user plays. */
const shirtOf = (w: Someone, me: CareerPlayer) => wearNumber(me.sport, me.pos, "college", new Set([me.num]), w.seed);
/** The model of somebody who isn't him. `street`: away from the game, so nobody is in a uniform. */
export function modelOf(w: Someone, me: CareerPlayer, colors: Colors, street = false): Drawn {
  const shirt = w.mate ? colors : plain;
  const r = makeRng(mixSeed(w.seed, "body"));
  if (w.who) {
    const { face, outfit } = w.who;
    const model = figurePlayer(face) as unknown as Model;
    const own = outfit ?? (street ? (face.wear["usual"] ?? ownClothes(w.seed)) : undefined);
    if (own) {
      const m = dressed(model, own);
      // (Junie's ball, Coach Amos's book, Lou's apron.)
      return { id: w.id, model: face.holds ? { ...m, gear: { home: { ...m.gear["home"], holds: face.holds } } } : m, colors: shirt };
    }
    const num = face.game ? Object.values(face.game)[0]! : face.num || shirtOf(w, me);
    return { id: w.id, model: { ...model, sport: me.sport, num: num === me.num ? "8" : num }, colors: shirt };
  }
  const ht = Math.round(me.body.ht + (r.next() - 0.5) * 5), wt = Math.round(me.body.wt + (r.next() - 0.5) * 24);
  const model: Model = { id: `tale-${w.id}`, last: w.name.split(" ").at(-1) ?? "", num: "8", sport: me.sport, body: { ...me.body, ht, wt }, look: lookFor(w, me.age), gear: {} };
  // (A player nobody made by hand wears what the team wears, where they play and train.)
  if (!street && PLAYER.test(w.id)) return { id: w.id, model: { ...model, num: shirtOf(w, me) }, colors: shirt };
  return { id: w.id, model: dressed(model, ownClothes(w.seed)), colors: shirt };
}
