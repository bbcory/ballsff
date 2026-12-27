/**
 * Park · how the computer plays three on three. Pure and seeded: it reads the floor and the game's own dice.
 *
 * A team is as good as its `Brain`, not as its dice. Nothing in here touches a make chance, the score or anybody's buttons:
 * a better team spaces better, sees the open man sooner, runs what it is good at, helps on a drive and gets back to the
 * shooter, and remembers what it has been beaten by. A worse one stands, watches the ball and takes what it shouldn't.
 *
 * Three jobs, each called from sim.ts once a step: where the men without the ball go (`parkOffense`), what the computer's
 * ball handler does (`parkBall`, which hands the dribble, pass and shot themselves to the arcade game's `cpuArcade`, so the
 * person still gets every wind-up to read), and team defense for three (`parkDefense`, after the game's own `defend`).
 */
import { CALL_FOR, worth } from "@/lib/rebuild/nba/play/ai";
import { cpuArcade, type Tell } from "@/lib/rebuild/nba/play/arcade";
import { clamp, CT, isThree, rimDist } from "@/lib/rebuild/nba/play/court";
import { judge, shotRating } from "@/lib/rebuild/nba/play/shot";
import { canGlass, offGlass } from "@/lib/rebuild/nba/play/stunts";
import type { Cover, Ent, HoopSim, PlayId, TripResult } from "@/lib/rebuild/nba/play/sim";
import { goldRules } from "./gold";
import { PARK, QUICK, worthOf } from "./rules";
import { crowded, gapOf, GUARDS, guards, habitOf, mayShoot, plays, sideOf, stands } from "./stand";

/** How a team's computer players think. Every number is 0…1 unless it says otherwise. */
export interface Brain {
  /** Waits for a good shot (1) or takes the first thing it sees (0). */
  patience: number;
  /** Sees the open man, the cutter and the kick-out. */
  vision: number;
  /** Moves without the ball: fills the right spot, cuts when his man turns his head. */
  motion: number;
  /** Comes over when a teammate is beaten on a drive. */
  help: number;
  /** After helping: the nearest man takes the open shooter, and the others trade. */
  rotate: number;
  /** Changes what it does about what keeps beating it. */
  adapt: number;
  /** What they run when they want a basket, and how often they go to it. */
  set: "spread" | "pick" | "post" | "iso";
  rate: number;
  /** How they guard: straight up, packed into the paint, up in your shirt, trading on screens, or two on the ball. */
  scheme: "man" | "pack" | "press" | "switch" | "double";
  /** Their go-to man (his place in the three), and how much of the ball he gets. */
  star?: number;
  feed?: number;
  /** Late and close, it is always him. */
  closer?: boolean;
  /** A person's teammates: they look for him, and give it back sooner than they force one. */
  mate?: boolean;
  /**
   * How well they time a release, as a thumb's error in steps (a good player is about 2.5, an ordinary one 4, a beginner 7).
   * A person's shot is worth more when he lets go on time; with this the computer's is judged by the same rule. Left out, a
   * computer shot is worth exactly the rating, as everywhere else in the game.
   */
  touch?: number;
}

/** What a team has seen the other one do to it. */
export class Memory {
  /** The last baskets against it: 0 at the rim, 1 mid-range, 2 from three; and who scored them. */
  readonly how: number[] = [];
  readonly who: string[] = [];
  /** A helper is on his way since this step (−1 = nobody), and whether this drive gets one at all. */
  helpAt = -1;
  helpFor = -1;
  helps = false;
  saw(sim: HoopSim, r: TripResult) {
    if (r.k !== "make") return;
    const e = sim.ents[r.e];
    let kind = 1;
    for (let k = sim.events.length - 1; k >= 0 && k > sim.events.length - 12; k--) {
      const ev = sim.events[k]!;
      if (ev.k === "make") {
        kind = ev.kind === "dunk" || ev.kind === "layup" ? 0 : r.three ? 2 : 1;
        break;
      }
    }
    this.how.push(kind);
    this.who.push(e?.pl.id ?? "");
    if (this.how.length > 8) (this.how.shift(), this.who.shift());
  }
  /** Of the last baskets against it, the share at the rim and from three. */
  share(kind: 0 | 2): number {
    return this.how.length < 3 ? 0 : this.how.filter((k) => k === kind).length / this.how.length;
  }
  /** The share one man scored. */
  hot(id: string): number {
    return this.who.length < 3 ? 0 : this.who.filter((k) => k === id).length / this.who.length;
  }
}

