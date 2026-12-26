// An independent judge of arcade basketball: does the better player win? Person against person, same team on both sides, whole
// games with the arcade option on. The people here were written from docs/arcade-gameplay-basketball.md only; none of the
// gameplay chat's own scripted people were looked at or used.
//   GAME=<copy of the app> bun scripts/referee/basketball.ts good masher 200 [first seed]      (run it through heavy.sh)
// A person sees the floor as it was one reaction ago, and only what his side's screen shows.
import { readFileSync } from "node:fs";
import { makeRng } from "../../src/lib/games/rng";
const G = `${process.env["GAME"] ?? "../hoops-play"}/src/lib/rebuild/nba/play`.replace(/\\/g, "/");
const from = (f: string) => import(/^[A-Z]:|^\//i.test(G) ? `${G}/${f}` : `${process.cwd()}/${G}/${f}`);
const [{ HoopSim, toPlayer, HZ }, { cueFor }, { CT }, { HostLink, GuestLink }] = await Promise.all(["sim", "arcade", "court", "net"].map(from));

/**
 * `plain`: good, and he never makes a dribble move; `picker`: good, and he makes one only when his man has just reached or is sliding the wrong way; `dribbler`: good, and he makes one whenever a man is on him. The others are good in every way, but with one idea: `lobber` throws it up whenever the game lets him, `driver` puts his head down and goes to the rim,
 * `crosser` does the same dribble move again and again before he goes, `chucker` lets it fly at once, `passer` never keeps it. `swatter` and
 * `grabber` play offense like the good one and on defense only ever press BLOCK or STEAL, at everything, as fast as is worth it.
 */
type Trick = "plain" | "dribbler" | "picker" | "lobber" | "driver" | "crosser" | "chucker" | "passer" | "swatter" | "grabber";
/** `average` is slower, misses half the cues and also has poorer habits. `slower` has the good player's habits. */
/** `cpu`: nobody, the game's own computer plays that team. */
export type Level = "good" | "cpu" | Trick | "blind" | "honest" | "silent" | "agreed" | "theirgood" | "theiraverage" | "late" | "slower" | "average" | "masher";
const SKILL = {
  /**
   * react: seconds (middle, spread, least, most). miss: share of cues let go by. wrong: share misread. green: how often he goes
   * too soon. release: how far off, in steps. taste: points a shot must be worth. pump, pass, move: how readily he does each.
   */
  good: { react: [0.26, 0.025, 0.22, 0.3], miss: 0.08, wrong: 0.07, green: 0.05, release: 2.2, taste: 1.12, pump: 0.05, pass: 0.5, move: 0.4 },
  /** Good with the ball; on defense he reads nothing and jumps a fixed 14 steps after anybody near him goes up. */
  blind: { react: [0.26, 0.025, 0.22, 0.3], miss: 0.08, wrong: 0.07, green: 0.05, release: 2.2, taste: 1.12, pump: 0.05, pass: 0.5, move: 0.4 },
  /** Good, but he never answers a question (read setting): he only steers and blocks. */
  silent: { react: [0.26, 0.025, 0.22, 0.3], miss: 0.08, wrong: 0.07, green: 0.05, release: 2.2, taste: 1.12, pump: 0.05, pass: 0.5, move: 0.4 },
  /** Good, but his first move is always his real one. */
  honest: { react: [0.26, 0.025, 0.22, 0.3], miss: 0.08, wrong: 0.07, green: 0.05, release: 2.2, taste: 1.12, pump: 0.05, pass: 0.5, move: 0.4 },
  /** A good player in every way, 83 ms slower to react: what a slow line does to him if nothing makes up for it. */
  late: { react: [0.343, 0.025, 0.303, 0.383], miss: 0.08, wrong: 0.07, green: 0.05, release: 2.2, taste: 1.12, pump: 0.05, pass: 0.5, move: 0.4 },
  /** The average player the basketball chat and the referee agreed on (Dec 25, 2026). Neither changes him, or `good`, alone. */
  agreed: { react: [0.34, 0.06, 0.24, 0.5], miss: 0.5, wrong: 0.15, green: 0.1, release: 4, taste: 1.12, pump: 0.05, pass: 0.5, move: 0.4 },
  slower: { react: [0.37, 0.05, 0.28, 0.5], miss: 0.5, wrong: 0.15, green: 0.05, release: 3.6, taste: 1.12, pump: 0.05, pass: 0.5, move: 0.4 },
  average: { react: [0.37, 0.05, 0.28, 0.5], miss: 0.5, wrong: 0.15, green: 0.18, release: 5, taste: 0.92, pump: 0.02, pass: 0.22, move: 0.3 },
  /** The basketball chat's two people, as it described them (Dec 25, 2026): their numbers in this judge's players. */
  theirgood: { react: [0.26, 0.033, 0.2, 0.36], miss: 0.15, wrong: 0.05, green: 0.03, release: 2.4, taste: 1.08, pump: 0.05, pass: 0.5, move: 0.4 },
  theiraverage: { react: [0.34, 0.067, 0.24, 0.52], miss: 0.5, wrong: 0.2, green: 0.16, release: 4.5, taste: 0.98, pump: 0, pass: 0.35, move: 0.28 },
  plain: { react: [0.26, 0.025, 0.22, 0.3], miss: 0.08, wrong: 0.07, green: 0.05, release: 2.2, taste: 1.12, pump: 0.05, pass: 0.5, move: 0 },
  dribbler: { react: [0.26, 0.025, 0.22, 0.3], miss: 0.08, wrong: 0.07, green: 0.05, release: 2.2, taste: 1.12, pump: 0.05, pass: 0.5, move: 0.3 },
  /** Good, and he saves his move: only at a man who has just reached at nothing, or is sliding hard to one side, and then the other way. */
  picker: { react: [0.26, 0.025, 0.22, 0.3], miss: 0.08, wrong: 0.07, green: 0.05, release: 2.2, taste: 1.12, pump: 0.05, pass: 0.5, move: 0.6 },
  lobber: { react: [0.26, 0.025, 0.22, 0.3], miss: 0.08, wrong: 0.07, green: 0.05, release: 2.2, taste: 1.12, pump: 0.05, pass: 0.5, move: 0.4 },
  driver: { react: [0.26, 0.025, 0.22, 0.3], miss: 0.08, wrong: 0.07, green: 0.05, release: 2.2, taste: 1.12, pump: 0, pass: 0, move: 0 },
  crosser: { react: [0.26, 0.025, 0.22, 0.3], miss: 0.08, wrong: 0.07, green: 0.05, release: 2.2, taste: 1.12, pump: 0, pass: 0.5, move: 1 },
  chucker: { react: [0.26, 0.025, 0.22, 0.3], miss: 0.08, wrong: 0.07, green: 0.05, release: 2.2, taste: 0, pump: 0, pass: 0, move: 0 },
  passer: { react: [0.26, 0.025, 0.22, 0.3], miss: 0.08, wrong: 0.07, green: 0.05, release: 2.2, taste: 1.12, pump: 0, pass: 1, move: 0 },
  swatter: { react: [0.26, 0.025, 0.22, 0.3], miss: 0.08, wrong: 0.07, green: 0.05, release: 2.2, taste: 1.12, pump: 0.05, pass: 0.5, move: 0.4 },
  grabber: { react: [0.26, 0.025, 0.22, 0.3], miss: 0.08, wrong: 0.07, green: 0.05, release: 2.2, taste: 1.12, pump: 0.05, pass: 0.5, move: 0.4 },
} as const;
/** MOVE=0.1 : how readily every good-handed player makes a dribble move (for finding out how somebody good would play it). */
// (With breakers and posters on, a move costs more than it wins against somebody good: he makes one now and then, not all the time.)
const MOVE = process.env["MOVE"] ?? ((process.env["RULES"] ?? "").includes("plays") ? "0.04" : "");
if (MOVE) for (const k of ["good", "agreed", "slower", "late", "silent", "lobber", "swatter", "grabber"] as const) (SKILL[k] as any).move = Number(MOVE);
/** AFTER=36 : how long he leaves his thumbs alone after a move, in steps (looking for what it opened). */
const AFTER = Number(process.env["AFTER"] ?? 36);
/** LEAN=5.5 : how fast (feet a second) a defender must be sliding before `picker` calls it his moment. */
const LEAN = Number(process.env["LEAN"] ?? 5.5);
const hyp = Math.hypot;

/** FEET=auto: on defense both let the computer play their man's feet, and take the stick only to answer an arrow. */
const FEET = process.env["FEET"] ?? "own";
/** LEND=release,miss : the agreed average player has the good one's numbers for these, to see where the gap comes from. */
const LEND = process.env["LEND"] ?? "";
for (const k of LEND.split(",").filter(Boolean)) (SKILL.agreed as any)[k] = (SKILL.good as any)[k];
const GOLD = !!process.env["GOLD"];
const TALLY: Record<string, number[]> = {};
interface Press { act: string; what: string; lit: boolean; at: number }
/** What the game made of a press: gold or not. */
function count(who: string, s: any, d: any, from: number, p: Press) {
  if (!GOLD) return;
  const gold = p.act === "steal" ? s.events.slice(from).some((e: any) => e.k === "reach" && e.timed) : d?.big === 2;
  const z = (TALLY[`${who} ${p.act}/${p.what} ${p.lit ? "GOLD" : "gone"} on his screen`] ??= [0, 0]);
  z[0]!++;
  if (gold) z[1]!++;
}
/** READ=1 : every light asks one question: follow him (feet), go for the ball (hands) or leave it alone (stay). */
const READ = !!process.env["READ"];
/** RULES=flow,plays,stunts : other arcade settings to switch on (SimOptions.arcade). */
const RULES = (process.env["RULES"] ?? "").split(",").filter(Boolean);
const STUNTS = RULES.includes("stunts") ? await from("stunts") : null;
/** What he takes off a look for each man home at the rim, for a man on him, and from how far away a man counts (tuned so good attackers score best: tune.sh). */
const EYE = (process.env["EYE"] ?? "0.05,0.16,8").split(",").map(Number);
const NEWER = RULES.includes("plays");
/** SOFT=0…3 : how little a contest, a block or a tip costs the shooter (SimOptions.arcade.soft). */
const SOFT = Number(process.env["SOFT"] ?? 0);
/** ONLY=none|steal|block|arrow|feet : the `late` player is late in that one thing on defense and quick in all the rest. */
const ONLY = process.env["ONLY"] ?? "";
/** READY=1: a person warned by green reacts to gold faster than to something out of nowhere. */
const READY = !!process.env["READY"];
/** ASKED=1 (with READ=1): what the game made of every question, beside what the man on defense meant by it. */
const ASKED = !!process.env["ASKED"];
class Person {
  log: any[] = [];
  delay = 15;
  done = new Set<string>();
  /** When he means to let go of a shot (step of the game), and the shot he means. */
  let: number | null = null;
  next = 0;
  way: [number, number] = [0, 0];
  asks = 0;
  pressed: Press[] = [];
  presses = 0;
  constructor(public level: Level, public team: 0 | 1, public sim: any, public rng: any) {
    const s = level === "masher" || level === "cpu" ? SKILL.average : SKILL[level];
    this.delay = Math.round(Math.max(s.react[2], Math.min(s.react[3], s.react[0] + this.bell() * s.react[1])) * HZ);
  }
  bell() { return Math.sqrt(-2 * Math.log(1 - this.rng.next())) * Math.cos(6.2832 * this.rng.next()); }
  get off() { return this.sim.offTeam === this.team; }
  /** His own clock: pictures he has been shown (a far phone's copy of the game jumps from snap to snap). */
  c = 0;
  mail: { at: number; go: () => void }[] = [];
  /** Where his thumbs go: straight into the game, or, on the far phone, out through the app's own link. */
  thumbs: any = null;
  say(go: (s: any) => void) { go(this.thumbs ?? this.sim); }
  look() {
    this.c++;
    const s = this.sim, off = this.off, side = off ? 0 : 1, me = s.ents[s.ctrl[side]];
    const c = !off && me ? cueFor(s, me) : null;
    const has = off && me && s.ball.state === "held" && s.ball.holder === me.i && me.act === "idle";
    this.log.push({
      n: this.c, off, phase: s.phase, me: s.ctrl[side], holder: s.ball.state === "held" ? s.ball.holder : -1, bx: s.ball.x, by: s.ball.y, bz: s.ball.z, loose: !!s.loose(), clock: s.clock / HZ,
      ents: s.ents.map((e: any) => ({ i: e.i, side: e.side, x: e.x, y: e.y, vx: e.vx, vy: e.vy, stun: e.stun, man: e.man, rcd: e.rcd })),
      cue: c ? { ...c } : null,
      // A lob of his own on its way: SHOOT is green, then gold.
      lob: STUNTS && off && s.ball.state === "pass" && s.ball.lob ? STUNTS.lobLight(s, s.ents[s.ball.to]) : 0,
      // The screen says what the shot he has is worth.
      read: has ? { p: s.peek(me).base, three: s.peek(me).three } : null,
    });
    if (this.log.length > 90) this.log.shift();
  }
  answers(key: string): "right" | "wrong" | null {
    if (this.done.has(key)) return null;
    this.done.add(key);
    this.asks++;
    const s = SKILL[this.level as Exclude<Level, "masher" | "cpu">];
    if (this.rng.next() < s.miss) return null;
    return this.rng.next() < s.wrong ? "wrong" : "right";
  }
  push(x: number, y: number) { this.way = [x, y]; this.say((s) => s.stick(this.team, x, y)); }
  /** A shot of his is up: when the bar is where he wants it, let go. A pump fake lets go before his feet leave the floor. */
  pump = false;
  release() {
    const s = this.sim, me = s.ents[s.ctrl[0]], sh = me?.shot;
    if (!this.off || !sh || sh.auto || sh.rel >= 0) return void (this.let = null);
    if (this.let === null) {
      this.let = this.level === "masher" ? 3 + this.rng.next() * 40 : this.pump && sh.kind !== "ft" ? Math.max(3, sh.lift - 6) : sh.ideal + this.bell() * SKILL[this.level as Exclude<Level, "masher" | "cpu">].release;
      this.pump = false;
    }
    // (He goes by the bar on his own screen.)
    if (sh.t < this.let) return;
    this.let = 1e9;
    this.presses++;
    this.say((s) => s.shootUp(this.team));
  }
  step() {
    if (this.level === "cpu") return;
    this.look();
    const s = this.sim;
    for (const m of this.mail.filter((m) => m.at <= this.c)) m.go();
    this.mail = this.mail.filter((m) => m.at > this.c);
    if (s.phase === "final" || s.phase === "dead") return;
    this.release();
    if (this.level === "masher") return this.mash();
    const v = this.log[this.log.length - 1 - this.delay];
    if (!v || v.off !== this.off) return;
    if (s.phase === "ft") {
      if (this.off && this.c > this.next && !s.ents[s.ctrl[0]]?.shot) ((this.next = this.c + 40), this.presses++, this.say((s) => s.shootDown(this.team)));
      return;
    }
    if (this.off && v.lob === 2 && !this.done.has(`lob${this.since}`)) {
      this.done.add(`lob${this.since}`);
      if (this.rng.next() >= SKILL[this.level as Exclude<Level, "masher" | "cpu">].miss * 0.5) (this.presses++, this.say((s) => s.shootDown(this.team)));
    }
    const only = this.level === "late" ? ONLY : "";
    if (!only) return void (this.off ? this.attack(v) : this.defend(v));
    // As quick as the good one, except in one thing on defense, where he goes by a picture 5 steps older.
    const at = (d: number) => this.log[this.log.length - 1 - d] ?? v;
    const [quick, slow] = [at(16), at(21)], [c, old] = [quick.cue, slow.cue];
    if (this.off) return this.attack(quick);
    const none = c && { ...c, act: "", steal: 0, big: 0 };
    // (none: the control. Late in nothing, so he should be even.)
    if (only === "none") return this.defend(quick);
    if (only === "feet") return this.defend({ ...slow, cue: c });
    if (only === "arrow") return this.defend({ ...quick, cue: c && { ...c, go: old?.id === c.id ? old.go : null } });
    const kind = only === "steal" ? "steal" : "contest", mine = c?.act === kind || old?.act === kind;
    this.defend(mine ? { ...quick, cue: old?.act === kind ? { ...old, go: c?.go ?? null } : none } : quick);
  }
  mash() {
    const s = this.sim, r = this.rng;
    if (this.c < this.next) return;
    this.next = this.c + 6 + Math.floor(r.next() * 9);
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
  /** Somebody of his on the way to the rim with his own man behind him and nobody home, by his own eyes. */
  over(v: any, me: any) {
    const far = (e: any) => hyp(e.x - CT.rimX, e.y - CT.rimY);
    if (far(me) < 8) return undefined;
    return v.ents.find((e: any) => {
      if (e.side !== 0 || e.i === v.me) return false;
      const r = far(e), foes = v.ents.filter((d: any) => d.side === 1).sort((a: any, b: any) => hyp(a.x - e.x, a.y - e.y) - hyp(b.x - e.x, b.y - e.y));
      const run = (e.vx * (CT.rimX - e.x) + e.vy * (CT.rimY - e.y)) / (r || 1);
      return r > 5 && r < 18 && run > 8 && far(foes[0]) > r + 0.5 && !foes.slice(1).some((d: any) => far(d) < 6);
    });
  }
  moved = -999;
  /** He knows he has just let it go: nothing more until his own screen shows it gone. */
  gave() { this.next = this.c + this.delay + 8; }
  attack(v: any) {
    const s = this.sim, sharp = this.level !== "average", me = v.ents[v.me];
    if (!me) return;
    if (v.loose) {
      this.push(v.bx - me.x, v.by - me.y);
      if (hyp(v.bx - me.x, v.by - me.y) < 5 && v.bz < 14 && (!NEWER || s.loose()) && this.answers(`reb${Math.floor(this.c / 90)}`)) this.say((s) => s.shootDown(this.team));
      return;
    }
    if (v.holder !== v.me || !v.read) return void (this.since = this.c);
    if (s.ents[s.ctrl[0]]?.act !== "idle") return;
    const had = (this.c - this.since) / HZ;
    const foe = v.ents.filter((e: any) => e.side === 1).sort((a: any, b: any) => hyp(a.x - me.x, a.y - me.y) - hyp(b.x - me.x, b.y - me.y))[0];
    const gap = foe ? hyp(foe.x - me.x, foe.y - me.y) : 99, rim = hyp(CT.rimX - me.x, CT.rimY - me.y);
    // With the newer rules he also sees what the number on the screen leaves out: men waiting at the rim, a hand in his face.
    const foes = v.ents.filter((e: any) => e.side === 1), home = foes.filter((e: any) => hyp(e.x - CT.rimX, e.y - CT.rimY) < 6 && hyp(e.x - me.x, e.y - me.y) > 1).length;
    const less = !NEWER || !sharp ? 0 : rim < 9 && !v.read.three ? EYE[0]! * home : EYE[1]! * Math.max(0, Math.min(1, (EYE[2]! - gap) / (EYE[2]! - 2)));
    const worth = Math.max(0, v.read.p - less) * (v.read.three ? 3 : 2);
    if (this.c < this.next) return;
    if (this.level === "lobber" && had > 0.2) {
      // KNOWS=1 : he sees a lob the moment the game would allow it (as the gameplay chat's own thumbs do); otherwise with his own eyes.
      const up = process.env["KNOWS"] ? s.ents.find((e: any) => e.side === 0 && e.i !== v.me && s.canLob(s.ents[v.me], e)) : this.over(v, me);
      if (up) return void ((this.next = this.c + 10), this.presses++, this.gave(), this.say((s) => s.pass(this.team, up.i)));
      if (had < 6) return void ((this.next = this.c + 6), this.push(CT.rimX - me.x, rim > 22 ? CT.rimY - me.y : 0));
    }
    if (this.level === "driver" && rim > 5 && had < 6) return void ((this.next = this.c + 6), this.push(CT.rimX - me.x, CT.rimY - me.y));
    this.next = this.c + (sharp ? 10 : 17);
    const taste = SKILL[this.level as Exclude<Level, "masher" | "cpu">].taste - Math.max(0, had - 3.5) * 0.09 - (RULES.includes("flow") ? Math.max(0, 5.5 - v.clock) * 0.16 : 0);
    if (worth > taste + (sharp ? 0 : this.bell() * 0.22)) return void (this.presses++, this.gave(), this.say((s) => s.shootDown(this.team)));
    // Show him the ball: a man close enough to jump may jump.
    if (gap < 6 && had > 0.6 && had < 6 && !this.done.has(`pump${this.since}`) && this.rng.next() < SKILL[this.level as Exclude<Level, "masher" | "cpu">].pump) {
      this.done.add(`pump${this.since}`);
      this.pump = true;
      this.gave();
      this.presses++;
      return void this.say((s) => s.shootDown(this.team));
    }
    // A man running free at the rim: up it goes, now and then.
    if (NEWER && sharp && this.level !== "passer" && had > 0.2 && this.rng.next() < 0.35) {
      const up = this.over(v, me);
      if (up) return void (this.presses++, this.gave(), this.say((s) => s.pass(this.team, up.i)));
    }
    // A teammate with nobody on him, closer in or behind the line.
    if (had > 0.9 && !(RULES.includes("flow") && (rim > 34 || v.clock < 1.6)) && this.rng.next() < SKILL[this.level as Exclude<Level, "masher" | "cpu">].pass) {
      const free = (e: any) => Math.min(...v.ents.filter((d: any) => d.side === 1).map((d: any) => hyp(d.x - e.x, d.y - e.y)));
      const lane = (e: any) => Math.min(...v.ents.filter((d: any) => d.side === 1).map((d: any) => { const [dx, dy] = [e.x - me.x, e.y - me.y], u = Math.max(0.1, Math.min(0.95, ((d.x - me.x) * dx + (d.y - me.y) * dy) / (dx * dx + dy * dy || 1))); return hyp(me.x + dx * u - d.x, me.y + dy * u - d.y); }));
      const to = v.ents.filter((e: any) => e.side === 0 && e.i !== v.me).map((e: any) => ({ e, f: free(e) + (sharp ? 0 : this.bell() * 2) })).filter((m: any) => m.f > 6 && (!sharp || lane(m.e) > 3.2)).sort((a: any, b: any) => b.f - a.f)[0];
      if (to) return void (this.presses++, this.gave(), this.say((s) => s.pass(this.team, to.e.i)));
    }
    // Go at him: past the shoulder with more room, with a move when he is close, and not the same one every time.
    const side = foe && foe.x > me.x ? -1 : 1, [tx, ty] = [CT.rimX - me.x, CT.rimY - me.y], l = rim || 1;
    const bend = gap < 7 && rim > 6 ? 0.75 * side : 0;
    this.push(tx / l + bend, ty / l);
    // (What he saw a moment ago, like everything else: by the time his thumb moves it may be over.)
    const slid = this.level === "picker" && !!foe && Math.abs(foe.vx) > LEAN, off2 = this.level !== "picker" || slid || (!!foe && (foe as any).rcd > 14);
    const way = slid ? (foe!.vx > 0 ? -1 : 1) : side;
    if (off2 && gap < 5.5 && had > 0.35 && (!(READ || NEWER) || this.level === "crosser" || this.c - this.moved > 84) && this.rng.next() < SKILL[this.level as Exclude<Level, "masher" | "cpu">].move) {
      // (With `read` a crossover shows the ball and a drive doesn't: he goes at his man more often than he crosses over, and not every second.)
      const kinds = (READ || NEWER ? (process.env["MOVES"] ?? "burst,inout,spin,hesi,cross,between,burst,inout").split(",") : ["cross", "hesi", "between", "behind", "burst"]) as any[], k = this.level === "crosser" ? kinds.indexOf("cross") : Math.floor(this.rng.next() * kinds.length);
      // (With `read` a move is seen through, and can only be turned into another in its first moment.)
      this.moved = this.c;
      if (READ || NEWER) this.next = this.c + AFTER;
      this.presses++;
      this.say((s) => s.dribble(this.team, sharp ? kinds[k] : undefined, way));
      // Now and then the first one is a lie: it turns into another, the other way.
      if (sharp && this.level !== "honest" && this.level !== "crosser" && this.level !== "picker" && this.rng.next() < 0.25) this.mail.push({ at: this.c + (READ ? 7 : 12), go: () => { if (this.off) this.say((s) => s.dribble(this.team, kinds[(k + 2) % kinds.length], -side)); } });
    }
  }
  /** What he made of each question: right, wrong, or nothing. */
  told = new Map<string, string>();
  /** The question he has answered with his feet, and which way: he keeps going until it is over. */
  held: { id: string; way: [number, number] } | null = null;
  /** One light, one question. He can miss it, or take it for another one; a misread is the wrong answer, given in earnest. */
  question(c: any, me: any, h: any): boolean {
    if (this.held && this.held.id !== c.id) this.held = null;
    if (!this.done.has(`q${c.id}`)) {
      const k = SKILL[this.level as Exclude<Level, "masher" | "cpu">];
      let go = c.lit === 2;
      // He might still turn it into something else: only the impatient answer now.
      if (c.lit === 1 && !this.done.has(`g${c.id}`)) (this.done.add(`g${c.id}`), (go = this.rng.next() < k.green));
      const a = go ? this.answers(`q${c.id}`) : null;
      if (go) this.told.set(c.id, a ?? "missed");
      if (a) {
        const ask = a === "right" ? c.ask : c.ask === "feet" ? "hands" : c.ask === "hands" ? "feet" : "hands";
        if (ask === "hands") (this.presses++, this.say((s) => s.steal(this.team)));
        else if (ask === "feet") {
          // (Taking it for a drive that isn't there, he slides across to where he thinks it goes.)
          const side = h && h.x > me.x ? 1 : -1;
          this.held = { id: c.id, way: c.go && a === "right" ? [c.go[2], c.go[3]] : [side, 0] };
        }
      }
    }
    if (this.held) this.push(...this.held.way);
    return !!this.held;
  }
  defend(v: any) {
    // (The ball can be his the moment he takes it now: how long he has had it starts from there.)
    this.since = this.c;
    const s = this.sim, sharp = this.level !== "average", me = v.ents[v.me], h = v.ents[v.holder];
    if (!me) return;
    if (v.loose) this.push(v.bx - me.x, v.by - me.y);
    else if (h) {
      // Be the man on the ball, between him and the basket.
      const d = hyp(h.x - me.x, h.y - me.y), on = h.man === v.me;
      if (!on && this.c > this.next && !v.cue?.what) {
        this.next = this.c + 50;
        if (sharp || this.rng.next() < 0.6) (this.presses++, this.say((s) => s.swap(this.team)));
      }
      if (v.cue?.ask && this.level !== "blind" && this.level !== "silent" && this.level !== "swatter" && this.level !== "grabber" && this.question(v.cue, me, h)) {
        // (His feet are spoken for.)
      } else if (v.cue?.go && !v.cue.ask && this.level !== "blind") {
        const a = this.answers(`go${v.cue.id}`);
        if (a) return this.push(...((a === "right" ? [v.cue.go[2], v.cue.go[3]] : [-v.cue.go[2], -v.cue.go[3]]) as [number, number]));
      } else if (FEET === "auto") {
        // Thumb off the stick: the game keeps his man in front of the ball, as the doc says it does.
        if (this.way[0] || this.way[1]) this.push(0, 0);
      } else if (this.c % (sharp ? 5 : 11) === 0) {
        const [rx, ry] = [CT.rimX - h.x, CT.rimY - h.y], l = hyp(rx, ry) || 1, off = Math.min(3.4, l * 0.5), t = (this.delay) / HZ;
        const [x, y] = [h.x + h.vx * t + (rx / l) * off - me.x - me.vx * t, h.y + h.vy * t + (ry / l) * off - me.y - me.vy * t], m = hyp(x, y);
        void d;
        this.push(m < 0.6 ? 0 : x / Math.max(m, 2), m < 0.6 ? 0 : y / Math.max(m, 2));
      }
    }
    if (this.level === "swatter" || this.level === "grabber") {
      if (h && me && hyp(h.x - me.x, h.y - me.y) < 9 && this.c % 45 === 0) (this.presses++, this.level === "swatter" ? this.say((s) => s.contest(this.team)) : this.say((s) => s.steal(this.team)));
      return;
    }
    if (this.level === "blind") {
      const mine = s.ents[s.ctrl[1]];
      if (mine && s.ents.some((o: any) => o.side === 0 && o.shot && !(o.shot.rel >= 0) && o.shot.kind !== "ft" && Math.floor(o.shot.t) === 14 && hyp(o.x - mine.x, o.y - mine.y) < 11)) (this.presses++, this.say((s) => s.contest(this.team)));
      return;
    }
    const c = v.cue;
    if (!c || !c.act || c.ask) return;
    let light = c.act === "steal" ? c.steal : c.big;
    if (READY && light === 1) {
      // Green has warned him: he is waiting for the color to change, and that takes two thirds of a full reaction.
      const now = this.log[this.log.length - 1 - Math.round(this.delay * 0.65)]?.cue;
      if (now?.id === c.id) light = now.act === "steal" ? now.steal : now.big;
    }
    // Green: somebody jumpy goes now. Gold: go.
    if (light === 1 && !this.done.has(`g${c.id}`)) {
      this.done.add(`g${c.id}`);
      if (this.rng.next() < SKILL[this.level as Exclude<Level, "masher" | "cpu">].green) (this.done.add(c.id), this.presses++, c.act === "steal" ? this.say((s) => s.steal(this.team)) : this.say((s) => s.contest(this.team)));
    }
    if (light !== 2) return;
    const a = this.answers(c.id);
    // GOLD=1: what became of presses made while his own screen, that instant, showed gold on the right button.
    const now = this.log[this.log.length - 1]!.cue, lit = now?.id === c.id && (now.act === "steal" ? now.steal : now.big) === 2;
    const from = s.events.length, him = s.ents[s.ctrl[1]];
    if (a === "right") this.pressed.push({ act: c.act, what: c.what, lit, at: this.c });
    if (a) (this.presses++, (c.act === "steal") === (a === "right") ? this.say((s) => s.steal(this.team)) : this.say((s) => s.contest(this.team)));
    if (a === "right" && !this.thumbs) count("near", s, him, from, this.pressed.pop()!);
  }
}

const pack = JSON.parse(readFileSync("public/rebuild-data/nba.v1.json", "utf8")) as { players: any[] };
const roster = (t: number, tag: string) => pack.players.filter((p) => p.t === t).sort((a, b) => (b.s?.min ?? 0) - (a.s?.min ?? 0)).slice(0, 10).map((p) => ({ ...toPlayer(p), id: `${tag}${p.id}` }));
/** EDGE=5: the first player has a team five places worse than the other's, out of 30. */
/** LINK=1: the first player is on the far phone even with no delay. */
const LINK = !!process.env["LINK"];
const EDGE = Number(process.env["EDGE"] ?? 0);
const RANK = Array.from({ length: 30 }, (_, t) => ({ t, v: roster(t, "").slice(0, 8).reduce((q, p) => q + (pack.players.find((x) => x.id === p.id)?.ovr ?? 0), 0) })).sort((x, y) => y.v - x.v).map((x) => x.t);
/** The big moments, by name: a man on the floor from a dribble move, one put down by a dunk, a lob that scores, a chase-down that works. */
function big(e: any, what: Record<string, number>) {
  const k = e.k === "down" ? (e.how === "ankles" ? "ANKLES" : e.how === "stumble" ? "STUMBLES" : "POSTERS") : e.k === "lob" && (e.how === "slam" || e.how === "lay") ? "LOBS" : e.k === "block" && e.chase ? "CHASEDOWNS" : e.k === "make" && e.glass ? "GLASS" : e.k === "make" && e.kind === "dunk" ? "DUNKS" : "";
  if (k) what[k] = (what[k] ?? 0) + 1;
}
/** `lag`: delay there and back in seconds for the first and second team. Whoever has any plays on a far phone: the app's own far copy of the game. */
export function game(levels: [Level, Level], teams: [number, number], seed: number, lag: [number, number] = [0, 0], tell?: (s: any, e: any) => void) {
  const opts = () => ({ seed, off: [], teams: [roster(teams[0], "h"), roster(teams[1], "a")], mode: "game", quarter: Number(process.env["QUARTER"] ?? 4), human: levels.map((l) => l !== "cpu"), arcade: { ...(SOFT ? { soft: SOFT } : {}), ...(READ ? { read: true } : {}), ...Object.fromEntries(RULES.map((k) => [k, true])) } });
  const s = new HoopSim(opts());
  if (!s.arcade) throw new Error("this copy has no arcade basketball");
  const far = LINK || lag[0] || lag[1] ? (lag[0] ? 0 : 1) : -1, there = Math.round(Math.max(...lag) * 30);
  const host = far >= 0 ? new HostLink(s, far, 7) : null, phone = far >= 0 ? new GuestLink(new HoopSim(opts()), far) : null;
  const rng = makeRng(seed * 7919 + 13), P = ([0, 1] as const).map((t) => new Person(levels[t], t, t === far ? phone.sim : s, rng));
  if (phone) P[far]!.thumbs = { stick: (_: number, x: number, y: number) => phone.stick(x, y), shootDown: () => phone.shootDown(), shootUp: () => phone.shootUp(), pass: (_: number, to?: number) => phone.pass(to), dribble: (_: number, k: any, lr: number) => phone.dribble(k, lr), steal: () => phone.steal(), contest: () => phone.contest(), swap: () => phone.swap() };
  const down: { at: number; x: any }[] = [], up: { at: number; x: any }[] = [];
  let sentAt = 0;
  if (host) phone.apply(host.snap());
  let [lead, swaps, trips, was, heard] = [0, 0, 0, -1, 0];
  const what: Record<string, number> = {}, by = [0, 0];
  let n = 0;
  for (; s.phase !== "final" && n < HZ * 60 * 40; n++) {
    if (host) {
      while (down.length && down[0]!.at <= n) phone.apply(down.shift()!.x);
      while (up.length && up[0]!.at <= n) for (const i of up.shift()!.x) {
        const d = s.ents[s.ctrl[1]], from = s.events.length, act = i[0] === 6 ? "contest" : i[0] === 7 ? "steal" : "";
        // (Matched by kind and by how long the line takes; a press that never got judged is dropped.)
        const q = P[far]!.pressed;
        while (act && q.length && (q[0]!.act !== act || P[far]!.c - q[0]!.at > there + 12)) q.shift();
        const p = act && s.offTeam !== far ? q.shift() : undefined;
        host.take(i);
        if (p) count("far ", s, d, from, p);
      }
    }
    (n % 2 ? P : [P[1]!, P[0]!]).forEach((p) => p.step());
    const asked = ASKED ? s.arc.tell : null, by0 = s.offTeam;
    s.step();
    if (asked?.k === "move" && s.arc.tell !== asked) {
      const d = s.ents[s.ctrl[1]], who = P[1 - by0]!, z = (TALLY[`${who.level} ${KIND[asked.move] ?? asked.move}: he meant ${who.told.get(`m${asked.n}`) ?? "nothing (never saw it in time)"}, the game took it as ${asked.said ?? "no answer"}`] ??= [0, 0]);
      z[0]!++;
      z[1]! += d?.stun ?? 0;
    }
    if (host) {
      phone.ease(1 / HZ);
      phone.sim.events.length = 0;
      if (host.due()) down.push({ at: n + there, x: host.snap() });
      if (phone.ready(((n - sentAt) / HZ) * 1000)) ((sentAt = n), up.push({ at: n + there, x: phone.flush() }));
    }
    for (; heard < s.events.length; heard++) (tell?.(s, s.events[heard]), big(s.events[heard], what), (what[s.events[heard].k] = (what[s.events[heard].k] ?? 0) + 1));
    if (s.offTeam !== was) (trips++, by[s.offTeam]!++, (was = s.offTeam));
    const l = Math.sign(s.score[0] - s.score[1]);
    if (l && l !== lead) (lead && swaps++, (lead = l));
  }
  if (s.phase !== "final") throw new Error(`a game that never ended (seed ${seed})`);
  return { score: [s.score[0], s.score[1]] as [number, number], swaps, trips, by, what, secs: n / HZ, asks: P.map((p) => p.asks) };
}
const KIND: Record<string, string> = { burst: "feet", inout: "feet", spin: "feet", cross: "hands", between: "hands", behind: "hands", hesi: "stay", back: "stay" };
/** (Four quarters of four minutes, as ranked and casual matches are.) */
export function pairing(a: Level, b: Level, n: number, seed0: number, far = 0) {
  let [w, l, t, swaps, close, secs, trips] = [0, 0, 0, 0, 0, 0, 0];
  let sq = 0;
  const pts = [0, 0], had = [0, 0], asks = [0, 0], what: Record<string, number> = {};
  for (let i = 0; i < n; i++) {
    const seat = (i >> 1) & 1, T = (i >> 2) % 30, X = RANK[(T % (30 - EDGE)) + EDGE]!, Y = RANK[T % (30 - EDGE)]!, g = game(seat ? [b, a] : [a, b], EDGE ? (seat ? [Y, X] : [X, Y]) : [T, T], seed0 + i, (far === 0 && LINK ? (seat ? [0, 1e-9] : [1e-9, 0]) : (far > 0) === (seat === 0) ? [Math.abs(far), 0] : [0, Math.abs(far)]) as [number, number]);
    const [me, he] = seat ? [g.score[1], g.score[0]] : g.score;
    sq += (me - he) ** 2;
    me > he ? w++ : me < he ? l++ : t++;
    pts[0]! += me; pts[1]! += he; had[0]! += g.by[seat]!; had[1]! += g.by[1 - seat]!; swaps += g.swaps; close += Math.abs(me - he) <= 5 ? 1 : 0; secs += g.secs; trips += g.trips;
    asks[0]! += g.asks[seat]!; asks[1]! += g.asks[1 - seat]!;
    for (const k in g.what) what[k] = (what[k] ?? 0) + g.what[k]!;
  }
  const p = (w + t / 2) / n, e = 1.96 * Math.sqrt((p * (1 - p)) / n);
  return `${RULES.length ? `[${RULES.join(" ")}] ` : ""}${READ ? "[read] " : ""}${SOFT ? `[soft ${SOFT}] ` : ""}${ONLY ? `[late only: ${ONLY}] ` : ""}${READY ? "[ready on green] " : ""}${LEND ? `[average borrows: ${LEND}] ` : ""}${FEET === "auto" ? "[feet left to the game] " : ""}${EDGE ? `[${EDGE} places worse] ` : ""}${a}${far || LINK ? ` (far phone, ${far * 1000} ms there and back)` : ""} v ${b}: ${(p * 100).toFixed(1)}% (±${(e * 100).toFixed(1)})  won ${w} lost ${l} tied ${t} | points ${(pts[0]! / n).toFixed(1)}-${(pts[1]! / n).toFixed(1)} | ${(secs / n / 60).toFixed(1)} min, ${(trips / n).toFixed(0)} trips | points a trip: ${(pts[0]! / had[0]!).toFixed(3)} attacking, ${(pts[1]! / had[1]!).toFixed(3)} given up | one game swings ±${Math.sqrt(Math.max(0, sq / n - ((pts[0]! - pts[1]!) / n) ** 2)).toFixed(0)} | lead changes ${(swaps / n).toFixed(1)}, within 5: ${((close / n) * 100).toFixed(0)}% | seconds between cues on defense ${(secs / asks[0]!).toFixed(1)} / ${(secs / asks[1]!).toFixed(1)}\n   big moments a game, both teams: ${["ANKLES", "STUMBLES", "POSTERS", "LOBS", "CHASEDOWNS", "GLASS", "DUNKS", "clock"].map((k) => `${k.toLowerCase()} ${((what[k] ?? 0) / n).toFixed(1)}`).join(", ")}\n   per game: ${Object.entries(what).sort((x, y) => y[1] - x[1]).slice(0, Number(process.env["KINDS"] ?? 14)).map(([k, v]) => `${k} ${(v / n).toFixed(1)}`).join(", ")}`;
}
if (import.meta.main) {
  const [a = "good", b = "masher", n = "200", s = "880000", far = "0"] = process.argv.slice(2);
  const t = Date.now();
  if (GOLD) process.on("exit", () => { for (const k of Object.keys(TALLY).sort()) console.log(`   ${k}: ${TALLY[k]![0]} presses, ${((100 * TALLY[k]![1]!) / TALLY[k]![0]!).toFixed(0)}% gold for the host`); });
  if (ASKED) process.on("exit", () => { for (const k of Object.keys(TALLY).sort()) console.log(`   ${k}: ${(TALLY[k]![0]! / Number(n)).toFixed(1)} a game, then frozen ${(TALLY[k]![1]! / TALLY[k]![0]!).toFixed(1)} steps`); });
  console.log(pairing(a as Level, b as Level, Number(n), Number(s), Number(far)), `| ${((Date.now() - t) / 1000).toFixed(0)} s`);
}
