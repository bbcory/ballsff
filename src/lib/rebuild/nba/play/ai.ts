/**
 * Rebuild NBA · Gameday — the computer's basketball. Pure, and part of the game step: it only reads the floor and
 * the game's own seeded dice, so a replay makes the same decisions.
 *
 * Three jobs: where the four players without the ball stand and cut (offenseSpots), what a computer ball handler
 * does (cpuOffense), and team defense (defend). A person's own player is never moved from here, and the computer
 * shoots with no timing bonus or penalty, so hands-off is exactly the rating.
 */
import { WALL } from "./career";
import { STOPPER, stopping } from "./stopper";
import { bigOn } from "./bigman";
import { worthOf } from "@/lib/park/game/rules";
import { headsOff } from "./ahead";
import { fineOf } from "./career";
import { LIKE, arcTime } from "./arcade";
import { plants, playing2 } from "./plays";
import { clamp, CT, rimDist } from "./court";
import { comesOut, crowds } from "./takeovers/shooting";
import { HZ, PLAYS, type Ent, type HoopSim, type PlayId } from "./sim";

/** Spots on the floor: 0 top, 1 right wing, 2 left wing, 3 right corner, 4 left corner. */
export const SLOTS: [number, number][] = [
  [25, 31],
  [43, 21.5],
  [7, 21.5],
  [47, 6.5],
  [3, 6.5],
];
const DUNKER: [number, number][] = [
  [31.5, 7.5],
  [18.5, 7.5],
];

/** Where a trip starts: point guard up top with the ball, wings, a corner, the big by the rim. */
export function startSpots(): [number, number][] {
  return [[25, 35], SLOTS[1]!, SLOTS[2]!, SLOTS[4]!, DUNKER[0]!];
}

const dist = (a: Ent, x: number, y: number) => Math.hypot(a.x - x, a.y - y);

