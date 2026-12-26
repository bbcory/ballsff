/**
 * Park football · a whole game: one of the computer's eight teams against one modeled person (rebuild/play/people.ts) with a plain team of
 * equal men. For measuring only: no screen uses it. The person is the man with the ball's thumb on offense and the free man on defense,
 * as in ../people.ts; the computer team calls, covers and throws with its own head (mind.ts, passer.ts).
 */
import { makeRng, mixSeed } from "@/lib/games/rng";
import { Person, type Kind } from "@/lib/rebuild/play/people";
import type { PlayResult } from "@/lib/rebuild/play/sim";
import { lineupOf, MEN, ParkDown, type ParkLook } from "../down";
import { crew } from "../people";
import type { ParkPlay } from "../plays";
import { applyFoot, chooseTry, FOOT_RULES, newFoot, sitsOn, toGo, type FootGame, type FootRules } from "../rules";
import { footballTeam } from "../teams";
import { footballLineup } from "./men";
import { callLook, callPlay, FootBrain, keep, matters, mindOf, type Memory } from "./mind";
import { FootFree } from "./free";
import { FootPasser } from "./passer";

export interface BrainDown {
  g: FootGame;
  r: PlayResult;
  play: ParkPlay["id"];
  look: ParkLook;
  t: number;
  /** The computer team had the ball. */
  theirs: boolean;
  was: { yl: number; down: number; tryFor: number };
  sits: number;
  threw: number | null;
}
/** Side 0 is the person, side 1 the computer's team. 2k and 2k+1 are the same game with the first ball changed over. */
export function playBrain(teamId: string, kind: Kind, n: number, rules: FootRules = FOOT_RULES, onDown?: (s: BrainDown) => void, sit = false) {
  const team = footballTeam(teamId);
  const seed = mixSeed(23, `${teamId}${n >> 1}`);
  const g = newFoot((n & 1) as 0 | 1, rules);
  const lineups = [lineupOf(crew("You", rules.men)), footballLineup(team, rules.men)] as const;
  const person = new Person(kind, makeRng(mixSeed(n, "person")));
  const brain = new FootBrain(team, makeRng(mixSeed(seed, "brain")));
  const calls = makeRng(mixSeed(seed, "calls"));
  const eyes = makeRng(mixSeed(seed, "eyes"));
  const mem: { o: Memory; d: Memory } = { o: new Map(), d: new Map() };
  const good = kind === "good";
  let secs = 0;
  while (g.won === null && g.snaps < 200) {
    const theirs = g.poss === 1;
    person.newDown();
    const play = theirs ? brain.call(g) : callPlay(g, calls, undefined, good ? 1.5 : 0, mem.o);
    const look = theirs ? callLook(g, calls, undefined, good ? 1.5 : 0, mem.d) : brain.cover(g);
    if (look === "blitz") g.blitzed = true;
    const down = new ParkDown({ off: lineups[g.poss], def: lineups[theirs ? 0 : 1], play, look, men: rules.men, count: rules.count, los: g.yl, rng: makeRng(mixSeed(seed, `d${g.snaps}`)), heat: { o: g.heat[g.poss], d: g.heat[theirs ? 0 : 1] }, sits: sitsOn(g), easy: g.tryFor === 1 });
    const { sim } = down;
    const sitter = theirs && sit ? new FootFree(mindOf(7), eyes, true) : null;
    const passer = theirs ? new FootPasser(brain.mind, brain.style, eyes, toGo(g), matters(g)) : null;
    const free = theirs ? null : new FootFree(brain.mind, eyes);
    // Whoever defends has the free man, whatever he is called with this many a side: the person, or the computer team's own head.
    sim.control(sim.at("d", MEN[rules.men].d[0]!).id);
    if (sim.heat.o >= 1 && (theirs ? brain.fires(g) : person.fires(g.down, g.yl))) sim.igniteO();
    if (sim.heat.d >= 1 && (theirs ? person.fires(g.down, g.yl) : brain.fires(g))) sim.igniteD();
    sim.snap();
    for (let i = 0; i < 1500 && !sim.result; i++) {
      const guard = () => (sitter ? sitter.step(sim) : person.play(sim, "d"));
      if (passer) (i & 1 ? (passer.step(down), guard()) : (guard(), passer.step(down)));
      else (i & 1 ? (person.play(sim, "o"), free!.step(sim)) : (free!.step(sim), person.play(sim, "o")));
      down.step();
    }
    const r: PlayResult = sim.result ?? { kind: "away", yards: 0, air: 0, td: false, note: "" };
    const was = { yl: g.yl, down: g.down, tryFor: g.tryFor };
    const [o, d] = [g.poss, theirs ? 0 : 1] as [0 | 1, 0 | 1];
    [g.heat[o], g.heat[d]] = [Math.min(1, sim.heat.o), Math.min(1, sim.heat.d)];
    secs += sim.t;
    const got = ["run", "pass", "sack"].includes(r.kind) ? Math.min(20, r.yards) : r.kind === "int" ? -10 : 0;
    brain.saw(theirs, play.id, look, got);
    keep(theirs ? mem.d : mem.o, theirs ? look : play.id, got);
    if (applyFoot(g, r, down.threw)) {
      const lead = g.score[o] - g.score[d];
      chooseTry(g, theirs ? brain.tryFor(g, lead) : g.score[o] + 1 >= g.rules.to || lead !== -2 ? 1 : 2);
    }
    onDown?.({ g, r, play: play.id, look, t: sim.t, theirs, was, sits: down.o.sits ?? 0, threw: down.threw });
  }
  return { g, secs, won: g.won === 0 };
}
