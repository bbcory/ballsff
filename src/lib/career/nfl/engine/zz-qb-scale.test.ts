// (Checking, item 155: does the same quarterback find it harder by level and by defense? Played by the scripted thumb. Not for the app.)
import { readFileSync } from "node:fs";
import { it, vi } from "vitest";
import { makeRng } from "@/lib/games/rng";
import type { RebuildPack } from "@/lib/rebuild/pack";
import { newSave, rosterOf } from "@/lib/rebuild/season";
import type { Player } from "@/lib/rebuild/types";
import type { CareerPlayer, GameAsk, Level } from "../../contract";
import { forceArcade } from "@/lib/rebuild/arcade";
import { makeRoster } from "../world/roster";
import { schoolStrengths } from "../world/league";
import { START_GAP } from "../world/hs";
import { testPlayer } from "../world/testkit";
import { autoStep } from "./auto";
import { openSession } from "./open";
import type { CareerDown } from "./down";

const pack = JSON.parse(readFileSync("public/rebuild-data/nfl.v7.json", "utf8")) as RebuildPack;
const save = newSave(pack, 6, 0, 3);
const GAMES = Number(process.env["GAMES"] ?? 12);
const QBS = (process.env["QBS"] ?? "cory,90").split(",");

/** Cory's build: throw power 67, short 48, medium 48, deep 55, awareness 25, speed 82, 6'6". "70", "80", "90": a league-built passer of that rating, same height and speed. */
function qb(which: string): CareerPlayer {
  const rating = which === "cory" ? 60 : Number(which);
  const p = testPlayer("QB", rating, { seed: 11, age: 17 });
  const now = { ...p.now, spd: 82, ...(which === "cory" ? { thp: 67, ths: 48, thm: 48, thd: 55, awr: 25 } : {}) };
  return { ...p, id: "me-1", now, body: { ...p.body, ht: 78, wt: 225 } };
}
const roster = (key: string, str: number, level: Level) => makeRoster(3, key, str, level, 2027) as Player[];
const side = (name: string, ovr: number, r: Player[]) => ({ name, ab: name.slice(0, 3).toUpperCase(), c: "#111111", c2: "#eeeeee", ovr, roster: r });
const starters = (r: Player[]) => r.filter((p) => ["EDGE", "IDL", "LB", "CB", "S"].includes(p.p)).sort((a, b) => b.ovr - a.ovr).slice(0, 11);
const mean = (r: Player[]) => r.reduce((n, p) => n + p.ovr, 0) / r.length;

function proTeams() {
  const all = save.teams.map((_, i) => i).map((i) => ({ i, d: mean(starters(rosterOf(save, i) as Player[])) })).sort((a, b) => a.d - b.d);
  return { weak: all[0]!.i, middle: all[all.length >> 1]!.i, strong: all[all.length - 1]!.i, us: all[(all.length >> 1) + 1]!.i };
}
const PRO = proTeams();
const SCHOOL = Object.values(schoolStrengths(3, 2027)).sort((a, b) => a - b);
const at = (q: number) => SCHOOL[Math.floor(q * (SCHOOL.length - 1))]!;

function ask(level: Level, defense: "weak" | "middle" | "strong", p: CareerPlayer, mine: number, g: number): GameAsk {
  let us: GameAsk["us"], them: GameAsk["them"];
  if (level === "hs") {
    // (The world's own sum, world.ts plainAsk: both teams are built around him; the other school is 5 weaker, the same or 5 stronger.)
    const hsStr = 52, opp = hsStr + (defense === "weak" ? -5 : defense === "strong" ? 5 : 0);
    const u = Math.round(mine - START_GAP + 2.6 + (hsStr - 52) * 0.35), t = Math.round(mine - START_GAP + 0.5 + (opp - hsStr) * 0.45);
    us = side("Us", u, roster("hs:us", u, "hs"));
    them = side("Them", t, roster(`hs:them:${g}`, t, "hs"));
  } else if (level === "college") {
    const u = at(0.5), t = at(defense === "weak" ? 0.1 : defense === "strong" ? 0.93 : 0.5);
    us = side("Us", u, roster("col:us", u, "college"));
    them = side("Them", t, roster(`col:them:${g}`, t, "college"));
  } else {
    const r = (i: number) => rosterOf(save, i) as Player[];
    us = side(save.teams[PRO.us]!.nick, 80, r(PRO.us));
    them = side(save.teams[PRO[defense]]!.nick, 80, r(PRO[defense]));
  }
  return { sport: "nfl", mode: "full", level, seed: 500 + g * 7, player: p, us, them, home: g % 2 === 0, role: { starter: true, share: 1 }, trust: 60, chem: 60 };
}