/** The four without the ball: spacing by default, and the play that is on. */
export function offenseSpots(sim: HoopSim, side: 0 | 1) {
  const h = sim.handler();
  if (!h || h.side !== side) return;
  const mates = sim.side(side).filter((e) => e !== h);
  if (!mates.length) return;
  // (A game against the computer, `like`: a big man who shoots it steps out on his share of trips, and the next one takes the spot by the rim.)
  const like = !!sim.opts.arcade?.like && !sim.career;
  const pops = (e: Ent) => like && (sim.trips * 37 + e.i * 53) % 100 < e.pl.td.t3 * LIKE.pop;
  const inside = (e: Ent) => e.pl.ht + e.pl.a.ins * 0.05 + (like ? (e.pl.td.rim - e.pl.td.t3) * 0.04 : 0) - (pops(e) ? 20 : 0);
  const big = mates.reduce((a, b) => (inside(b) > inside(a) ? b : a));
  // A man on a cut keeps going until he gets there or it is plainly not coming; then he fills an empty spot.
  for (const e of mates) if (e.cut > 62 || (e.cut > 0 && rimDist(e.x, e.y) < 3.6)) e.cut = 0;
  const cutter = mates.find((e) => e.cut > 0) ?? null;
  const rest = mates.filter((e) => e !== big && e !== cutter);
  const right = h.x >= CT.rimX;
  const play: PlayId = sim.play;
  const taken = new Set<number>();
  // Perimeter spots, skipping whichever one the ball handler is standing in.
  let near = 0;
  for (let k = 1; k < SLOTS.length; k++) if (dist(h, SLOTS[k]![0], SLOTS[k]![1]) < dist(h, SLOTS[near]![0], SLOTS[near]![1])) near = k;
  let open = [0, 1, 2, 3, 4].filter((k) => k !== near || dist(h, SLOTS[k]![0], SLOTS[k]![1]) > 11);
  if (play === "iso") open = right ? [2, 4, 0] : [1, 3, 0];
  const fill = (e: Ent) => {
    // Keep the spot he has if it is still free; otherwise the nearest free one.
    let pick = open.includes(e.slot) && !taken.has(e.slot) ? e.slot : -1;
    if (pick < 0) {
      let best = 1e9;
      for (const k of open) {
        if (taken.has(k)) continue;
        const d = dist(e, SLOTS[k]![0], SLOTS[k]![1]);
        if (d < best) {
          best = d;
          pick = k;
        }
      }
    }
    if (pick < 0) pick = open[0] ?? 0;
    taken.add(pick);
    e.slot = pick;
    e.tx = SLOTS[pick]![0];
    e.ty = SLOTS[pick]![1];
    if (play === "iso" && pick === 0) e.tx = right ? 14 : 36;
  };

  // The big: by the rim away from the ball, unless the play gives him a job.
  const away = DUNKER[right ? 1 : 0]!;
  big.tx = away[0];
  big.ty = away[1];
  if (cutter) {
    cutter.tx = CT.rimX + (cutter.x < CT.rimX ? -1.5 : 1.5);
    cutter.ty = CT.rimY + 2;
  }
  if (play === "pnr") {
    const d = sim.ents[h.man];
    if (sim.screen < 0) {
      // Set the screen on the ball handler's man, on the side toward the middle of the floor.
      const sx = d ? d.x + (h.x < CT.rimX ? 2.3 : -2.3) : h.x;
      const sy = d ? d.y + 0.4 : h.y - 3;
      big.tx = sx;
      big.ty = sy;
      if (dist(big, sx, sy) < 1.6) sim.screen = sim.n;
    } else if (sim.n - sim.screen < 50 && dist(h, big.x, big.y) < 8 && h.y > big.y - 2.5) {
      big.tx = big.x;
      big.ty = big.y;
    } else {
      // Roll.
      big.tx = CT.rimX + (big.x < CT.rimX ? -2.5 : 2.5);
      big.ty = 8.5;
    }
  } else if (play === "post") {
    big.tx = right ? 32.5 : 17.5;
    big.ty = 10.5;
  }

  if (play === "shooter" && rest.length >= 2) {
    // The best shooter starts in the corner and comes up off a screen to the wing.
    const shooter = rest.reduce((a, b) => (b.pl.a.tp > a.pl.a.tp ? b : a));
    const others = rest.filter((e) => e !== shooter);
    const screener = others.reduce((a, b) => (b.pl.ht > a.pl.ht ? b : a));
    const s = right ? -1 : 1;
    const cx = CT.rimX + s * 22;
    if (sim.playT < 45) {
      shooter.tx = cx;
      shooter.ty = 6.5;
      screener.tx = CT.rimX + s * 15;
      screener.ty = 15;
    } else {
      shooter.tx = CT.rimX + s * 17;
      shooter.ty = 24.5;
      screener.tx = CT.rimX + s * 15;
      screener.ty = sim.playT < 150 ? 15 : 7.5;
    }
    shooter.slot = screener.slot = -1;
    open = open.filter((k) => (s > 0 ? k !== 1 && k !== 3 : k !== 2 && k !== 4));
    for (const e of others) if (e !== screener) fill(e);
    return;
  }
  for (const e of rest) fill(e);
  if (sim.career) careerSpots(sim, h, mates);

  // Nobody stands and watches: every second or so somebody goes, most likely the man whose defender has lost him.
  if (cutter || play === "iso" || sim.playT < 60 || sim.n % 40 !== 0 || rimDist(h.x, h.y) > 36 || sim.ball.state !== "held") return;
  const roll = sim.rng.next();
  let who: Ent | null = null;
  let top = 0;
  const person = sim.career ? sim.me() : null;
  for (const e of rest) {
    const d = sim.ents[e.man];
    const r = rimDist(e.x, e.y);
    // A person's own player cuts when the person says so.
    if (e === person) continue;
    if (!d || d.side === e.side || r < 14 || dist(e, e.tx, e.ty) > 6) continue;
    // Overplayed (his man up on him or turned to the ball) is when a cutter goes; a shooter left alone stays put.
    const gap = Math.hypot(d.x - e.x, d.y - e.y);
    // (One who never stops running goes before anybody else, his man near him or not.)
    const sc = 12 - gap + (r - rimDist(d.x, d.y) < 3 ? 4 : 0) - (e.pl.a.tp - 72) * 0.08 + (e.pl.a.ath - 72) * 0.06 + (e.pl.way === "runs" ? 9 : 0) + (sim.opts.arcade?.like && !sim.career ? (e.pl.td.rim - 50) * 0.08 : 0);
    if (sc > top) {
      top = sc;
      who = e;
    }
  }
  if (who && roll < (who.pl.way === "runs" ? 0.7 : sim.human[side] ? 0.34 : 0.2)) {
    sim.startCut(who);
    return;
  }
  // Otherwise a wing and the corner under him trade places, which makes two defenders turn their heads.
  if (roll > 0.72) {
    const w = rest.find((e) => e.slot === 1 || e.slot === 2);
    const c = w && rest.find((e) => e.slot === w.slot + 2);
    if (w && c) {
      [w.slot, c.slot] = [c.slot, w.slot];
      for (const e of [w, c]) {
        const d = sim.ents[e.man];
        if (d && d.side !== e.side) d.late = Math.max(d.late, 8);
      }
    }
  }
}