const ARC_SPOTS: readonly (readonly [number, number])[] = [[25, 31], [43, 21.5], [7, 21.5], [46.5, 7], [3.5, 7]];
const dist = (e: Ent, x: number, y: number) => Math.hypot(e.x - x, e.y - y);
const shooter = (e: Ent) => e.pl.a.tp >= 68;

/** Is this man a person's own (so nothing here moves him or presses for him)? */
const own = (sim: HoopSim, e: Ent) => sim.park!.people.has(e.i);

// ── without the ball ────────────────────────────────────────────────────────

/** The two men without the ball: room for three, the way out when it has to be taken back, and a cut when it is there. */
export function parkOffense(sim: HoopSim) {
  const p = sim.park!;
  // (The whole floor is the arcade game's own five-man play.)
  if (p.rules.full) return;
  const h = sim.handler();
  if (!h || h.side !== 0) return;
  const br = p.brain(h.team);
  const mates = sim.side(0).filter((e) => e !== h);
  const right = h.x >= CT.rimX;
  // The game's own plays stand: a big man setting a screen or posting up is where the play put him.
  const play: PlayId = sim.play;
  const tall = mates.length ? mates.reduce((a, b) => (b.pl.ht + b.pl.a.ins * 0.05 > a.pl.ht + a.pl.a.ins * 0.05 ? b : a)) : null;
  const actor = p.clear && (play === "pnr" || play === "post") ? tall : null;
  // (A person off the ball who asked for a screen gets one from the game: leave that man where it sent him.)
  const me = sim.career ? sim.me() : null;
  const asked = !!me && me !== h && sim.n - sim.asked.screen < CALL_FOR;
  // The roll after a screen is a cut: it can be thrown up to him, and his defender is a beat behind.
  if (actor && play === "pnr" && sim.screen >= 0 && sim.n - sim.screen === 50 && !own(sim, actor)) sim.startCut(actor);
  const taken: [number, number][] = [[h.x, h.y]];
  for (const e of mates) if (own(sim, e) || e.cut > 0 || e === actor) taken.push(e.cut > 0 ? [CT.rimX, CT.rimY + 3] : [e.x, e.y]);
  const driving = rimDist(h.x, h.y) < 15 && sim.toward(h) > 0.5;
  const free = mates.filter((e) => !own(sim, e) && e.cut === 0 && e !== actor && !(asked && e === tall));
  // (Whoever is nearest a spot gets it: two men never cross for each other's.)
  for (const e of free) {
    let to: readonly [number, number];
    if (!p.clear) to = spot(e, taken, 10);
    else if (play === "iso") to = spot(e, taken, 13, right ? -1 : 1);
    else if (!shooter(e) && br.motion > 0.25) {
      // A man who can't shoot is no use out there: by the rim away from the ball, and out of the way of a drive.
      to = [right ? 18.5 : 31.5, driving && Math.abs(h.x - (right ? 18.5 : 31.5)) < 8 ? 4.6 : 7.5];
    } else to = spot(e, taken, driving ? 11 : 13);
    // A team that doesn't move stands where it was until the ball is nearly on top of it.
    const lazy = br.motion < 0.5 && p.clear && dist(e, to[0], to[1]) < 20 && dist(e, h.x, h.y) > 9 && p.since % 150 > 150 * br.motion * 2;
    if (!lazy) [e.tx, e.ty] = [to[0], to[1]];
    else [e.tx, e.ty] = [e.x, e.y];
    e.slot = -1;
    taken.push([to[0], to[1]]);
  }
  if (!p.clear || play === "iso" || driving || sim.ball.state !== "held") return;
  // He is standing there with it: nobody else does. Within a second one of them cuts, then the other, and so on; the man who isn't cutting
  // comes a pass away. (Three on three lives from this. The computer's own handler gets it too, as often as his team moves.)
  const beat = 78;
  if (p.still >= 28 && free.length && rimDist(h.x, h.y) > 17) {
    const k = Math.floor((p.still - 28) / beat);
    const goes = free[(k + h.i) % free.length]!;
    const stays = free.find((e) => e !== goes);
    const person = own(sim, h) || (sim.human[0] && sim.ctrl[0] === h.i);
    if ((p.still - 28) % beat === 0 && !sim.ents.some((e) => e.side === 0 && e.cut > 0) && rimDist(goes.x, goes.y) > 12 && (person || sim.rng.next() < br.motion)) sim.startCut(goes);
    // (The big man by the rim has nowhere to cut to: his turn is a screen on the man guarding the ball, and then back down.)
    const on = sim.ents[h.man];
    if (rimDist(goes.x, goes.y) <= 12 || (goes.cut === 0 && !shooter(goes))) {
      if (on && on.side !== h.side && (p.still - 28) % beat < 60) [goes.tx, goes.ty] = [on.x + (h.x < CT.rimX ? 2.6 : -2.6), on.y + 0.6];
    }
    if (stays && (p.still - 28) % beat > 20) {
      const s = stays.x < h.x || (stays.x === h.x && stays.i % 2 === 0) ? -1 : 1;
      [stays.tx, stays.ty] = [clamp(h.x + s * 11, 4, CT.w - 4), clamp(h.y - 4, 18, 31)];
    }
    return;
  }
  if (p.since < 40 || p.since % 45 !== 0) return;
  if (sim.ents.some((e) => e.side === 0 && e.cut > 0)) return;
  // A cut: the man whose defender is up on him, or has turned to watch the ball.
  let who: Ent | null = null;
  let top = 0.5;
  for (const e of free) {
    const d = sim.ents[e.man];
    const r = rimDist(e.x, e.y);
    if (!d || d.side === e.side || r < 15) continue;
    const gap = Math.hypot(d.x - e.x, d.y - e.y);
    const sc = (gap < 4.5 ? 0.5 : 0) + (r - rimDist(d.x, d.y) < 2.5 ? 0.6 : 0) + (d.late > 0 ? 0.5 : 0) + (e.pl.a.ath - 72) * 0.01 - (shooter(e) ? 0.15 : 0);
    if (sc > top) [top, who] = [sc, e];
  }
  if (who && sim.rng.next() < 0.15 + br.motion * 0.5) sim.startCut(who);
}

