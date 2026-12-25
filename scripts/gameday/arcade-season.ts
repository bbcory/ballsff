/**
 * Do scores and stat lines stay believable? Whole franchise games (every down on both sides by a scripted thumb, kicks by the
 * coordinator) and whole career games, beside the league's own simulated ones.
 *   bun scripts/gameday/arcade-season.ts [on|off] [f|c] [games] [thumb 0-1]
 */
import { readFileSync } from "node:fs";
import { makeRng, mixSeed } from "../../src/lib/games/rng";
import { autoDepth, lineupFrom } from "../../src/lib/rebuild/depth";
import { newSave, rosterOf } from "../../src/lib/rebuild/season";
import { encodePlayed, Game } from "../../src/lib/rebuild/sim";
import { pickOffPlay } from "../../src/lib/rebuild/play/ai";
import { bookHeat, startOf, type Heat } from "../../src/lib/rebuild/play/arcade";
import { DEF_LOOKS } from "../../src/lib/rebuild/play/design";
import { PlaySim } from "../../src/lib/rebuild/play/sim";
import { defenseThumb, offenseThumb, theirOffense } from "../../src/lib/rebuild/play/thumbs";
import { autoDown } from "../../src/lib/career/nfl/engine/auto";
import { CareerSession } from "../../src/lib/career/nfl/engine/session";
import { tables } from "../../src/lib/career/nfl/engine/tables";