/** How long a call off the ball stands, in steps. */
export const CALL_FOR = 150;

/**
 * Career: what the person's player asked for off the ball. A screen for him: the nearest big goes and stands in
 * his defender's way. Setting one himself: he is run to the ball handler's defender (until the stick says otherwise).
 */
function careerSpots(sim: HoopSim, h: Ent, mates: Ent[]) {
  const me = sim.me();
  if (!me || me === h || !mates.includes(me)) return;
  const d = sim.ents[me.man];
  if (sim.n - sim.asked.screen < CALL_FOR && d && d.side !== me.side) {
    const others = mates.filter((e) => e !== me && e.cut === 0);
    if (others.length) {
      // The biggest man within reach; he stands on the ball side of the defender, where the defender has to go.
      const s = others.reduce((a, b) => (b.pl.ht * 1.5 - dist(b, d.x, d.y) > a.pl.ht * 1.5 - dist(a, d.x, d.y) ? b : a));
      const len = Math.hypot(h.x - d.x, h.y - d.y) || 1;
      s.tx = d.x + ((h.x - d.x) / len) * 2.4;
      s.ty = d.y + ((h.y - d.y) / len) * 2.4;
      s.slot = -1;
    }
  }
  // (Popped off his screen: out to the arc on his side, until he is done with it.)
  if (bigOn(sim) && sim.bigAfter?.kind === "pop") {
    me.tx = CT.rimX + (me.x < CT.rimX ? -1 : 1) * 17;
    me.ty = CT.rimY + 17;
    me.slot = -1;
  }
  if (bigOn(sim) ? sim.myScreen : sim.n - sim.asked.pick < CALL_FOR) {
    const hd = sim.ents[h.man];
    if (hd && hd.side !== me.side) {
      // Beside the man on the ball, toward the middle of the floor.
      me.tx = hd.x + (h.x < CT.rimX ? 2.3 : -2.3);
      me.ty = hd.y + 0.4;
      me.slot = -1;
    }
  }
}

/** Career: his own screen is set (he is standing beside the man on the ball). Which way the ball handler should go to use it: −1, 1, or 0 for no screen. */
export function pickSide(sim: HoopSim, h: Ent, ux: number, uy: number): number {
  if (!sim.career || (bigOn(sim) ? !sim.myScreen || sim.myScreen.set < 0 : sim.n - sim.asked.pick >= CALL_FOR)) return 0;
  const me = sim.me();
  const hd = sim.ents[h.man];
  if (!me || me === h || !hd || Math.hypot(me.x - hd.x, me.y - hd.y) > 3.4 || Math.hypot(me.vx, me.vy) > 2.5) return 0;
  return (me.x - h.x) * uy - (me.y - h.y) * ux > 0 ? 1 : -1;
}

/** What a shot by `e` standing still would be worth in points, if he had the ball. */
export function worth(sim: HoopSim, e: Ent): number {
  const r = sim.readAt(e, Math.min(sim.openness(e), sim.openSoon(e) + 0.25), 0, 0);
  return r.base * worthOf(sim, r.three);
}

