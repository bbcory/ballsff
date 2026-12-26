/**
 * Receiver against corner (rebuild/play/duel.ts), one down at a time: what a good, an average, a mashing and a lazy thumb make of it.
 *   bun scripts/duel/bench.ts <downs> [good,average,masher,lazy]     through light.sh
 * The thumbs see what the screen shows, a human reaction later, and make mistakes; nobody sees the dice.
 */
import { readFileSync } from "node:fs";
import { makeRng, mixSeed, type Rng } from "../../src/lib/games/rng";
import { cpuQuarterback } from "../../src/lib/career/nfl/engine/down";
import { autoDepth, lineupFrom } from "../../src/lib/rebuild/depth";
import { ALL_PLAYS } from "../../src/lib/rebuild/play/design";
import { DUEL, type Way } from "../../src/lib/rebuild/play/duel";
import { cpuCarry, PlaySim } from "../../src/lib/rebuild/play/sim";
import { newSave, rosterOf } from "../../src/lib/rebuild/season";

const [n = "400", who = "good,average,masher,lazy"] = process.argv.slice(2);
const save = newSave(JSON.parse(readFileSync("public/rebuild-data/nfl.v7.json", "utf8")), 6, 0, 3);
const L = Array.from({ length: 32 }, (_, t) => lineupFrom(autoDepth(rosterOf(save, t)), rosterOf(save, t)));
const PLAYS = ALL_PLAYS.filter((p) => p.kind === "pass" && p.routes.WR1);
const T = { good: { react: 0.26, sd: 0.06, read: 0.88 }, average: { react: 0.36, sd: 0.13, read: 0.6 }, masher: { react: 0, sd: 1, read: 0 }, lazy: { react: 0, sd: 0, read: 0 } } as const;
type Kind = keyof typeof T;
interface Seen { hips: Way | 0; since: number; line: boolean; t: number }
function play(kind: Kind, i: number, seen: Way[]) {
  const k = T[kind], rng: Rng = makeRng(mixSeed(i, kind)), off = L[i % 32]!, def = L[(i * 7 + 5) % 32]!, me = off.WR[0]!.id;
  const sim = new PlaySim({ off, def, play: PLAYS[(i * 5) % PLAYS.length]!, look: (["man", "zone", "deep", "blitz"] as const)[i % 4]!, los: 25 + (i % 40), rng: makeRng(mixSeed(i, "down")), arcade: { o: 0, d: 0 }, rated: me, oneOnOne: { me, seen } });
  sim.takeOff(me, 1);
  sim.snap();
  const film: Seen[] = [], oo = sim.oo;
  let next = 0.1, press = 0.11 + rng.normal() * k.sd, lineAt = -1, acted = -1, things = 0;
  for (let s = 0; s < 1500 && !sim.result; s++) {
    const o = sim.oo;
    if (o) film.push({ hips: o.hips, since: o.since, line: !!o.line, t: sim.t });
    if (sim.phase === "live" && o && kind !== "lazy") {
      if (kind === "masher") { if (sim.t >= next) (next = sim.t + 0.1 + rng.next() * 0.12, sim.flick(rng.pick(["left", "right", "up", "down"] as const))); }
      else if (!o.line) {
        // He saw where the corner stands before the snap; the hands he has to see coming.
        if (lineAt < 0) lineAt = o.stance.side === 0 ? o.punch - DUEL.tell + k.react * 0.95 + rng.normal() * k.sd : 0.12 + k.react * 0.6 + Math.abs(rng.normal()) * k.sd;
        if (sim.t >= lineAt) { const right = rng.next() < k.read; sim.flick(o.stance.side === 0 ? rng.pick(["left", "right"] as const) : (right ? -o.stance.side : o.stance.side) < 0 ? "left" : "right"); things++; }
      } else {
        // Breaks away from hips he has seen open, a reaction later; sees them wrong now and then. Nothing to see for a while: a flick to make him open.
        const old = film[film.length - 1 - Math.round(k.react * 60)], wait = (o.last?.at ?? o.line.at) + 0.4;
        if (old?.line && old.hips && acted !== old.since && sim.t > wait && sim.t > 0.7) { acted = old.since; const right = rng.next() < k.read; sim.flick((right ? -old.hips : old.hips) < 0 ? "left" : "right"); things++; }
      }
    }
    const air = sim.ball.air;
    if (air?.to === me && kind !== "lazy") {
      if (kind === "masher") sim.grab(rng.int(3) as 0 | 1 | 2);
      else if (air.dur - air.t <= press) { const f = sim.byId.get(o?.foe ?? "")!, close = Math.hypot(f.x - me2(sim, me).x, f.y - me2(sim, me).y) < 1.6; sim.grab(Math.min(air.x1, 40 - air.x1) < 1.5 ? 3 : close && rng.next() < k.read ? 1 : close ? 0 : 2); }
    }
    if (sim.phase === "live") cpuQuarterback(sim, me2(sim, me), 60);
    else if (sim.phase === "run") cpuCarry(sim);
    sim.step();
  }
  if (oo?.breaks.length) seen.unshift(...oo.breaks.slice(0, 2)), (seen.length = Math.min(4, seen.length));
  return { sim, oo, me, things };
}
const me2 = (s: PlaySim, id: string) => s.byId.get(id)!;
for (const kind of who.split(",") as Kind[]) {
  const S: Record<string, number> = {}, add = (k: string, v = 1) => (S[k] = (S[k] ?? 0) + v), pc = (a: string, b: string) => `${((100 * (S[a] ?? 0)) / Math.max(1, S[b] ?? 0)).toFixed(0)}%`;
  const seen: Way[] = [];
  for (let i = 0; i < Number(n); i++) {
    const { sim, oo, me } = play(kind, i, seen), r = sim.result!;
    add("downs"); if (!oo) { add("none"); continue; }
    if (oo.stance.up) add("up"), add(`line ${oo.line?.says}`), add(oo.stance.side ? "shade" : "face"), oo.line?.says === "by" && add(oo.stance.side ? "shade by" : "face by");
    for (const e of sim.events) { const m = /^oo:break:(\w+)/.exec(e); if (m) add("breaks"), add(`b ${m[1]}`); if (e.startsWith("oo:trip")) add("trips"); }
    if (sim.events.some((e) => e.startsWith("oo:break:open"))) add("opened");
    const his = ["pass", "inc", "int"].includes(r.kind) && r.target === me;
    if (his) add("his"), r.kind === "pass" && (add("caught"), add("yards", r.yards), add("air", r.air), r.yards >= 25 && add("big")), r.kind === "int" && add("picked"), r.td && add("td");
    if (his && sim.events.some((e) => e.startsWith("oo:break:open") || /^oo:line:by/.test(e))) add("his after a win");
    if (sim.events.some((e) => e.startsWith("oo:break:open") || /^oo:line:by/.test(e))) add("won");
    add(r.kind); add("secs", sim.t);
  }
  console.log(`${kind.padEnd(8)} the line: by him ${pc("line by", "up")} (shade ${pc("shade by", "shade")}, in his face ${pc("face by", "face")}), jammed ${pc("line jammed", "up")} | breaks a down ${((S["breaks"] ?? 0) / S["downs"]!).toFixed(1)}, open ${pc("b open", "breaks")}, covered ${pc("b covered", "breaks")}, trips a down ${((S["trips"] ?? 0) / S["downs"]!).toFixed(1)} | downs he got open ${pc("opened", "downs")} | the ball is his ${pc("his", "downs")} (after a win ${pc("his after a win", "won")}), caught ${pc("caught", "his")}, picked ${pc("picked", "his")}, ${((S["yards"] ?? 0) / Math.max(1, S["caught"] ?? 0)).toFixed(1)} yards a catch (${((S["air"] ?? 0) / Math.max(1, S["caught"] ?? 0)).toFixed(1)} in the air), ${((S["yards"] ?? 0) / S["downs"]!).toFixed(1)} a down, td ${pc("td", "downs")} | sacks ${pc("sack", "downs")}, ${(S["secs"]! / S["downs"]!).toFixed(1)} s`);
}
