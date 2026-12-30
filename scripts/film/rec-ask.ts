/** A made-up receiver on made-up teams with one takeover, and the thumb that uses it: for the counts' pictures and the films (rec.html). */
/* eslint-disable @typescript-eslint/no-explicit-any */
import { scratch } from "../../src/lib/career/open";
import { blankBuild } from "../../src/lib/career/math";
import { pieOf } from "../../src/lib/career/pie";
import { autoStep } from "../../src/lib/career/nfl/engine/auto";
import { tables } from "../../src/lib/career/nfl/engine/tables";
import { footAsk } from "./ask";
const LAST = "Alston,Bram,Corliss,Dunmore,Ellery,Fenwick,Garrow,Hollis,Ivers,Jessup,Keene,Layne,Marlow,Norwood,Oakes,Pruett,Quarles,Ramsey,Sutter,Thorne,Upton,Vance,Wexler,Yancey,Zeller,Abbott,Birch,Calder,Draper,Eames,Foss,Gentry,Hale,Irwin,Judd,Kerr,Lomax,Mercer,Nash,Orrin,Pike,Reddick,Sloane,Tully,Usher,Varley,Wynn,York".split(","), FIRST = "Cal,Dre,Eli,Finn,Gabe,Hank,Ike,Jace,Kip,Luca,Milo,Nate,Otis,Penn,Rhys,Seth,Theo,Wade".split(",");
export function recAsk(pack: any, pos: string, seed: number, take: string): any {
  const ask = footAsk(pack, pos, seed, "full") as any, t = (tables() as any)[pos];
  const build = scratch(t, blankBuild(t).body, pieOf(t, t.pies.sets.skill[0], t.pies.sets.body[0])) as any;
  Object.assign(ask.player, { first: "Marcus", last: "Bell", body: build.body, now: Object.fromEntries(Object.keys(ask.player.now).map((k) => [k, 90])), pie: { ...build.pie, open: true, main: take } });
  let i = 0;
  for (const [team, x] of [[ask.us, { name: "Harbor Kings", ab: "HAR", c: "#0b5f6b", c2: "#f2b632" }], [ask.them, { name: "Silver Lake Herons", ab: "SLR", c: "#7a1f2b", c2: "#e9e4d8" }]] as const) {
    Object.assign(team, x);
    team.roster = team.roster.map((p: any) => ({ ...p, n: `${FIRST[i % FIRST.length]} ${LAST[i++ % LAST.length]}` }));
  }
  return ask;
}
export interface Way { faked: number; bit: boolean; paid: boolean }
/** One step of him: his route as the counts' thumb runs it, with the head fake a beat before his break. */
export function doubleStep(d: any, rng: any, w: Way) {
  const sim = d.sim, me = d.me;
  if (sim.phase !== "pre") autoStep(d, 0.92, rng);
  const nb = sim.phase === "live" && !sim.blocking && sim.nextBreak(), man = sim.ents.find((x: any) => x.side === "d" && x.man === me.id);
  if (nb && man && w.faked < 0 && nb.eta > 0.5 && nb.eta < 0.85 && Math.hypot(man.x - me.x, man.y - me.y) < 4.5) (sim.moveMe(...sim.stem), sim.cut() && (w.faked = sim.t));
  if (w.faked > 0 && sim.t - w.faked < 0.22) sim.moveMe(...sim.stem);
}

/** The same for any of his takeovers: Double Move fakes; the others do the one thing they are for (spin, RUN at the catch, GO UP). `w` is one down's. */
export function recStep(d: any, rng: any, w: Way & { set?: boolean }) {
  const sim = d.sim, what = sim.o.take?.what;
  if (!what || what === "double") return doubleStep(d, rng, w);
  if (!w.set) {
    w.set = true;
    if (what === "go") { const grab = sim.grab.bind(sim); sim.grab = () => grab(2); }
    if (what === "jump" || what === "above") { const grab = sim.grab.bind(sim); sim.grab = () => grab(1); }
    if (what === "spin") for (const k of ["juke", "truck", "hurdle"]) sim[k] = () => sim.spin();
  }
  if (sim.phase !== "pre") autoStep(d, 0.92, rng);
}
