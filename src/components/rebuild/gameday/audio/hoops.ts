/** Basketball: which moments of a game are heard, from where, and how hard (ear.ts says how often). It only reads the game. */
import { MOVES, type Ent, type Ev, type HoopSim } from "@/lib/rebuild/nba/play/sim";
import type { Rand } from "./bodies";
import { Ear, STREET, type Venue } from "./ear";

/** The moves that change hands low and quick. */
const CROSS = new Set(["cross", "between", "behind", "spin"]);
/** Feet a second: a run, flat out. */
const RUN = 14;
/** How near another man's dribble has to be to his own man to be heard, in feet. */
const NEAR = 9;
/** From being knocked over to the floor, in seconds: the falls are drawn with it 7 to 10 frames of 30 in (arcade_falls.py). */
const TO_FLOOR = 0.28;

export class HoopEar extends Ear {
  private vel = new Map<number, [number, number]>();
  /** The man the person has. */
  private mine = -1;
  private made = -99;
  /** When the ball was last taken off somebody. */
  private took = -9;
  private stone: boolean;
  private countAt = 0;
  constructor(venue: Venue, roll?: Rand) {
    super(venue, roll);
    this.stone = STREET[venue];
  }
  /** A man on what is under him there. */
  private get fall() {
    return this.stone ? "fallStreet" : "fallWood";
  }

  private at(e: Ent | undefined) {
    return e ? this.see(e.x, e.y) : undefined;
  }
  private bounceOf(how: "Hard" | "Soft" | "Cross") {
    return `${this.stone ? "stone" : "wood"}${how}` as const;
  }

  /** A dribble has met the floor in the picture. `me` = the man the person has. */
  bounce(s: HoopSim, me: number) {
    const e = s.ball.state === "held" ? s.ents[s.ball.holder] : undefined;
    if (!e) return;
    this.mine = me;
    // (Just taken off somebody: that is what is heard, not the new man's first dribble on top of it.)
    if (this.now - this.took < 0.25) return;
    // (Another man's only when it is at his own man's feet: the one he is guarding.)
    const m = s.ents[me];
    if (e.i !== me && (!m || Math.hypot(e.x - m.x, e.y - m.y) > NEAR)) return;
    const v = Math.hypot(e.vx, e.vy);
    const hard = e.mv > 0 ? 1 : clamp01((v - 3) / RUN);
    const how = e.mv > 0 && CROSS.has(MOVES[e.mk] ?? "") ? "Cross" : hard > 0.45 ? "Hard" : "Soft";
    this.say(this.bounceOf(how), (0.2 + 0.2 * hard) * (e.i === me ? 1 : 0.6), this.at(e));
  }

