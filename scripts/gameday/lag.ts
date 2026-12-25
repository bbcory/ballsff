/**
 * Is a timed button fair on the far phone? The real engines and the real messages of both sports, over a pretend line:
 *   bun scripts/gameday/lag.ts nba|nfl [games or downs] [seconds at most] [arcade]
 * (`arcade` = football's new rules, on a branch that has them.)
 * The same bot plays on both phones and sees only its own phone's picture: about 270 ms to react, a thumb that is off by a few
 * hundredths. "near" runs the game (seat 0), "far" is the other phone. Delay is one way, added to every message, a fifth of it
 * uneven, never out of order (as the real line). Lost = messages that never come (the real line only loses them when it drops).
 */
import { readFileSync } from "node:fs";
import { makeRng } from "../../src/lib/games/rng";
/* eslint-disable @typescript-eslint/no-explicit-any */
const [sport = "nba", count = "24", most = "200", rules = "today"] = process.argv.slice(2);
const N = Number(count);
const end = Date.now() + Number(most) * 1000;
const LINES: [ms: number, lost: number][] = [[0, 0], [50, 0], [75, 0], [120, 0], [150, 0], [250, 0], [120, 0.03]];
const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)}%` : "-");

/** One direction of the line, counted in game steps. */
class Line<T> {
  private q: { at: number; m: string }[] = [];
  private last = 0;
  constructor(private ms: number, private lost: number, private r: ReturnType<typeof makeRng>) {}
  send(now: number, m: T) {
    if (this.r.next() < this.lost) return;
    this.last = Math.max(this.last, now + (this.ms * (0.8 + this.r.next() * 0.4)) / (1000 / 60));
    this.q.push({ at: this.last, m: JSON.stringify(m) });
  }
  take(now: number): T[] {
    const out: T[] = [];
    while (this.q[0] && this.q[0].at <= now) out.push(JSON.parse(this.q.shift()!.m) as T);
    return out;
  }
}
const gauss = (r: ReturnType<typeof makeRng>) => Math.sqrt(-2 * Math.log(1 - r.next())) * Math.cos(2 * Math.PI * r.next());

async function nba() {
  const { HoopSim } = await import("../../src/lib/rebuild/nba/play/sim");
  const { GuestLink, HostLink } = await import("../../src/lib/rebuild/nba/play/net");
  const { CT } = await import("../../src/lib/rebuild/nba/play/court");
  const POS = ["PG", "SG", "SF", "PF", "C"];
  const five = (tag: string): any[] => [0, 1].flatMap((b) => POS.map((p, k) => ({ id: `${tag}${b}${p}`, n: `${p} ${tag}${b}`, j: String(k + 1 + b * 5), p, ht: 75 + k * 2, wt: 200 + k * 12, a: new Proxy({}, { get: () => 78 - b * 6 }), td: { us: 50, t3: 50, rim: 50, fd: 50 } })));
  /** The person: looks at `v`, presses `pad`. */
  class Person {
    n = 0; downAt = 0; aim = 0; let = false; sawShot = 0; jumped = false; sawMove = 0; reached = false; wait = 16; stickAt = 0;
    constructor(private team: 0 | 1, private r: ReturnType<typeof makeRng>) {}
    look(v: any, pad: any) {
      this.n++;
      const role = v.offTeam === this.team ? 0 : 1;
      const me = v.ents[v.ctrl[role]];
      if (!me || v.phase === "dead" || v.phase === "final") return;
      const to = (x: number, y: number, k = 1) => { if (this.n - this.stickAt < 8) return; this.stickAt = this.n; const d = Math.hypot(x - me.x, y - me.y); pad.stick(d < 0.7 ? 0 : ((x - me.x) / d) * k, d < 0.7 ? 0 : ((y - me.y) / d) * k); };
      if (role === 0) {
        this.sawShot = this.sawMove = 0;
        const s = me.shot;
        if (s && s.rel < 0 && !s.auto) {
          if (!this.aim) (this.aim = s.ideal + gauss(this.r) * 2), (this.let = false);
          if (!this.let && s.t >= this.aim) (this.let = true), pad.shootUp();
          return;
        }
        if (!s) this.aim = 0;
        if (v.ball.state !== "held" || v.ball.holder !== me.i || this.n - this.downAt < 50) return;
        if (v.phase === "ft" || v.clock < 260 || (v.phase === "live" && v.peek(me).base > 0.44 && this.r.next() < 0.05)) return void ((this.downAt = this.n), pad.shootDown());
        if (this.n % 75 === 0) pad.dribble();
        to(CT.rimX + (this.n % 400 < 200 ? 9 : -9), CT.rimY + 13);
        return;
      }
      const h = v.ents[v.ball.holder];
      const man = v.ball.state === "held" && h && h.side === 0 ? h : v.ents[me.man];
      if (man) { const d = Math.hypot(man.x - CT.rimX, man.y - CT.rimY) || 1; to(man.x - ((man.x - CT.rimX) / d) * 3, man.y - ((man.y - CT.rimY) / d) * 3); }
      if (h?.shot && h.shot.rel < 0) {
        if (!this.sawShot) (this.sawShot = this.n), (this.jumped = false), (this.wait = 16 + Math.round(gauss(this.r) * 2));
        if (!this.jumped && this.n - this.sawShot >= this.wait) (this.jumped = true), pad.contest();
      } else this.sawShot = 0;
      if (h && h.mv > 0 && !h.shot) {
        if (!this.sawMove) (this.sawMove = this.n), (this.reached = false), (this.wait = 16 + Math.round(gauss(this.r) * 2));
        if (!this.reached && this.n - this.sawMove >= this.wait) (this.reached = true), pad.steal();
      } else this.sawMove = 0;
    }
  }
  const rows: any[] = [];
  for (const [ms, lost] of LINES) {
    const T = [0, 1].map(() => ({ rel: 0, perfect: 0, good: 0, late: 0, cont: 0, up: 0, reach: 0, timed: 0, got: 0, pts: 0, wins: 0, stuck: 0 }));
    let games = 0;
    for (let g = 0; g < N && Date.now() < end; g++) {
      const opt = (): any => ({ seed: 1000 + g, off: [], teams: [five("h"), five("a")], mode: "game", quarter: 2, human: [true, true] });
      const host = new HoopSim(opt()) as any;
      const link = new HostLink(host, 1, 7);
      const far = new GuestLink(new HoopSim(opt()) as any, 1);
      const r = makeRng(77 + g);
      const down = new Line<any>(ms, lost, r), up = new Line<any>(ms, lost, r);
      const who = [new Person(0, makeRng(5 + g)), new Person(1, makeRng(5 + g))];
      const pad0 = { stick: (x: number, y: number) => host.stick(0, x, y), shootDown: () => host.shootDown(0), shootUp: () => host.shootUp(0), dribble: () => host.dribble(0), contest: () => host.contest(0), steal: () => host.steal(0) };
      let seen = 0, sent = 0, n = 0;
      for (; n < 60 * 60 * 14 && host.phase !== "final"; n++) {
        for (const m of up.take(n)) for (const i of m) link.take(i);
        who[0]!.look(host, pad0);
        host.step();
        for (; seen < host.events.length; seen++) {
          const e = host.events[seen];
          const side = e.e !== undefined ? host.ents[e.e]?.team : -1;
          if (e.k === "release" && !e.lob) {
            if (e.auto) { T[side]!.stuck += host.humanTeam[side] && host.ents[e.e].i === host.ctrl[0] ? 1 : 0; continue; }
            const t = T[side]!;
            t.rel++;
            if (e.grade === "perfect") t.perfect++;
            else if (e.grade === "good") t.good++;
            else if (e.grade === "late") t.late++;
            const d = host.ents[host.ctrl[1]];
            if (d && e.kind !== "ft") { const o = T[1 - side]!; o.cont++; const u = d.jump > 0 ? 1 - d.jump / 28 : -1; if (u > 0.22 && u < 0.78) o.up++; }
          } else if (e.k === "reach") { const t = T[side]!; t.reach++; if (e.timed) t.timed++; if (e.ok) t.got++; }
        }
        if (link.due()) down.send(n, link.snap());
        for (const m of down.take(n)) far.apply(m);
        far.ease(1 / 60);
        who[1]!.look(far.sim, far);
        if (n - sent >= 8 && far.out.length) (sent = n), up.send(n, far.flush());
      }
      if (host.phase !== "final") continue;
      games++;
      for (const t of [0, 1]) (T[t]!.pts += host.score[t]), (T[t]!.wins += host.score[t] > host.score[1 - t] ? 1 : 0);
    }
    for (const t of [0, 1]) {
      const x = T[t]!;
      rows.push({ delay: ms, lost: pct(lost, 1), phone: t ? "far" : "near", games, shots: x.rel, perfect: pct(x.perfect, x.rel), "good or better": pct(x.perfect + x.good, x.rel), late: pct(x.late, x.rel), "jump bothers the shot": pct(x.up, x.cont), reaches: x.reach, "reach on time": pct(x.timed, x.reach), steals: pct(x.got, x.reach), points: +(x.pts / Math.max(1, games)).toFixed(1), wins: x.wins });
    }
  }
  console.table(rows);
}

async function nfl() {
  const { autoDepth, lineupFrom } = await import("../../src/lib/rebuild/depth");
  const { newSave, rosterOf } = await import("../../src/lib/rebuild/season");
  const { DEF_LOOKS, PASS_PLAYS } = await import("../../src/lib/rebuild/play/design");
  const { acceptInput, applySnapshot, EventTap, makeMirror, snapshotOf } = await import("../../src/lib/rebuild/play/net");
  const { botStep, PlaySim } = await import("../../src/lib/rebuild/play/sim");
  // (The hold the match gives a line, as online-match.tsx asks for it: the delay there and back.)
  const grace = rules === "arcade" ? ((await import("../../src/lib/rebuild/play/arcade" as string)) as any).graceFor : null;
  const save = newSave(JSON.parse(readFileSync("public/rebuild-data/nfl.v7.json", "utf8")), 6, 0, 3);
  const L = (t: number) => lineupFrom(autoDepth(rosterOf(save, t)), rosterOf(save, t));
  const [off, def] = [L(6), L(6)];
  const rows: any[] = [];
  for (const [ms, lost] of LINES) for (const phone of ["near", "far"] as const) {
    if (phone === "near" && (ms || lost)) continue; // (The near phone has no line in it: once is enough.)
    const c = { downs: 0, throws: 0, pressed: 0, perfect: 0, good: 0, none: 0, caught: 0, yards: 0, picks: 0, sacks: 0 };
    for (let d = 0; d < N && Date.now() < end; d++) {
      const pick = makeRng(9 + d);
      const opt = (): any => ({ off, def, play: PASS_PLAYS[Math.floor(pick.next() * PASS_PLAYS.length)], look: DEF_LOOKS[d % DEF_LOOKS.length], los: 30, rng: makeRng(500 + d), ...(grace ? { arcade: { o: 0, d: 0, grace: grace((ms * 2) / 1000), far: phone === "far" ? "o" : "d" } } : {}) });
      const o = opt();
      const host = new PlaySim({ ...o, rng: makeRng(500 + d) }) as any;
      const r = makeRng(31 + d);
      const down = new Line<any>(ms, lost, r), up = new Line<any>(ms, lost, r);
      let n = 0;
      const mine = phone === "far" ? (makeMirror({ ...o, rng: makeRng(500 + d) }, (i) => up.send(n, i)) as any) : host;
      const tap = new EventTap();
      // He means to press in the middle of the perfect window.
      const aim = 0.11 + gauss(makeRng(3 + d)) * 0.05;
      let threw = -99, grabbed = false, snag = "";
      mine.snap();
      for (; n < 60 * 16 && !host.result; n++) {
        for (const i of up.take(n)) acceptInput(host, "o", i);
        if (mine.phase !== "air" && n - threw > 60) { const was = mine.phase; const t = mine.throwTo; void t; botStep(mine); if (phone === "near" && was !== "air" && host.phase === "air") threw = n; }
        const air = mine.ball.air;
        if (air && !grabbed && air.dur - air.t <= aim) (grabbed = true), mine.grab();
        host.step();
        const ev: string[] = host.events.splice(0);
        for (const e of ev) if (e.startsWith("snag:")) snag = e.slice(5); else if (e.startsWith("throw:")) c.throws++;
        if (phone === "far") {
          tap.push(ev);
          if (n % 8 === 0 || host.result) down.send(n, snapshotOf(host, "o", tap.take()));
          for (const s of down.take(n)) applySnapshot(mine, s);
          mine.events.splice(0);
          mine.step(1 / 60);
        }
      }
      if (!host.result) continue;
      c.downs++;
      c.yards += host.result.yards;
      if (host.result.kind === "pass") c.caught++;
      if (host.result.kind === "int") c.picks++;
      if (host.result.kind === "sack") c.sacks++;
      if (grabbed) { c.pressed++; if (snag === "perfect") c.perfect++; else if (snag === "good") c.good++; else c.none++; }
    }
    rows.push({ delay: ms, lost: pct(lost, 1), phone, downs: c.downs, throws: c.throws, "catch pressed": c.pressed, perfect: pct(c.perfect, c.pressed), good: pct(c.good, c.pressed), "press did nothing": pct(c.none, c.pressed), caught: pct(c.caught, c.throws), "yards a down": +(c.yards / Math.max(1, c.downs)).toFixed(1), picks: pct(c.picks, c.throws), sacks: pct(c.sacks, c.downs) });
  }
  console.table(rows);
}
await (sport === "nfl" ? nfl() : nba());