/** A computer ball handler: shoot a good look, find a better one, or go get one. */
export function cpuOffense(sim: HoopSim, side: 0 | 1) {
  const b = sim.ball;
  if (b.state !== "held") return;
  const h = sim.ents[b.holder]!;
  if (h.side !== side || h.act !== "idle") return;
  sim.ctrl[side] = h.i;
  const rng = sim.rng;
  // Call something at the top of the trip.
  if (sim.playT === 20 && sim.called !== sim.trips) {
    sim.called = sim.trips;
    const roll = rng.next();
    sim.setPlay(PLAYS[roll < 0.32 ? 0 : roll < 0.62 ? 1 : roll < 0.76 ? 2 : roll < 0.86 ? 3 : 4]!);
  }
  // In a Career game the computer plays with some pace: it attacks as if the clock were already part way down, sooner
  // with weaker shooters (who would wait all day for a look a pro would call good).
  const real = sim.clock / HZ;
  const left = sim.career && real > 5 ? Math.max(5, real - 7) : real;
  const d = sim.ents[h.man];
  const rim = rimDist(h.x, h.y);
  // Steer: at the rim, around his man on the side with more room.
  const ux = (CT.rimX - h.x) / (rim || 1);
  const uy = (CT.rimY - h.y) / (rim || 1);
  let side2 = h.slot === -2 ? -1 : 1;
  if (d && sim.n % 40 === 0) {
    // Go away from the defender's body, and toward the screen when one is set.
    const cross = (d.x - h.x) * uy - (d.y - h.y) * ux;
    side2 = cross > 0 ? 1 : -1;
    h.slot = side2 < 0 ? -2 : -3;
  }
  // Career: the person set a screen for him. Come off it, now.
  const pick = pickSide(sim, h, ux, uy);
  if (pick) {
    side2 = pick;
    h.slot = side2 < 0 ? -2 : -3;
    if (sim.drive < sim.n) sim.drive = sim.n + 80;
  }
  const blocked = d ? Math.hypot(d.x - h.x, d.y - h.y) < 4.2 && (d.x - h.x) * ux + (d.y - h.y) * uy > 0 : false;
  const bend = blocked ? 0.95 : 0.15;
  const cs = Math.cos(bend * side2);
  const sn = Math.sin(bend * side2);
  // Attack in bursts (more for slashers, always when his man is beaten or the clock is low); otherwise hold and look.
  const beaten = !!d && (d.stun > 3 || rimDist(d.x, d.y) > rim + 0.3);
  if (sim.n % 45 === 0) sim.drive = rng.next() < 0.14 + (h.pl.td.rim - 50) * 0.004 + (h.pl.a.ath - 70) * 0.003 + (h.pl.td.us - 50) * 0.004 + (sim.career ? 0.24 : 0) ? sim.n + 90 : 0;
  const settle = sim.playT < (sim.career ? 25 : 55) && sim.play !== "motion";
  // Bringing it up, or out on the break with nobody back: just go.
  const far = rim > 33;
  const go = far || (!settle && ((beaten && rim < 26) || left < 5 || sim.n < sim.drive || rim < 9));
  if (far && !blocked) {
    h.tx = h.x + ux * 10;
    h.ty = h.y + uy * 10;
    if (sim.n % 5 !== 0 || left > 2) return;
  }
  h.tx = go ? h.x + (ux * cs - uy * sn) * 8 : h.x;
  h.ty = go ? h.y + (ux * sn + uy * cs) * 8 : h.y;

  if (sim.n % 5 !== 0) return;
  // The ball just gets away sometimes (a travel, a pass into the seats): the engine's share of turnovers that
  // nobody steals, more for a loose handle. Only the computer does this; a person's mistakes are his own.
  if (rng.next() < 0.00042 * (1 + (72 - h.pl.a.hnd) * 0.025)) return sim.turnover("clock", null, null, "strip", true);
  const now = sim.peek(h);
  const open = now.spot === 0 ? sim.openness(h) : Math.min(sim.openness(h), sim.openSoon(h) + 0.12);
  // A jumper is judged by how open he will be when it leaves his hand, not when he starts it.
  const read = now.spot === 0 ? now : sim.readAt(h, open, Math.hypot(h.vx, h.vy), 0);
  const ev = read.base * worthOf(sim, read.three);
  // What the rest of the trip is worth if he keeps the ball moving: about a point early, less as the clock runs.
  // His share of the offense: a star takes looks a role player passes up, and the ball finds him.
  const use = (h.pl.td.us - 50) * 0.0045;
  // Early in a trip a team runs its stuff before settling for a jumper.
  const cont = clamp(0.5 + (left - 2) * 0.04, 0.5, 1.2) - use + (sim.playT < (sim.career ? 90 : 200) && now.spot !== 0 ? 0.14 : 0);
  const shoot = () => {
    const sigma = sim.opts.thumb?.[side] ?? null;
    sim.gather(h, sigma === null);
    if (sigma !== null && h.shot) h.shot.plan = Math.max(2, h.shot.ideal + Math.round(rng.normal() * sigma));
  };
  if (real < 1.9) return shoot();
  if (read.kind === "dunk") return shoot();
  if (read.spot === 0 && rim < 4.9) {
    if (open > -0.8 || left < 5 || rng.next() < 0.25) return shoot();
  } else if (read.three) {
    if (ev >= cont + 0.12 - (h.pl.td.t3 - 50) * 0.004 && open >= -0.5) return shoot();
  } else if (ev >= cont - 0.12 - (h.pl.a.mid - 75) * 0.006 - (rim < 10 ? 0.06 : 0) && open >= -0.45 && rng.next() < 0.3) return shoot();
  // Look for a better shot than his own.
  let best: Ent | null = null;
  let top = Math.max(ev + 0.12, cont - 0.05);
  // Career: the person's player. His teammates look for him as much as he has earned, and hear him call for it.
  const person = sim.career ? sim.me() : null;
  const calling = !!person && sim.n - sim.asked.ball < CALL_FOR;
  for (const m of sim.side(side)) {
    if (m === h) continue;
    const risk = sim.passRisk(h, m).p;
    if (risk > (m === person && calling && sim.career!.trust >= 70 ? 0.34 : 0.22)) continue;
    // A pass into the paint is the hardest one to complete and the first one a defense takes away.
    let w = worth(sim, m) * (rimDist(m.x, m.y) < 8 ? 0.8 : 1) - risk * 1.2 + (m.pl.td.us - 50) * 0.006;
    if (m === person) w += (sim.cred - 50) * 0.006 + (calling ? 0.22 + sim.cred * 0.002 : 0) + (m.cut > 0 && sim.beatHisMan(m) ? 0.3 : 0);
    if (w > top) {
      top = w;
      best = m;
    }
  }
  // He called for it and he is the best look: it comes now, not on the next beat.
  if (best && best === person && calling && sim.playT > 30 && h.caught > 20 && rng.next() < 0.3 + sim.cred * 0.004) return sim.throwBall(h, best.i);
  if (best && sim.playT > (sim.career ? 25 : 50) && h.caught > (sim.career ? 28 : 45) && sim.n % 20 === 0 && rng.next() < (sim.career ? 0.7 : 0.45)) return sim.throwBall(h, best.i);
  // Nothing there: put a move on his man now and then.
  if (d && blocked && h.cd === 0 && sim.playT > 40 && rng.next() < 0.16) {
    const lx = -uy * side2;
    const ly = ux * side2;
    sim.doMove(h, lx * 0.8 + ux * 0.5, ly * 0.8 + uy * 0.5);
  }
}

