/**
 * How many knockouts a game has (play/ko.ts), and of which kind.   bun scripts/gameday/ko-count.ts [games]
 * Online matches between modeled people, and whole franchise games with a scripted thumb.
 */
import { readFileSync } from "node:fs";
import { makeRng, mixSeed } from "../../src/lib/games/rng";
import { autoDepth, lineupFrom } from "../../src/lib/rebuild/depth";
import { pickOffPlay } from "../../src/lib/rebuild/play/ai";
import { bookHeat, startOf, type Heat } from "../../src/lib/rebuild/play/arcade";
import { DEF_LOOKS } from "../../src/lib/rebuild/play/design";
import { force as forceOf, type KoMan } from "../../src/lib/rebuild/play/ko";
import { playMatch, type Kind } from "../../src/lib/rebuild/play/people";
import { PlaySim, type Ent } from "../../src/lib/rebuild/play/sim";
import { defenseThumb, offenseThumb, theirOffense } from "../../src/lib/rebuild/play/thumbs";
import { newSave, rosterOf } from "../../src/lib/rebuild/season";
import { encodePlayed, Game } from "../../src/lib/rebuild/sim";

const N = Number(process.argv[2] ?? 40);
const save = newSave(JSON.parse(readFileSync("public/rebuild-data/nfl.v7.json", "utf8")), 6, 0, 3);
const L = Array.from({ length: 32 }, (_, t) => lineupFrom(autoDepth(rosterOf(save, t)), rosterOf(save, t)));
const man = (e: Ent): KoMan => ({ id: e.id, x: e.x, y: e.y, vx: e.vx, vy: e.vy, wt: e.p.wt || 210 });

