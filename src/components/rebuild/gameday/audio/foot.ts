/** Football: which moments of a down are heard, from where, and how hard (ear.ts says how often). It only reads the game. */
import { FIELD_W } from "@/lib/rebuild/play/design";
import type { Ent, PlaySim } from "@/lib/rebuild/play/sim";
import { RISE, RUSH, type Rand, type SoundId } from "./bodies";
import { SWITCHES } from "./switches";
import { Ear, STREET, type Venue, type Where } from "./ear";

/** The share of his own top speed that counts as flat out: only then are his steps heard. */
const FLAT_OUT = 0.93;
/** From the hit to the ground, in seconds. */
const TO_GROUND = 0.34;
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

/** From this much of a turn he plants for it (1 − the cosine: about 55 degrees). */
const HARD = 0.43;
/** Seconds between two "ohh"s, at the least. */
const GASP = 14;
/** The words of play/air.ts. */
const AIR = new Set(["up", "rise", "hands", "bump", "land", "ball"]);
/** A man as far as hearing him goes. */
export interface Flyer {
  x: number;
  y: number;
  side: "o" | "d";
  vx?: number;
  vy?: number;
  /** With which hands he has it (play/contact.ts), and when he starts to get up. */
  contact?: { readonly hands: "both" | "left" | "right" } | null;
  ground?: { readonly from: number } | null;
}
/** His own man, as far as his feet go. */
export interface Mover {
  id: string;
  vx: number;
  vy: number;
  top: number;
  up: number;
  down: number;
  /** Where the thumb wants him: a direction, 0 to 1 long. */
  stick?: readonly [number, number] | undefined;
}
/** The ball on its way (play/air.ts), and the clock it goes by. */
export interface Coming {
  t: number;
  held: string | null;
  dead: boolean;
  ball: { x: number; y: number; loose: boolean; aim: { x: number; y: number; t: number } } | null;
}
/** From the touch to the word TOUCHDOWN, when it comes right after (catch-hits.ts `HIT.word`), in seconds. */
const AFTER = 0.5;
/** So long before the ball is there nobody makes a sound (seconds): only the ball itself. */
const BREATH = 0.42;
/** How a catch feels (BB Players/FEEL.md). A: quiet and dry. B and C: it hits. */
export type Feel = "A" | "B" | "C";
/** What the picture calls this catch, when it knows better than the words do. */
export interface Hit {
  perfect?: boolean | undefined;
  over?: boolean | undefined;
}
/** TWO ON TWO's quarterback as the screen has him: who, whether he still has it, whether it is snapped, where he stands. */
export interface Passing {
  readonly arm: string;
  readonly has: boolean;
  readonly pre: boolean;
  readonly x: number;
  readonly y: number;
}
/** Each quarterback's ball as it leaves him, and how high he calls. */
const ARM: Record<string, { out: SoundId; vol: number; high: number }> = {
  calm: { out: "toss", vol: 0.28, high: 0.94 },
  loud: { out: "throwHard", vol: 0.4, high: 1.04 },
  old: { out: "throwSoft", vol: 0.15, high: 0.86 },
  young: { out: "toss", vol: 0.3, high: 1.14 },
};
/** A ball up at least this long was thrown deep (seconds). */
const BOMB = 1.6;
/** A ball that is up at least this long hangs, and they draw a breath (seconds). */
const HANGS = 1.1;
/** What the man with the ball does (the rules' own word, play/air-practice.ts). */
export interface RunMove {
  readonly kind: string;
  readonly at: number;
  readonly won: boolean | null;
}
/** His hips lower than this (his own heights) and he is on the ground; from this up he is off it again. */
const LYING = [0.2, 0.32] as const;
/** So long after a tackle the ground may still come (seconds). */
const FALLS = 1.3;
/** Seconds between two breaths of theirs, at the least. */
const BREATHS = 4;
/** A gain from here on is a deep one (yards). */
const DEEP = 25;
/** Steps heard after a catch, and no more: that he runs on, not every step he takes. */
const STEPS = 4;

