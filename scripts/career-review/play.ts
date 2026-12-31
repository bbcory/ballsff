/**
 * Career builder review: how builds and takeovers play, with the scripted thumb of each sport. Every pair plays the same games (same seeds).
 *   bun scripts/career-review/play.ts builds|takeovers <positions> <games> [thumb 0…1]        (through heavy.sh)
 * builds: one build per biggest slice, spent for him, at 26. takeovers: one build, each takeover it could have at its best rarity, and none.
 */
import { readFileSync } from "node:fs";
import type { Build, BuilderTable, CareerPlayer } from "../../src/lib/career/contract";
import { blankBuild } from "../../src/lib/career/math";
import { choicesOf, pieOf, abilitiesOf, tierNow } from "../../src/lib/career/pie";
import { TABLES } from "../../src/lib/career/nba/engine/tables";
import { tables } from "../../src/lib/career/nfl/engine/tables";
import { CareerGame } from "../../src/lib/career/nba/engine/game";
import { toGame } from "../../src/lib/career/nba/engine/player";
import { Thumb } from "../../src/lib/career/nba/engine/thumb";
import { FEEL } from "../../src/lib/career/nba/engine/attrs";
import { autoStep } from "../../src/lib/career/nfl/engine/auto";
import { CareerSession } from "../../src/lib/career/nfl/engine/session";
import { newSave, rosterOf } from "../../src/lib/rebuild/season";
import { makeRng } from "../../src/lib/games/rng";

