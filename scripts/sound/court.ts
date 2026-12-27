/**
 * The park's court rules (gold, a hand in the face, OUT, the check) and football's run after a catch, as the ears decide them.
 *   bun scripts/sound/court.ts games [how many]        whole games without a picture: how often each is heard
 *   bun scripts/sound/court.ts hoops|foot|two <wav>    one of each, one after another, to listen to
 */
import { writeFileSync } from "node:fs";
import { makeRng } from "../../src/lib/games/rng";
import { dice, make } from "../../src/components/rebuild/gameday/audio/bodies";
import type { Cue, Ear } from "../../src/components/rebuild/gameday/audio/ear";
import { FootEar } from "../../src/components/rebuild/gameday/audio/foot";
import { HoopEar } from "../../src/components/rebuild/gameday/audio/hoops";
import { oneSetup } from "../../src/lib/park/game/one";
import { ParkGame } from "../../src/lib/park/game/game";
import { testSquad } from "../../src/lib/park/game/teams";
import { ParkThumb } from "../../src/lib/park/game/thumbs";
import { mixdown, wav } from "./tape";

const [what = "games", out = "3"] = process.argv.slice(2);
type HoopSim = ParkGame["sim"];
/** Runs one stretch at 60 pictures a second and says what was let through. */
const reel: Cue[] = [];
let clock = 1;
function scene(name: string, ear: Ear, long: number, on: (t: number, first: (at: number) => boolean) => void) {
  const from = reel.length, t0 = clock;
  for (let k = 0; k < long * 60; k++) {
    const t = k / 60;
    ear.now = t0 + t;
    on(t, (at) => t >= at && t - 1 / 60 < at);
    reel.push(...ear.take());
  }
  clock += long;
  console.log(`${t0.toFixed(1)} s ${name}: ${reel.slice(from).map((c) => `${(c.at - t0).toFixed(2)} ${c.id} ${c.vol.toFixed(2)}`).join(" | ")}`);
}

