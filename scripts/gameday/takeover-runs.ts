// A back's takeovers over whole seasons: the same games with one and without, by a scripted thumb. 17 games of a very good back (every rating 97), a new season each time.
// The best season must stay under the real records: 2,105 yards and 28 touchdowns on the ground.   bun scripts/gameday/takeover-runs.ts <id> <now|none|own> <thumb 0-1> <seasons> [first season]
// `none` never taps it, `now` is the takeover as it was (badges or an edge), `own` with its own rule.
import { readFileSync } from "node:fs";
import { blankBuild } from "@/lib/career/math";
import { pieOf } from "@/lib/career/pie";
import { scratch } from "@/lib/career/open";
import { CareerSession } from "@/lib/career/nfl/engine/session";
import { tables } from "@/lib/career/nfl/engine/tables";
import { makeRng } from "@/lib/games/rng";
import { newSave, rosterOf } from "@/lib/rebuild/season";
import { thumbDown } from "./thumbs";
/* eslint-disable @typescript-eslint/no-explicit-any */
const [id, mode] = [process.argv[2] ?? "main.shift", process.argv[3] ?? "now"], [skill, N, from] = [Number(process.argv[4] ?? 0.55), Number(process.argv[5] ?? 2), Number(process.argv[6] ?? 0)];
const rated = Number(process.env["RATED"] ?? 97), cut = id.split(".")[1]!;
const save = newSave(JSON.parse(readFileSync("public/rebuild-data/nfl.v7.json", "utf8")), 6, 0, 3);
const side = (t: number) => ({ name: save.teams[t]!.nick, ab: save.teams[t]!.ab, c: "#111", c2: "#eee", ovr: 80, roster: rosterOf(save, t) });
const t = tables().RB as any;
const skillSet = t.pies.sets.skill.find((x: any) => JSON.stringify(x).includes(`"${cut}"`)) ?? t.pies.sets.skill[0];
const build = scratch(t, blankBuild(t).body, pieOf(t, skillSet, t.pies.sets.body[0]));
const now = Object.fromEntries(Object.keys(t.start(t.starters[0].build, 27)).map((k) => [k, rated]));
const seasons: Record<string, number>[] = [], from_: [season: number, yard: number, clear: number][] = [], games: number[][] = [], after: Record<string, number> = {};
for (let y = from; y < from + N; y++) {
  const sum: Record<string, number> = { lit: 0, downs: 0, moves: 0, fell: 0 };
  for (let i = 0; i < 17; i++) {
    const g = y * 17 + i;
    const player: any = { id: "me-1", first: "T", last: "P", num: "7", town: "", origin: "", sport: "nfl", pos: "RB", age: 27, body: build.body, ceil: now, now, part: {}, points: 0, breaks: 0, look: { skin: "#8d5524", head: "a", face: {}, hair: { style: "short", color: "#111" } }, sig: null, badges: {}, loadouts: [[]], loadout: 0, pie: { ...(build as any).pie, open: true, main: id } };
    const s = new CareerSession({ sport: "nfl", mode: "full", level: "pro", seed: 100 + g, player, us: side(g % 32), them: side((g * 7 + 5) % 32), home: true, role: { starter: true, share: 1 }, trust: 70, chem: 70 } as any);
    s.arcade = [0, 0];
    if (s.sig?.id !== id) throw new Error(`takeover is ${s.sig?.id}, not ${id}`);
    const rng = makeRng(g + 9);
    let tds = 0;
    const shorts: number[][] = [];
    for (let b = s.next() as any, n = 0; b && n < 300; b = s.next(), n++) {
      if (mode !== "none" && s.takeOver()) b = (s as any).beat;
      if (b.hot) sum["lit"]!++;
      if (mode === "now" && b.down.sim.o.take) b.down.sim.o.take = undefined;
      // (Tackled short and the ball stays out: was that one that used to be rounded in? GOAL=0: as it was.)
      const sim = b.down.sim, was = sim.shortOf;
      let short = false;
      if (process.env["GOAL"] === "0") sim.o.goal = undefined;
      // (Not in a look ahead: that is a copy of the down.)
      sim.shortOf = function (r: any) { const q = was.call(this, r); if (this === sim) short = q !== r && q.target === s.me.id && q.kind === "run"; return q; };
      const report = thumbDown(b.down, skill, rng) as any;
      sum["downs"]!++;
      s.done(report);
      // (Where each of his touchdowns on the ground began, and whether the down itself says he was in: tackled within half a yard it is rounded over the line.)
      const had = (s.result().stats as any).rtd ?? 0, res = b.down.sim.result;
      if (had > tds) from_.push([y, 100 - b.down.sim.o.los, res?.td ? 1 : 0]);
      tds = had;
      if (short) shorts.push([y, (s as any).from, i]);
    }
    const st = s.result().stats as any, plays = (s as any).game.plays as any[], us = (s as any).side;
    // What came of them: he scores on the next down, later in the same series, somebody else does, or nobody.
    for (const [, at] of shorts) {
      let how = "none";
      for (let k = at!, n = 0; k < plays.length && n < 4; k++, n++) {
        const p = plays[k];
        if (p.o !== us) break;
        if (p.td) { how = p.w === s.me.id && p.k === "run" ? (n ? "he later" : "he next") : "teammate or catch"; break; }
        if (p.k === "fg") { how = "field goal"; break; }
      }
      after[how] = (after[how] ?? 0) + 1;
    }
    games.push([y, st.rec ?? 0, st.recyd ?? 0, st.car ?? 0, st.ryd ?? 0]);
    for (const [k, v] of Object.entries(s.result().stats)) sum[k] = (sum[k] ?? 0) + (v as number);
  }
  seasons.push(sum);
}
console.log(JSON.stringify({ id, mode, skill, rated, seasons, from: from_, games, after }));
