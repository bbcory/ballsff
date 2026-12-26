/** Football: which moments of a down are heard, from where, and how hard (ear.ts says how often). It only reads the game. */
import type { Ent, PlaySim } from "@/lib/rebuild/play/sim";
import type { Rand } from "./bodies";
import { Ear, STREET, type Venue } from "./ear";

/** Yards a second: he has got going. */
const GOING = 5.5;
/** From the hit to the ground, in seconds. */
const TO_GROUND = 0.34;
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

export class FootEar extends Ear {
  private stone: boolean;
  private feetWas = 0;
  private yards = 0;
  constructor(venue: Venue, roll?: Rand) {
    super(venue, roll);
    this.stone = STREET[venue];
  }
  private at(e: Ent | undefined | null) {
    return e ? this.see(e.x, e.y) : undefined;
  }
  private man(s: PlaySim, id: string | null | undefined) {
    return id ? s.byId.get(id) : undefined;
  }
  /** Two men meeting: harder the faster they came together. */
  private hit(s: PlaySim, a: Ent | undefined, b: Ent | undefined, least: number) {
    const v = a && b ? Math.hypot(a.vx - b.vx, a.vy - b.vy) : 5;
    const k = Math.max(least, clamp01((v - 2) / 9));
    this.say(
      k > 0.75 ? "padsHard" : k > 0.35 ? "pads" : "padsSoft",
      0.24 + 0.4 * k,
      this.at(b ?? a) ?? this.see(s.ball.x, s.ball.y),
    );
  }
  private ground(w: { pan: number; near: number } | undefined, vol: number, late = TO_GROUND) {
    this.say(this.stone ? "fallStone" : "turf", vol, w, late);
  }
  /** Nobody within three yards of him but the man who brought him down: a tackle in the open. */
  private open(s: PlaySim, on: Ent, by: Ent | undefined) {
    return (
      s.ents.filter((e) => e !== on && e !== by && Math.hypot(e.x - on.x, e.y - on.y) < 3)
        .length === 0
    );
  }

  /** One word from the down. `onD` = the person is on defense (the crowd is theirs), `me` = the man they have. */
  event(e: string, s: PlaySim, onD: boolean, me: string | null) {
    const [word = "", a, b] = e.split(":");
    const him = this.man(s, me);
    const ball = this.see(s.ball.x, s.ball.y);
    if (word === "snap") {
      this.say("leather", 0.16, ball);
      this.say("line", 0.26, ball, 0.2);
      this.yards = 0;
    } else if (word === "catch" && a === undefined) this.say("leather", 0.34, ball);
    else if (word === "handoff") this.say("leather", 0.12, ball);
    else if (word === "throw") this.stir = Math.min(1, this.stir + 0.12);
    // His own feet: a cut you can see him make.
    else if (["juke", "spin", "ankles", "cut", "dodge", "drive"].includes(word))
      this.say(this.stone ? "shoe" : "scuff", 0.12, this.at(him) ?? ball);
    else if (
      word === "stiff" ||
      word === "wrap" ||
      word === "shed" ||
      (word === "jam" && !e.endsWith(":miss")) ||
      word === "fit"
    )
      this.say("padsSoft", 0.2, this.at(him) ?? ball);
    else if (word === "dive" || word === "lunge") this.ground(this.at(him) ?? ball, 0.24, 0.42);
    else if (word === "strip" || word === "swat") this.say("hands", 0.1, this.at(him) ?? ball);
    else if (word === "ko") {
      const on = this.man(s, e.split(":")[3]);
      this.say("padsHard", 0.8, this.at(on) ?? ball);
      this.ground(this.at(on) ?? ball, 0.42, 0.45);
      this.crowd("ooh", 1.1, 0.18);
    } else if (word === "bighit") this.say("padsHard", 0.66, this.at(this.man(s, b)) ?? ball);
    else if (word === "truck" || word === "broken") this.say("pads", 0.46, ball);
    else if (word === "pancake" || word === "chop") {
      this.say("pads", 0.42, this.at(this.man(s, a)) ?? ball);
      this.ground(this.at(this.man(s, a)) ?? ball, 0.28);
    } else if (word === "fire") this.crowd("cheer", 0.8);
    else if (word === "pick") {
      this.say("leather", 0.36, ball);
      this.crowd(onD ? "roar" : "groan");
    } else if (word === "fumble") {
      this.say("ballTurf", 0.3, ball, 0.25);
      this.crowd(onD ? "roar" : "ooh");
    } else if (["pass", "run", "sack", "td", "int", "fum", "inc", "away"].includes(word))
      this.over(word, s, onD, ball);
  }

  /** The down is over. */
  private over(word: string, s: PlaySim, onD: boolean, ball: { pan: number; near: number }) {
    const r = s.result;
    if (!r) return;
    const yards = r.yards;
    if (word === "inc" || word === "away") {
      // Everybody can see it: the ball hits the ground, and that is all.
      if (r.note !== "Out of bounds")
        this.say(this.stone ? "stoneSoft" : "ballTurf", 0.24, ball, 0.08);
      return;
    }
    if (word === "td") {
      this.crowd(onD !== (r.kind === "int" || r.kind === "fum") ? "groan" : "roar");
      return;
    }
    const by = this.man(s, r.by);
    const on =
      word === "int" || word === "fum"
        ? this.man(s, s.ball.held)
        : word === "sack"
          ? s.qb
          : (this.man(s, s.ball.held) ?? this.man(s, r.target));
    const out = r.note === "Out of bounds";
    if (!out) {
      this.hit(s, by, on, word === "sack" ? 0.6 : 0);
      this.ground(this.at(on) ?? ball, 0.3);
    }
    // The whistle: once they are down, for a tackle in the open past the line, a sack, or the ball changing hands. Not in a pile, not out of bounds.
    if (
      !this.stone &&
      !out &&
      (word === "sack" ||
        word === "int" ||
        word === "fum" ||
        (yards >= 4 && on && this.open(s, on, by)))
    )
      this.say("whistle", 0.1, undefined, 0.75);
    const good = onD ? word === "sack" || yards < 0 : yards >= 10;
    const bad = onD ? yards >= 20 : word === "sack";
    if (word === "int" || word === "fum") return;
    if (good) this.crowd(word === "sack" || yards >= 25 ? "cheer" : "clap", 1, 0.25);
    else if (bad) this.crowd("groan", 0.8, 0.3);
  }

  /** Once a drawn frame: `me` = the man the person has, `down` = which of his feet are on the ground in the picture (−1 = it doesn't say). */
  frame(s: PlaySim, me: string | null, down: number, dt: number) {
    this.calm(dt);
    if (dt <= 0) return;
    const m = this.man(s, me);
    if (m && down >= 0 && (s.phase === "run" || s.phase === "ret") && s.ball.held === me) {
      const v = Math.hypot(m.vx, m.vy);
      // (Only with the ball and away: every step of every down was 700 sounds a game.)
      if (down & ~this.feetWas && v > GOING)
        this.say(this.stone ? "shoe" : "cleat", 0.07 + 0.05 * clamp01((v - GOING) / 4), this.at(m));
      this.feetWas = down;
    }
    // A man loose with the ball lifts the place as he goes.
    if (s.phase === "run" || s.phase === "ret") {
      if (s.ball.y > this.yards) this.yards = s.ball.y;
      this.stir = Math.max(this.stir, clamp01((this.yards - 6) / 30));
    }
  }
}
