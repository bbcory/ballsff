/**
 * UPDATE-2 part G, before: a franchise game against the computer as the screen plays it (new look on), with a plain thumb.
 * Downs are set up as components/rebuild/gameday/game.tsx does it: the defense the engine picked is what you throw at, your
 * own coverage is the top suggestion, your man is the middle linebacker, heat is carried.
 *
 *   bun scripts/gameday/formations-before.ts <screen|all> <first> <games>   -> one JSON line per game
 *   bun scripts/gameday/formations-before.ts table <file...>
 * SKILL=0.85 in front of the command is the good thumb (0.5, the average one, without it). Splits: by the formation called
 * and by the defense's call (yours when you defend, the engine's when you attack).
 * screen = the downs the game really hands you by default ("jump": your offense, and the big defensive downs); the rest
 * are the league's simulation. all = every down on both sides is played.
 */
import { readFileSync } from "node:fs";
import { makeRng, mixSeed } from "../../src/lib/games/rng";
import { lineupFrom } from "../../src/lib/rebuild/depth";
import { asks, userGameNow } from "../../src/lib/rebuild/live";
import { pickOffPlay, suggestLooks } from "../../src/lib/rebuild/play/ai";
import { bookHeat, startOf, type Heat } from "../../src/lib/rebuild/play/arcade";
import { callFor, formOf, type DefLook } from "../../src/lib/rebuild/play/design";
import { coachFront, jobsOf, type Front } from "../../src/lib/rebuild/play/fronts";
import { menOf, runsForms } from "../../src/lib/rebuild/play/men";
import { DEF_FORMS, standing } from "../../src/lib/rebuild/formations";
import type { Play } from "../../src/lib/rebuild/play/design";
import { PlaySim } from "../../src/lib/rebuild/play/sim";
import { defenseThumb, offenseThumb, theirOffense } from "../../src/lib/rebuild/play/thumbs";
import { beginWeek, depthOf, newSave, rosterOf } from "../../src/lib/rebuild/season";
import { encodePlayed, Game, type DefPlay } from "../../src/lib/rebuild/sim";
import { sideCtx } from "../../src/lib/rebuild/staff";

type Line = Record<string, number>;
const KEYS = ["n", "runs", "ry", "pa", "pc", "py", "sk", "int", "fum", "td", "yds"];
const BOX = ["pc", "pa", "py", "int", "sk", "ra", "ry"];
const blank = () => Object.fromEntries(KEYS.map((k) => [k, 0])) as Line;
const lookOf = (d: DefPlay | null | undefined): DefLook => (!d ? "zone" : d.pres === "blitz" ? "blitz" : d.cov);
const SKILL = Number(process.env.SKILL ?? 0.5);

