/**
 * Career, the new story — who stands in a scene and what he looks like. Players are the game's own player model, as still pictures (one drawn once
 * per person, so a talk never runs a second live model on a phone). Everybody else, who has no model, is drawn flat like the places are
 * (`Extra` in extra.tsx). A person looks the same every time: it all comes from his id and the career's seed.
 */
import { useEffect, useState } from "react";
import { BEARDS, HAIRS, HEADS, SKINS } from "@/components/rebuild/athlete/hero-look";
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
}
/** Ids and names that are no players. A sport's own people are players unless their id or name says otherwise: name a coach "…coach" or "Coach …". */
const FLAT: [RegExp, ExtraKind][] = [
  [/coach|promiser/i, "coach"],
  [/^writer$|reporter|press/i, "writer"],
  [/^other$/, "light"],
  [/^mom$|mother/i, "mom"],
  [/^dad$|father/i, "dad"],
  [/scout|agent|doctor|teacher|owner|driver|janitor|principal|\bgm\b/i, "man"],
];
export function someone(save: CareerSave, id: string, name: string): Someone {
  const seed = mixSeed(save.seed, `tale-face-${id}`), r = makeRng(seed);
  // (Family has his skin, near enough.)
  const mine = SKINS.reduce((best, s, i) => (far(s, save.player.look.skin) < far(SKINS[best]!, save.player.look.skin) ? i : best), 0);
  const skin = SKINS[id === "parent" ? Math.max(0, Math.min(SKINS.length - 1, mine + r.int(3) - 1)) : r.int(SKINS.length)]!;
  const young = id === "kid" && save.player.age < 22;
  const flat = id === "parent" ? (/dad/i.test(name) ? "dad" : "mom") : young ? "kid" : FLAT.find(([re]) => re.test(id) || re.test(name))?.[1];
  return { id, name, seed, skin, mate: save.tale?.people[id]?.where === "team" || (id === "kid" && save.player.age >= 29), ...(flat ? { flat } : {}) };
}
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
/** The model of somebody who isn't him: his age and size worked out from who he is, in his team's colors or in plain gray. */
export function modelOf(w: Someone, me: CareerPlayer, colors: Colors): { id: string; model: Model; colors: Colors } {
  const r = makeRng(mixSeed(w.seed, "body"));
  const age = w.id === "kid" ? me.age - 11 : me.age;
  const ht = Math.round(me.body.ht + (r.next() - 0.5) * 5), wt = Math.round(me.body.wt + (r.next() - 0.5) * 24);
  const num = String((w.seed % 54) + 1);
  return {
    id: w.id,
    model: { id: `tale-${w.id}`, last: w.name.split(" ").at(-1) ?? "", num: num === me.num ? "8" : num, sport: me.sport, body: { ...me.body, ht, wt }, look: lookFor(w, age), gear: {} },
    colors: w.mate ? colors : { c: "#4a5262", c2: "#d6d9df", word: "" },
  };
}