// How hard each kind of hit is: a truck is weighed as it happens (everybody has moved on by the end of the down).
const hits = new WeakMap<PlaySim, number[]>();
const say = (PlaySim.prototype as unknown as { say: (...e: string[]) => void }).say;
(PlaySim.prototype as unknown as { say: (...e: string[]) => void }).say = function (this: PlaySim, ...e: string[]) {
  for (const x of e) if (x.startsWith("beat:power:") && x.endsWith(":2")) {
    const [, , by, on] = x.split(":");
    hits.set(this, [...(hits.get(this) ?? []), forceOf(man(this.byId.get(by!)!), man(this.byId.get(on!)!))]);
  }
  say.call(this, ...e);
};
class Count {
  names: Record<string, number> = {};
  who = { person: 0, computer: 0, runner: 0 };
  force: number[] = [];
  timed: number[] = [];
  trucks: number[] = [];
  sacks: number[] = [];
  /** What sacks looked like, and from where he came (0° = straight in front of the passer). */
  sackAs: Record<string, number> = {};
  games: number[] = [];
  now = 0;
  downs = 0;
  add(s: PlaySim) {
    this.downs++;
    for (const e of s.events) if (e.startsWith("ko:")) {
      const [, name = "", by] = e.split(":");
      this.names[name] = (this.names[name] ?? 0) + 1;
      this.who[name === "koTruck" ? "runner" : by === s.userDef ? "person" : "computer"]++;
      this.now++;
    }
    const r = s.result!;
    if (r.kind === "sack") {
      const [q, e] = [s.qb, s.byId.get(r.by ?? "")];
      const k = `${s.events.find((x) => x.startsWith("ko:"))?.split(":")[1] ?? "none"}${e ? ` from ${Math.round((Math.acos((e.y - q.y) / (Math.hypot(e.x - q.x, e.y - q.y) || 1)) * 180) / Math.PI / 30) * 30}°` : ""}`;
      this.sackAs[k] = (this.sackAs[k] ?? 0) + 1;
    }
    this.trucks.push(...(hits.get(s) ?? []));
    const [by, on] = [s.byId.get(r.by ?? ""), r.kind === "sack" ? s.qb : s.byId.get(r.target ?? "")];
    if (by && on && s.events.includes(`bighit:${by.id}:${on.id}`)) this.timed.push(forceOf(man(by), man(on)));
    if (by && on && !r.td && ["run", "pass", "sack"].includes(r.kind) && by.id !== s.userDef) (r.kind === "sack" ? this.sacks : this.force).push(forceOf(man(by), man(on)));
  }
  end() {
    this.games.push(this.now);
    this.now = 0;
  }
  say(label: string) {
    const g = this.games.length;
    const q = (a: number[], p: number) => (a.sort((x, y) => x - y)[Math.floor(a.length * p)] ?? 0).toFixed(1);
    const all = Object.values(this.names).reduce((a, b) => a + b, 0);
    console.log(`${label}: ${(all / g).toFixed(1)} a game (from ${Math.min(...this.games)} to ${Math.max(...this.games)}), ${(this.downs / g).toFixed(0)} downs | by a person ${(this.who.person / g).toFixed(1)}, the computer ${(this.who.computer / g).toFixed(1)}, a runner ${(this.who.runner / g).toFixed(1)}`);
    console.log(`   ${Object.entries(this.names).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${(n / g).toFixed(2)}`).join(", ")}`);
    const over = (a: number[]) => [4, 6, 8, 10, 12, 14, 16, 18].map((t) => `${t}: ${(a.filter((x) => x >= t).length / g).toFixed(1)}`).join("  ");
    console.log(`   a game at or over each force | timed HITs ${over(this.timed)}\n      clean trucks ${over(this.trucks)}\n      computer ${over(this.force)}`);
    console.log(`   sacks: ${Object.entries(this.sackAs).map(([k, n]) => `${k} ${n}`).join(", ")}`);
    console.log(`   computer tackles by force: half under ${q(this.force, 0.5)}, 80% ${q(this.force, 0.8)}, 90% ${q(this.force, 0.9)}, 95% ${q(this.force, 0.95)}, 98% ${q(this.force, 0.98)} (${(this.force.length / g).toFixed(0)} a game); sacks 50% ${q(this.sacks, 0.5)}, 80% ${q(this.sacks, 0.8)} (${(this.sacks.length / g).toFixed(1)} a game)`);
  }
}
for (const [a, b] of [["good", "good"], ["average", "average"], ["good", "masher"]] as [Kind, Kind][]) {
  const c = new Count();
  for (let g = 0; g < N; g++) (playMatch(a, b, g, [L[g % 32]!, L[g % 32]!], { onDown: ({ sim }) => c.add(sim) }), c.end());
  c.say(`online, ${a} v ${b}`);
}
for (const skill of [0.3, 0.6, 0.9]) {
  const c = new Count();
  for (let g = 0; g < N / 2; g++) {
    const [off, def] = [L[g % 32]!, L[(g * 7 + 5) % 32]!];
    const thumb = makeRng(g + 42);
    let heat: Heat = [0, 0];
    let ask = 0;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const game = new Game(off, def, makeRng(mixSeed(77, `g${g}`)), { keepPlays: true, ask: (q: any) => ((q.kind === "off" || q.kind === "def") && q.side === 0 ? undefined : null) } as any);
    game.advance();
    while (!game.over && game.waiting && ask < 400) {
      const w = game.waiting as unknown as { kind: string; down: number; togo: number; yl: number };
      const r = makeRng(mixSeed(g, `d${ask++}`));
      const mine = w.kind === "off";
      const s = new PlaySim({ off: mine ? off : def, def: mine ? def : off, play: pickOffPlay(w.down, w.togo, w.yl, r), look: DEF_LOOKS[r.int(4)]!, los: w.yl, rng: r, arcade: startOf(heat, mine ? 0 : 1, 1, w.down, w.yl) });
      if (!mine) s.control(s.at("d", "LB1").id);
      s.snap();
      for (let i = 0; i < 1500 && !s.result; i++) (mine ? offenseThumb(s, skill, thumb) : (theirOffense(s), defenseThumb(s, skill, thumb)), s.step());
      const p = s.result!;
      c.add(s);
      heat = bookHeat(mine ? 0 : 1, p.heat, heat);
      game.answer(encodePlayed({ k: p.kind, y: p.yards, air: p.air, who: p.kind === "sack" || p.kind === "away" ? undefined : p.target, by: p.by, td: p.td, oob: p.note === "Out of bounds", pid: s.o.play.id, ret: p.kind === "int" ? (p.defTd ? 100 : (p.ret ?? 0)) : undefined }));
      game.advance();
    }
    c.end();
  }
  c.say(`franchise, thumb ${skill}`);
}
