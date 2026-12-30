/** A made-up defender (or back) with one takeover, always lit, and the thumb that plays him one step at a time: for finding downs (find-def.ts) and filming them (def.html). */
/* eslint-disable @typescript-eslint/no-explicit-any */
import * as THREE from "three";
import { TakeMarks } from "../../src/components/rebuild/gameday/take-marks";
import { stageWord } from "../../src/components/rebuild/gameday/arcade-hud";
import { autoStep } from "../../src/lib/career/nfl/engine/auto";
import { makeRng } from "../../src/lib/games/rng";
import { defenseThumb, offenseThumb } from "../../src/lib/rebuild/play/thumbs";
import { recAsk } from "./rec-ask";
import { knows } from "../gameday/takeover-down";
// (takeover-down.ts reads its switches from the shell; in the browser there is none.)
(globalThis as any).process ??= { env: {} };
const SKILL = 0.95, HALF = 26.65;
export interface Hand { rng: any; runs: boolean; pre: number; dives: boolean }
export const handOf = (d: any, g: number, n: number, take = ""): Hand => {
  // (Hands on him at the snap: what Bully and Reroute ask for.)
  const man = d.me.man && d.sim.byId.get(d.me.man);
  if (/^(bully|reroute)$/.test(d.sim.o.take?.what ?? "") && man) (d.me.x = d.me.sx = man.x), (d.me.y = d.me.sy = 1.3), (d.me.walked = true);
  const rng = makeRng(g * 100 + n), runs = rng.next() < 0.3 + SKILL * 0.65;
  if (d.job === "def") d.sim.switchDef = () => false;
  else knows(d.sim, d.me.id, SKILL, makeRng(g * 1000 + n), take);
  // (Off the line before the snap: what Drop and Rob and Ninth Man ask for.)
  if (/^(droprob|ninth)$/.test(d.sim.o.take?.what ?? "") && d.me.y < 4) (d.me.y = d.me.sy = 4), (d.me.walked = true);
  return { rng, runs, pre: 0, dives: /^(jars|lightsout)$/.test(d.sim.o.take?.what ?? "") };
};
/** What his thumb does before this step (the play is snapped a moment in; later where he is shown something before the snap). */
export function defStep(d: any, h: Hand) {
  const sim = d.sim;
  if (sim.phase === "pre") return void (++h.pre > (/^(knows|sawit)$/.test(sim.o.take?.what ?? "") ? 90 : 5) && sim.snap());
  if (d.job !== "def") return void (d.mine && sim.phase === "run" ? offenseThumb(sim, SKILL, h.rng) : autoStep(d, SKILL, h.rng));
  if (sim.phase === "run") {
    const c = sim.carrier(), near = c && Math.hypot(c.x - d.me.x, c.y - d.me.y) < 4;
    if (near || sim.lockedBy || (h.runs && sim.t > 0.9 - SKILL * 0.5)) defenseThumb(sim, SKILL, h.rng);
  } else if (sim.ball.air) defenseThumb(sim, SKILL, h.rng);
  else autoStep(d, SKILL, h.rng);
  // (Into the passer with a dive: what Jars the Ball is for.)
  if (h.dives && sim.phase === "live" && !sim.ball.air && Math.hypot(sim.qb.x - d.me.x, sim.qb.y - d.me.y) < 2.2) sim.lunge?.();
}
/** Lit again as soon as it has run out, not on every down: the card with its name only comes on the first. */
export const lit = (s: any, b: any) => (s.hotLeft > 0 ? b : ((s.heat = 1), s.takeOver() ? s.beat : b));
/** The marks themselves, unseen: when does one light up? */
export function watcher(d: any) {
  const sim = d.sim, me = d.me.id, at: number[] = [], spot = (x: string) => { const e = sim.byId.get(x); return e && { x: e.x - HALF, y: 1.4, z: -e.y }; };
  const marks = new TakeMarks(HALF, () => ({ mesh: new THREE.Group(), mat: new THREE.MeshBasicMaterial() }), undefined, spot), lens = new THREE.PerspectiveCamera();
  let told = 0, up = false;
  return { at, look() {
    for (; told < sim.events.length; told++) marks.said(sim, stageWord(sim.events[told], sim.o.take), spot);
    const e = sim.byId.get(me);
    marks.tick(sim, e ? { ...spot(me)!, face: e.dir } : null, lens, 1 / 60);
    if (marks.showing && !up) at.push(+sim.t.toFixed(2));
    up = marks.showing;
  } };
}
/** recAsk's man as one made in the builder: the new ratings count for him, and some takeovers (Bully, Reroute) ask for that. */
export const madeAsk = (pack: any, pos: string, g: number, take: string) => {
  const ask = recAsk(pack, pos, g, take);
  Object.assign(ask.player, { open: true, norm: 90, base: 60, ceil: ask.player.now });
  return ask;
};