function play(mode: "screen" | "all", n: number, data: unknown) {
  const me = n % 32;
  const save = newSave(data as Parameters<typeof newSave>[0], me, 0, 1000 + n);
  const g = userGameNow(save)!;
  beginWeek(save);
  const side = (g.h === me ? 0 : 1) as 0 | 1;
  const L = (t: number) => lineupFrom(depthOf(save, t), rosterOf(save, t));
  const [home, away] = [L(g.h), L(g.a)];
  const [off, def] = side === 0 ? [home, away] : [away, home];
  const [c0, c1] = [sideCtx(save, g.h), sideCtx(save, g.a)];
  let asked = 0;
  let lastOff: 0 | 1 | null = null;
  const game = new Game(home, away, makeRng(mixSeed(save.seed, g.id)), {
    keepPlays: true,
    ctx: c0 && c1 ? [c0, c1] : undefined,
    ask: (q) => {
      if (q.side !== side) return null;
      const newDrive = q.kind === "def" && lastOff !== q.off;
      if (q.kind !== "fourth" && q.kind !== "kick") lastOff = q.off;
      if (q.kind !== "off" && q.kind !== "def") return null;
      if (mode === "screen" && !asks("jump", q, asked, newDrive, true)) return null;
      asked++;
      return undefined;
    },
  });
  // Played downs by formation: yours, then theirs.
  const forms: [Record<string, Line>, Record<string, Line>] = [{}, {}];
  const calls: [Record<string, Line>, Record<string, Line>] = [{}, {}];
  const called: string[] = [];
  const thumb = makeRng(n + 42);
  let heat: Heat = [0, 0];
  let downs = 0;
  // F=1: fronts by the coach on both sides and their formations; F=2: you call I-form and two tight ends as well; F=0: as before.
  const F = Number(process.env.F ?? 0), foe = g.h === me ? g.a : g.h;
  const front = (t: number, l: typeof off, p: Play, look: DefLook, down: number, togo: number): { front?: Front } => {
    const id = F ? coachFront(save.staff?.[t]?.def, p, down, togo) : "nickel"; if (id === "nickel") return {};
    const man = standing(DEF_FORMS.find((f) => f.id === id)!, l, depthOf(save, t), rosterOf(save, t)).find((x) => x.spot.extra)?.p;
    return man ? { front: { id, jobs: jobsOf(id, look, man, l) } } : {};
  };
  const fronts: [Record<string, Line>, Record<string, Line>] = [{}, {}];
  game.advance();
  while (!game.over && game.waiting && downs < 400) {
    const w = game.waiting as { kind: "off" | "def"; down: number; togo: number; yl: number };
    const mine = w.kind === "off";
    const r = makeRng(mixSeed(n, `d${downs++}`));
    const margin = (game.score[side] ?? 0) - (game.score[side === 0 ? 1 : 0] ?? 0);
    const playIt = pickOffPlay(w.down, w.togo, w.yl, r, mine ? F === 2 : F > 0 && runsForms(save.staff?.[foe]?.off));
    const arc = { arcade: startOf(heat, mine ? 0 : 1, 1, w.down, w.yl) };
    const recent = game.plays.filter((p) => p.o !== side && ["run", "pass", "inc", "sack", "int"].includes(p.k)).map((p) => ({ run: p.k === "run", yards: p.y })).reverse();
    const look: DefLook = mine ? lookOf((game as unknown as { snapDef: DefPlay | null }).snapDef) : suggestLooks({ down: w.down, togo: w.togo, yl: w.yl, recent, off, margin })[0]!.look;
    const s = mine
      ? new PlaySim({ ...arc, ...front(foe, def, playIt, look, w.down, w.togo), ...(F ? { men: menOf(off, rosterOf(save, me)) } : {}), off, def, play: playIt, call: callFor(playIt), look, los: w.yl, rng: r, seen: [...called] })
      : new PlaySim({ ...arc, ...front(me, off, playIt, look, w.down, w.togo), ...(F ? { men: menOf(def, rosterOf(save, foe)) } : {}), off: def, def: off, play: playIt, look, los: w.yl, rng: r });
    if (!mine) s.control(s.at("d", "LB1").id);
    if (s.heat[mine ? "o" : "d"] >= 1 && (w.down >= 3 || w.yl > 75)) mine ? s.igniteO() : s.igniteD();
    s.snap();
    for (let i = 0; i < 1500 && !s.result; i++) (mine ? offenseThumb(s, SKILL, thumb) : (theirOffense(s), defenseThumb(s, SKILL, thumb)), s.step());
    const p = s.result!;
    heat = bookHeat(mine ? 0 : 1, p.heat, heat);
    if (mine) called.unshift(playIt.id);
    for (const t of [(forms[mine ? 0 : 1][formOf(playIt).name] ??= blank()), (calls[mine ? 0 : 1][look] ??= blank()), (fronts[mine ? 0 : 1][s.o.front?.id ?? "nickel"] ??= blank())]) {
      t.n!++;
      if (p.kind === "run") (t.runs!++, (t.ry! += p.yards));
      if (p.kind === "pass" || p.kind === "inc" || p.kind === "int" || p.kind === "away") t.pa!++;
      if (p.kind === "pass") (t.pc!++, (t.py! += p.yards));
      if (p.kind === "sack") t.sk!++;
      if (p.kind === "int") t.int!++;
      if (p.kind === "fum") t.fum!++;
      if (p.td && p.kind !== "int") t.td!++;
      if (p.kind === "run" || p.kind === "pass" || p.kind === "sack") t.yds! += p.yards;
    }
    game.answer(encodePlayed({ k: p.kind, y: p.yards, air: p.air, who: p.kind === "sack" || p.kind === "away" ? undefined : p.target, by: p.by, td: p.td, oob: p.note === "Out of bounds", pid: s.o.play.id, ret: p.kind === "int" ? (p.defTd ? 100 : (p.ret ?? 0)) : undefined }));
    game.advance();
  }
  // The whole game's box, played and simulated downs together: yours, then theirs.
  const res = game.result() as unknown as { players: Record<string, Line> };
  const box = [off, def].map((l, i) => {
    const ids = new Set(Object.values(l as unknown as Record<string, unknown>).flatMap((x) => (Array.isArray(x) ? x : [x])).map((x) => (x as { id?: string })?.id));
    const b = Object.fromEntries(BOX.map((k) => [k, 0])) as Line;
    for (const [id, line] of Object.entries(res.players)) if (ids.has(id)) for (const k of BOX) b[k]! += line[k] ?? 0;
    b.pts = game.score[i === 0 ? side : side === 0 ? 1 : 0]!;
    b.to = game.plays.filter((x) => x.o === (i === 0 ? side : side === 0 ? 1 : 0) && (x.k === "int" || (x.k as string) === "fum")).length;
    return b;
  });
  return { mode, skill: SKILL, n, downs, box, forms, calls, fronts };
}