const [on, part, N, skill] = [process.argv[2] === "on", process.argv[3] ?? "f", Number(process.argv[4] ?? 24), Number(process.argv[5] ?? 0.5)];
const save = newSave(JSON.parse(readFileSync("public/rebuild-data/nfl.v7.json", "utf8")), 6, 0, 3);
const L = (t: number) => lineupFrom(autoDepth(rosterOf(save, t)), rosterOf(save, t));
const f1 = (x: number) => x.toFixed(1);
if (part === "f") {
  const T = { pts: 0, opp: 0, downs: 0, wins: 0, fires: 0, max: 0 };
  const S = [0, 1].map(() => ({ pc: 0, pa: 0, py: 0, ptd: 0, int: 0, sk: 0, ra: 0, ry: 0 }) as Record<string, number>);
  const book = { h: 0, a: 0 };
  for (let g = 0; g < N; g++) {
    const [me, foe] = [g % 32, (g * 7 + 5) % 32];
    const [off, def] = [L(me), L(foe)];
    const thumb = makeRng(g + 42);
    let heat: Heat = [0, 0];
    let ask = 0;
    const game = new Game(off, def, makeRng(mixSeed(77, `g${g}`)), { keepPlays: true, ask: (q: any) => (q.kind === "off" || q.kind === "def") && q.side === 0 ? undefined : null } as any);
    game.advance();
    while (!game.over && game.waiting && ask < 400) {
      const w = game.waiting as any;
      const r = makeRng(mixSeed(g, `d${ask++}`));
      const mine = w.kind === "off";
      const s = new PlaySim({ off: mine ? off : def, def: mine ? def : off, play: pickOffPlay(w.down, w.togo, w.yl, r), look: DEF_LOOKS[r.int(4)]!, los: w.yl, rng: r, ...(on ? { arcade: startOf(heat, mine ? 0 : 1, 1, w.down, w.yl) } : {}) });
      if (s.lit.o || s.lit.d) T.fires++;
      if (!mine) s.control(s.at("d", on ? "LB1" : "S1").id);
      if (on && s.heat[mine ? "o" : "d"] >= 1 && (w.down >= 3 || w.yl > 75)) (mine ? s.igniteO() : s.igniteD(), T.fires++);
      s.snap();
      for (let i = 0; i < 1500 && !s.result; i++) (mine ? offenseThumb(s, skill, thumb) : (theirOffense(s), defenseThumb(s, skill, thumb)), s.step());
      const p = s.result!;
      heat = bookHeat(mine ? 0 : 1, p.heat, heat);
      T.downs++;
      game.answer(encodePlayed({ k: p.kind, y: p.yards, air: p.air, who: p.kind === "sack" || p.kind === "away" ? undefined : p.target, by: p.by, td: p.td, oob: p.note === "Out of bounds", pid: s.o.play.id, ret: p.kind === "int" ? (p.defTd ? 100 : (p.ret ?? 0)) : undefined }));
      game.advance();
    }
    const res = game.result() as any;
    T.pts += game.score[0];
    T.opp += game.score[1];
    T.max = Math.max(T.max, ...game.score);
    T.wins += +(game.score[0] > game.score[1]);
    for (const [i, l] of [off, def].entries()) {
      const ids = new Set(Object.values(l).flatMap((x: any) => (Array.isArray(x) ? x : [x])).map((x: any) => x?.id));
      for (const [id, line] of Object.entries(res.players as Record<string, any>)) if (ids.has(id)) for (const k of Object.keys(S[i]!)) S[i]![k]! += line[k] ?? 0;
    }
    const sim = new Game(off, def, makeRng(mixSeed(78, `g${g}`)), {} as any);
    sim.run();
    book.h += sim.score[0];
    book.a += sim.score[1];
  }
  const row = (s: Record<string, number>) => `pass ${f1(s["pc"]! / N)}/${f1(s["pa"]! / N)} ${f1(s["py"]! / N)} yds ${f1(s["ptd"]! / N)} TD ${f1(s["int"]! / N)} INT ${f1(s["sk"]! / N)} sacked, run ${f1(s["ra"]! / N)} for ${f1(s["ry"]! / N)} (${f1(s["ry"]! / Math.max(1, s["ra"]!))} a carry)`;
  console.log(`franchise, option ${on ? "on" : "off"}, thumb ${skill}: ${N} games, ${f1(T.pts / N)} to ${f1(T.opp / N)}, won ${T.wins}, most ${T.max}, downs ${f1(T.downs / N)}, fires ${f1(T.fires / N)} | league's own sim ${f1(book.h / N)} to ${f1(book.a / N)}`);
  console.log("  you ", row(S[0]!), "\n  them", row(S[1]!));
} else {
  const T = tables();
  const side = (t: number) => ({ name: save.teams[t]!.nick, ab: save.teams[t]!.ab, c: "#111", c2: "#eee", ovr: 80, roster: rosterOf(save, t) });
  for (const pos of ["QB", "RB", "WR", "TE", "EDGE", "LB", "CB", "S"] as const) {
    const sum: Record<string, number> = {};
    let [grade, us, them, plays] = [0, 0, 0, 0];
    for (let g = 0; g < N; g++) {
      const b = T[pos].starters[0]!.build;
      const player: any = { id: "me-1", first: "T", last: "P", num: "7", town: "", origin: "", sport: "nfl", pos, age: 24, body: b.body, ceil: b.ceil, now: T[pos].start(b, 24), part: {}, points: 0, breaks: 0, look: { skin: "#8d5524", head: "a", face: {}, hair: { style: "", color: "" }, beard: { style: "", color: "" }, shape: {}, tattoos: {} }, gear: {}, badges: {}, loadouts: [[], []], loadout: 0, anims: {}, persona: { me: 0, loud: 0, brand: 0 }, wear: 10 };
      const s = new CareerSession({ sport: "nfl", mode: "full", level: "pro", seed: 100 + g, player, us: side(g % 32), them: side((g * 7 + 5) % 32), home: true, role: { starter: true, share: 1 }, trust: 70, chem: 70 } as any);
      if (on) s.arcade = [0, 0];
      const r = makeRng(g + 9);
      for (let k = s.next(), n = 0; k && n < 300; k = s.next(), n++) s.done(autoDown(k.down, skill, r));
      const res = s.result();
      grade += res.grade;
      us += res.score[0];
      them += res.score[1];
      plays += res.plays;
      for (const [k, v] of Object.entries(res.stats)) sum[k] = (sum[k] ?? 0) + (v as number);
    }
    console.log(`${pos.padEnd(5)} grade ${f1(grade / N)} score ${f1(us / N)}-${f1(them / N)} plays ${f1(plays / N)} | ${Object.entries(sum).filter(([k]) => k !== "snaps").map(([k, v]) => `${k} ${f1(v / N)}`).join(" ")}`);
  }
}