if (what === "games") {
  const squad = testSquad();
  for (const [name, of] of [
    ["ONE ON ONE", (seed: number) => new ParkGame(oneSetup(squad[0]!, 3, seed))],
    ["three on three", (seed: number) => new ParkGame({ seed, squad, foe: "deep", seats: [0] })],
  ] as const) {
    const heard: Record<string, number> = {}, evs: Record<string, number> = {};
    let secs = 0, close = 0;
    for (let g = 0; g < Number(out); g++) {
      const game = of(g * 7 + 3), th = new ParkThumb(game, makeRng(g + 1), g % 2 ? "average" : "good"), ear = new HoopEar("cage", makeRng(g + 9).next);
      const s = game.sim, me = s.ents.find((e) => e.pl.id === squad[0]!.id)!.i;
      ear.see = (x, y) => ({ pan: (x - 25) / 32, near: 45 / (30 + Math.abs(y - 5)) });
      let seen = 0, last = -9;
      for (let k = 0; k < 60 * 60 * 12 && !game.over; k++) {
        th.press();
        game.step();
        ear.now = k / 60;
        const list = s.events.slice(seen);
        seen = s.events.length;
        ear.events(s, list);
        ear.frame(s, me, -1, 1 / 60);
        for (const e of list) if (e.k === "line" || e.k === "check" || (e.k === "release" && e.e === me)) evs[e.k] = (evs[e.k] ?? 0) + 1;
        for (const c of ear.take()) {
          heard[c.id] = (heard[c.id] ?? 0) + 1;
          if (c.at - last < 0.06) close++;
          last = c.at;
        }
        secs += 1 / 60;
      }
    }
    console.log(`${name}: ${out} games, ${Math.round(secs)} s, two within 0.06 s: ${close}\n  events ${JSON.stringify(evs)}\n  heard ${JSON.stringify(Object.fromEntries(Object.entries(heard).sort((a, b) => b[1] - a[1])))}`);
  }
} else if (what === "hoops") {
  const ear = new HoopEar("cage", dice(8));
  const ents = [0, 1].map((i) => ({ i, x: 25, y: 20, vx: 0, vy: 0, z: 0, mv: 0, mk: 0, team: i, side: i, man: 1 - i, jump: 0, shot: { gold: { n: 1, full: 5, mid: 0, con: 0.7 } } }));
  const sim = { ents, mode: "half", game: true, phase: "live", park: { rules: {}, check: null as object | null }, score: [2, 2], q: 1, n: 1000, ball: { state: "held", holder: 0, x: 25, y: 20 } };
  const say = (ev: object) => ear.events(sim as unknown as HoopSim, [{ n: sim.n, ...ev } as never]);
  const go = (name: string, long: number, on: Parameters<typeof scene>[3]) => scene(name, ear, long, (t, first) => (on(t, first), ear.frame(sim as unknown as HoopSim, 0, -1, 1 / 60), sim.n++));
  const shot = (o: object) => ({ k: "release", e: 0, err: 0, auto: false, con: 0, gold: false, ...o });
  const goes = { k: "make", e: 0, pts: 2, swish: true, kind: "jumper", grade: "perfect", call: "jumper" };
  go("nothing yet", 0.5, () => {});
  go("in the gold, and in", 2.4, (_, at) => (at(0) && say(shot({ gold: true })), at(0.95) && say(goes)));
  go("the same without the gold (a green one that fell)", 2.4, (_, at) => (at(0) && say(shot({ err: 5 })), at(0.95) && say(goes)));
  go("a hand in his face, and it comes off", 2.4, (_, at) => (at(0) && say(shot({ con: 0.7, err: 2 })), at(0.95) && say({ k: "miss", e: 0, air: false, kind: "jumper" })));
  go("his hand in the other one's face", 2.4, (_, at) => (at(0) && ((ents[0]!.jump = 14), say(shot({ e: 1, con: 0.7, auto: true }))), at(0.95) && say({ k: "miss", e: 1, air: false, kind: "jumper" })));
  go("OUT", 1.8, (_, at) => at(0) && say({ k: "line", e: 0, to: 1 }));
  for (let k = 0; k < 3; k++)
    go("the check, and live", 2.2, (_, at) => {
      if (at(0)) (sim.park.check = {}), say({ k: "check", e: 0, by: 1, T: 56 });
      if (at(56 / 60)) sim.park.check = null;
    });
  go("tapped away: only live", 1.4, (_, at) => {
    if (at(0)) (sim.park.check = {}), say({ k: "check", e: 0, by: 1, T: 10 });
    if (at(10 / 60)) sim.park.check = null;
  });
  const miss = { k: "miss", e: 0, air: false, kind: "jumper" };
  go("off the rim, softly", 1.6, (_, at) => at(0) && (say(miss), ear.struck({ rim: 0.4, board: 0 })));
  go("a dunk off the back of the rim", 1.8, (_, at) => at(0) && (say(miss), ear.struck({ rim: 1.8, board: 0 })));
  go("off the board, hard", 1.8, (_, at) => at(0) && ear.struck({ rim: 0, board: 1 }));
  writeFileSync(out, wav(mixdown(reel, Math.ceil(clock), make, "cage")));
} else if (what === "two") {
  const ear = new FootEar("lot", dice(5));
  [ear.practice, ear.feel, ear.watched] = ["wr", "B", true];
  const men = [{ id: "wr", side: "o" as const, x: 20, y: 20 }, { id: "mate", side: "o" as const, x: 30, y: 22 }, { id: "cb", side: "d" as const, x: 21, y: 21 }];
  for (const [name, arm, air, who] of [["Deuce to him", "calm", 1.1, "wr"], ["Siren, hard", "loud", 0.7, "wr"], ["Unc, soft and high", "old", 2, "wr"], ["Junior to his mate, and in", "young", 1.4, "mate"], ["Siren again", "loud", 0.7, "wr"]] as const) {
    const w = { t: 0, held: null, dead: false, ball: null as null | { x: number; y: number; loose: boolean; aim: { x: number; y: number; t: number } } };
    const q = { arm, x: 27, y: -5, has: true, pre: true };
    scene(name, ear, who === "mate" ? 7 : 4, (t, first) => {
      w.t = t;
      if (first(0.5)) q.pre = false;
      if (first(1.8)) (q.has = false), (w.ball = { x: q.x, y: q.y, loose: false, aim: { x: 20, y: 20, t: 1.8 + air } });
      ear.quarterback({ ...q }, w);
      ear.coming(w, { ...men[0]!, vx: 0, vy: 0, top: 9, up: 0, down: 0 }, -1);
      if (first(1.8 + air)) ear.air(`hands:${who}:snap:1`, (id) => men.find((m) => m.id === id), null, t);
      if (who === "mate" && first(3.3 + air)) ear.touchdown();
    });
  }
  writeFileSync(out, wav(mixdown(reel, Math.ceil(clock), make, "lot")));
} else {
  const ear = new FootEar("lot", dice(5));
  [ear.practice, ear.feel, ear.watched] = ["wr", "B", true];
  const man = (id: string, side: "o" | "d", vy: number) => ({ id, side, x: 20, y: 20, vx: 0, vy, top: 9, up: 0, down: 0 });
  const wr = man("wr", "o", 9), cb = man("cb", "d", 8), men = [wr, cb];
  const w = { t: 0, held: "wr" as string | null, dead: false, ball: null };
  /** From … on this man is on the ground. */
  let falls: Partial<Record<string, number>> = {}, move: { kind: string; at: number; won: boolean | null } | null = null;
  const go = (name: string, long: number, words: [number, string][], o: { falls?: typeof falls; move?: [number, string]; head?: boolean } = {}) => {
    (falls = o.falls ?? {}), (move = null), (cb.vy = o.head ? -5 : 8);
    ear.air("hands:wr:snap:1", (id) => men.find((m) => m.id === id), null);
    ear.take();
    scene(name, ear, long, (t, first) => {
      for (const [at, e] of words) if (first(at)) ear.air(e, (id) => men.find((m) => m.id === id), null, t);
      if (o.move && first(o.move[0])) move = { kind: o.move[1], at: t, won: true };
      const over = words.some(([at, e]) => e.startsWith("ran") && t >= at);
      ear.coming(w, { ...wr, vy: over ? 0 : 9, stick: [0, 1] }, over ? -1 : Math.floor(t / 0.17) % 2 ? 1 : 2);
      ear.after(move, men, (id) => (t >= (falls[id] ?? 99) ? 0.1 : 0.5));
    });
  };
  go("a cut past his lunge: he slips, they draw a breath", 2.6, [[0.6, "lunge:cb"], [0.85, "cut:wr:cb"]]);
  go("over a low one: he lies there", 2.6, [[0.6, "lunge:cb:low"], [0.75, "up:wr:jump"], [1.2, "land:wr:clean"]], { move: [0.95, "hurdle"], falls: { cb: 1.0 } });
  go("held off with one arm", 2.2, [[0.6, "lunge:cb"]], { move: [0.95, "stiff"] });
  go("caught from behind, and down", 2.4, [[0.6, "lunge:cb"], [0.9, "tackle:wr:cb"], [0.9, "ran:wr:tackled"]], { falls: { wr: 1.35, cb: 1.4 } });
  go("head on, and down", 2.4, [[0.6, "lunge:cb"], [0.9, "tackle:wr:cb"], [0.9, "ran:wr:tackled"]], { falls: { wr: 1.3, cb: 1.35 }, head: true });
  go("by the ankle, and down", 2.4, [[0.6, "lunge:cb:low"], [0.9, "tackle:wr:cb"], [0.9, "ran:wr:tackled"]], { falls: { wr: 1.5, cb: 0.95 } });
  writeFileSync(out, wav(mixdown(reel, Math.ceil(clock), make, "lot")));
}
