// An independent judge of arcade basketball: does the better player win? Person against person, same team on both sides, whole
// games with the arcade option on. The people here were written from docs/arcade-gameplay-basketball.md only; none of the
// gameplay chat's own scripted people were looked at or used.
//   GAME=<copy of the app> bun scripts/referee/basketball.ts good masher 200 [first seed]      (run it through heavy.sh)
// A person sees the floor as it was one reaction ago, and only what his side's screen shows.
import { readFileSync } from "node:fs";
import { makeRng } from "../../src/lib/games/rng";
const G = `${process.env["GAME"] ?? "../hoops-play"}/src/lib/rebuild/nba/play`.replace(/\\/g, "/");
const from = (f: string) => import(/^[A-Z]:|^\//i.test(G) ? `${G}/${f}` : `${process.cwd()}/${G}/${f}`);
const [{ HoopSim, toPlayer, HZ }, { cueFor }, { CT }] = await Promise.all(["sim", "arcade", "court"].map(from));

/** `average` is slower, misses half the cues and also has poorer habits. `slower` has the good player's habits. */
export type Level = "good" | "slower" | "average" | "masher";
const SKILL = {
  /** Reaction in seconds (middle, spread, least, most), cues missed, cues misread, how far off a release is (steps), what he settles for. */
  good: { react: [0.26, 0.025, 0.22, 0.3], miss: 0.08, wrong: 0.07, release: 2.2, taste: 1.12 },
  slower: { react: [0.37, 0.05, 0.28, 0.5], miss: 0.5, wrong: 0.15, release: 3.6, taste: 1.12 },
  average: { react: [0.37, 0.05, 0.28, 0.5], miss: 0.5, wrong: 0.15, release: 5, taste: 0.92 },
} as const;
const hyp = Math.hypot;

const ONTIME = process.env["ONTIME"] ?? "";
class Person {
  log: any[] = [];
  delay = 15;
  done = new Set<string>();
  /** When he means to let go of a shot (step of the game), and the shot he means. */
  let: number | null = null;
  next = 0;
  way: [number, number] = [0, 0];
  asks = 0;
  presses = 0;
  constructor(public level: Level, public team: 0 | 1, public sim: any, public rng: any) {
    const s = level === "masher" ? SKILL.average : SKILL[level];
    this.delay = Math.round(Math.max(s.react[2], Math.min(s.react[3], s.react[0] + this.bell() * s.react[1])) * HZ);
  }
  bell() { return Math.sqrt(-2 * Math.log(1 - this.rng.next())) * Math.cos(6.2832 * this.rng.next()); }
  get off() { return this.sim.offTeam === this.team; }
  /** Online, the far phone: steps each way. Every press says which moment it answers, as the app's does. */
  lag = 0;
  mail: { at: number; go: () => void }[] = [];
  say(go: (s: any) => void, kind: "steer" | "press" = "press") {
    const s = this.sim;
    if (!this.lag) return go(s);
    // ONTIME=steer,press : those arrive at once (still marked with what he saw), to see what each kind of lateness costs.
    this.mail.push({ at: s.n + (ONTIME.includes(kind) ? 0 : this.lag), go: () => { s.seen(this.team, this.lag * 2); go(s); } });
  }
  look() {
    const s = this.sim, off = this.off, side = off ? 0 : 1, me = s.ents[s.ctrl[side]];
    const c = !off && me ? cueFor(s, me) : null;
    const has = off && me && s.ball.state === "held" && s.ball.holder === me.i && me.act === "idle";
    this.log.push({
      n: s.n, off, phase: s.phase, me: s.ctrl[side], holder: s.ball.state === "held" ? s.ball.holder : -1, bx: s.ball.x, by: s.ball.y, bz: s.ball.z, loose: !!s.loose(), clock: s.shotClock ?? s.sc ?? 0,
      ents: s.ents.map((e: any) => ({ i: e.i, side: e.side, x: e.x, y: e.y, vx: e.vx, vy: e.vy, stun: e.stun, man: e.man })),
      cue: c ? { ...c } : null,
      // The screen says what the shot he has is worth.
      read: has ? { p: s.peek(me).base, three: s.peek(me).three } : null,
    });
    if (this.log.length > 90) this.log.shift();
  }
  answers(key: string): "right" | "wrong" | null {
    if (this.done.has(key)) return null;
    this.done.add(key);
    this.asks++;
    const s = SKILL[this.level as Exclude<Level, "masher">];
    if (this.rng.next() < s.miss) return null;
    return this.rng.next() < s.wrong ? "wrong" : "right";
  }
  push(x: number, y: number) { this.way = [x, y]; this.say((s) => s.stick(this.team, x, y), "steer"); }
  /** A shot of his is up: when the bar is where he wants it, let go. A pump fake lets go before his feet leave the floor. */
  pump = false;
  release() {
    const s = this.sim, me = s.ents[s.ctrl[0]], sh = me?.shot;
    if (!this.off || !sh || sh.auto || sh.rel >= 0) return void (this.let = null);
    if (this.let === null) {
      const aim = this.level === "masher" ? 3 + this.rng.next() * 40 : this.pump && sh.kind !== "ft" ? Math.max(3, sh.lift - 6) : sh.ideal + this.bell() * SKILL[this.level].release;
      this.let = s.n + Math.max(1, Math.round(aim - sh.t));
      this.pump = false;
    }
    // (From far away the bar he sees is late and so is his thumb: the game goes by the bar he saw.)
    if (s.n < this.let + 2 * this.lag) return;
    this.let = 1e9;
    this.presses++;
    if (this.lag) s.seen(this.team, this.lag * 2);
    s.shootUp(this.team, this.lag ? Math.max(1, sh.t - 2 * this.lag) : 0);
  }
  step() {
    this.look();
    const s = this.sim;
    for (const m of this.mail.filter((m) => m.at <= s.n)) m.go();
    this.mail = this.mail.filter((m) => m.at > s.n);
    if (s.phase === "final" || s.phase === "dead") return;
    this.release();
    if (this.level === "masher") return this.mash();
    const v = this.log[this.log.length - 1 - this.delay - this.lag];
    if (!v || v.off !== this.off) return;
    if (s.phase === "ft") {
      if (this.off && s.n > this.next && !s.ents[s.ctrl[0]]?.shot) ((this.next = s.n + 40), this.presses++, this.say((s) => s.shootDown(this.team)));
      return;
    }
    this.off ? this.attack(v) : this.defend(v);
  }
  mash() {
    const s = this.sim, r = this.rng;
    if (s.n < this.next) return;
    this.next = s.n + 6 + Math.floor(r.next() * 9);
    const me = s.ents[s.ctrl[this.off ? 0 : 1]];
    if (r.next() < 0.3) {
      // Even somebody new knows which way the basket is, about half the time.
      const a = r.next() * 6.2832, home = r.next() < 0.5 && me;
      this.push(home ? CT.rimX - me.x : Math.cos(a), home ? CT.rimY - me.y : Math.sin(a));
    }
    this.presses++;
    const k = r.next();
    if (this.off) k < 0.34 ? this.say((s) => s.shootDown(this.team)) : k < 0.62 ? this.say((s) => s.pass(this.team)) : this.say((s) => s.dribble(this.team));
    else k < 0.45 ? this.say((s) => s.steal(this.team)) : k < 0.9 ? this.say((s) => s.contest(this.team)) : this.say((s) => s.swap(this.team));
  }
  since = 0;
  /** He knows he has just let it go: nothing more until his own screen shows it gone. */
  gave() { this.next = this.sim.n + this.delay + this.lag * 2 + 8; }
  attack(v: any) {
    const s = this.sim, sharp = this.level !== "average", me = v.ents[v.me];
    if (!me) return;
    if (v.loose) {
      this.push(v.bx - me.x, v.by - me.y);
      if (hyp(v.bx - me.x, v.by - me.y) < 5 && v.bz < 14 && this.answers(`reb${Math.floor(s.n / 90)}`)) this.say((s) => s.shootDown(this.team));
      return;
    }
    if (v.holder !== v.me || !v.read) return void (this.since = s.n);
    if (s.ents[s.ctrl[0]]?.act !== "idle") return;
    const had = (s.n - this.since) / HZ;
    const foe = v.ents.filter((e: any) => e.side === 1).sort((a: any, b: any) => hyp(a.x - me.x, a.y - me.y) - hyp(b.x - me.x, b.y - me.y))[0];
    const gap = foe ? hyp(foe.x - me.x, foe.y - me.y) : 99, rim = hyp(CT.rimX - me.x, CT.rimY - me.y);
    const worth = v.read.p * (v.read.three ? 3 : 2);
    if (s.n < this.next) return;
    this.next = s.n + (sharp ? 10 : 17);
    const taste = SKILL[this.level as Exclude<Level, "masher">].taste - Math.max(0, had - 3.5) * 0.09;
    if (worth > taste + (sharp ? 0 : this.bell() * 0.22)) return void (this.presses++, this.gave(), this.say((s) => s.shootDown(this.team)));
    // Show him the ball: a man close enough to jump may jump.
    if (gap < 6 && had > 0.6 && had < 6 && !this.done.has(`pump${this.since}`) && this.rng.next() < (sharp ? 0.05 : 0.02)) {
      this.done.add(`pump${this.since}`);
      this.pump = true;
      this.gave();
      this.presses++;
      return void this.say((s) => s.shootDown(this.team));
    }
    // A teammate with nobody on him, closer in or behind the line.
    if (had > 0.9 && this.rng.next() < (sharp ? 0.5 : 0.22)) {
      const free = (e: any) => Math.min(...v.ents.filter((d: any) => d.side === 1).map((d: any) => hyp(d.x - e.x, d.y - e.y)));
      const lane = (e: any) => Math.min(...v.ents.filter((d: any) => d.side === 1).map((d: any) => { const [dx, dy] = [e.x - me.x, e.y - me.y], u = Math.max(0.1, Math.min(0.95, ((d.x - me.x) * dx + (d.y - me.y) * dy) / (dx * dx + dy * dy || 1))); return hyp(me.x + dx * u - d.x, me.y + dy * u - d.y); }));
      const to = v.ents.filter((e: any) => e.side === 0 && e.i !== v.me).map((e: any) => ({ e, f: free(e) + (sharp ? 0 : this.bell() * 2) })).filter((m: any) => m.f > 6 && (!sharp || lane(m.e) > 3.2)).sort((a: any, b: any) => b.f - a.f)[0];
      if (to) return void (this.presses++, this.gave(), this.say((s) => s.pass(this.team, to.e.i)));
    }
    // Go at him: past the shoulder with more room, with a move when he is close, and not the same one every time.
    const side = foe && foe.x > me.x ? -1 : 1, [tx, ty] = [CT.rimX - me.x, CT.rimY - me.y], l = rim || 1;
    const bend = gap < 7 && rim > 6 ? 0.75 * side : 0;
    this.push(tx / l + bend, ty / l);
    if (gap < 5.5 && had > 0.35 && this.rng.next() < (sharp ? 0.4 : 0.3)) {
      const kinds = ["cross", "hesi", "between", "behind", "burst"] as const, k = Math.floor(this.rng.next() * 5);
      this.presses++;
      this.say((s) => s.dribble(this.team, sharp ? kinds[k] : undefined, side));
      // Now and then the first one is a lie: it turns into another, the other way.
      if (sharp && this.rng.next() < 0.25) this.mail.push({ at: s.n + 12 + this.lag, go: () => this.off && (this.lag && s.seen(this.team, this.lag * 2), s.dribble(this.team, kinds[(k + 2) % 5], -side)) });
    }
  }
  defend(v: any) {
    const s = this.sim, sharp = this.level !== "average", me = v.ents[v.me], h = v.ents[v.holder];
    if (!me) return;
    if (v.loose) this.push(v.bx - me.x, v.by - me.y);
    else if (h) {
      // Be the man on the ball, between him and the basket.
      const d = hyp(h.x - me.x, h.y - me.y), on = h.man === v.me;
      if (!on && s.n > this.next && !v.cue?.what) {
        this.next = s.n + 50;
        if (sharp || this.rng.next() < 0.6) (this.presses++, this.say((s) => s.swap(this.team)));
      }
      if (v.cue?.go) {
        const a = this.answers(`go${v.cue.id}`);
        if (a) return this.push(...((a === "right" ? [v.cue.go[2], v.cue.go[3]] : [-v.cue.go[2], -v.cue.go[3]]) as [number, number]));
      } else if (s.n % (sharp ? 5 : 11) === 0) {
        const [rx, ry] = [CT.rimX - h.x, CT.rimY - h.y], l = hyp(rx, ry) || 1, off = Math.min(3.4, l * 0.5), t = (this.delay + this.lag * 2) / HZ;
        const [x, y] = [h.x + h.vx * t + (rx / l) * off - me.x - me.vx * t, h.y + h.vy * t + (ry / l) * off - me.y - me.vy * t], m = hyp(x, y);
        void d;
        this.push(m < 0.6 ? 0 : x / Math.max(m, 2), m < 0.6 ? 0 : y / Math.max(m, 2));
      }
    }
    const c = v.cue;
    if (!c || !c.act) return;
    const light = c.act === "steal" ? c.steal : c.big;
    // Green: somebody jumpy goes now. Gold: go.
    if (light === 1 && !this.done.has(`g${c.id}`)) {
      this.done.add(`g${c.id}`);
      if (this.rng.next() < (sharp ? 0.05 : 0.18)) (this.done.add(c.id), this.presses++, c.act === "steal" ? this.say((s) => s.steal(this.team)) : this.say((s) => s.contest(this.team)));
    }
    if (light !== 2) return;
    const a = this.answers(c.id);
    if (a) (this.presses++, (c.act === "steal") === (a === "right") ? this.say((s) => s.steal(this.team)) : this.say((s) => s.contest(this.team)));
  }
}

const pack = JSON.parse(readFileSync("public/rebuild-data/nba.v1.json", "utf8")) as { players: any[] };
const roster = (t: number, tag: string) => pack.players.filter((p) => p.t === t).sort((a, b) => (b.s?.min ?? 0) - (a.s?.min ?? 0)).slice(0, 10).map((p) => ({ ...toPlayer(p), id: `${tag}${p.id}` }));
/** EDGE=5: the first player has a team five places worse than the other's, out of 30. */
const EDGE = Number(process.env["EDGE"] ?? 0);
const RANK = Array.from({ length: 30 }, (_, t) => ({ t, v: roster(t, "").slice(0, 8).reduce((q, p) => q + (pack.players.find((x) => x.id === p.id)?.ovr ?? 0), 0) })).sort((x, y) => y.v - x.v).map((x) => x.t);
export function game(levels: [Level, Level], teams: [number, number], seed: number, lag: [number, number] = [0, 0]) {
  const s = new HoopSim({ seed, off: [], teams: [roster(teams[0], "h"), roster(teams[1], "a")], mode: "game", quarter: Number(process.env["QUARTER"] ?? 3), human: [true, true], arcade: {} });
  if (!s.arcade) throw new Error("this copy has no arcade basketball");
  const rng = makeRng(seed * 7919 + 13), P = ([0, 1] as const).map((t) => new Person(levels[t], t, s, rng));
  P.forEach((p, t) => (p.lag = Math.round(lag[t]! * 30)));
  let [lead, swaps, trips, was] = [0, 0, 0, -1];
  const what: Record<string, number> = {};
  let n = 0;
  for (; s.phase !== "final" && n < HZ * 60 * 40; n++) {
    (n % 2 ? P : [P[1]!, P[0]!]).forEach((p) => p.step());
    s.step();
    for (const e of s.events.splice(0)) what[e.k] = (what[e.k] ?? 0) + 1;
    if (s.offTeam !== was) (trips++, (was = s.offTeam));
    const l = Math.sign(s.score[0] - s.score[1]);
    if (l && l !== lead) (lead && swaps++, (lead = l));
  }
  if (s.phase !== "final") throw new Error(`a game that never ended (seed ${seed})`);
  return { score: [s.score[0], s.score[1]] as [number, number], swaps, trips, what, secs: n / HZ, asks: P.map((p) => p.asks) };
}
export function pairing(a: Level, b: Level, n: number, seed0: number, far = 0) {
  let [w, l, t, swaps, close, secs, trips] = [0, 0, 0, 0, 0, 0, 0];
  const pts = [0, 0], asks = [0, 0], what: Record<string, number> = {};
  for (let i = 0; i < n; i++) {
    const seat = (i >> 1) & 1, T = (i >> 2) % 30, X = RANK[(T % (30 - EDGE)) + EDGE]!, Y = RANK[T % (30 - EDGE)]!, g = game(seat ? [b, a] : [a, b], EDGE ? (seat ? [Y, X] : [X, Y]) : [T, T], seed0 + i, ((far > 0) === (seat === 0) ? [Math.abs(far), 0] : [0, Math.abs(far)]) as [number, number]);
    const [me, he] = seat ? [g.score[1], g.score[0]] : g.score;
    me > he ? w++ : me < he ? l++ : t++;
    pts[0]! += me; pts[1]! += he; swaps += g.swaps; close += Math.abs(me - he) <= 5 ? 1 : 0; secs += g.secs; trips += g.trips;
    asks[0]! += g.asks[seat]!; asks[1]! += g.asks[1 - seat]!;
    for (const k in g.what) what[k] = (what[k] ?? 0) + g.what[k]!;
  }
  const p = (w + t / 2) / n, e = 1.96 * Math.sqrt((p * (1 - p)) / n);
  return `${ONTIME ? `[on time: ${ONTIME}] ` : ""}${EDGE ? `[${EDGE} places worse] ` : ""}${a}${far ? ` (${far * 1000} ms)` : ""} v ${b}: ${(p * 100).toFixed(1)}% (±${(e * 100).toFixed(1)})  won ${w} lost ${l} tied ${t} | points ${(pts[0]! / n).toFixed(1)}-${(pts[1]! / n).toFixed(1)} | ${(secs / n / 60).toFixed(1)} min, ${(trips / n).toFixed(0)} trips | lead changes ${(swaps / n).toFixed(1)}, within 5: ${((close / n) * 100).toFixed(0)}% | seconds between cues on defense ${(secs / asks[0]!).toFixed(1)} / ${(secs / asks[1]!).toFixed(1)}\n   per game: ${Object.entries(what).sort((x, y) => y[1] - x[1]).slice(0, 14).map(([k, v]) => `${k} ${(v / n).toFixed(1)}`).join(", ")}`;
}
if (import.meta.main) {
  const [a = "good", b = "masher", n = "200", s = "880000", far = "0"] = process.argv.slice(2);
  const t = Date.now();
  console.log(pairing(a as Level, b as Level, Number(n), Number(s), Number(far)), `| ${((Date.now() - t) / 1000).toFixed(0)} s`);
}