/** The best spot on the arc for him: his own if it is still good, never on top of anybody. `side` keeps him to one half. */
function spot(e: Ent, taken: readonly [number, number][], room: number, side = 0): readonly [number, number] {
  let best = ARC_SPOTS[0]!;
  let top = 1e9;
  for (const s of ARC_SPOTS) {
    if (side && (s[0] - CT.rimX) * side < 0) continue;
    let c = dist(e, s[0], s[1]);
    for (const t of taken) {
      const d = Math.hypot(t[0] - s[0], t[1] - s[1]);
      if (d < room) c += (room - d) * 9;
    }
    if (c < top) [top, best] = [c, s];
  }
  return best;
}

// ── with the ball ───────────────────────────────────────────────────────────

/** The computer's ball handler. */
export function parkBall(sim: HoopSim, side: 0 | 1) {
  const p = sim.park!;
  if (p.rules.full) return cpuArcade(sim, side);
  const a = sim.arc!;
  const b = sim.ball;
  const h = b.state === "held" ? sim.ents[b.holder] : null;
  if (!h || h.side !== side || h.act !== "idle") return cpuArcade(sim, side);
  // A person's own man (one of several people on a team): his buttons are his.
  if (own(sim, h)) return;
  const br = p.brain(h.team);
  if (a.trip !== sim.trips) {
    // A new trip. (The arcade game would call a play of its own here; this team calls its own once the ball is out.)
    a.trip = sim.trips;
    a.on = h.i;
    a.tell = null;
    a.tries = 0;
    a.think = sim.n + 8;
    sim.drive = 0;
  }
  if (!p.clear) return takeBack(sim, h);
  // (Ready, and then he goes.)
  if (goldRules(sim) && p.since < QUICK.ready && sim.n - p.live < QUICK.ready + 4) return void ([h.tx, h.ty] = [h.x, h.y]);
  if (p.rules.run && plays(sim, h)) {
    if ((h.act as string) === "shoot") waits(sim, h, br);
    return;
  }
  if (p.since <= 1) callSet(sim, h, br);
  // On fire, with the lane open: off the glass to himself, about every other time it is there.
  if (!a.tell && sim.n % 4 === 0 && sim.n < a.fire[h.team] && parkGlassy(sim, h)) return offGlass(sim, h, h);
  if (!a.tell && sim.n % 6 === 0 && (h.lock ?? 0) === 0) {
    if (sees(sim, h, br)) return;
    if (forces(sim, h, br)) return;
  }
  cpuArcade(sim, side);
  if (p.rules.run) sideOf(sim, h);
  waits(sim, h, br);
}

/**
 * Shot choice. The arcade game's handler takes any look that is good for the time left; a team that knows what it is good at
 * doesn't settle for a jump shot worth less than it can get by going on with the play. (The shot never happened: he looks again.)
 */