export class FootEar extends Ear {
  private stone: boolean;
  private feetWas = 0;
  private yards = 0;
  /** When the ball last came into hands (air.ts), and who is off the ground: by a jump or a dive. */
  private snapped = -9;
  private gasped = -99;
  private aloft = new Map<string, string>();
  constructor(venue: Venue, roll?: Rand) {
    super(venue, roll);
    this.stone = STREET[venue];
  }
  /** When the ball was last heard in somebody's hands, and when two bodies were last heard. */
  private caughtAt = -9;
  private hitAt = -9;
  /**
   * One touch of the ball and one hit make one sound: a catch is the first picture a hand is on it (what the hands do with it after is the same
   * catch), and a tackle is the first contact (the ground and the pile after it are the same hit).
   */
  override say(id: SoundId, vol: number, where?: Where, late = 0): boolean {
    const as = this.standIn(id);
    const at = this.now + late;
    if (as === "catchTwo" && Math.abs(at - this.caughtAt) < 0.6) return false;
    const hit = as === "pads" || as === "padsHard";
    if (hit && Math.abs(at - this.hitAt) < 1.2) return false;
    const said = super.say(id, vol, where, late);
    if (said && as === "catchTwo") this.caughtAt = at;
    if (said && hit) this.hitAt = at;
    return said;
  }
  /** (On the Lot a step is a step too; basketball's other shoes stay quiet.) */
  protected override standIn(id: SoundId) {
    return super.standIn(id === "shoe" && !SWITCHES.shoe ? "cleat" : id);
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

  private away(s: PlaySim, m: Ent) {
    return !s.ents.some((e) => e.side !== m.side && Math.hypot(e.x - m.x, e.y - m.y) < 5);
  }

  /** The play that has had its man on the ground. */
  private downed: object | null = null;
  /** Once a drawn frame of a down: the man with the ball is heard when the picture has him on the grass, pictures after the whistle's rules. */
  down(s: PlaySim, hips: (id: string) => number | null) {
    const id = s.ball.held;
    if (!s.result || !id || this.downed === s.result) return;
    const h = hips(id);
    if (h === null || h > LYING[0]) return;
    this.downed = s.result;
    const m = s.byId.get(id);
    this.say(this.stone ? "downStone" : "downGrass", 0.5, this.at(m));
  }

  /** The runner's takeovers (takes/rb.ts). Only what is on for everybody (switches.ts): the man a juke fooled hits the grass, the one run over takes it on the pads first. */
  private takes(word: string, [, move, by, who]: string[], s: PlaySim, ball: Where): boolean {
    const t = s.o?.take;
    if (word !== "beat" || !t || t.by !== by) return false;
    const at = this.at(this.man(s, who)) ?? ball;
    if (t.what === "ankles" && move === "juke") this.ground(at, 0.34, 0.32);
    else if (t.what === "dozer" && move === "power") this.say("padsHard", 0.8, at), this.ground(at, 0.42, 0.4);
    else return false;
    return true;
  }
  /** One word from the down. `onD` = the person is on defense (the crowd is theirs), `me` = the man they have. */
  event(e: string, s: PlaySim, onD: boolean, me: string | null) {
    const [word = "", a, b] = e.split(":");
    const him = this.man(s, me);
    const ball = this.see(s.ball.x, s.ball.y);
    if (word === "oo")
      return this.duel(a ?? "", b ?? "", Number(e.split(":").at(-1)) || 0, this.at(him) ?? ball);
    // (A takeover's own moment, out of clips the game has.)
    if (word === "take") {
      const at = this.at(him) ?? ball;
      if (a === "slip") (this.say("scuff", 0.4, at), this.say("swatAway", 0.3, at, 0.05));
      else if (a === "quick") this.say("snapIn", 0.4, at);
      else if (a === "laser" || a === "audible") this.say("tap", 0.4, at);
      else if (a === "place") this.say("cleat", 0.3, at);
      else if (a === "script") this.say("ooh", 0.4, at);
      else if (a === "shrug") (this.say("padsHard", 0.45, at), this.say("shiver", 0.3, at, 0.08));
      return;
    }
    // (Held up at the line: his own only, the others' are too far off to see. In the duel it has its own word.)
    if (word === "jam")
      return void (
        a === me &&
        !(s as { oo?: unknown }).oo &&
        this.say("padsSoft", 0.24, this.at(him) ?? ball)
      );
    if (this.takes(word, e.split(":"), s, ball)) return;
    if (word === "snap") {
      const what = s.o?.take?.what;
      // (The line digs in; and a heart, slow and steady, for the man who doesn't rattle.)
      if (what === "pocket") this.say("thump", 0.34, ball, 0.25);
      if (what === "calm") for (const late of [0.35, 0.6, 1.35, 1.6]) this.say("chest", 0.2, ball, late);
      this.say("leather", 0.16, ball);
      this.say("line", 0.26, ball, 0.2);
      this.yards = 0;
      this.aloft.clear();
    } else if (AIR.has(word) || word === "air")
      // (A down passes them on as "air:…".)
      this.air(word === "air" ? e.slice(4) : e, (id) => s.byId.get(id), s.ball);
    else if (word === "catch" && a === undefined) {
      // (Caught in the air it has its own sound.)
      if (this.now - this.snapped > 0.25) this.say("leather", 0.34, ball);
    } else if (word === "throw") this.stir = Math.min(1, this.stir + 0.12);
    // His own feet: a cut you can see him make.
    else if (["juke", "spin", "ankles", "cut", "dodge", "drive"].includes(word))
      this.say(this.stone ? "shoe" : "scuff", 0.12, this.at(him) ?? ball);
    else if (word === "stiff" || word === "wrap") this.say("padsSoft", 0.2, ball);
    // (A rusher getting free is the person's own body only when they are on defense: else it is somebody in the line.)
    else if (word === "shed" && onD) this.say("padsSoft", 0.2, this.at(him) ?? ball);
    // (A rusher getting free is the person only when they are on defense: else it is somebody in the line.)
    else if (word === "dive" || word === "lunge") this.ground(this.at(him) ?? ball, 0.24, 0.42);
    else if (word === "strip" || word === "swat") this.say("hands", 0.1, this.at(him) ?? ball);
    else if (word === "ko") {
      const on = this.man(s, e.split(":")[3]);
      this.say("padsHard", 0.8, this.at(on) ?? ball);
      if (this.stone && on && Math.min(on.x, FIELD_W - on.x) < 6)
        this.say("chainFence", 0.2, this.at(on), 0.3);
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

  /**
   * Receiver against corner (play/duel.ts), what the person himself just did: hands at the line, a foot in the ground, a ball
   * he couldn't hold. Short and physical; that he won it is on the screen and in the thumb, not in a chime.
   */
  private duel(what: string, says: string, grade: number, him: { pan: number; near: number }) {
    const foot = this.stone ? "shoe" : "cleat";
    const slide = this.stone ? "shoe" : "scuff";
    if (what === "line") {
      // Knocked away and by him, or two hands in his chest.
      if (says === "by") {
        this.say("hands", grade === 2 ? 0.34 : 0.24, him);
        this.say(slide, 0.16, him, 0.09);
      } else if (says === "jammed") this.say("padsSoft", 0.4, him);
      else this.say(slide, 0.1, him);
    } else if (what === "break") {
      // The plant: harder the better he sold it.
      const k = says === "open" ? 0.2 + 0.07 * grade : says === "step" ? 0.14 : 0.1;
      this.say(foot, k, him);
      if (says === "open") {
        this.say(slide, k * 0.8, him, 0.05);
        this.stir = Math.min(1, this.stir + 0.1 * (1 + grade));
      }
    } else if (what === "trip") this.say(slide, 0.2, him);
    // (Caught, it is the catch itself that is heard.)
    else if (what === "catch" && says === "0") this.say("hands", 0.22, him);
  }

  /**
   * Catch practice: the man the person has. Then it is only him, the ball and whoever is up there with him: no people, nobody else's feet,
   * and no bodies but in the air. Null: a game.
   */
  practice: string | null = null;
  /** There is somebody to beat, so somebody watches. */
  watched = false;
  /** The ball they are rising for; and when he last cut a man off his feet. */
  private rose: object | null = null;
  private cutAt = -9;
  feel: Feel = "A";
  /** Set for the frame of the touch. */
  called: Hit | null = null;
  /** The ball he has been told he missed. */
  private lost = false;
  /** When it is meant to be there: up too early he may still get it. */
  private due = 0;
  private get hits() {
    return this.practice !== null && this.feel !== "A";
  }
  /** His catch, so that it is felt: the blow, two bodies under it if there was one to beat, and the people behind it. */
  private lands(best: boolean, over: boolean, w: Where | undefined) {
    const at = { pan: (w?.pan ?? 0) * 0.5, near: 1 };
    if (best || over) this.worded = this.now;
    this.say(best ? "thumpBest" : "thump", best ? 1 : 0.9, at);
    if (over) {
      this.say("bodies", 0.55, at, 0.045);
      this.crowd("moss", 1.25, 0.16);
    } else if (best) this.crowd("cheer", 0.7, 0.2);
    // (It breaks the silence: then one of them has to say something.)
    else if (this.watched) this.oneOf(0.36, 0.2);
  }
  /** Not his. Once a ball. */
  private misses() {
    if (!this.lost) this.say("miss", 0.3);
    this.lost = true;
  }
  /** He is in the end zone with it. */
  touchdown() {
    this.running = false;
    this.cheers(0.05);
    // (Right after a catch that had a word of its own: what they say to that first, then this, as TOUCHDOWN on the screen waits for the other one.)
    this.crowd("up", 1, Math.max(0.06, this.worded + AFTER - this.now));
  }
  /** When he last made a catch the screen has a word for (PERFECT, MOSSED). */
  private worded = -9;
  /** He has it and is on his way with it: only then are his steps heard. While the ball is up there is the ball. */
  private running = false;
  /** The ball whose last half second has been heard, and the steps that may still be. */
  private rushed: object | null = null;
  private steps = 0;
  /**
   * Catch practice, once a drawn frame: the ball's last half second, so that he can hear when to go up (fullest when it is time to jump),
   * and his first steps when he runs on with it. `down` = which of his feet are on the ground in the picture (−1: it doesn't say).
   */
  coming(w: Coming, m: Mover | undefined, down: number) {
    const b = w.ball;
    // They see it coming, all together and louder, and hold their breath just before it is there.
    if (
      b &&
      this.hits &&
      this.watched &&
      // (With a quarterback they draw a breath instead, as it leaves him.)
      !this.inTwo &&
      !w.held &&
      !w.dead &&
      !b.loose &&
      this.rose !== b &&
      b.aim.t - w.t <= RISE + BREATH + 0.05
    ) {
      this.rose = b;
      this.until("fenceRise", 0.24, RISE, b.aim.t - w.t - BREATH);
    }
    if (b && !w.held && !w.dead && !b.loose && this.rushed !== b) {
      const left = b.aim.t - w.t - RUSH.len;
      // (Asked for a moment ahead, so that it starts on time and not on the next picture.)
      if (left < 0.05) {
        this.rushed = b;
        this.lost = this.running = false;
        this.due = b.aim.t;
        if (left > -0.1)
          this.say(
            "ballIn",
            0.12,
            { pan: this.see(b.aim.x, b.aim.y).pan * 0.6, near: 1 },
            Math.max(0, left),
          );
      }
    }
    if (m && this.hits) return this.runs(m, down);
    if (!m || down < 0) return;
    if (
      this.steps > 0 &&
      w.held === m.id &&
      m.up <= 0 &&
      m.down <= 0 &&
      down & ~this.feetWas &&
      Math.hypot(m.vx, m.vy) > m.top * 0.6
    ) {
      if (this.say(this.stone ? "shoe" : "cleat", 0.07, this.see(b?.x ?? 0, b?.y ?? 0)))
        this.steps--;
    }
    this.feetWas = down;
  }
  /** He is in a hard turn he has been heard to plant for: the same one is not planted for twice. */
  private turning = false;
  /** When the corner last threw himself at him: a hard turn now is the answer to it, and sounds like one. */
  private lunged = -9;
  /**
   * His running in feels B and C. A hard turn is heard the moment the thumb asks for it, while he still goes the old way: that is what tight sounds like.
   * And at speed his steps, as the picture's feet come down, a little more of them the faster he is.
   */
  private runs(m: Mover, down: number) {
    const v = Math.hypot(m.vx, m.vy);
    const [sx, sy] = m.stick ?? [0, 0];
    const n = Math.hypot(sx, sy);
    const on = m.up <= 0 && m.down <= 0;
    // How much of his speed is the wrong way: 0 straight on, 1 all of it, 2 back where he came from. Letting go at a run is a stop.
    const off = v < 0.5 ? 0 : n > 0.4 ? 1 - (m.vx * sx + m.vy * sy) / (v * n) : 0;
    if (!on || off < 0.2) this.turning = false;
    else if (!this.turning && off > HARD && v > m.top * 0.5) {
      this.turning = true;
      // (Back straight after a cut that has just been heard is the same cut.)
      if (this.now - this.cutAt < 0.8 && this.now - this.lunged > 0.5)
        return void (this.feetWas = down < 0 ? this.feetWas : down);
      this.say(
        this.stone ? "plantStone" : "plantGrass",
        this.now - this.lunged < 0.5
          ? 0.28
          : (0.12 + 0.05 * Math.min(1, off - HARD)) * Math.min(1, v / (m.top * 0.85)),
      );
    }
    const k = clamp01((v / m.top - 0.7) / 0.3);
    if (this.running && on && down > 0 && down & ~this.feetWas && k > 0 && !this.turning)
      this.say(this.stone ? "strideStone" : "stride", 0.035 + 0.03 * k);
    if (down >= 0) this.feetWas = down;
  }
  /** Whom the last tackle was about, and when; whether the last lunge was for his legs. */
  private felled: string[] = [];
  private felledAt = -9;
  private low = false;
  /** Who is on the ground in the picture, the move that has been heard, and when they last drew a breath. */
  private lying = new Set<string>();
  private moved: { at: number; won: boolean | null } | null = null;
  private breathed = -99;
  /** TWO ON TWO, and the quarterback as he was last seen. */
  private inTwo = false;
  private passing: (Passing & { of: object }) | null = null;
  /** The ball on its way was thrown deep: caught, that is what they answer. */
  private long = false;
  /** Once a drawn frame, before the ball's own words are heard. Null: there is no quarterback. */
  quarterback(q: Passing | null, w: Coming) {
    const was = this.passing;
    this.inTwo = !!q;
    this.passing = q && { ...q, of: w };
    if (!q || was?.of !== w) return;
    const arm = ARM[q.arm] ?? ARM["calm"]!;
    const at = this.see(q.x, q.y);
    const where = { pan: at.pan, near: Math.max(0.8, at.near) };
    if (was.pre && !q.pre && this.say("hike", 0.3, where)) this.pitch("hike", arm.high);
    if (was.has && !q.has) {
      this.say(arm.out, arm.vol, where);
      const b = w.ball;
      this.long = !!b && !b.loose && b.aim.t - w.t > BOMB;
      if (b && !b.loose && b.aim.t - w.t > HANGS && this.murmurs("breath", 0.26, 0.3, 0.6))
        this.breathed = this.now;
    }
  }
  /** Somebody has been left standing: they draw a breath, now and then, and only if they aren't saying something already. */
  private gasps() {
    if (!this.watched || this.now - this.breathed < BREATHS) return;
    if (this.murmurs("breath", 0.34, 0.16, 0.6)) this.breathed = this.now;
  }
  /**
   * The run after a catch, once a drawn frame. The ground is heard when the picture has a man on it, whichever fall that was: both of a tackle, a corner
   * who lunged at nothing, one he jumped over. Without `hips` (the picture doesn't say) there is none.
   */
  after(
    move: RunMove | null,
    men: readonly { id: string; x: number; y: number }[],
    hips: ((id: string) => number | null) | undefined,
    doing?: (id: string) => string,
  ) {
    if (!this.hits) return;
    this.drawn = !!doing;
    if (this.blow) {
      const d = doing?.(this.blow.who) ?? "";
      // (A swing brings him round first: the bodies meet three pictures after the rules say so.)
      if (/^(tk|ly)/.test(d) || ++this.blow.seen > 2) {
        this.say(this.blow.id, this.blow.vol, this.blow.w, d.startsWith("tkSwing") ? 0.1 : 0);
        this.blow = null;
      }
    }
    const was = this.moved;
    if (move && (was?.at !== move.at || was.won !== move.won)) {
      this.moved = { at: move.at, won: move.won };
      // (A cut has its own word.)
      if (move.won && move.kind === "stiff") this.say("stiff", 0.42);
      if (move.won && move.kind === "hurdle") this.gasps();
    } else if (!move) this.moved = null;
    if (!hips) return;
    const tackled = this.now - this.felledAt < FALLS;
    for (const m of men) {
      const h = hips(m.id);
      if (h === null || h > LYING[1]) this.lying.delete(m.id);
      if (h === null || h > LYING[0] || this.lying.has(m.id)) continue;
      this.lying.add(m.id);
      const both = tackled && this.felled.includes(m.id);
      // (Only what belongs to his run: who comes down with the ball in the air has a word for it.)
      if (!both && !(this.running && m.id !== this.practice)) continue;
      const w = this.see(m.x, m.y);
      const at = { pan: w.pan, near: Math.max(0.8, w.near) };
      if (both) {
        // (The one who is brought down is heard, and the man on him with him. By the ankle the other one lies there first.)
        const [him] = this.felled;
        if (m.id === him) {
          this.felled = [];
          this.say(this.stone ? "downStone" : "downGrass", 0.5, at);
        } else if (this.low) this.say(this.stone ? "slideStone" : "slideGrass", 0.26, at);
      } else if (this.now - this.landed > 0.4)
        this.say(this.stone ? "slideStone" : "slideGrass", 0.3, at);
    }
  }
  /** Whether the picture says what it is drawing, and the hit that waits for it. */
  private drawn = false;
  private blow: {
    who: string;
    id: SoundId;
    vol: number;
    w: Where | undefined;
    seen: number;
  } | null = null;
  /** When somebody last came down from a jump or a dive for the ball. */
  private landed = -9;
  /** The game stands still: what is on its way stops with it. */
  held() {
    (this.stop("ballIn"), this.stop("fenceRise"));
  }

  /** Everybody has his feet on the ground: the next ball. */
  grounded() {
    this.aloft.clear();
  }

  /**
   * The ball in the air (play/air.ts, its own words): what bodies and hands do up there, from where they are. The ball snapping
   * into the hands of a man who went up for it is the best sound of the game: it is what the timing was for, so it is the loudest
   * of these and nothing small plays beside it. Says whether the word was one of these.
   */
  air(
    e: string,
    man: (id: string) => Flyer | undefined,
    /** `loose`: off somebody's hands, and still anybody's. */
    ball: { x: number; y: number; loose?: boolean } | null,
    /** The game's own clock (seconds). */
    t = 0,
  ): boolean {
    const [word = "", who = "", how = "", hard = ""] = e.split(":");
    const m = man(who);
    const w = m ? this.see(m.x, m.y) : ball ? this.see(ball.x, ball.y) : undefined;
    const up = this.stone ? "upStone" : "upGrass";
    const his = this.practice === null || this.practice === who;
    if (word === "lunge" || word === "cut") {
      if (!this.hits) return true;
      if (word === "lunge") ((this.lunged = this.now), (this.low = how === "low"));
      if (word === "lunge")
        // (From where he is, and never faint: behind his back is where it counts.)
        this.say(
          this.stone ? "lungeStone" : "lungeGrass",
          0.5,
          w && { pan: w.pan, near: Math.max(0.9, w.near) },
        );
      else {
        // The answer to it: his own foot in the ground, and the other one slips the way he was going.
        const o = man(how);
        const at = o ? this.see(o.x, o.y) : w;
        this.turning = true;
        this.cutAt = this.now;
        this.say(this.stone ? "plantStone" : "plantGrass", 0.28, w);
        this.say(
          this.stone ? "slipStone" : "slipGrass",
          0.22,
          at && { pan: at.pan, near: Math.max(0.8, at.near) },
          0.05,
        );
        this.gasps();
      }
      return true;
    }
    if (word === "tackle") {
      // (The hit, as he has him.)
      // (`after`: the ground, when the picture has them on it.)
      this.felled = [who, how];
      this.felledAt = this.now;
      if (!this.hits) return true;
      // (Where the picture can say what it draws, the hit waits for it: `after`.)
      const meet = (id: SoundId, vol: number, w_: Where | undefined) =>
        this.drawn ? (this.blow = { who, id, vol, w: w_, seen: 0 }) : this.say(id, vol, w_);
      const at = w && { pan: w.pan, near: Math.max(0.9, w.near) };
      const o = man(how);
      const speed = Math.hypot((m?.vx ?? 0) - (o?.vx ?? 0), (m?.vy ?? 0) - (o?.vy ?? 0));
      // (By the ankle there are no pads in it; and head on it is another thing than caught from behind.)
      if (this.low) meet("padsSoft", 0.42, at);
      else meet(speed > 9 ? "padsHard" : "pads", speed > 9 ? 0.66 : 0.55, at);
      return true;
    }
    if (word === "ran") {
      // (His run is over, however it ended.)
      if (his) this.running = false;
      return true;
    }
    if (word === "up") {
      this.aloft.set(who, how);
      // (Into a dive it is only a push; there the landing is loud.)
      if (his) this.say(up, how === "dive" ? 0.09 : 0.13, w);
    } else if (word === "rise" && !his) return true;
    else if (word === "rise")
      this.say(
        this.stone ? "getUpStone" : "getUpGrass",
        0.15,
        w,
        Math.max(0, Math.min(0.5, (m?.ground?.from ?? t) - t)),
      );
    else if (word === "hands") {
      // (Whoever has a hand on it: it isn't coming any more.)
      if (how !== "nothing") (this.stop("ballIn"), this.stop("fenceRise"));
      if (how === "snap" || how === "pick") {
        this.snapped = this.now;
        this.unsay("leather");
        this.steps = STEPS;
        this.running = his;
        // (His mate has it: gloves on the ball, and nothing missed about it.)
        const mine = this.practice === null ? undefined : man(this.practice);
        if (!his && how === "snap" && m && mine && m.side === mine.side) {
          this.say("catchTwo", 0.4, w);
          return true;
        }
        // (Before anything else is said about it: nothing smaller then talks over it.)
        if (this.long && his && how === "snap") this.moment("bombWhoa", 0.55, 0.25);
        this.long = false;
        if (this.hits && his) {
          // Right on him when he took it, both of them off the grass.
          const over =
            !!m &&
            this.aloft.has(who) &&
            [...this.aloft.keys()].some((id) => {
              const o = man(id);
              return !!o && o.side !== m.side && Math.hypot(o.x - m.x, o.y - m.y) < 1.4;
            });
          this.lands(this.called?.perfect ?? hard !== "1", this.called?.over ?? over, w);
          return true;
        }
        if (this.hits) {
          // (The other one has it: no feast for that.)
          this.say("catchTwo", 0.36, w);
          this.misses();
          return true;
        }
        const one = !!m?.contact && m.contact.hands !== "both";
        const best = w && { pan: w.pan, near: Math.max(0.9, w.near) };
        // How well timed it was, where the rules say so: 2 at the top of his jump, 1 near it. (On his feet, at his chest: a catch, and no feat.)
        if (this.aloft.has(who)) {
          if (one) this.say("catchOne", hard === "1" ? 0.42 : 0.66, best);
          else this.say("snapIn", hard === "1" ? 0.4 : 0.66, best);
        } else this.say(one ? "catchOne" : "catchTwo", one ? 0.42 : 0.36, w);
        // Taken over somebody who went up for it too, right on him and at the very top: they say so, a breath after the ball. Not every time:
        // two men nearly always go up, and people who gasp at every catch (10 of 13, recorded at the Lot) are only noise.
        const under =
          this.practice === null &&
          m &&
          hard !== "1" &&
          this.now - this.gasped > GASP &&
          this.aloft.has(who) &&
          [...this.aloft.keys()].some((id) => {
            const o = man(id);
            return o && o.side !== m.side && Math.hypot(o.x - m.x, o.y - m.y) < 1.4;
          });
        if (under) {
          this.gasped = this.now;
          this.crowd("moss", 1, 0.2);
        } else if (how === "pick" && this.practice === null && this.now - this.gasped > GASP) {
          this.gasped = this.now;
          this.crowd("ooh", 1, 0.2);
        }
      } else if (how === "bobble" || how === "off" || how === "swat") {
        // (A hand is on it: that is heard now, as a catch is.)
        if (!this.say(how === "bobble" ? "bobble" : how === "off" ? "hands" : "swatAway", 0.42, w))
          this.say("catchTwo", 0.55, w);
      } else if (
        how === "nothing" &&
        !ball?.loose &&
        his &&
        this.hits &&
        t > this.due &&
        this.now - this.snapped > 0.7
      )
        this.misses();
    } else if (word === "bump") {
      if (this.practice === null || this.aloft.has(who) || this.aloft.has(how))
        this.say("bump", [0.16, 0.27, 0.4][Number(hard)] ?? 0.27, w);
    } else if (word === "land") {
      const dived = this.aloft.get(who) === "dive";
      this.landed = this.now;
      this.aloft.delete(who);
      if (!his) return true;
      if (dived) this.say(this.stone ? "slideStone" : "slideGrass", 0.36, w);
      else if (how === "fall") this.say(this.stone ? "fallStone" : "turf", 0.36, w);
      else {
        this.say(this.stone ? "landStone" : "landGrass", how === "stumble" ? 0.24 : 0.18, w);
        // (Off balance: his feet slide after it.)
        if (how === "stumble") this.say("scuff", 0.2, w, 0.13);
      }
    } else if (word === "ball" && who === "ground") {
      (this.stop("ballIn"), this.stop("fenceRise"));
      if (this.hits) this.misses();
      this.say(
        this.stone ? "stoneSoft" : "ballTurf",
        0.24,
        ball ? this.see(ball.x, ball.y) : undefined,
      );
    } else return false;
    return true;
  }

  /** The down is over. */
  private over(word: string, s: PlaySim, onD: boolean, ball: { pan: number; near: number }) {
    const r = s.result;
    if (!r) return;
    const yards = r.yards;
    // The whistle: not for an ordinary play (every down was "annoying as hell"). Only when the ball changes hands, a moment after it,
    // from across the field.
    if (!this.stone && (word === "int" || word === "fum"))
      this.say("whistle", 0.1, { pan: ball.pan * 0.4, near: 1 }, 0.45);
    if (word === "inc" || word === "away") {
      // Everybody can see it: the ball hits the ground, and that is all.
      if (r.note !== "Out of bounds")
        this.say(this.stone ? "stoneSoft" : "ballTurf", 0.24, ball, 0.08);
      else if (this.stone) this.say("chainFence", 0.16, ball, 0.1);
      return;
    }
    // (A deep one come down: that has its own answer, whichever side threw it.)
    if ((word === "td" || word === "pass") && r.kind === "pass" && yards >= DEEP)
      if (this.moment("bombWhoa", 0.55, 0.2)) return;
    if (word === "td") {
      this.cheers(0.05);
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
    // (The lot's fence stands right on the sideline: out of bounds there is into the chain link.)
    if (out && this.stone) this.say("chainFence", 0.42, ball, 0.05);
    if (!out) {
      this.hit(s, by, on, word === "sack" ? 0.6 : 0);
      this.ground(this.at(on) ?? ball, 0.3);
    }
    const good = onD ? word === "sack" || yards < 0 : yards >= 10;
    const bad = onD ? yards >= 20 : word === "sack";
    if (word === "int" || word === "fum") return;
    if (word === "sack" && this.moment("sackOhh", 0.5, 0.25)) return;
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
      // (Only with the ball, flat out and nobody within five yards to catch him: a breakaway. His cuts have their own sound.)
      if (down & ~this.feetWas && v > m.top * FLAT_OUT && this.away(s, m))
        this.say(this.stone ? "shoe" : "cleat", 0.09, this.at(m));
      this.feetWas = down;
    }
    // A man loose with the ball lifts the place as he goes.
    if (s.phase === "run" || s.phase === "ret") {
      if (s.ball.y > this.yards) this.yards = s.ball.y;
      this.stir = Math.max(this.stir, clamp01((this.yards - 6) / 30));
    }
  }
}
