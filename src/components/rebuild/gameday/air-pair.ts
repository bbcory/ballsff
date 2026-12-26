/**
 * The defender's moves and two men up for one ball, as they are played (CATCH.md): one of these belongs to each man of free football (air-men.ts). For a contact it asks
 * which drawing is his (two-up.ts, defend-choice.ts) and keeps that drawing on the contact's own clock, from his press to his feet on the grass. It decides nothing.
 */
import type { Man } from "@/lib/rebuild/play/air";
import type { Contact } from "@/lib/rebuild/play/contact";
import { chooseDefend, type DefendChosen, onIt } from "./defend-choice";
import { CONTACT, DOWN, ducks, frameAt, twoFor } from "./two-up";

/** What it needs of a man in the picture (Rig). */
export interface Played {
  readonly doing: string;
  show(id: string, o: { flip?: boolean; in?: number; out?: number; hold?: boolean; top?: boolean }): boolean;
  /** Puts what he is doing at this frame of it (30 a second). True: that was its end. */
  frame(f: number): boolean;
  quit(out?: number): void;
}
/** Which of these are made with both hands. */
const BOTH = new Set(["twOver", "twBack", "dfWall", "dfPick"]);
/** He has it at the end of these; in all the others he hasn't. The picture must never say the other thing. */
const GOT = (id: string) => /^(twOver|twBack|dfPick)/.test(id);
/** Frames of a drawing in one picture, at the most. */
const MOST = 1;
/** On the grass he is his own again this many frames after his feet are down, if he wants on: his knees have given by then. */
const GIVES = 2;

interface Plan {
  /** What it was chosen for: his contact and the other man's. */
  key: string;
  id: string;
  flip: boolean;
  /** One of a pair, and the way he is turned in it. */
  two: boolean;
  face: number | null;
  t: number;
  press: number | null;
  lands: number;
  /** The frame his hand is on it. */
  at: number;
  on: boolean;
  /** Chosen so that his hand is on it. */
  hand: boolean;
}

export class PairMan {
  private plan: Plan | null = null;
  private key = "";
  private brought = -1;
  /** He has let the man go already, for this ball. */
  private gone = false;
  private turns = 0;
  /** The frame he was at. */
  private at = 0;
  private last: string[] = [];
  /** What he caught his last two balls with: not the same again, he goes up for it by himself then (air-men.ts), with the other man still in his part. */
  avoid: readonly string[] = [];
  /** Feels B and C: beaten clearly he goes down on his back (two-up.ts MOSSED). */
  falls = false;
  /** What a defender makes of the contact he is in, when it isn't a pair: one of these, or (its id begins with "ct") a catch for air-men.ts to make. */
  alone: DefendChosen | null = null;

  /** He is in one of these now. */
  get on(): boolean {
    return !!this.plan?.on;
  }
  /** With the other man: they have each other already. */
  get two(): boolean {
    return !!this.plan?.on && this.plan.two;
  }
  /** Mossed: he goes down in it and stays there until the game wants him up (stage3d.ts, airborne). */
  get lies(): boolean {
    return !!this.plan?.on && this.plan.id.startsWith("moss");
  }
  /** The way he has to be turned for the two of them to fit, until they are down. */
  get face(): number | null {
    return this.plan?.on && this.at < DOWN ? this.plan.face : null;
  }
  /** The hand that goes for the ball in it (0 left, 1 right, null both); undefined: he is in none, whatever the rules say. */
  get one(): 0 | 1 | null | undefined {
    const p = this.plan;
    return !p?.on || p.id === "lnUnder" ? undefined : BOTH.has(p.id) ? null : p.flip ? 0 : 1;
  }
  clear() {
    this.plan = this.alone = null;
    this.key = "";
  }

  /** He isn't in it any more (another corner has the next ball): what he was in is played to its end, and then he is free of it. */
  away(r: Played, now: number) {
    const p = this.plan;
    this.key = "";
    if (!p?.on || r.doing !== p.id) return void (this.plan = null);
    const told = p.press === null ? p.at + (now - p.t) * 30 : frameAt(p.t - now, p.t - p.press, p.id, p.lands - p.t);
    this.at = Math.max(this.at, Math.min(this.at + MOST, told));
    if (r.frame(this.at) && !this.lies) (this.plan = null), r.quit();
  }

  /** The ball is decided and the rules have him give way (`yields`): off the man at once, arms and all, while his legs take him aside. */
  private letsGo(r: Played, m: Man, foe: Man | null): boolean {
    if (!m.yields) return (this.gone = false);
    if (this.gone || m.leap || m.down > 0 || (this.plan?.on && this.at < DOWN + 1)) return false;
    this.gone = true;
    // (Only with somebody there to let go of; and nobody claps his hands lying down, or out of a dive.)
    if (!foe || Math.hypot(foe.x - m.x, foe.y - m.y) > 0.8 * m.tall || (r.doing && !/^(tw|df|au|ab|sw)/.test(r.doing))) return false;
    this.plan = null;
    // (Drawn with the man on his right.)
    const right = (foe.x - m.x) * Math.cos(m.dir) - (foe.y - m.y) * Math.sin(m.dir) >= 0;
    return r.show(this.turns++ % 2 ? "twMissed" : "twLetGo", { flip: !right, top: true, in: 0.09, out: 0.3 });
  }