  events(s: HoopSim, evs: readonly Ev[], home = 0) {
    for (const ev of evs) this.event(s, ev, home);
  }
  private event(s: HoopSim, ev: Ev, home: number) {
    // (At a street court everybody by the fence likes a good play, whoever makes it.)
    const ours = (i: number) => this.stone || (s.ents[i]?.team ?? 0) === home;
    const people = s.mode === "half";
    const hoop = this.see(25, 5.25);
    const close = s.game && !s.park && s.q >= 4 && Math.abs(s.score[0] - s.score[1]) <= 6;
    if (ev.k === "bounce") {
      if (ev.v > 4)
        this.say(
          this.bounceOf(ev.v > 12 ? "Hard" : "Soft"),
          0.12 + 0.2 * clamp01(ev.v / 22),
          this.see(s.ball.x, s.ball.y),
        );
    } else if (ev.k === "catch") {
      // (Into his own hands. The rest of the passing is seen; heard, it was 130 slaps a game.)
      if (ev.e === this.mine) this.say("hands", 0.14, this.at(s.ents[ev.e]));
    } else if (ev.k === "tip") this.say("hands", 0.22, this.at(s.ents[ev.by]));
    else if (ev.k === "make" || (ev.k === "ft" && ev.made && s.n - this.made > 12)) {
      this.made = s.n;
      const big = ev.k === "make" && (ev.kind === "dunk" || !!ev.oop || ev.over !== undefined);
      const chain = this.venue === "cage";
      if (ev.k === "make" && ev.kind === "dunk") {
        this.say("dunk", 0.62, hoop);
        // (The fence behind the Cage's basket shakes with it in the picture.)
        if (chain) this.say("chainFence", 0.13, hoop, 0.12);
      } else if (ev.k === "ft" || ev.swish) this.say(chain ? "chainNet" : "swish", 0.4, hoop);
      else if (chain) {
        this.say("rim", 0.28, hoop);
        this.say("chainNet", 0.32, hoop, 0.11);
      } else this.say("rimNet", 0.36, hoop);
      if (!people || ev.k === "ft") return;
      if (ours(ev.e))
        this.crowd(
          big
            ? ev.over !== undefined || ev.oop
              ? "roar"
              : "cheer"
            : ev.pts === 3
              ? "cheer"
              : "clap",
          close ? 1.15 : big ? 1 : 0.8,
          // (After the rim, and the fence behind it: not on top of them.)
          big ? 0.3 : 0.16,
        );
      else if (close && (big || ev.pts === 3)) this.crowd("groan", 0.8);
    } else if (ev.k === "miss" || (ev.k === "ft" && !ev.made && s.n - this.made > 12)) {
      this.made = s.n;
      if (ev.k === "ft" || !ev.air) this.say("rim", 0.42, hoop);
      if (ev.k === "miss" && people && close && ours(ev.e)) this.crowd("ooh", 0.8);
    } else if (ev.k === "glass") this.say("glass", 0.4, hoop, ev.hit / 60);
    else if (ev.k === "block") {
      this.say("hands", 0.5, this.at(s.ents[ev.by]));
      if (people && ours(ev.by)) this.crowd(ev.chase || ev.how === "pin" ? "roar" : "cheer");
    } else if (ev.k === "steal") {
      // (Off a man's dribble, or out of the air: two different things to have happened to him. Louder when his own man is in it.)
      this.took = this.now;
      const his = ev.e === this.mine || ev.by === this.mine;
      this.say(
        ev.how === "strip" ? "taken" : "pickedOff",
        his ? 0.6 : 0.38,
        this.at(s.ents[ev.by]),
      );
      if (people && ours(ev.by)) this.crowd("cheer", 0.8, 0.3);
    } else if (ev.k === "down") {
      if (ev.how === "stumble") this.say("squeak", 0.09, this.at(s.ents[ev.e]));
      else {
        // (Spun round, he stays on his feet: his shoes, not his back.)
        if (ev.how === "spun") this.say("shoe", 0.2, this.at(s.ents[ev.e]), 0.1);
        else this.say(this.fall, 0.4, this.at(s.ents[ev.e]), TO_FLOOR);
        if (people)
          this.crowd(
            ours(ev.by) ? (ev.how === "ankles" ? "ooh" : "roar") : "ooh",
            1,
            TO_FLOOR + 0.16,
          );
      }
    } else if (ev.k === "dive") this.say(this.fall, 0.3, this.at(s.ents[ev.e]), TO_FLOOR);
    else if (ev.k === "clock") {
      // (The table's horn when the clock beats them; the whistle when he throws it away. Both are words on the screen just then.)
      if (ev.lost) this.whistle(0.1);
      else if (!s.park) this.say("horn", 0.15);
    } else if (ev.k === "foul" || ev.k === "charge") {
      if (ev.k === "charge") this.say(this.fall, 0.34, this.at(s.ents[ev.by]), TO_FLOOR);
      // (In the park nobody has a whistle.)
      // Nor is it blown for a bump that is played on (non-stop basketball, no free throws): a whistle nobody stops for is what sounds random.
      if (ev.k === "charge" || ev.shots > 0 || s.phase !== "live")
        this.whistle(ev.k === "charge" ? TO_FLOOR + 0.25 : 0.06);
    } else if (ev.k === "period" || ev.k === "final") {
      if (!s.park) this.say("horn", 0.2);
      if (ev.k === "final" && people && (this.stone || s.score[0] > s.score[1]))
        this.crowd("roar", 1, 0.5);
    }
  }
  private whistle(late: number) {
    if (!this.stone) this.say("whistle", 0.13, undefined, late);
  }

  /** Once a drawn frame. `down` = which of his feet are on the floor in the picture (1 right, 2 left), −1 = the picture doesn't say. */
  frame(s: HoopSim, me: number, down: number, dt: number) {
    this.calm(dt);
    this.mine = me;
    if (dt <= 0) return;
    for (const e of s.ents) {
      const was = this.vel.get(e.i);
      // (A quarter of the way each frame at 60: what he has been doing for the last few hundredths of a second.)
      const k = 1 - Math.exp(-dt * 11);
      if (!was) {
        this.vel.set(e.i, [e.vx, e.vy]);
        continue;
      }
      // A hard stop or cut on clean boards: only from a run, and only now and then for the others.
      const turn = Math.hypot(e.vx - was[0], e.vy - was[1]);
      if (
        !this.stone &&
        turn > 13 &&
        Math.hypot(was[0], was[1]) > RUN * 0.8 &&
        e.z < 0.1 &&
        e.i === me
      )
        this.say("squeak", 0.07, this.at(e));
      was[0] += (e.vx - was[0]) * k;
      was[1] += (e.vy - was[1]) * k;
    }
    // The murmur follows the game: up as the ball gets near the rim late in a close one.
    if (s.game && !s.park && s.q >= 4 && Math.abs(s.score[0] - s.score[1]) <= 6)
      this.stir = Math.max(this.stir, 0.35);
  }

  /** The last seconds on his own shot clock (`left` as the board shows it): three soft taps, no more. */
  count(left: number, his: boolean) {
    if (his && left > 0 && left <= 3 && left !== this.countAt) this.say("tap", 0.13);
    this.countAt = left;
  }
}
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