function waits(sim: HoopSim, h: Ent, br: Brain) {
  const s = h.shot;
  if (!s || s.t !== 0 || h.act !== "shoot" || s.show) return;
  const left = sim.hurry();
  // One on one: what he always does goes before what the shot is worth.
  const k = sim.park!.rules.run ? habitOf(sim, h.team) : null;
  if (k && s.kind === "jumper") {
    if (k === "fakes" && !sim.park!.faked && left > 2) {
      sim.park!.faked = s.show = true;
      return;
    }
    if (!mayShoot(sim, h, left)) return never(sim, h);
    if (k !== "fakes" && !GUARDS.includes(k)) {
      const left = crowded(sim, h);
      release(sim, h, br);
      if (left < 1) s.read = { ...s.read, base: s.read.base * left };
      return;
    }
  }
  if (left < 2.2) return release(sim, h, br);
  const now = s.read.base * worthOf(sim, s.read.three) + (s.kind === "jumper" ? value(sim, h, br) - worth(sim, h) : 0);
  let kick: Ent | null = null;
  if (s.kind !== "jumper") {
    // Going up through men who are home is a bad shot, and each of them has left somebody: a team that sees the floor finds him.
    if (now >= 1.1 || sim.rng.next() > br.vision) return release(sim, h, br);
    let top = now + 0.12;
    for (const m of sim.side(0)) {
      if (m === h) continue;
      const risk = sim.passRisk(h, m).p;
      const w = value(sim, m, br) - risk * 1.2;
      if (risk < 0.18 && w > top) [top, kick] = [w, m];
    }
    if (!kick) return release(sim, h, br);
  } else if (now >= 0.5 + br.patience * 0.56 - Math.max(0, 6.5 - left) * 0.075) return release(sim, h, br);
  never(sim, h);
  if (kick) quick(sim, h, kick, 7);
}

/** The shot never happened: he looks again. */
function never(sim: HoopSim, h: Ent) {
  h.act = "idle";
  h.shot = null;
  const last = sim.events[sim.events.length - 1];
  if (last?.k === "gather" && last.e === h.i && last.n === sim.n) sim.events.pop();
  for (const d of sim.ents) if (d.side !== h.side && d.react >= 0) d.react = -1;
  sim.arc!.think = sim.n + 5;
}

/** The shot is going up: how well he lets go of it, judged as a person's release is (shot.ts `judge`), from the same windows. */
function release(sim: HoopSim, h: Ent, br: Brain) {
  const s = h.shot;
  // (Gold is in: his hand is asked as he lets go, sim.ts.)
  if (goldRules(sim)) return;
  if (br.touch === undefined || !s || s.kind === "dunk" || s.kind === "ft") return;
  const press = clamp(-s.open, 0, 1);
  const err = Math.round(sim.rng.normal() * br.touch);
  const tm = judge(err, shotRating(h.pl.a, s.read.spot, s.read.kind), s.read, press, 0);
  s.read = { ...s.read, base: clamp(s.read.base + tm.delta, 0.01, 0.985) };
}

const coverOf = (br: Brain): Cover => (br.scheme === "press" ? "press" : br.scheme === "switch" ? "switch" : br.scheme === "double" ? "double" : "man");

/** A teammate who has won the ball back gives it to a person: how free he has to be, and how likely it may be picked off. */
const GIVE = { open: -0.15, risk: 0.12 } as const;
/** Out past the arc with it: to a man who is already out there, or on the dribble. */
function takeBack(sim: HoopSim, h: Ent) {
  const a = sim.arc!;
  a.tell = null;
  sim.ctrl[0] = h.i;
  const r = rimDist(h.x, h.y) || 1;
  // Straight out from the basket, bent away from whoever is in the way.
  let [ux, uy] = [(h.x - CT.rimX) / r, (h.y - CT.rimY) / r];
  if (uy < 0.25) [ux, uy] = [ux * 0.8, 0.6];
  for (const d of sim.ents) {
    if (d.side === h.side || d.stun > 0) continue;
    const [dx, dy] = [d.x - h.x, d.y - h.y];
    const l = Math.hypot(dx, dy);
    if (l < 6 && dx * ux + dy * uy > 0) [ux, uy] = [ux - (dx / l) * 0.6, uy - (dy / l) * 0.6];
  }
  const l = Math.hypot(ux, uy) || 1;
  h.tx = clamp(h.x + (ux / l) * 9, 2, CT.w - 2);
  h.ty = clamp(h.y + (uy / l) * 9, 2, PARK.deep);
  if (sim.n % 6 !== 0 || h.caught < 12) return;
  // He has just won it back, and a person on his team is free: it is his at once, wherever he stands, and he brings it out himself. (He used to
  // bring it out for him: that was one more wait after their whole trip.) Covered, or with somebody in the lane, he doesn't force it.
  const me = sim.side(0).filter((m) => m !== h && own(sim, m)).sort((x, y) => sim.openness(y) - sim.openness(x))[0];
  if (me && sim.openness(me) > GIVE.open && sim.passRisk(h, me).p < GIVE.risk) return sim.throwBall(h, me.i);
  // Somebody out there already, with nothing between: it is quicker thrown. (A person on the team gets it first.)
  let to: Ent | null = null;
  let top = 0.25;
  for (const m of sim.side(0)) {
    if (m === h || !isThree(m.x, m.y)) continue;
    const risk = sim.passRisk(h, m).p;
    const sc = sim.openness(m) - risk * 4 + (own(sim, m) ? 0.4 : 0) - (r > 17 ? 0.5 : 0);
    if (risk < 0.12 && sc > top) [top, to] = [sc, m];
  }
  if (to) sim.throwBall(h, to.i);
}