interface Tally { yds: number; td: number; int: number; att: number; cmp: number; sacks: number; deepTry: number; deepGot: number; long: number; open: number; openN: number; games: number }
const blank = (): Tally => ({ yds: 0, td: 0, int: 0, att: 0, cmp: 0, sacks: 0, deepTry: 0, deepGot: 0, long: 0, open: 0, openN: 0, games: 0 });

/** "reads": the game's own thumb, takes what is open. "bombs": from 1.6 s he throws to the deepest man 30+ yards down who isn't red, as Cory did. */
function playDown(d: CareerDown, hand: "reads" | "bombs", rng: ReturnType<typeof makeRng>, t: Tally) {
  const sim = d.sim;
  let thrown: { depth: number; far: number } | null = null;
  for (let i = 0; i < 60 * 40 && !sim.result; i++) {
    let took = false;
    if (hand === "bombs" && d.job === "qb" && sim.phase === "live" && sim.o.play.kind === "pass") {
      const deep = [...sim.targets].filter((r) => r.y >= 30).sort((a, b) => b.y - a.y)[0];
      if (deep && sim.t >= 1.6 && sim.t < 4 && !sim.shyOf(deep) && sim.lookAt(deep.id) && (sim.rings[deep.id] ?? 0) >= 1) (took = true), void sim.throwTo(deep.id, 0.5);
      // (Waiting for the long one: nothing else is thrown until it is late or the rush is on him.)
      else if (sim.t < 3 && sim.pressure < 0.75) took = true;
    }
    if (!took) autoStep(d, hand === "reads" ? 0.9 : 0.4, rng);
    d.step();
    const air = sim.ball.air;
    if (!thrown && air && d.job === "qb") {
      thrown = { depth: air.y1, far: Math.hypot(air.x1 - air.x0, air.y1 - air.y0) };
      const to = sim.byId.get(air.to);
      if (to) {
        const near = Math.min(...sim.ents.filter((e) => e.side === "d").map((e) => Math.hypot(e.x - to.x, e.y - to.y)));
        t.open += near;
        t.openN++;
      }
    }
  }
  const r = sim.result, report = d.report();
  if (r && d.job === "qb") {
    if (r.kind === "sack") t.sacks++;
    if (r.kind === "pass" || r.kind === "inc" || r.kind === "int" || r.kind === "away") t.att++;
    if (r.kind === "pass") (t.cmp++, (t.yds += r.yards), r.td && t.td++);
    if (r.kind === "int") t.int++;
    if (thrown) {
      t.long = Math.max(t.long, thrown.far);
      if (thrown.depth > 30) (t.deepTry++, r.kind === "pass" && t.deepGot++);
    }
  }
  return report;
}

it("item 155: the quarterback by level and defense", () => {
  forceArcade(true);
  vi.spyOn(Math, "random").mockReturnValue(0.5);
  console.log(`QBS note pro defenses (avg starter): weak ${mean(starters(rosterOf(save, PRO.weak) as Player[])).toFixed(1)}, middle ${mean(starters(rosterOf(save, PRO.middle) as Player[])).toFixed(1)}, strong ${mean(starters(rosterOf(save, PRO.strong) as Player[])).toFixed(1)}; college team strength ${at(0.1)} ${at(0.5)} ${at(0.93)}; START_GAP ${START_GAP}`);
  for (const which of QBS)
    for (const hand of ["reads", "bombs"] as const)
      for (const level of ["hs", "college", "pro"] as const)
        for (const defense of ["weak", "middle", "strong"] as const) {
          const t = blank(), p = qb(which), mine = which === "cory" ? 60 : Number(which);
          for (let g = 0; g < GAMES; g++) {
            const s = openSession(ask(level, defense, p, mine, g), { arcade: true, rotate: true });
            const thumb = makeRng(900 + g);
            let n = 0;
            for (let b = s.next(); b && n < 400; b = s.next(), n++) s.done(playDown(b.down, hand, thumb, t));
            t.games++;
          }
          const per = (x: number) => (x / t.games).toFixed(1);
          console.log(`QBS | ${which} | ${hand} | ${level} | ${defense} | ${per(t.yds)} yd | ${per(t.td)} TD | ${per(t.int)} INT | ${((100 * t.cmp) / Math.max(1, t.att)).toFixed(0)}% of ${per(t.att)} | ${per(t.sacks)} sk | deep ${per(t.deepGot)}/${per(t.deepTry)} | longest ${t.long.toFixed(0)} | open ${(t.open / Math.max(1, t.openN)).toFixed(1)} yd`);
        }
}, 1_500_000);