const [what = "screen", ...rest] = process.argv.slice(2);
if (what === "table") {
  const rows = rest.flatMap((f) => readFileSync(f, "utf8").split("\n").filter((l) => l.startsWith("{")).map((l) => JSON.parse(l) as ReturnType<typeof play>));
  const f1 = (x: number) => (Number.isFinite(x) ? x.toFixed(1) : "-");
  for (const [mode, skill] of [["all", 0.5], ["all", 0.85], ["screen", 0.5], ["screen", 0.85]] as const) {
    const R = rows.filter((r) => r.mode === mode && r.skill === skill);
    if (!R.length) continue;
    const N = R.length;
    console.log(`\n== ${mode === "screen" ? "As the game hands you downs by default" : "Every down played"}, ${skill > 0.6 ? "GOOD" : "AVERAGE"} thumb: ${N} games, ${f1(R.reduce((a, r) => a + r.downs, 0) / N)} downs played a game`);
    console.log("whole game, a game   points  pass yds  comp%  sacked  run yds  carries  a carry  turnovers");
    for (const i of [0, 1]) {
      const m = (k: string) => R.reduce((a, r) => a + r.box[i]![k]!, 0) / N;
      const se = 2 * Math.sqrt(R.reduce((a, r) => a + (r.box[i]!.pts! - m("pts")) ** 2, 0) / (N - 1) / N);
      console.log(`${(i ? "computer" : "you").padEnd(20)} ${`${f1(m("pts"))}±${f1(se)}`.padEnd(8)}${f1(m("py")).padStart(7)}${f1((100 * m("pc")) / m("pa")).padStart(7)}${f1(m("sk")).padStart(8)}${f1(m("ry")).padStart(9)}${f1(m("ra")).padStart(9)}${f1(m("ry") / m("ra")).padStart(9)}${f1(m("to")).padStart(10)}`);
    }
    for (const [split, i] of [["forms", 0], ["forms", 1], ["calls", 0], ["calls", 1], ["fronts", 0], ["fronts", 1]] as const) {
      console.log(`\n${i ? "COMPUTER's offense (you defending, always nickel)" : "YOUR offense"}: played downs by ${split === "forms" ? "formation called" : split === "fronts" ? "front" : "the defense's call"}`);
      console.log("               downs  share  yds/play  carries  a carry  throws  comp%  yds/throw  sack%  int%  TD%");
      const names = [...new Set(R.flatMap((r) => Object.keys(r[split][i])))];
      const sum = (name: string | null, k: string) => R.reduce((a, r) => a + Object.entries(r[split][i]).reduce((b, [nm, l]) => b + (name === null || nm === name ? l[k]! : 0), 0), 0);
      const all = sum(null, "n");
      for (const name of [...names.sort((a, b) => sum(b, "n") - sum(a, "n")), null]) {
        const s = (k: string) => sum(name, k);
        const drop = s("pa") + s("sk");
        console.log(`${(name ?? "ALL").padEnd(14)}${String(s("n")).padStart(6)}${f1((100 * s("n")) / all).padStart(7)}${f1(s("yds") / s("n")).padStart(10)}${String(s("runs")).padStart(9)}${f1(s("ry") / s("runs")).padStart(9)}${String(s("pa")).padStart(8)}${f1((100 * s("pc")) / s("pa")).padStart(7)}${f1(s("py") / s("pa")).padStart(11)}${f1((100 * s("sk")) / drop).padStart(7)}${f1((100 * s("int")) / s("pa")).padStart(6)}${f1((100 * s("td")) / s("n")).padStart(5)}`);
      }
    }
  }
} else {
  const data = JSON.parse(readFileSync("public/rebuild-data/nfl.v7.json", "utf8"));
  const [first = 0, n = 1] = rest.map(Number);
  for (let k = first; k < first + n; k++) console.log(JSON.stringify(play(what as "screen" | "all", k, data)));
}