/** What they run, once it is out: what they are good at, as often as they trust it. */
function callSet(sim: HoopSim, h: Ent, br: Brain) {
  const mates = sim.side(0).filter((e) => e !== h);
  // (The big man of a play has to be one of the computer's.)
  const tall = mates.length ? mates.reduce((x, y) => (y.pl.ht + y.pl.a.ins * 0.05 > x.pl.ht + x.pl.a.ins * 0.05 ? y : x)) : null;
  const can = !!tall && !own(sim, tall);
  const late = closing(sim, br, h.team);
  const roll = sim.rng.next();
  let play: PlayId = "motion";
  if (late) play = starOf(sim, h.team, br) === h ? "iso" : "motion";
  else if (roll < br.rate) play = br.set === "pick" ? (can ? "pnr" : "motion") : br.set === "post" ? (can && tall!.pl.ht >= 79 ? "post" : "motion") : br.set === "iso" ? "iso" : "motion";
  if (play !== sim.play) sim.setPlay(play);
}

const starOf = (sim: HoopSim, team: 0 | 1, br: Brain): Ent | null => (br.star === undefined ? null : (sim.ents.find((e) => e.team === team && e.ri === br.star) ?? null));

/** Close and nearly over: a team with a closer goes to him. */
function closing(sim: HoopSim, br: Brain, team: 0 | 1): boolean {
  if (!br.closer) return false;
  const to = sim.park!.rules.to ?? PARK.to;
  const [us, them] = [sim.score[team], sim.score[team === 0 ? 1 : 0]];
  return Math.max(us, them) >= to - 6 && Math.abs(us - them) <= 4;
}

/** What a shot by this man is worth to his team, with what its shooters get from letting go on time. */
function value(sim: HoopSim, m: Ent, br: Brain): number {
  const w = worth(sim, m);
  if (goldRules(sim) || br.touch === undefined || rimDist(m.x, m.y) < 7) return w;
  return w + clamp(0.13 - br.touch * 0.016, 0, 0.1) * worthOf(sim, isThree(m.x, m.y));
}

/** On fire and on his way in with nobody in front of him: the moment to throw it off the glass to himself. Wider than the arcade game's canGlass; for the computer here, and for a person's press in the Park if the screen wants it. */
export function parkGlassy(sim: HoopSim, h: Ent): boolean {
  const r = rimDist(h.x, h.y);
  if (r < 8 || r > 19 || sim.toward(h) < 0.6 || h.pl.a.ath < 70) return false;
  if (canGlass(sim, h)) return true;
  // (A team on fire needs less room than the arcade game asks for: nobody within a step and a half in front of him.)
  const [ux, uy] = [(CT.rimX - h.x) / r, (CT.rimY - h.y) / r];
  return !sim.ents.some((d) => d.side !== h.side && !d.down && d.stun <= 0 && Math.hypot(d.x - h.x, d.y - h.y) < 5.5 && (d.x - h.x) * ux + (d.y - h.y) * uy > 0);
}

/** A quick pass, wound up like any other (so it can be read and jumped). */
function quick(sim: HoopSim, h: Ent, m: Ent, T: number) {
  const len = Math.hypot(m.x - h.x, m.y - h.y) || 1;
  const tell: Tell = { k: "pass", e: h.i, to: m.i, dx: (m.x - h.x) / len, dy: (m.y - h.y) / len, move: "hesi", t: 0, T, fake: false, n: sim.n };
  sim.arc!.tell = tell;
  sim.drive = 0;
}

