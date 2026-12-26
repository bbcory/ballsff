/** Park football: two modeled people (rebuild/play/people.ts) play a whole game, each one man of a team of five. For measuring only. */
import { makeRng, mixSeed, type Rng } from "@/lib/games/rng";
import type { Lineup } from "@/lib/rebuild/depth";
import { Person, type Kind } from "@/lib/rebuild/play/people";
import type { PlayResult } from "@/lib/rebuild/play/sim";
import type { Player } from "@/lib/rebuild/types";
import { ParkDown, type ParkLook } from "./down";
import { playOf, type ParkPlay } from "./plays";
import { applyFoot, chooseTry, FOOT_RULES, LOT, newFoot, sitsOn, toGo, type FootGame, type FootRules } from "./rules";

/** Five (or seven) made-up men with every rating: equal teams, so that only the thumbs differ. */
export function crew(tag: string, men = 7): Player[] {
  const all = ["spd", "acc", "agi", "str", "awr", "tup", "ths", "thm", "thd", "thp", "tor", "vis", "elu", "pow", "bsc", "cth", "rte", "rel", "cit", "yac", "pbk", "rbk", "pur", "tak", "prf", "prp", "rsh", "man", "zon", "prs", "bsk", "bli"];
  const best: Partial<Record<string, number>>[] = [
    { ths: 88, thm: 86, thd: 85, thp: 86, tup: 84, tor: 84, awr: 85, spd: 82 },
    { str: 88, pbk: 86, pow: 86, prp: 85, prf: 80, bli: 84, spd: 80, acc: 82, tak: 84 },
    { spd: 93, acc: 91, rte: 82, man: 82, elu: 80 },
    { elu: 88, agi: 90, rte: 87, spd: 88, acc: 89, man: 84 },
    { cth: 87, cit: 86, zon: 85, man: 83, spd: 86, tak: 83 },
    { yac: 86, vis: 84, spd: 87, acc: 88 },
    { zon: 87, tak: 86, str: 84, pbk: 84, spd: 84 },
  ];
  return best.slice(0, men).map((b, i) => ({ id: `${tag}${i}`, n: `${tag} ${i}`, p: "WR", t: 0, j: String(i), age: 25, ht: 72, wt: i === 1 ? 235 : 198, ovr: 82, pot: 82, a: { ...Object.fromEntries(all.map((k) => [k, 78])), ...b } }) as unknown as Player);
}