/** Team defense: stay between your man and the rim, sag toward the ball, help on a drive, contest, reach. */
export function defend(sim: HoopSim, side: 0 | 1) {
  const h = sim.handler();
  if (!h) return;
  const ds = sim.side(side);
  const on = sim.ents[h.man];
  const hr = rimDist(h.x, h.y);
  // Anybody driving gets a second body in his way before he is there, not after. It is also what leaves a teammate
  // open: the answer to help is the pass.
  const driving = hr < 15 && hr > 2 && (h.vx * (CT.rimX - h.x) + h.vy * (CT.rimY - h.y)) / hr > 6;
  const beaten = !!on && (driving || on.stun > 4 || rimDist(on.x, on.y) > hr + 0.4) && hr < 22;
  // The helper: whoever is nearest the rim (bigger and smarter counts) when the ball gets by its man.
  let helper: Ent | null = null;
  if (beaten) {
    let best = 1e9;
    for (const d of ds) {
      if (d === on || d.stun > 0) continue;
      const r = rimDist(d.x, d.y);
      const sc = r - d.pl.a.idf * 0.03 - d.pl.a.iq * 0.02;
      if (r < 16 && sc < best) {
        best = sc;
        helper = d;
      }
    }
  }
  const shooter = sim.ents.find((e) => e.side !== side && e.shot && e.shot.rel < 0) ?? null;
  const cover = sim.cover;
  const press = cover === "press";
  // Switching: when a teammate comes to screen the ball, the two defenders trade men.
  if (cover === "switch" && on && sim.n % 10 === 0) {
    for (const o of sim.side(side === 0 ? 1 : 0)) {
      if (o === h || Math.hypot(o.x - h.x, o.y - h.y) > 3.6) continue;
      const other = sim.ents[o.man];
      if (other && other !== on) {
        [o.man, h.man] = [on.i, other.i];
        on.man = o.i;
        other.man = h.i;
        break;
      }
    }
  }
  // Doubling: the next nearest defender goes at the ball too.
  let doubler: Ent | null = null;
  // Career: how hard this defense is keying on the person's player (0 when he isn't hurting it).
  const person = sim.career ? sim.me() : null;
  const keyed = person && person.side !== side ? sim.attention() : 0;
  const deny = sim.arc ? clamp(keyed * 1.6, 0, 1) : 0;
  // Harder trial: a big man with it inside gets two bodies.
  const tough = person && person.side !== side ? (sim.career!.tough ?? 0) : 0;
  const post = tough > 0 && !!sim.career!.post;
  if ((cover === "double" || (keyed > 0.5 && h === person && hr < 27) || ((post || !!sim.career?.stopper) && h === person && hr < 9 + 5 * tough)) && hr < 32) {
    let best = 1e9;
    for (const d of ds) {
      const dd = Math.hypot(d.x - h.x, d.y - h.y);
      if (d.man !== h.i && dd < best) {
        best = dd;
        doubler = d;
      }
    }
  }
  // Zone: two up top, three along the back, everyone leaning toward the ball; the nearest one takes the ball.
  const ZONE: [number, number][] = [[17, 21], [33, 21], [9, 9.5], [41, 9.5], [25, 8]];
  let zoneOn = null as Ent | null;
  if (cover === "zone") {
    let best = 1e9;
    ds.forEach((d, k) => {
      const z = ZONE[k] ?? ZONE[4]!;
      const dd = Math.hypot(z[0] - h.x, z[1] - h.y);
      if (dd < best) {
        best = dd;
        zoneOn = d;
      }
    });
  }
  // Harder trial: without the ball inside, the nearest man with nobody hot to watch leans in on him too.
  let crowder: Ent | null = null;
  if (post && person && h !== person && rimDist(person.x, person.y) < 12) {
    let best = 16;
    for (const d of ds) {
      const dd = Math.hypot(d.x - person.x, d.y - person.y);
      if (d.man !== h.i && d.man !== person.i && dd < best) {
        best = dd;
        crowder = d;
      }
    }
  }
  // Harder trial: help from the weak side. A second body between a big man and the rim, there before the pass is.
  let wall: Ent | null = null;
  if (WALL.on && post && person && rimDist(person.x, person.y) < WALL.near) {
    let best = 1e9;
    for (const d of ds) {
      const r = rimDist(d.x, d.y);
      if (d.man !== person.i && d !== doubler && d.man !== h.i && d.stun <= 0 && r < best) {
        best = r;
        wall = d;
      }
    }
    if (wall) crowder = null;
  }
  for (let k = 0; k < ds.length; k++) {
    const d = ds[k]!;
    // A person's defender is played for him until he steers; his buttons are always his own.
    const mine = sim.human[side] && sim.ctrl[side] === d.i;
    const auto = !mine || !sim.steering(side);
    // Arcade: the computer moves his feet when the thumb is off the stick, but his hands are his own.
    const hands = auto && !(mine && sim.arc);
    // Caught watching: he does what he was already doing for a beat.
    // (Nor does the man on him lose him for a beat when they are all watching him.)
    if (d.late > 0 && auto && !(deny > 0.5 && person && d.man === person.i) && d !== helper && d !== wall && !(shooter && shooter.man === d.i)) continue;
    const m: Ent | null = cover === "zone" ? (d === zoneOn ? h : null) : (sim.ents[d.man] ?? null);
    if (cover === "zone" && d !== zoneOn) {
      const z = ZONE[k] ?? ZONE[4]!;
      d.tx = z[0] + (h.x - z[0]) * 0.3;
      d.ty = z[1] + (h.y - z[1]) * 0.26;
    }
    if (!m && cover !== "zone") continue;
    if (m === h) {
      // On the ball: guard where he was a moment ago (quicker feet and better feel shorten the moment).
      const lag = clamp(9 - (d.pl.a.pdf - 70) * 0.16 - (d.pl.a.iq - 70) * 0.08, 3, 13);
      const [px, py] = headsOff(sim, h, d, sim.was(lag) ?? [h.x, h.y]);
      const r = rimDist(px, py) || 1;
      const far = r > 24 && h.pl.a.tp < 70 ? 2.2 : 0;
      // In the backcourt he waits for the ball out past the arc (pressure picks up full court).
      const gap = Math.max(clamp((3.3 - (d.pl.a.pdf - 70) * 0.022 + far + (hr < 9 ? -0.8 : 0)) * (press ? 0.74 : 1) * (h === person ? 1 - keyed * 0.2 : 1) * crowds(sim, h) * (stopping(sim, d, h) ? STOPPER.gap : 1), stopping(sim, d, h) ? 2.4 : 2.6, 6.5), press || comesOut(sim, h) ? 0 : r - 28);
      d.tx = px + ((CT.rimX - px) / r) * gap;
      d.ty = py + ((CT.rimY - py) / r) * gap;
      // Harder trial: dribbling straight into him can lose it (never while going round him or standing).
      if (tough && h === person && h.act === "idle" && d.stun <= 0 && sim.ball.state === "held") {
        const ax = d.x - h.x, ay = d.y - h.y, near = Math.hypot(ax, ay), speed = Math.hypot(h.vx, h.vy);
        if (near > 0 && near < 3 && speed > 4 && (h.vx * ax + h.vy * ay) / (speed * near) > 0.75 && sim.rng.next() < 0.01 * tough * clamp(1 + (d.pl.a.stl - fineOf(h.pl).hnd) * 0.03, 0.3, 2)) {
          sim.turnover("steal", h, d, "strip");
          return;
        }
      }
      // Reach for it now and then; good hands against a loose handle get there.
      if (hands && d.cd === 0 && d.stun <= 0 && h.act === "idle" && sim.ball.state === "held") {
        if (sim.rng.next() < (press ? 0.75 : 0.5)) {
          sim.doReach(d, false);
          if (sim.phase !== "live") return;
        } else d.cd = 95 + sim.rng.int(90);
      }
    } else if (m) {
      // Off the ball: on the line to the rim, pulled toward the ball; tighter on shooters, looser far from it.
      const r = rimDist(m.x, m.y) || 1;
      const ballDist = Math.hypot(m.x - h.x, m.y - h.y);
      const sag = clamp((ballDist > 20 ? 0.3 : 0.17) - (m.pl.a.tp - 72) * 0.006, 0.07, 0.42) * (press ? 0.35 : 1) * (m === person ? 1 - keyed * 0.7 : 1);
      d.tx = m.x + (CT.rimX - m.x) * sag + (h.x - m.x) * 0.14;
      d.ty = m.y + (CT.rimY - m.y) * sag + (h.y - m.y) * 0.14;
      if (r < 9) {
        // Guarding a big by the rim: front him toward the ball.
        d.tx = m.x + (h.x - m.x) * 0.1;
        d.ty = m.y + 1.6;
      }
      // Harder trial: a big man inside is fronted, his man between him and the ball.
      if (post && m === person && r < 12) {
        const b = ballDist || 1;
        d.tx = m.x + ((h.x - m.x) / b) * (1 + 1.2 * tough);
        d.ty = m.y + ((h.y - m.y) / b) * (1 + 1.2 * tough);
      }
      // Arcade career: hurt enough by him, they stop helping off him. His man is up on him, a hand between him and the ball: the way out is
      // to cut behind it, or to use somebody's screen.
      if (deny > 0 && m === person && r >= 9) {
        const b = ballDist || 1;
        const x = m.x + ((h.x - m.x) / b) * 2.3 + ((CT.rimX - m.x) / r) * 1.3;
        const y = m.y + ((h.y - m.y) / b) * 2.3 + ((CT.rimY - m.y) / r) * 1.3;
        d.tx += (x - d.tx) * deny;
        d.ty += (y - d.ty) * deny;
      }
    }
    if (d === wall && person) {
      const r = rimDist(person.x, person.y) || 1;
      d.tx += (person.x + ((CT.rimX - person.x) / r) * Math.min(WALL.off, r * 0.7) - d.tx) * tough;
      d.ty += (person.y + ((CT.rimY - person.y) / r) * Math.min(WALL.off, r * 0.7) - d.ty) * tough;
    }
    if (d === crowder && person) {
      d.tx += (person.x - d.tx) * 0.6 * tough;
      d.ty += (person.y + 1.5 - d.ty) * 0.6 * tough;
    }
    if (d === doubler) {
      d.tx = h.x + (d.x - h.x) * 0.12;
      d.ty = h.y + (d.y - h.y) * 0.12 - 0.8;
    }
    if (d === helper) {
      const r = hr || 1;
      d.tx = CT.rimX + ((h.x - CT.rimX) / r) * Math.min(4, hr * 0.5);
      d.ty = CT.rimY + ((h.y - CT.rimY) / r) * Math.min(4, hr * 0.5);
    }
    if (sim.arc && !mine && playing2(sim) && hr < 24) {
      // (Made up his mind to take a charge, he goes there and stands, whoever else is needed, and doesn't jump.)
      const at = d === helper || sim.arc.plant.e === d.i ? plants(sim, h, d) : null;
      if (at) {
        [d.tx, d.ty] = at;
        d.react = -1;
        d.hands = 0;
        continue;
      }
    }
    // Nobody guards a man seventy feet from the basket: the defense gets back and picks him up as he comes over
    // half court (the ball a few steps sooner). A press is the one coverage that goes and gets him.
    if (sim.game && !press) d.ty = Math.min(d.ty, d === on ? 41 : 33);
    // A shot is going up near him: close out, and leave the floor when he has read it.
    if (shooter && shooter.shot) {
      const near = Math.hypot(d.x - shooter.x, d.y - shooter.y);
      if (near < 9 && (m === shooter || d === helper || near < 5 || mine)) {
        const r = rimDist(shooter.x, shooter.y) || 1;
        d.tx = shooter.x + ((CT.rimX - shooter.x) / r) * 2.7;
        d.ty = shooter.y + ((CT.rimY - shooter.y) / r) * 2.7;
        if ((hands || (d.hands > 0 && !sim.arc)) && d.react === 0 && d.jump === 0 && d.stun <= 0 && near < 5.2) {
          d.jump = 28;
          d.react = -1;
          if (sim.arc) {
            d.big = arcTime(sim, d);
            sim.takeOff(d);
          }
        }
      }
    }
  }
}