/** What a team that sees the floor does before anything else: the man left open, its go-to man, the person it plays with. */
function sees(sim: HoopSim, h: Ent, br: Brain): boolean {
  const p = sim.park!;
  const rng = sim.rng;
  const mine = value(sim, h, br);
  const rim = rimDist(h.x, h.y);
  // At the rim with it he finishes; nobody passes out of a lay-up.
  if (rim < 6 && sim.openness(h) > -0.3) return false;
  let to: Ent | null = null;
  let top = 0;
  for (const m of sim.side(0)) {
    if (m === h) continue;
    const risk = sim.passRisk(h, m).p;
    if (risk > 0.16) continue;
    const open = sim.openness(m);
    const w = value(sim, m, br) - risk;
    const r = rimDist(m.x, m.y);
    // A man going to the rim with a step on his defender, and nobody waiting for him there: that is a lay-up.
    const going = m.cut > 0 && r < 17 && r > 3 && sim.beatHisMan(m) && !sim.ents.some((d) => d.side !== m.side && d.i !== m.man && d.stun <= 0 && rimDist(d.x, d.y) < 5.5);
    // Left alone (his man went to help, or is watching the ball), and a better shot than the one he has.
    const sc = going ? 1.35 - risk - mine + 0.25 : open > 0.4 && w > Math.max(mine + 0.1, 0.9) ? w - mine : 0;
    if (sc > top) [top, to] = [sc, m];
  }
  if (to && rng.next() < br.vision * 0.6) return quick(sim, h, to, to.cut > 0 || rim < 14 ? 8 : 12), true;
  // The go-to man gets it where he can do something with it.
  const star = closing(sim, br, h.team) || br.feed ? starOf(sim, h.team, br) : null;
  if (star && star !== h && p.since > 20 && h.caught > 20 && sim.openness(star) > -0.1 && sim.passRisk(h, star).p < 0.12) {
    if (rng.next() < (closing(sim, br, h.team) ? 0.5 : (br.feed ?? 0) * 0.12)) return quick(sim, h, star, 16), true;
  }
  if (!br.mate) return false;
  // Anybody in the squad who has called for it and is open gets it, whichever of them called: the one with more room first.
  // (The game underneath hears one person at a time; with several in a squad the others were never heard.)
  const asked = [...p.people]
    .map((i) => sim.ents[i]!)
    .filter((e) => e.side === 0 && e !== h && sim.n - (p.calls.get(e.i) ?? -999) < CALL_FOR && sim.n - (p.calls.get(e.i) ?? -999) > 8)
    .sort((x, y) => sim.openness(y) - sim.openness(x))[0];
  if (asked && h.caught > 12 && sim.openness(asked) > -0.2 && sim.passRisk(h, asked).p < 0.2) {
    p.calls.delete(asked.i);
    return quick(sim, h, asked, 9), true;
  }
  // A person's teammate with nothing on: back to him before he dances with it.
  const me = [...p.people].map((i) => sim.ents[i]!).filter((e) => e.side === 0 && e !== h).sort((x, y) => sim.openness(y) - sim.openness(x))[0];
  if (!me || h.caught < 45 || (mine > 1.05 && rim > 6)) return false;
  // (The longer he has had it, the less he minds that the person is covered.)
  if (sim.openness(me) > -0.25 - Math.min(0.5, (h.caught - 45) / 240) && sim.passRisk(h, me).p < 0.16 && rng.next() < 0.3) return quick(sim, h, me, 14), true;
  return false;
}

/** What a team without patience does: up it goes, early, whoever is on him. */
function forces(sim: HoopSim, h: Ent, br: Brain): boolean {
  const p = sim.park!;
  const rim = rimDist(h.x, h.y);
  if (br.patience >= 0.75 || p.since < 45 || rim > 27 || h.caught < 18) return false;
  if (sim.rng.next() > (0.75 - br.patience) * 0.04) return false;
  sim.arc!.tell = null;
  sim.gather(h, true);
  return true;
}

// ── defense ─────────────────────────────────────────────────────────────────

