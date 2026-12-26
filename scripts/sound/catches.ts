/**
 * The catch practice without a picture: a thumb runs under each ball and presses, the ear says what is heard.
 *   bun scripts/sound/catches.ts when          is the rush of the ball fullest when it is best to press? (caught, and clean, by when he pressed)
 *   bun scripts/sound/catches.ts heard [balls] what is heard, ball by ball, and how many sounds that is
 *   bun scripts/sound/catches.ts hits <wav>    the catch that hits (feels B and C), one after another, for the ear
 */
import { writeFileSync } from "node:fs";
import { makeRng } from "../../src/lib/games/rng";
import { footballLineup } from "../../src/lib/park/football/brain/men";
import { lineupOf } from "../../src/lib/park/football/down";
import { LotGame } from "../../src/lib/park/football/lot/game";
import { AirPractice, orderOf, THROWS, type AirMode, type Throw } from "../../src/lib/rebuild/play/air-practice";
import { ALL_PLAYS } from "../../src/lib/rebuild/play/design";
import { dice, make, RUSH } from "../../src/components/rebuild/gameday/audio/bodies";
import type { Cue, Venue } from "../../src/components/rebuild/gameday/audio/ear";
import { mixdown, wav } from "./tape";
import { FootEar } from "../../src/components/rebuild/gameday/audio/foot";