const [what = "builds", list = "PG", games = "4", thumb = "0.6"] = process.argv.slice(2);
const TAP = !!process.env["TAP"];
const [G, SKILL] = [Number(games), Number(thumb)];
const T = { ...TABLES, ...tables() } as unknown as Record<string, BuilderTable>;
const NBA = ["PG", "SG", "SF", "PF", "C"];
const LOOK: any = { skin: "#7a4f35", hair: { style: "twists", color: "#17120f" }, beard: { style: "goatee", color: "#17120f" }, face: {}, shape: {}, tattoos: {} };
const man = (pos: string, b: Build, main?: string): CareerPlayer => {
  const t = T[pos]!, nba = NBA.includes(pos);
  return { id: "me-1", first: "A", last: "B", num: "1", town: "", origin: "", sport: nba ? "nba" : "nfl", pos, age: 26, body: b.body, ceil: { ...b.ceil, ...(nba ? { [FEEL]: 99 } : {}) }, now: t.start(b, 26), pie: { ...b.pie!, ...(main && main !== "none" ? { main } : {}) }, part: {}, points: 0, breaks: 0, look: LOOK, gear: { home: {} }, badges: {}, loadouts: [[], []], loadout: 0, anims: {}, persona: { me: 0, loud: 0, brand: 0 }, wear: 0 } as unknown as CareerPlayer;
};
interface Line { grade: number; diff: number; won: number; lit: number; on: number; stats: Record<string, number> }
const squad = (tag: string, lvl: number): any[] => Array.from({ length: 10 }, (_, k) => {
  const big = k % 5, v = lvl - (k >= 5 ? 6 : 0);
  return { id: `${tag}${k}`, n: `${tag} Player${k}`, j: String(k + 10), p: NBA[big], ht: 74 + big * 2.5, wt: 190 + big * 16, a: { ins: v + big * 2, mid: v, tp: v - big * 3, ft: v, hnd: v - big * 4, pas: v - big * 3, orb: v - 12 + big * 6, drb: v - 8 + big * 5, idf: v - 8 + big * 4, pdf: v + 4 - big * 3, stl: v - big * 2, blk: v - 14 + big * 7, ath: v + 3 - big, iq: v }, td: { us: 50, t3: 45 - big * 9, rim: 40 + big * 9, fd: 35 } };
});
function hoops(p: CareerPlayer, seed: number, none: boolean): Line {
  const at = NBA.indexOf(p.pos), us = squad("u", 76).map((x, k) => (k === at ? toGame(p) : x));
  const side = (roster: any[], name: string) => ({ name, ab: name, c: "#112233", c2: "#ffffff", ovr: 78, roster });
  const game = new CareerGame({ sport: "nba", mode: "full", level: "pro", seed, player: p, us: side(us, "US"), them: side(squad("t", 76), "TH"), home: true, role: { starter: true, share: 0.75 }, trust: 60, chem: 60 } as any, TAP ? { arcade: true, sharp: true } : {});
  const rng = makeRng(seed + 5);
  let [lit, on, was] = [0, 0, false];
  while (game.carry()) {
    const h: any = game.hoop!, t = new Thumb(h, rng, SKILL);
    for (let g = 0; g < 60 * 60 * 8; g++) {
      if (none) (h.sigUntil = -1), (h.sigHeat = 0), (h.sigLeft = 0);
      // TAP=1 : the arcade way, and he taps it as soon as it is full and the ball is live.
      else if (TAP && h.sigReady && h.phase === "live") h.takeOver();
      t.press();
      const now = h.n < h.sigUntil;
      if (now) (on++, was || lit++);
      was = now;
      if (game.tick()) break;
    }
    game.settle();
  }
  const r = game.result();
  return { grade: r.grade, diff: r.score[0] - r.score[1], won: r.won ? 1 : 0, lit, on: on / 60, stats: r.stats };
}
const save = newSave(JSON.parse(readFileSync("public/rebuild-data/nfl.v7.json", "utf8")), 6, 0, 3);
const team = (t: number) => ({ name: "", ab: save.teams[t]!.ab, c: "", c2: "", ovr: 80, roster: rosterOf(save, t) });
function football(p: CareerPlayer, seed: number, none: boolean): Line {
  const g: any = new CareerSession({ sport: "nfl", mode: "full", level: "pro", seed: 700 + seed, player: p, us: team(seed % 32), them: team((seed * 7 + 9) % 32), home: true, role: { starter: true, share: 1 }, trust: 60, chem: 60 } as any);
  if (TAP) g.arcade = [0, 0];
  const rng = makeRng(seed + 1);
  let [lit, on, was] = [0, 0, false];
  for (let b = g.next(), n = 0; b && n < 400; b = g.next(), n++) {
    if (TAP && !none && b.ready && g.takeOver()) b = g.next();
    const d = b.down, sim = d.sim, now = g.hotLeft > 0;
    if (now) (on++, was || lit++);
    was = now;
    for (let k = 0; k < 2400 && !sim.result; k++) {
      if (sim.phase === "pre") sim.snap();
      else autoStep(d, SKILL, rng);
      d.step();
    }
    g.done(d.report());
    if (none) [g.heat, g.hotLeft] = [0, 0];
  }
  const r = g.result();
  return { grade: r.grade, diff: r.score[0] - r.score[1], won: r.won ? 1 : 0, lit, on, stats: r.stats };
}
const mean = (l: number[]) => l.reduce((a, b) => a + b, 0) / Math.max(1, l.length);
const ci = (l: number[]) => (1.96 * Math.sqrt(mean(l.map((x) => (x - mean(l)) ** 2)) / Math.max(1, l.length - 1)));
const SHOW: Record<string, string[]> = { nba: ["pts", "reb", "ast", "stl", "blk", "to", "fga"], QB: ["cmp", "att", "pyd", "ptd", "int", "ryd"], RB: ["car", "ryd", "rtd", "rec", "recyd"], WR: ["tgt", "rec", "recyd", "rectd"], TE: ["tgt", "rec", "recyd"], EDGE: ["tkl", "sack", "prs", "ff"], LB: ["tkl", "sack", "pd", "dint"], CB: ["tkl", "pd", "dint"], S: ["tkl", "pd", "dint"] };
function show(name: string, l: Line[], base?: Line[]) {
  const nba = NBA.includes(pos), keys = SHOW[nba ? "nba" : pos] ?? [];
  const vs = base ? ` | against none: grade ${(mean(l.map((x, i) => x.grade - base[i]!.grade))).toFixed(1)} (±${ci(l.map((x, i) => x.grade - base[i]!.grade)).toFixed(1)}), margin ${mean(l.map((x, i) => x.diff - base[i]!.diff)).toFixed(1)} (±${ci(l.map((x, i) => x.diff - base[i]!.diff)).toFixed(1)})` : "";
  console.log(`${pos} ${name.padEnd(44)} grade ${mean(l.map((x) => x.grade)).toFixed(1)} (±${ci(l.map((x) => x.grade)).toFixed(1)}), margin ${mean(l.map((x) => x.diff)).toFixed(1)} (±${ci(l.map((x) => x.diff)).toFixed(1)}), won ${(100 * mean(l.map((x) => x.won))).toFixed(0)}%, lit ${mean(l.map((x) => x.lit)).toFixed(1)}x for ${mean(l.map((x) => x.on)).toFixed(0)} ${nba ? "s" : "snaps"}${vs} | ${keys.map((k) => `${k} ${mean(l.map((x) => x.stats[k] ?? 0)).toFixed(1)}`).join(", ")}`);
}
let pos = "";
for (pos of list.split(",")) {
  const t = T[pos]!, nba = NBA.includes(pos), run = nba ? hoops : football;
  const mid = t.starters.at(-1)!.build.body;
  const sets = t.pies.sets.skill, body = t.pies.sets.body.at(-1)!;
  const top = (c: number[]) => c.indexOf(Math.max(...c));
  // One build for each slice: that slice far ahead when the position has it, else its first pair.
  const cuts = t.pies.skill.map((_, i) => sets.find((c) => top(c) === i && Math.max(...c) >= 50) ?? sets.find((c) => top(c) === i)).filter((c): c is number[] => !!c);
  if (what === "builds") {
    for (const c of [...cuts, sets.at(-1)!]) {
      const b = t.fill(blankBuild(t, mid, pieOf(t, c, body)));
      show(`${t.archetype(b).name} (${t.overall(b.ceil)})`, Array.from({ length: G }, (_, i) => run(man(pos, b), 1 + i, false)));
    }
  } else {
    // CUTS=2 : only the first two slices.
    for (const c of cuts.slice(0, Number(process.env["CUTS"] ?? 9))) {
      const b = t.fill(blankBuild(t, mid, pieOf(t, c, body)));
      const p0 = man(pos, b), none = Array.from({ length: G }, (_, i) => run(p0, 1 + i, true));
      show(`${t.archetype(b).name}: no takeover`, none);
      for (const h of choicesOf(t, b.pie!).main) {
        if (h.slice.k !== abilitiesOf(t, b.pie!).main.slice.k) continue;
        show(`  ${h.ability.name} (${h.ability.id}, rarity ${tierNow(h, p0.now)})`, Array.from({ length: G }, (_, i) => run(man(pos, b, h.ability.id), 1 + i, false)), none);
      }
    }
  }
}