/** Team defense for three, on top of the game's own man to man: the scheme, help on a drive, and who takes the open man. */
export function parkDefense(sim: HoopSim) {
  const p = sim.park!;
  if (p.rules.full) return;
  const h = sim.handler();
  if (!h || h.side !== 0) return;
  const ds = sim.side(1);
  if (!ds.length) return;
  const team = ds[0]!.team;
  const br = p.brain(team);
  const mem = p.mem[team];
  // (How they guard is theirs to choose: the game's own coverages, read by its man to man from the next step on.)
  // The man who keeps scoring on them gets a second defender when he has it, once they have noticed.
  const heat = (m: Ent) => br.adapt * mem.hot(m.pl.id);
  sim.cover = p.clear && heat(h) >= 0.42 && rimDist(h.x, h.y) < 30 ? "double" : coverOf(br);
  // And they look after the ball as well as they think: fewer loose ones, more fakes for a man who jumps at everything.
  const a = sim.arc!;
  const other = team === 0 ? 1 : 0;
  a.wary[other] = Math.max(a.wary[other], p.brain(other).vision * 0.55);
  const on = sim.ents[h.man];
  const hr = rimDist(h.x, h.y) || 1;
  const cpu = ds.filter((d) => !own(sim, d) && !(sim.human[1] && sim.ctrl[1] === d.i) && !d.down);
  // What keeps beating them changes how they stand: inside, they sink; from outside, they come up.
  const sink = clamp((br.scheme === "pack" ? 0.3 : 0) + br.adapt * (mem.share(0) - 0.45) * 0.9, 0, 0.45);
  const up = clamp((br.scheme === "press" ? 0.15 : 0) + br.adapt * (mem.share(2) - 0.4) * 0.9, 0, 0.4);
  for (const d of cpu) {
    const m = sim.ents[d.man];
    if (!m || m === h || m.side === d.side || d.stun > 0) continue;
    if (!p.clear) {
      // The ball is on its way out. A team that is awake is already up on the men it could go to: nobody gets a free one off the catch.
      const r = rimDist(m.x, m.y) || 1;
      // (Guarding the line is not a level: every team is up on a man who can shoot it, and on the person. Only how they treat a
      // man who can't is theirs.)
      const k = shooter(m) || own(sim, m) ? 0.85 : clamp(br.rotate * 1.2, 0, 1) * 0.4;
      d.tx += (m.x + ((CT.rimX - m.x) / r) * 3 - d.tx) * k;
      d.ty += (m.y + ((CT.rimY - m.y) / r) * 3 - d.ty) * k;
      continue;
    }
    // (A shot going up near him is the game's business.)
    if (sim.ents.some((o) => o.side === 0 && o.shot && o.shot.rel < 0)) break;
    const hot = heat(m);
    const s = sink * (shooter(m) ? 0.5 : 1) - (shooter(m) ? up : 0) - hot * 0.25;
    d.tx += s > 0 ? (CT.rimX - d.tx) * s : (m.x - d.tx) * -s * 1.6;
    d.ty += s > 0 ? (CT.rimY + 3 - d.ty) * s : (m.y - d.ty) * -s * 1.6;
    // Guarding the line: nobody sinks further than a step and a half off a man who can shoot it from out there (or off the
    // person). The ball coming back to him finds a defender, not eleven feet of floor. Every team; helping is what costs.
    if ((shooter(m) || own(sim, m)) && rimDist(m.x, m.y) > 20) {
      const off = Math.hypot(d.tx - m.x, d.ty - m.y);
      if (off > 5) [d.tx, d.ty] = [m.x + ((d.tx - m.x) / off) * 5, m.y + ((d.ty - m.y) / off) * 5];
    }
    if (hot >= 0.42 && rimDist(m.x, m.y) > 9) {
      // He doesn't get it back for nothing: his man is between him and the ball. (The way out is the cut behind, or a screen.)
      const b = Math.hypot(h.x - m.x, h.y - m.y) || 1;
      const r = rimDist(m.x, m.y) || 1;
      const k = clamp((hot - 0.3) * 2, 0, 1);
      d.tx += (m.x + ((h.x - m.x) / b) * 2.3 + ((CT.rimX - m.x) / r) * 1.3 - d.tx) * k;
      d.ty += (m.y + ((h.y - m.y) / b) * 2.3 + ((CT.rimY - m.y) / r) * 1.3 - d.ty) * k;
    }
  }
  if (!p.clear) {
    if (on && cpu.includes(on) && on.stun <= 0) {
      // The man taking it back is not let go: his defender goes out with him, so that he is there when it is cleared. (Every
      // team: the free shot the moment the ball is past the line was a fault, not a weakness.)
      const gap = gapOf(sim, on);
      [on.tx, on.ty] = [h.x + ((CT.rimX - h.x) / hr) * gap, Math.min(PARK.deep, h.y + ((CT.rimY - h.y) / hr) * gap)];
      on.late = 0;
    }
    return;
  }
  if (p.rules.run) {
    if (on && cpu.includes(on)) {
      stands(sim, h, on);
      guards(sim, h, on);
    }
    return;
  }
  rotate(sim, h, cpu, br);
  // Somebody is home BEFORE the drive. A team that helps keeps one man standing in front of the rim, the one whose own man can hurt
  // them least from where he is. A run at the rim then meets a body that was there first, which is what stops a dunk here; the
  // price is that man's shot. And a man who is set stays down: a body in the way is worth more than a jump that is late.
  let set: Ent | null = null;
  if (br.help >= 0.45) {
    const off = cpu.filter((d) => d !== on && d.stun <= 0 && sim.ents[d.man]);
    const cost = (d: Ent) => {
      const m = sim.ents[d.man]!;
      return rimDist(m.x, m.y) + (shooter(m) ? 9 : 0) + br.adapt * mem.hot(m.pl.id) * 12;
    };
    const home = off.length ? off.reduce((x, y) => (cost(y) < cost(x) ? y : x)) : null;
    const his = home ? sim.ents[home.man]! : null;
    if (home && his && (rimDist(his.x, his.y) < 13 || !shooter(his) || br.help > 0.8) && his.cut === 0) {
      [home.tx, home.ty] = [CT.rimX, CT.rimY + 4.4];
      set = home;
    }
    const up = sim.ents.some((o) => o.side === 0 && o.shot && o.shot.rel < 0 && o.shot.kind !== "jumper");
    if (up && br.help >= 0.6) for (const d of cpu) if (d.react >= 0 && (d.still ?? 0) >= 12 && rimDist(d.x, d.y) < 8) d.react = -1;
  }
  // A drive: is the man on the ball beaten?
  const speed = (h.vx * (CT.rimX - h.x) + h.vy * (CT.rimY - h.y)) / hr;
  const beaten = !!on && hr < 19 && hr > 3 && sim.ball.state === "held" && (speed > 5.5 || on.stun > 6 || !!on.down) && (rimDist(on.x, on.y) > hr - 1.2 || on.stun > 4 || !!on.down);
  if (!beaten) {
    mem.helpFor = -1;
    return;
  }
  if (mem.helpFor !== h.i) {
    // Seen once a drive: does anybody come, and how soon?
    mem.helpFor = h.i;
    mem.helps = sim.rng.next() < br.help;
    mem.helpAt = sim.n + Math.round((1 - br.help) * 26);
  }
  if (!mem.helps || sim.n < mem.helpAt) return;
  const off = cpu.filter((d) => d !== on && d.stun <= 0);
  if (!off.length) return;
  // Who comes: the nearest to his path, and a team that thinks leaves the man who can't shoot.
  const [px, py] = [CT.rimX + ((h.x - CT.rimX) / hr) * Math.min(4.5, hr * 0.5), CT.rimY + ((h.y - CT.rimY) / hr) * Math.min(4.5, hr * 0.5)];
  const cost = (d: Ent) => dist(d, px, py) + ((sim.ents[d.man]?.pl.a.tp ?? 70) - 70) * 0.2 * br.rotate;
  // (The man who is home already IS the help: he stays where he stands, set.)
  const helper = set && off.includes(set) ? set : off.reduce((x, y) => (cost(y) < cost(x) ? y : x));
  if (helper !== set) [helper.tx, helper.ty] = [px, py];
  helper.late = 0;
  // The third man plays two: between his own and the one just left, nearer whichever the ball can get to.
  const third = off.find((d) => d !== helper);
  const left = sim.ents[helper.man];
  const his = third ? sim.ents[third.man] : null;
  if (third && left && his && br.rotate > 0.35) {
    const k = 0.5 * br.rotate + (shooter(left) && !shooter(his) ? 0.2 : 0);
    third.tx = his.x + (left.x - his.x) * k + (CT.rimX - his.x) * 0.12;
    third.ty = his.y + (left.y - his.y) * k + (CT.rimY - his.y) * 0.12;
  }
}

/** The ball has gone to a man nobody is near: the nearest defender takes him, and the man who had him takes the other. */
function rotate(sim: HoopSim, h: Ent, cpu: Ent[], br: Brain) {
  if (br.rotate <= 0.3 || sim.n % 4 !== 0) return;
  const on = sim.ents[h.man];
  if (!on || !cpu.includes(on)) return;
  const far = Math.hypot(on.x - h.x, on.y - h.y);
  if (far < 9) return;
  const near = cpu.filter((d) => d !== on && d.stun <= 0).sort((x, y) => dist(x, h.x, h.y) - dist(y, h.x, h.y))[0];
  if (!near || dist(near, h.x, h.y) > far - 4) return;
  // (How well they talk is how often it happens.)
  if (sim.rng.next() > br.rotate * 0.5) return;
  const his = sim.ents[near.man];
  if (!his) return;
  [his.man, on.man] = [on.i, his.i];
  [h.man, near.man] = [near.i, h.i];
  near.late = 0;
}
