/**
 * How a down plays, by the numbers: how long it takes, how much of it the person has something to press, and how often the
 * big things happen, for different kinds of thumbs on both sides.
 *   bun scripts/gameday/arcade-bench.ts [on|off] [o|d|c|all] [downs per row]
 */
import { readFileSync } from "node:fs";
import { makeRng } from "../../src/lib/games/rng";
import { autoDepth, lineupFrom } from "../../src/lib/rebuild/depth";
import { newSave, rosterOf } from "../../src/lib/rebuild/season";
import { pickOffPlay } from "../../src/lib/rebuild/play/ai";
import { DEF_LOOKS } from "../../src/lib/rebuild/play/design";
import { PlaySim } from "../../src/lib/rebuild/play/sim";
import { defenseThumb, offenseThumb, theirOffense, use, type Thumb } from "../../src/lib/rebuild/play/thumbs";
import { CareerDown } from "../../src/lib/career/nfl/engine/down";
import { autoStep } from "../../src/lib/career/nfl/engine/auto";

const [on, part, N] = [process.argv[2] === "on", process.argv[3] ?? "all", Number(process.argv[4] ?? 1500)];
const save = newSave(JSON.parse(readFileSync("public/rebuild-data/nfl.v7.json", "utf8")), 6, 0, 3);
const teams = Array.from({ length: 32 }, (_, t) => lineupFrom(autoDepth(rosterOf(save, t)), rosterOf(save, t)));
const pct = (a: number, b: number) => `${((100 * a) / Math.max(1, b)).toFixed(1)}%`;