/** For trying numbers out (scripts/park/football.ts). */
export const tune: { off5?: number; ease?: number; grip?: number; moves?: number; who?: string; fresh?: number } = {};
export interface Seen {
  g: FootGame;
  r: PlayResult;
  play: ParkPlay["id"];
  look: ParkLook;
  t: number;
  side: 0 | 1;
  was: { yl: number; down: number; tryFor: number };
}
/** What has worked so far, by play or by coverage: yards each, starting from what everybody expects. A good player goes by it, the others don't. */
type Memory = Map<string, [number, number]>;
const recall = (m: Memory, k: string) => { const [n, y] = m.get(k) ?? [0, 0]; return (y + 6 * 2) / (n + 2); };
function call(g: FootGame, r: Rng, mem?: Memory): ParkPlay {
  const n = toGo(g);
  const w: [ParkPlay["id"], number][] = n <= 4 ? [["cross", 3], ["flood", 3], ["pitch", 3], ["deep", 0]] : n <= 10 ? [["cross", 4], ["flood", 3], ["pitch", 2], ["deep", 1]] : [["cross", 3], ["flood", 3], ["pitch", 2], ["deep", 3]];
  if (mem) for (const y of w) y[1] *= Math.pow(Math.max(0.5, recall(mem, y[0])) / 6, 1.5);
  // They stand closer: a good player sees it, and goes over them or round them.
  if (mem && sitsOn(g)) for (const y of w) y[1] = y[0] === "deep" ? y[1] * 3 + 2 : y[0] === "pitch" ? y[1] * 1.5 : y[1] * 0.4;
  let x = r.next() * w.reduce((s, y) => s + y[1], 0);
  return playOf((w.find((y) => (x -= y[1]) < 0) ?? w[0]!)[0]);
}
function cover(g: FootGame, r: Rng, mem?: Memory): ParkLook {
  if (!g.blitzed && !g.tryFor && g.down >= 2 && r.next() < 0.3) return "blitz";
  const lean = mem ? Math.pow(Math.max(0.5, recall(mem, "zone")) / Math.max(0.5, recall(mem, "man")), 1.5) : 1;
  return r.next() < (0.6 * lean) / (0.6 * lean + 0.4) ? "man" : "zone";
}
/** 2k and 2k+1 are the same game with the seats changed over. */
export function playFoot(a: Kind, b: Kind, n: number, teams: readonly [Lineup, Lineup], rules: FootRules = FOOT_RULES, onDown?: (s: Seen) => void) {
  const seat = (n & 1) as 0 | 1;
  const seed = mixSeed(11, `lot${n >> 1}`);
  const g = newFoot((seed & 1) as 0 | 1, rules);
  const who = [0, 1].map((s) => new Person(s === seat ? a : b, makeRng(mixSeed(n, s === seat ? "a" : "b")))) as [Person, Person];
  const calls = makeRng(mixSeed(seed, "calls"));
  const memory = [0, 1].map(() => ({ o: new Map(), d: new Map() })) as { o: Memory; d: Memory }[];
  const keep = (m: Memory, k: string, y: number) => { const x = m.get(k) ?? [0, 0]; m.set(k, [x[0] + 1, x[1] + y]); };
  let secs = 0;
  while (g.won === null && g.snaps < 200) {
    const [o, d] = [g.poss, g.poss === 0 ? 1 : 0] as [0 | 1, 0 | 1];
    const [po, pd] = [who[o], who[d]];
    po.newDown();
    pd.newDown();
    const [play, look] = [call(g, calls, po.kind === "good" ? memory[o]!.o : undefined), cover(g, calls, pd.kind === "good" ? memory[d]!.d : undefined)];
    if (look === "blitz") g.blitzed = true;
    const down = new ParkDown({ off: teams[o], def: teams[d], play, look, men: rules.men, count: rules.count, los: g.yl, rng: makeRng(mixSeed(seed, `d${g.snaps}`)), heat: { o: g.heat[o], d: g.heat[d] }, sits: sitsOn(g), easy: g.tryFor === 1, ...tune });
    const { sim } = down;
    sim.control(sim.at("d", tune.who ?? "LB1").id);
    if (sim.heat.o >= 1 && po.fires(g.down, g.yl)) sim.igniteO();
    if (sim.heat.d >= 1 && pd.fires(g.down, g.yl)) sim.igniteD();
    sim.snap();
    for (let i = 0; i < 1500 && !sim.result; i++) {
      if (i & 1) (po.play(sim, "o"), pd.play(sim, "d"));
      else (pd.play(sim, "d"), po.play(sim, "o"));
      down.step();
    }
    const r: PlayResult = sim.result ?? { kind: "away", yards: 0, air: 0, td: false, note: "" };
    const was = { yl: g.yl, down: g.down, tryFor: g.tryFor };
    [g.heat[o], g.heat[d]] = [Math.min(1, sim.heat.o), Math.min(1, sim.heat.d)];
    secs += sim.t;
    const got = ["run", "pass", "sack"].includes(r.kind) ? Math.min(20, r.yards) : r.kind === "int" ? -10 : 0;
    keep(memory[o]!.o, play.id, got);
    keep(memory[d]!.d, look, got);
    if (applyFoot(g, r, down.threw)) {
      const lead = g.score[o] - g.score[d];
      chooseTry(g, g.score[o] + 1 >= g.rules.to || (lead !== -2 && calls.next() < 0.5) ? 1 : 2);
    }
    onDown?.({ g, r, play: play.id, look, t: sim.t, side: o, was });
  }
  return { g, seat, secs, first: (seed & 1) as 0 | 1 };
}
export { LOT };
