/**
 * Park football · a modeled person playing his one man through the played game (LotGame), for tests and the bench
 * (scripts/park/lot-thumbs.ts). Nothing in the app uses this.
 *
 * He only presses what the screen lets him press: the passer until the ball is gone, a receiver's route, call and catch, the
 * runner once the ball is his, and the free man on defense. Everybody else is LotGame's, as on the screen. His reactions and
 * misses are the modeled person's (rebuild/play/people.ts) and career's scripted receiver (career/nfl/engine/auto.ts), each with
 * its own random numbers, never the down's.
 */
import { autoStep, guardStep } from "@/lib/career/nfl/engine/auto";
import type { CareerDown } from "@/lib/career/nfl/engine/down";
import { makeRng, mixSeed, type Rng } from "@/lib/games/rng";
import { PEOPLE, Person, type Kind } from "@/lib/rebuild/play/people";
import type { ParkPlay } from "../plays";
import type { FootRules } from "../rules";
import { FOOT_RULES } from "../rules";
import { LotGame } from "./game";

export type LotWho = "me" | "mate" | "mix";
const PLAYS = ["cross", "deep", "flood", "pitch"] as const satisfies readonly ParkPlay["id"][];

/** One step of his thumbs. Call before `game.step()`. */
export function lotThumb(game: LotGame, person: Person, rng: Rng, seat: 0 | 1 = 0) {
  const d = game.now;
  if (!d) return;
  const { sim } = d.down;
  if (sim.result || sim.phase === "pre") return;
  const [who, job] = seat === 0 ? [game.me, d.job] : [game.other, d.job1];
  if (!who || !job) return;
  // (Covering a man one on one, career's modeled corner plays it; anything it leaves, the person's own defense.)
  if (job === "def") return guardStep(sim, who.id, PEOPLE[person.kind].read, rng) ? undefined : person.play(sim, "d");
  const me = sim.byId.get(who.id);
  if (!me) return;
  const his = sim.ball.held === me.id;
  // The ball is his: the passer before he throws, or the runner after the catch or the pitch.
  if (his) return person.play(sim, "o");
  if (job === "qb") return;
  // A receiver without it: the route, the call and the catch.
  autoStep({ sim, me, job: "skill", mine: false } as unknown as CareerDown, PEOPLE[person.kind].read, rng);
}

export interface LotPlayed {
  won: boolean;
  score: readonly [number, number];
  downs: number;
  /** Seconds of play (snap to whistle), all downs together. */
  secs: number;
  /** His downs on offense by job, and what came of them. */
  jobs: Record<string, number>;
  stuck: number;
}

/** A whole game by a modeled person. `who`: he always throws, a teammate always does, or he throws every other drive's downs. */
export function playLot(teamId: string, kind: Kind, n: number, who: LotWho = "me", rules: FootRules = FOOT_RULES): LotPlayed {
  const game = new LotGame(teamId, mixSeed(41, `${teamId}${n}`), undefined, (n & 1) as 0 | 1, rules);
  const person = new Person(kind, makeRng(mixSeed(n, "person")));
  const rng = makeRng(mixSeed(n, "thumb"));
  const calls = makeRng(mixSeed(n, "calls"));
  const out: LotPlayed = { won: false, score: [0, 0], downs: 0, secs: 0, jobs: {}, stuck: 0 };
  const add = (k: string, by = 1) => (out.jobs[k] = (out.jobs[k] ?? 0) + by);
  while (!game.over && out.downs < 400) {
    if (game.choosing) {
      const lead = game.g.score[0] - game.g.score[1];
      game.tryFor(lead === -2 ? 2 : 1);
    }
    const mine = who === "me" || (who === "mix" && game.g.drives % 2 === 0);
    const d = game.start(game.ours ? { play: PLAYS[calls.int(4)]!, mine } : undefined);
    person.newDown();
    d.down.sim.snap();
    for (let i = 0; i < 2400 && !d.down.sim.result; i++) {
      lotThumb(game, person, rng);
      game.step();
    }
    const r = d.down.sim.result;
    if (!r) out.stuck++;
    out.secs += d.down.sim.t;
    const k = d.theirs ? "def" : d.job;
    add(k);
    // By play, for looking into one team: his plays against their coverage, their plays against his five.
    {
      const p = `${d.theirs ? "their" : "his"} ${d.play.id}${d.theirs ? "" : ` v ${d.look}`}`;
      add(`#${p}`);
      if (r?.td) add(`#${p}:td`);
      if (r && ["pass", "run", "sack"].includes(r.kind)) add(`#${p}:yards`, r.yards);
      if (r?.kind === "int") add(`#${p}:int`);
      if (r?.kind === "inc") add(`#${p}:inc`);
      if (r?.kind === "sack") add(`#${p}:sack`);
    }
    if (r?.td) add(`${k}:td`);
    if (r && ["pass", "run"].includes(r.kind)) add(`${k}:yards`, r.yards);
    if (r?.kind === "pass") add(`${k}:caught`);
    if (r?.kind === "int") add(`${k}:int`);
    if (r?.kind === "sack") add(`${k}:sack`);
    game.finish();
    out.downs++;
  }
  out.won = game.g.won === 0;
  out.score = [game.g.score[0], game.g.score[1]];
  return out;
}