const game = new LotGame("night", 5);
const [thrower, snapper, a, b] = game.mates as (typeof game.me)[];
const [off, def] = [lineupOf([thrower!, snapper!, game.me, a!, b!]), footballLineup(game.team, 5)];
const play = ALL_PLAYS.find((p) => p.kind === "pass" && (!p.form || p.form === "spread"))!;
export function ball(mode: AirMode, kind: Throw, seed: number, before: number, ear?: FootEar) {
  const s = new AirPractice({ off, def, play, los: 25, rng: makeRng(seed) }, mode, kind, seed % 2 ? 1 : -1, 0.3);
  s.snap();
  let pressed = false, at = 0, n = 0, over = 0;
  const heard: string[] = [];
  for (let i = 0; i < 60 * 9 && over < 60; i++) {
    const w = s.free, m = s.me, b = w.ball;
    if (!s.end) {
      if (!b) mode === "corner" ? s.run(Math.max(-1, Math.min(1, s.wr.x - m.x)), Math.max(-1, Math.min(1, s.wr.y + 2 - m.y))) : s.run(0, 1);
      else {
        const left = b.aim.t - w.t, dx = b.aim.x - m.x, dy = b.aim.y - (THROWS[kind].jump ? 0.35 : 0) - m.y, d = Math.hypot(dx, dy) || 1, k = Math.min(1, d / Math.max(0.1, left) / m.top + 0.03);
        if (!m.leap && m.down <= 0) s.run(d < 0.12 ? 0 : (dx / d) * k, d < 0.12 ? 0 : (dy / d) * k);
        if (!pressed && b.needs !== "feet" && left <= before) (pressed = true), s.press(b.needs === "dive" ? "dive" : "jump");
      }
    } else over++, s.run(0, 0.9);
    s.step();
    if (b && !at && w.held) at = w.t - b.aim.t;
    if (ear) {
      ear.now += 1 / 60;
      ear.practice = m.id;
      for (const e of w.events.slice(n)) ear.air(e, (id) => w.men.find((x) => x.id === id), w.ball, w.t);
      n = w.events.length;
      ear.coming(w, m, i % 20 < 10 ? 1 : 2);
      for (const c of ear.take()) heard.push(`${(b ? c.at - ear.now + w.t - b.aim.t : 0).toFixed(2)} ${c.id} ${c.vol.toFixed(2)}`);
      ear.stops();
    }
  }
  return { end: s.end?.kind, at, clean: s.free.events.some((e) => /:(snap|pick):2$/.test(e)), heard };
}
const [what = "when", many = "12"] = process.argv.slice(2);
if (what === "hits") {
  // Each scene: where, and what the game says, seconds after the touch.
  const up: [number, string][] = [[-0.26, "up:wr:jump"], [0.3, "land:wr:clean"]], two: [number, string][] = [...up, [-0.24, "up:cb:jump"]];
  const scenes: [string, Venue, [number, string][]][] = [
    ["a catch on his feet", "stadium", [[0, "hands:wr:snap:1"]]],
    ["a catch in a jump, not perfect", "stadium", [...up, [0, "hands:wr:snap:1"]]],
    ["perfect", "stadium", [...up, [0, "hands:wr:snap:2"]]],
    ["perfect again", "stadium", [...up, [0, "hands:wr:snap:2"]]],
    ["over the corner, then a touchdown", "stadium", [...two, [0, "hands:wr:snap:2"], [2.4, "td"]]],
    ["missed", "stadium", [...up, [0.2, "hands:wr:nothing"], [0.9, "ball:ground"]]],
    ["the lot: over the corner, then a touchdown", "lot", [...two, [0, "hands:wr:snap:2"], [2.4, "td"]]],
  ];
  const men = { wr: { x: 20, y: 20, side: "o" as const }, cb: { x: 20.5, y: 20, side: "d" as const } }, cues: Cue[] = [];
  let at = 0;
  for (const [i, [name, venue, words]] of scenes.entries()) {
    const ear = new FootEar(venue, dice(11 + i)), aim = { x: 20, y: 20, t: 1 }, b = { x: 20, y: 20, loose: false, aim };
    [ear.practice, ear.feel] = ["wr", "B"];
    const long = words.some(([, e]) => e === "td") ? 6.6 : 2.9;
    for (let t = 0; t < long; t += 1 / 60) {
      ear.now = at + t;
      ear.coming({ t, held: t >= 1 ? "wr" : null, dead: false, ball: b }, { id: "wr", vx: 0, vy: 0, top: 9, up: 0, down: 0 }, 0);
      for (const [k, e] of words) if (t >= 1 + k && t < 1 + k + 1 / 60) e === "td" ? ear.touchdown() : ear.air(e, (id) => men[id as "wr"], b, t);
      cues.push(...ear.take());
      ear.stops();
    }
    console.log(`${at.toFixed(1)} s ${name}: ${cues.filter((c) => c.at >= at).map((c) => `${(c.at - at - 1).toFixed(2)} ${c.id} ${c.vol.toFixed(2)}`).join(" | ")}`);
    at += long;
  }
  // (One room for all of it: the stadium's.)
  writeFileSync(many, wav(mixdown(cues, Math.ceil(at), make, "stadium")));
} else if (what === "when") {
  console.log(`the rush is fullest ${(RUSH.len - RUSH.top).toFixed(2)} s before the ball is there`);
  for (const [name, kinds] of [["jump", ["deep", "fade", "short"]], ["dive", ["low", "over", "wide"]]] as [string, Throw[]][])
    for (let before = 0.5; before > 0.04; before -= 0.06) {
      const all = kinds.flatMap((k) => Array.from({ length: 30 }, (_, i) => ball("alone", k, i + 1, before)));
      const got = all.filter((x) => x.end === "caught" || x.end === "saved"), off = got.map((x) => x.at).sort((p, q) => p - q);
      console.log(`${name} pressed ${before.toFixed(2)} s before: caught ${got.length} of ${all.length}, clean ${all.filter((x) => x.clean).length}; in his hands ${off.length ? `${off[Math.floor(off.length * 0.1)]!.toFixed(2)} / ${off[off.length >> 1]!.toFixed(2)} / ${off[Math.floor(off.length * 0.9)]!.toFixed(2)}` : "-"} s from the time meant`);
    }
} else
  for (const mode of ["alone", "covered", "corner"] as const) {
    const ear = new FootEar("stadium", dice(3));
    for (let k = 0; k < Number(many); k++) {
      const kind = orderOf(mode)[k % orderOf(mode).length]!, r = ball(mode, kind, k + 1, 0.27, ear);
      console.log(`${mode} ${kind} ${r.end}: ${r.heard.join(" | ")}`);
    }
  }
