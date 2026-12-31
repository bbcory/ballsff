// One whole game after another for a test page, as each mode really plays it: `game` (non-stop), `career` (all its screen switches on) or `park`.
import { FEEL } from "@/lib/career/nba/engine/attrs";
import { CareerGame } from "@/lib/career/nba/engine/game";
import { TABLES } from "@/lib/career/nba/engine/tables";
import { Thumb } from "@/lib/career/nba/engine/thumb";
import { makeRng } from "@/lib/games/rng";
import { ParkGame } from "@/lib/park/game/game";
import { PARK_TEAMS, testSquad } from "@/lib/park/game/teams";
import { ParkThumb } from "@/lib/park/game/thumbs";
import { WholeThumb } from "@/lib/rebuild/nba/play/bot";
import { HoopSim, toPlayer } from "@/lib/rebuild/nba/play/sim";
import * as CAREER_ from "@/lib/career/nba/engine/player";
type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
const CAREER = CAREER_ as Any;
const POS = ["PG", "SG", "SF", "PF", "C"], data = await (await fetch("/rebuild-data/nba.v1.json")).json();
const ros = (t: number) => data.players.filter((x: Any) => x.t === t && x.r !== "tw" && !x.out).sort((a: Any, b: Any) => b.mpg - a.mpg).slice(0, 10).sort((a: Any, b: Any) => POS.indexOf(a.p) - POS.indexOf(b.p)).map(toPlayer);
const kit = (t: number) => ({ c: data.teams[t].c, c2: data.teams[t].c2, ab: data.teams[t].ab, city: "Home", name: data.teams[t].ab });
/** Two different teams for each seed, so that a count over games is not one man's habits. */
const pair = (seed: number, fixed: boolean): [number, number] => (fixed ? [12, 7] : [(seed * 7 + 5) % 30, (seed * 11 + 18) % 30 === (seed * 7 + 5) % 30 ? 0 : (seed * 11 + 18) % 30]);
const me = (at: number) => { const pos = POS[at]!, t = (TABLES as Any)[pos], b = t.starters[1].build; return { id: "me-test", first: "Test", last: "Player", num: "7", town: "Here", origin: "smalltown", sport: "nba", pos, age: 25, body: b.body, ceil: { ...b.ceil, [FEEL]: 99 }, now: { ...t.start(b, 25) }, look: { skin: "#8a5a3c", head: "a", face: {}, hair: { style: "twists", color: "#15110f" }, beard: { style: "goatee", color: "#15110f" }, shape: { arms: 1.1, waist: 9 }, tattoos: {} }, gear: { home: {} }, badges: {}, loadouts: [[], []], loadout: 0, anims: {}, persona: { me: 0, loud: 0, brand: 0 }, wear: 0 } as Any; };
export interface Stint { sim: Any; kits: Any; tag: string; /** One step; true = over. */ step: () => boolean }
export function* games(mode: string, seed: number, o: { hnd?: number; fixed?: boolean } = {}): Generator<Stint> {
  const [A, B] = pair(seed, !!o.fixed), kits = [kit(A), kit(B)];
  if (mode === "park") {
    const g = new ParkGame({ seed, squad: testSquad(), seats: [0], foe: PARK_TEAMS[(seed - 1) % PARK_TEAMS.length]!.id }), th = new ParkThumb(g, makeRng(seed * 31 + 1), "good" as never, false);
    yield { sim: g.sim, kits: [{ c: "#8a1538", c2: "#f4f4f2", ab: "MOR", city: "Morrow", name: "Rams" }, { c: "#1d4f91", c2: "#f4f4f2", ab: "BAY", city: "Bay", name: "Pilots" }], tag: `${seed}`, step: () => (th.press(), g.step(), !!g.over) };
  } else if (mode === "career") {
    const at = seed % 5, us = ros(A), side = (t: number, roster: Any) => ({ name: data.teams[t].ab, ab: data.teams[t].ab, c: data.teams[t].c, c2: data.teams[t].c2, ovr: 78, roster });
    const { toGame } = CAREER, player = me(at); us[at] = toGame(player);
    const game = new CareerGame({ sport: "nba", mode: "full", level: "pro", seed, player, us: side(A, us), them: side(B, ros(B)), home: true, role: { starter: true, share: 0.7 }, trust: 60, chem: 60 } as Any, { ease: 0.3, cpu: 0, arcade: true, sharp: true, shifts: true, flow: true, plays: true, stunts: true } as Any), rng = makeRng(seed + 5);
    let k = 0;
    while (game.carry()) { const t = new Thumb(game.hoop as Any, rng, 0.7); yield { sim: game.hoop, kits, tag: `${seed}/${k++}`, step: () => (t.press(), game.tick()) }; game.settle(); }
  } else {
    const us = ros(A); if (o.hnd) for (const p of us) { p.a = { ...p.a, hnd: o.hnd }; if (p.fine) p.fine = { ...p.fine, hnd: o.hnd }; }
    const sim = new HoopSim({ seed, off: [], teams: [us, ros(B)], mode: "game", quarter: 6, human: [true, false], ease: 0.3, arcade: { flow: true, plays: true, stunts: true } } as Any) as Any, k = o.hnd ? "sharp" : "ordinary", t = new WholeThumb(sim, 0, makeRng(seed + 1), k, k);
    yield { sim, kits, tag: `${seed}`, step: () => (t.press(), sim.step(), sim.phase === "final") };
  }
}