  /** Once a picture. `foe` = the other man, if there is one near. `bring` = has the rules move him. True: he is in one of these. */
  step(r: Played, m: Man, foe: Man | null, now: number, bring?: (dx: number, dy: number) => void): boolean {
    if (this.letsGo(r, m, foe)) return false;
    this.choose(m, foe, now, bring);
    const p = this.plan;
    if (!p) return false;
    // (Something else has him: a bump, a fall. What comes after that is settled anew.)
    if (p.on && r.doing !== p.id) return (this.plan = null), false;
    const told = p.press === null ? p.at + (now - p.t) * 30 : frameAt(p.t - now, p.t - p.press, p.id, p.lands - p.t);
    // (It never goes back, and never on faster than an arm: the ball may be settled anew while he is up there.)
    const f = p.on ? Math.max(this.at, Math.min(this.at + MOST, told)) : told;
    if (!p.on) {
      if (f < 0) return false;
      // (Late into it: the less there is left, the quicker, but never at once.)
      r.show(p.id, { flip: p.flip, in: r.doing.startsWith("ld") ? 0.18 : p.press === null ? 0.11 : f > 1.5 ? (p.id === "dfBack" ? 0.18 : GOT(p.id) ? 0.1 : 0.15) : /^(df|tw|sw|ab)/.test(r.doing) ? 0.1 : 0.08, out: 0.2, hold: true });
      if (r.doing !== p.id) return (this.plan = null), false;
      p.on = true;
      this.last.unshift(p.id);
      this.last.length = Math.min(this.last.length, 6);
    }
    this.at = Math.max(0, f);
    const over = r.frame(this.at), wants = Math.hypot(m.vx, m.vy) > 1.8 || Math.hypot(...m.stick) > 0.15;
    if (this.lies && !m.leap) return true;
    if (over || (!m.leap && wants && f > (p.press === null ? p.at + 6 : DOWN + GIVES))) {
      this.plan = null;
      r.quit(0.12);
      return false;
    }
    return true;
  }

  private choose(m: Man, foe: Man | null, now: number, bring?: (dx: number, dy: number) => void) {
    const c = m.contact, fc = foe?.contact ?? null, key = `${c?.n ?? 0}.${fc?.n ?? 0}`;
    if (key === this.key) return;
    this.key = key;
    // (It is over, or there is nothing new for him: what he is in goes on to its end.)
    if (!c) {
      if (this.plan?.on || !fc || !foe || m.leap || m.down > 0 || now >= fc.t) return;
      // Somebody goes over the top of him.
      const left = fc.t - now, d = ducks(fc, { x: m.x + m.vx * left, y: m.y + m.vy * left, dir: m.dir, speed: Math.hypot(m.vx, m.vy) }, m.tall);
      this.plan = d && { key, id: d.id, flip: d.flip, two: false, face: null, t: fc.t, press: null, lands: fc.t, at: d.frame, on: false, hand: false };
      return;
    }
    if (now >= c.t) return;
    // (That ball comes down when he is on the grass again: this jump goes on as it was.)
    if (this.plan?.on && this.plan.press !== null && (c.t > this.plan.lands || now > this.plan.t) && GOT(this.plan.id) === (c.ends === "caught")) return;
    const two = fc && twoFor(c, fc, m.tall, undefined, this.falls), pair = two && two.find((x) => x.who === m.id), mine = pair && this.avoid.includes(pair.id) && GOT(pair.id) && !(this.plan?.on && this.plan.id === pair.id) ? null : pair;
    const alone = (this.alone = !mine && m.side === "d" ? chooseDefend(c, this.last) : null), id = mine?.id ?? alone?.id;
    // (A catch on his feet is a catch, a defender's too: air-men.ts.)
    if (id?.startsWith("ct")) this.last.unshift(id);
    if (!id || id.startsWith("ct")) {
      // (What he has begun he goes on with, by the new times, unless it shows another end than it is going to have for him.)
      const p = this.plan, fine = !!p?.on && c.stance === "jump" && p.press !== null && GOT(p.id) === (c.ends === "caught") && !(m.side === "d" && onIt(c) && !p.hand);
      return void (this.plan = fine ? { ...p!, key, t: c.t, lands: c.lands ?? p!.lands } : null);
    }
    const up = c.stance === "jump", was = this.plan;
    if (was?.on && up && was.press !== null) {
      // Settled anew while he is up there. The same end for him: he goes on with what he has begun. And with hardly any time left nobody begins something else.
      // (Not when his hand ought to be on it now: the one he is in may be going somewhere else.)
      const like = GOT(was.id) === GOT(id) && !(onIt(c) && !was.hand), late = c.t - now < 0.08;
      if ((like && (late || (!mine && !was.two))) || (mine && was.two && was.id === id)) return void (this.plan = { ...was, key, t: c.t, lands: c.lands ?? was.lands });
    }
    const same = was?.on && was.id === id && was.flip === (mine ?? alone)!.flip;
    this.plan = { key, id, flip: (mine ?? alone)!.flip, two: !!mine, face: mine ? mine.face : null, t: c.t, press: up ? (c.press ?? c.at) : null, lands: c.lands ?? c.t + (DOWN - CONTACT) / 30, at: alone?.frame ?? CONTACT, on: !!same, hand: onIt(c) };
    if (!bring || this.brought === c.n) return;
    this.brought = c.n;
    if (mine) bring(...mine.bring);
    else if (alone && onIt(c)) {
      const [s, k] = [Math.sin(c.body.dir), Math.cos(c.body.dir)], { ahead, right } = alone.left;
      bring((s * ahead + k * right) * m.tall, (k * ahead - s * right) * m.tall);
    }
  }
}