/** A shot is up: the defense finds a body and boxes out, the offense's big men go to the glass, the guards get back. */
export function crash(sim: HoopSim) {
  const b = sim.ball;
  const falling = sim.reb && b.state === "loose";
  const off = sim.side(0);
  // The two tallest go to the glass, and anyone who lives there.
  const tall = [...off].sort((x, y) => y.pl.ht - x.pl.ht).slice(0, 2);
  for (const e of sim.ents) {
    if (e.act === "shoot") continue;
    const mine = sim.human[e.side] && sim.ctrl[e.side] === e.i;
    const auto = !mine || !sim.steering(e.side);
    const near = Math.hypot(e.x - b.x, e.y - b.y);
    if (e.side === 1) {
      const m = sim.ents[e.man];
      const mx = m ? m.x : CT.rimX;
      const my = m ? m.y : 20;
      const r = rimDist(mx, my) || 1;
      // Between his man and the rim, no deeper than a step off it.
      const k = clamp(1 - 4.5 / r, 0.15, 0.6);
      e.tx = mx + (CT.rimX - mx) * k;
      e.ty = my + (CT.rimY - my) * k;
    } else if ((tall.includes(e) || e.pl.a.orb >= 78) && rimDist(e.x, e.y) < 17) {
      e.tx = CT.rimX + (e.x < CT.rimX ? -3.5 : 3.5);
      e.ty = CT.rimY + 3.5;
    } else {
      e.tx = e.x;
      e.ty = Math.max(e.y, 27);
    }
    if (falling && near < 11 && (e.side === 1 || ((tall.includes(e) || e.pl.a.orb >= 78) && near < 8) || near < 4)) {
      // Go get it, and go up as it comes into reach (the better rebounders read it sooner).
      e.tx = b.x;
      e.ty = b.y;
      const rate = e.side === 0 ? e.pl.a.orb : e.pl.a.drb;
      const window = (e.pl.ht / 12) * 1.3 + 2.1 + (rate - 70) * 0.02;
      if (auto && near < 2.9 && b.vz < 0 && b.z < window && e.jump === 0 && e.stun <= 0) e.jump = 28;
    }
  }
}