class Tally {
  n = 0; secs = 0; press = 0; move = 0; none = 0; windows = 0; empty = 0; ev: Record<string, number> = {}; kind: Record<string, number> = {}; yds = 0; ry = 0; ru = 0; py = 0; att = 0; big = 0; td = 0; good = 0; idle = 0;
  one(sim: PlaySim, side: "o" | "d", step: () => void) {
    let was = "";
    let w = 0;
    let run = 0;
    let worst = 0;
    const secs0 = this.secs;
    for (let i = 0; i < 1500 && !sim.result; i++) {
      const u = use(sim, side);
      this[u] += 1 / 60;
      this.secs += 1 / 60;
      if (u === "press") (was !== "press" && w++, (run = 0));
      else worst = Math.max(worst, (run += 1 / 60));
      was = u;
      step();
    }
    void secs0;
    this.idle += worst;
    const r = sim.result;
    if (!r) return;
    this.n++;
    this.windows += w;
    if (!w) this.empty++;
    this.kind[r.kind] = (this.kind[r.kind] ?? 0) + 1;
    const y = r.kind === "run" || r.kind === "pass" || r.kind === "sack" ? r.yards : 0;
    this.yds += y;
    if (r.kind === "run") (this.ru++, (this.ry += y));
    if (["pass", "inc", "int", "away"].includes(r.kind)) (this.att++, (this.py += r.kind === "pass" ? y : 0));
    this.big += +(y >= 20);
    this.td += +!!r.td;
    // (Every event of the down: the bench never drains them.)
    for (const e of new Set(sim.events.map((x) => x.split(":")[0]!))) this.ev[e] = (this.ev[e] ?? 0) + 1;
    const [need] = [4];
    this.good += +(side === "o" ? y >= need || !!r.td : y < need && !r.td);
  }
  row(name: string) {
    const k = (x: string) => pct(this.kind[x] ?? 0, this.n);
    const e = (x: string) => pct(this.ev[x] ?? 0, this.n);
    console.log(
      name.padEnd(18),
      `${(this.secs / this.n).toFixed(1)}s`,
      `press ${pct(this.press, this.secs)} stick ${pct(this.move, this.secs)} nothing ${pct(this.none, this.secs)}`,
      `| chances ${(this.windows / this.n).toFixed(2)} none ${pct(this.empty, this.n)} wait ${(this.idle / this.n).toFixed(1)}s`,
      `| y/play ${(this.yds / this.n).toFixed(2)} ypc ${(this.ry / Math.max(1, this.ru)).toFixed(1)} ypa ${(this.py / Math.max(1, this.att)).toFixed(1)} cmp ${pct(this.kind["pass"] ?? 0, this.att)}`,
      `| 20+ ${pct(this.big, this.n)} td ${pct(this.td, this.n)} int ${k("int")} sack ${k("sack")} fum ${k("fum")} inc ${k("inc")}`,
      `| broken ${e("broken")} beat ${e("beat")} bighit ${e("bighit")} won ${pct(this.good, this.n)}`,
    );
  }
}
/** A believable mix of downs: the plays the computer calls, by down and distance. */
const spot = (k: number) => {
  const r = makeRng(k * 31 + 7);
  const [down, togo, los] = [1 + r.int(3), 2 + r.int(9), 15 + r.int(60)];
  return { off: teams[k % 32]!, def: teams[(k * 7 + 5) % 32]!, play: pickOffPlay(down, togo, los, r), look: DEF_LOOKS[r.int(4)]!, los, rng: makeRng(k), ...(on ? { arcade: { o: 0, d: 0 } } : {}) };
};
if (part === "o" || part === "all") {
  console.log(`-- a person on offense, option ${on ? "on" : "off"}`);
  for (const k of ["lazy", 0.2, 0.5, 0.9, "spam:juke", "spam:spin", "spam:power", ...(on ? ["spam:hurdle", "spam:dodge"] : []), "spam:all"] as Thumb[]) {
    const t = new Tally();
    for (let i = 0; i < N; i++) {
      const s = new PlaySim(spot(i));
      const r = makeRng(i + 5e5);
      s.snap();
      t.one(s, "o", () => (offenseThumb(s, k, r), s.step()));
    }
    t.row(String(k));
  }
}
if (part === "d" || part === "all") {
  console.log(`-- a person on defense, option ${on ? "on" : "off"}`);
  for (const role of on ? ["LB1", "S1", "CB1", "DL3"] : ["S1", "LB1", "CB1", "DL3"]) for (const k of (role === "LB1" || role === "S1" ? ["lazy", 0.2, 0.5, 0.9, "spam:hit", ...(on ? ["spam:wrap", "spam:jump"] : []), "spam:pick", "spam:all"] : ["lazy", 0.5, 0.9, "spam:all", ...(on && role === "DL3" ? ["spam:bull"] : [])]) as Thumb[]) {
    const t = new Tally();
    for (let i = 0; i < N; i++) {
      const s = new PlaySim(spot(i));
      const r = makeRng(i + 7e5);
      s.control(s.at("d", role).id);
      s.snap();
      t.one(s, "d", () => (theirOffense(s), defenseThumb(s, k, r), s.step()));
    }
    t.row(`${role} ${k}`);
  }
}
if (part === "c" || part === "all") {
  console.log(`-- career, option ${on ? "on" : "off"}`);
  for (const [pos, side, pick] of [["QB", "o", (l: any) => l.QB], ["RB", "o", (l: any) => l.RB[0]], ["WR", "o", (l: any) => l.WR[0]], ["TE", "o", (l: any) => l.TE[0]], ["EDGE", "d", (l: any) => l.EDGE[0]], ["LB", "d", (l: any) => l.LB[0]], ["CB", "d", (l: any) => l.CB[0]], ["S", "d", (l: any) => l.S[0]]] as const) {
    let [secs, out, score, n, yds, mine] = [0, 0, 0, 0, 0, 0];
    for (let i = 0; i < N / 2; i++) {
      const o = spot(i);
      const d = new CareerDown({ ...o, togo: 10, me: pick(side === "o" ? o.off : o.def).id, pos, chem: 60, ...(on ? { arcade: { o: 0, d: 0 } } : {}) } as any);
      const r = makeRng(i + 9e5);
      let in_ = false;
      for (let j = 0; j < 2400 && !d.sim.result; j++) {
        autoStep(d, 0.6, r);
        const s = d.sim;
        if (s.phase !== "pre" && s.phase !== "motion") {
          secs += 1 / 60;
          // Nothing he can do matters: he has let go of the ball, or it is far away and going the other way.
          const c = s.carrier();
          const ball = s.phase === "air" ? s.ball.air!.to !== d.me.id && d.job !== "def" : d.job === "qb" ? s.phase === "run" && !d.mine && !s.canKeep : false;
          const far = !!c && !d.mine && Math.hypot(c.x - d.me.x, c.y - d.me.y) > 12;
          if (ball || far) out += 1 / 60;
          else in_ = true;
        }
        d.step();
      }
      if (!d.sim.result) continue;
      const rep = d.report();
      n++;
      score += rep.score;
      mine += +in_;
      yds += rep.result.kind === "run" || rep.result.kind === "pass" || rep.result.kind === "sack" ? rep.result.yards : 0;
    }
    console.log(pos.padEnd(6), `${(secs / n).toFixed(1)}s, out of it ${pct(out, secs)}, play score ${(score / n).toFixed(2)}, y/play ${(yds / n).toFixed(2)}`);
  }
}
