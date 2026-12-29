/** Basketball: which moments of a game are heard, from where, and how hard (ear.ts says how often). It only reads the game. */
import { MOVES, type Ent, type Ev, type HoopSim } from "@/lib/rebuild/nba/play/sim";
import { CHECK_LONG, checkOf, CHECKS, PASS_AT, passOf, PASSES } from "@/components/rebuild/nba/gameday/street";
import type { Rand, SoundId } from "./bodies";
import { Ear, STREET, type Venue, type Where } from "./ear";

/** The moves that change hands low and quick. */
const CROSS = new Set(["cross", "between", "behind", "spin"]);
/** Feet a second: a run, flat out. */
const RUN = 14;
/** How near another man's dribble has to be to his own man to be heard, in feet. */
const NEAR = 9;
/** From being knocked over to the floor, in seconds: the falls are drawn with it 7 to 10 frames of 30 in (arcade_falls.py). */
const TO_FLOOR = 0.28;

/**
 * What kind of basket it was, as far as it is heard. The game's own words are too cheap for this: in 48 minutes of Park 111 of 158 dunks were "over" somebody and 7 put a
 * man on the floor; 40 of a good thumb's 51 jumpers were let go "perfectly" and 13 of them at the very best moment (an ordinary thumb: 10 of 69). Rare and loud beats often and middling.
 */
export type Basket = "layup" | "roll" | "jumper" | "perfect" | "dunk" | "over";
/** Steps between a man going down and the dunk over him, at the most. */
const OVER = 90;
/** How far off the best moment a perfect one may be (`release.err`, in steps): not at all. */
const EXACT = 0.5;
/** Seconds between two people who can't help themselves, at the least. */
const SHOUT = 12;
/** How bothered a shot is (gold.ts, 0 to 1) that somebody really went up at: just standing there comes to 0.4. */
const CONTESTED = 0.6;
/** A check shorter than this (steps) was tapped away: nothing of the giving and taking is seen. */
const TAPPED = 30;

export class HoopEar extends Ear {
  /** Which of the two sides has been told that one more basket does it, and whether the gate has been heard. */
  private told: [boolean, boolean] = [false, false];
  private came = false;
  /** To a number (the park's games): one more basket, whatever it is worth, and it is over. Heard once for each side, after the basket itself. */
  private nearly(s: HoopSim, ev: { e: number }) {
    const t = s.ents[ev.e]?.team;
    if (t === undefined || this.told[t] || this.wins(s, t, 0) || !this.wins(s, t, 1)) return;
    this.told[t] = true;
    this.say("gamePoint", 0.36, undefined, 0.95);
  }
  /** Has this side won, with so many points more than it has? */
  private wins(s: HoopSim, t: 0 | 1, more: number) {
    const r = s.park?.rules;
    const v = s.score[t] + more;
    return !!r && v >= (r.to ?? 21) && v - s.score[1 - t]! >= (r.by ?? 2);
  }
  /**
   * The check up top. What is heard of it is what the picture shows (street.ts): the ball down and up again between the two of them or into the
   * other's hands, and at the end the smack of it in his own: now it is live. `due`: the steps of that still to come.
   */
  private due: { n: number; id: SoundId; vol: number; e: number }[] = [];
  private checked = "";
  private checking = false;
  private smacked = false;
  private check(s: HoopSim, ev: { n: number; e: number; by: number; T?: number }) {
    this.due = [];
    this.smacked = false;
    const T = ev.T ?? 84;
    // (One on one nobody hands it over: the two of them are up there, and it goes.)
    if (ev.by < 0 || (s.park?.rules?.run && !s.park.rules.court)) return;
    // (With the court rules it is one pass across: the floor on the way if it bounces, his hands, and live.)
    if (s.park?.rules?.court) {
      this.checked = passOf(ev.n, this.checked);
      // (At the start of a game he has it already: no pass to hear.)
      if (T < TAPPED || s.ball.holder === ev.e) return;
      const later = (step: number, id: SoundId, vol: number, e: number) => this.due.push({ n: ev.n + (step / PASS_AT.of) * T, id, vol, e });
      if (PASSES[this.checked]!.how === "bounce") later(PASS_AT.got - PASSES[this.checked]!.flies * 0.4, "stoneHard", 0.26, ev.e);
      later(PASS_AT.got, "hands", 0.2, ev.e);
      later(T, "live", 0.32, ev.e);
      return;
    }
    // (The same one the picture shows: court3d.ts asks with the same things.)
    const has = s.ents[ev.e]?.team,
      guards = s.ents[ev.by]?.team;
    const leads =
      has === undefined || guards === undefined || (s.score?.[guards] ?? 0) > (s.score?.[has] ?? 0);
    this.checked = checkOf(ev.n, this.checked, ev.T, leads);
    if (T < TAPPED) return;
    const c = CHECKS[this.checked]!;
    const at = (f: number, id: SoundId, vol: number, e: number): void => {
      this.due.push({ n: ev.n + (f / CHECK_LONG) * T, id, vol, e });
    };
    const floor = (a: number, b: number) => a + (b - a) * 0.55;
    // (The nod: it never leaves his hands, the other one only puts a hand on it. Live is said as it is live.)
    if (c.give >= CHECK_LONG) return at(CHECK_LONG / 2, "hands", 0.12, ev.by);
    if (c.how === "bounce") {
      at(floor(c.give, c.got), "stoneSoft", 0.2, ev.e);
      at(floor(c.back, c.has), "stoneHard", 0.26, ev.e);
    } else at(c.got, "hands", 0.15, ev.by);
    at(c.has, "live", 0.32, ev.e);
  }
  /** Once a drawn frame: what is due by now, and the moment it goes live. */
  private checks(s: HoopSim) {
    const on = !!s.park?.check;
    if (!on && this.checking) {
      this.due = [];
      if (!this.smacked && s.phase === "live")
        this.say("live", 0.32, this.at(s.ents[s.ball.holder]));
    }
    this.checking = on;
    while (this.due[0] && s.n >= this.due[0].n) {
      const d = this.due.shift()!;
      if (d.id === "live") this.smacked = true;
      this.say(
        d.id === "stoneSoft" || d.id === "stoneHard"
          ? this.bounceOf(d.id === "stoneHard" ? "Hard" : "Soft")
          : d.id,
        d.vol,
        this.at(s.ents[d.e]),
      );
    }
  }
  /**
   * As a shot leaves the hand (the park's gold). His own in the gold. Or one that was lost to a man on it, and only then: his own that would have been in
   * the gold with nobody there, or the other one's that his own man went up at in time. (Told at every shot with a man near it, it was half of them all.)
   */
  private lets(s: HoopSim, ev: Extract<Ev, { k: "release" }>) {
    const e = s.ents[ev.e];
    if (ev.e === this.mine) {
      if (ev.auto) return;
      const g = e?.shot?.gold;
      if (ev.gold) this.say("gold", 0.22);
      else if (g && g.n < g.full && Math.abs(ev.err - (g.full % 2 ? 0 : 0.5)) < g.full / 2)
        this.say("contest", 0.22, this.at(e));
    } else if (
      !ev.gold &&
      // (Heard already, as his hand went up.)
      this.now - this.handed > 1.5 &&
      (ev.con ?? 0) >= CONTESTED &&
      e?.man === this.mine &&
      (s.ents[this.mine]?.jump ?? 0) > 0
    )
      this.say("contest", 0.26, this.at(e));
  }
  /** When his own hand last went up on time. */
  private handed = -9;
  /** The picture says what is hit in it. */
  private shown = false;
  /** Rim and board as they are hit in the picture: as hard as they shake there, and heard to shake only when they really do. */
  struck(h: { rim: number; board: number }) {
    this.shown = true;
    const hoop = this.see(25, 5.25);
    if (h.rim > 0) this.by("rim", 0.45 + 0.55 * Math.min(1.5, h.rim));
    if (h.board > 0) this.say("glass", 0.14 + 0.28 * Math.min(1.3, h.board), hoop);
    if (h.board > 0.8 || h.rim > 1.2)
      this.say("shiver", 0.2 * Math.min(1.3, Math.max(h.board, h.rim * 0.7)), hoop);
  }
  /** The last ball each let go, and the last man each put on the floor. */
  private let = new Map<number, number>();
  private put = new Map<number, number>();
  private shouted = -99;
  /** Which it was. If the game says so itself (`call` on the event), that is it. */
  basket(ev: Extract<Ev, { k: "make" }>): Basket {
    const said = (ev as { call?: Basket }).call;
    if (said) return said;
    if (ev.kind === "dunk") {
      const ago = ev.n - (this.put.get(ev.e) ?? -9999);
      return ago >= 0 && ago <= OVER ? "over" : "dunk";
    }
    if (ev.kind === "layup") return "layup";
    if (!ev.swish) return "roll";
    if (ev.kind === "ft") return "jumper";
    return ev.grade === "perfect" && (this.let.get(ev.e) ?? 9) <= EXACT ? "perfect" : "jumper";
  }
  /** The ball going in, and who has something to say about it. */
  private goes(ev: Extract<Ev, { k: "make" }>, at: Where | undefined) {
    const chain = this.venue === "cage";
    const net = chain ? "chainNet" : "swish";
    const b = this.basket(ev);
    // (What is rare is heard as if he stood under it: from far out, where a perfect three comes from, it would be the quietest of all.)
    const least = b === "perfect" || b === "over" ? 1 : b === "dunk" ? 0.85 : 0;
    const hoop = at && { pan: at.pan, near: Math.max(least, at.near) };
    const three = ev.pts === 3 ? 1.15 : 1;
    if (b === "layup") {
      this.say("glass", 0.16, hoop);
      this.say(net, 0.24, hoop, 0.08);
    } else if (b === "roll") {
      this.say("rolls", 0.32, hoop);
      this.say(net, 0.28, hoop, 0.25);
    } else if (b === "jumper") this.say(net, 0.38 * three, hoop);
    else if (b === "perfect") this.say(chain ? "chainPerfect" : "netPerfect", 0.56 * three, hoop);
    else {
      this.say("jam", b === "over" ? 1 : 0.72, hoop);
      this.say(net, 0.2, hoop, 0.09);
      // (The fence behind the Cage's basket shakes with it in the picture.)
      if (chain && b === "dunk") this.say("chainFence", 0.13, hoop, 0.12);
    }
    return b;
  }

  private vel = new Map<number, [number, number]>();
  /** The man the person has. */
  private mine = -1;
  private made = -99;
  /** Dribbles on one spot, one after another. */
  private stood = 0;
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
  bounce(s: HoopSim, me: number, fell = 0) {
    const e = s.ball.state === "held" ? s.ents[s.ball.holder] : undefined;
    this.mine = me;
    // (Loose, passed or through the net: it is the ball, and it is heard, harder the faster it came down.)
    if (!e)
      return void this.say(
        this.bounceOf(fell > 14 ? "Hard" : "Soft"),
        fell > 14 ? 0.4 : 0.24,
        this.see(s.ball.x, s.ball.y),
      );
    // (His own is heard at every touch. Another man's gives way: to a steal, to the check, and to being far from anybody of his.)
    const own = e.i === me;
    // (Just taken off somebody: that is what is heard, not the new man's first dribble on top of it.)
    if (!own && this.now - this.took < 0.25) return;
    // (The check has its own.)
    if (!own && this.due.length) return;
    // (Another man's only when it is at his own man's feet: the one he is guarding.)
    const m = s.ents[me];
    if (e.i !== me && (!m || Math.hypot(e.x - m.x, e.y - m.y) > NEAR)) return;
    const v = Math.hypot(e.vx, e.vy);
    // (He stands there and bounces it: heard three times it is known, and goes on under everything else.)
    this.stood = v < 3 && e.mv <= 0 ? this.stood + 1 : 0;
    const told = Math.max(0.35, Math.min(1, 1.6 - 0.2 * this.stood));
    const hard = e.mv > 0 ? 1 : clamp01((v - 3) / RUN);
    const how = e.mv > 0 && CROSS.has(MOVES[e.mk] ?? "") ? "Cross" : hard > 0.45 ? "Hard" : "Soft";
    this.say(this.bounceOf(how), (0.2 + 0.2 * hard) * (own ? 1 : 0.6 * told), this.at(e));
  }

  events(s: HoopSim, evs: readonly Ev[], home = 0) {
    for (const ev of evs) {
      this.event(s, ev, home);
      // (Swatted as he let go: then that is what happened to it.)
      if (ev.k === "release" && !evs.some((b) => b.k === "block" && b.e === ev.e)) this.lets(s, ev);
    }
  }
  private event(s: HoopSim, ev: Ev, home: number) {
    // (At a street court everybody by the fence likes a good play, whoever makes it.)
    const ours = (i: number) => this.stone || (s.ents[i]?.team ?? 0) === home;
    const people = s.mode === "half";
    const hoop = this.see(25, 5.25);
    const close = s.game && !s.park && s.q >= 4 && Math.abs(s.score[0] - s.score[1]) <= 6;
    if (ev.k === "bounce") {
      // (With a picture the drawn ball says when it meets the floor: `bounce`.)
      if (!this.shown && ev.v > 4)
        this.say(
          this.bounceOf(ev.v > 12 ? "Hard" : "Soft"),
          0.12 + 0.2 * clamp01(ev.v / 22),
          this.see(s.ball.x, s.ball.y),
        );
    } else if (ev.k === "catch") {
      // (Into his own hands. The rest of the passing is seen; heard, it was 130 slaps a game.)
      if (ev.e === this.mine) this.say("hands", 0.14, this.at(s.ents[ev.e]));
    } else if (ev.k === "tip") this.say("hands", ev.one ? 0.4 : 0.22, this.at(s.ents[ev.by]));
    else if (ev.k === "make" || (ev.k === "ft" && ev.made && s.n - this.made > 12)) {
      this.made = s.n;
      if (ev.k === "ft") {
        this.say(this.venue === "cage" ? "chainNet" : "swish", 0.4, hoop);
        if (people && ours(ev.e)) this.crowd("clap", close ? 1.15 : 0.8, 0.16);
        return;
      }
      const b = this.goes(ev, hoop);
      // (Dunked on in the park: the picture lays him on the floor though the rules have him on his feet (the same question as falls.ts `downToo`).)
      const under =
        ev.kind === "dunk" && s.park?.rules?.court && ev.over !== undefined
          ? s.ents[ev.over]
          : undefined;
      const check = s.park?.check;
      if (under && !under.down && check && check.top !== under.i && check.gets !== under.i)
        this.say(this.fall, 0.38, this.at(under), TO_FLOOR);
      this.nearly(s, ev);
      if (!people) return;
      if (b === "over") (this.cheers(0.14), (this.stir = 1));
      else if (this.stone) {
        // At the fence nobody claps for two points. For one let go exactly right somebody says so, now and then, with his hand on it.
        // (Not when it was the last: then they all have.)
        const last = this.wins(s, (s.ents[ev.e]?.team ?? 0) as 0 | 1, 0);
        if (b === "perfect" && !last && this.now - this.shouted > SHOUT) {
          this.shouted = this.now;
          this.oneOf(0.36, 0.3);
          if (this.venue === "cage") this.say("fenceHand", 0.24, undefined, 0.42);
        }
      } else if (ours(ev.e)) {
        const big = b === "dunk" || b === "perfect";
        this.crowd(
          big || ev.pts === 3 ? "cheer" : "clap",
          close ? 1.15 : big ? 1 : 0.8,
          big ? 0.3 : 0.16,
        );
      } else if (close && (b === "dunk" || ev.pts === 3)) this.crowd("groan", 0.8);
    } else if (ev.k === "miss" || (ev.k === "ft" && !ev.made && s.n - this.made > 12)) {
      this.made = s.n;
      if (ev.k === "ft" || !ev.air) this.say("rim", 0.42, hoop);
      if (ev.k === "miss" && people && close && ours(ev.e)) this.crowd("ooh", 0.8);
    } else if (ev.k === "glass") {
      // (The picture says when it is there, and how hard: `struck`.)
      if (!this.shown) this.say("glass", 0.4, hoop, ev.hit / 60);
    } else if (ev.k === "block") {
      this.say("hands", 0.5, this.at(s.ents[ev.by]));
      if (people && ours(ev.by) && !this.moment("blockNo", 0.48, 0.12))
        this.crowd(ev.chase || ev.how === "pin" ? "roar" : "cheer");
    } else if (ev.k === "steal") {
      // (Off a man's dribble, or out of the air: two different things to have happened to him. Louder when his own man is in it.)
      this.took = this.now;
      const his = ev.e === this.mine || ev.by === this.mine;
      this.say(
        ev.how === "strip" ? "taken" : "pickedOff",
        his ? 0.6 : 0.38,
        this.at(s.ents[ev.by]),
      );
      // (At a fence not for every ball that changes hands: for his own, one of them, now and then.)
      if (people && this.stone) {
        if (ev.by === this.mine && this.now - this.shouted > SHOUT) {
          this.shouted = this.now;
          this.oneOf(0.32, 0.3);
        }
      } else if (people && ours(ev.by)) this.crowd("cheer", 0.8, 0.3);
    } else if (ev.k === "release") this.let.set(ev.e, Math.abs(ev.err));
    else if (ev.k === "line") {
      // (Over the line: OUT on the screen, and one of them says it.)
      if (this.stone) this.say("out", 0.3, undefined, 0.04);
      else this.whistle(0);
    } else if (ev.k === "check") this.check(s, ev);
    else if (ev.k === "hand") {
      // ("On time": said on the screen as he presses, and heard then.)
      if (ev.by === this.mine) {
        this.handed = this.now;
        this.say("contest", 0.24, this.at(s.ents[ev.e]));
      }
    } else if (ev.k === "wall") {
      // (SHUT HIM DOWN: his chest, and the other one's shoes as he has to stop.)
      this.say("chest", 0.42, this.at(s.ents[ev.by]));
      this.say("shoe", 0.14, this.at(s.ents[ev.e]), 0.09);
      if (this.stone && ev.by === this.mine && this.now - this.shouted > SHOUT) {
        this.shouted = this.now;
        this.oneOf(0.3, 0.35);
      }
    } else if (ev.k === "down") {
      if (ev.how !== "stumble" && ev.how !== "spun") this.put.set(ev.by, ev.n);
      if (ev.how === "stumble") this.say("squeak", 0.09, this.at(s.ents[ev.e]));
      else {
        // (Spun round, he stays on his feet: his shoes, not his back.)
        if (ev.how === "spun") this.say("shoe", 0.2, this.at(s.ents[ev.e]), 0.1);
        else this.say(this.fall, 0.4, this.at(s.ents[ev.e]), TO_FLOOR);
        // (Put down by a dunk: they hold their breath until it is through.)
        if (
          people &&
          s.ents[ev.by]?.shot?.kind !== "dunk" &&
          !(ev.how === "ankles" && this.moment("anklesOoh", 0.5, TO_FLOOR + 0.16))
        )
          this.crowd(
            ours(ev.by) ? (ev.how === "ankles" ? "ooh" : "roar") : "ooh",
            1,
            TO_FLOOR + 0.16,
          );
      }
    } else if (ev.k === "dive") this.say(this.fall, 0.3, this.at(s.ents[ev.e]), TO_FLOOR);
    else if (ev.k === "clock") {
      // (The table's horn when the clock beats them; the whistle when he throws it away. Both are words on the screen just then.)
      if (ev.lost) this.whistle(0);
      else if (!s.park) this.say("horn", 0.15);
    } else if (ev.k === "foul" || ev.k === "charge") {
      if (ev.k === "charge") this.say(this.fall, 0.34, this.at(s.ents[ev.by]), TO_FLOOR);
      // (In the park nobody has a whistle.)
      // Nor is it blown for a bump that is played on (non-stop basketball, no free throws): a whistle nobody stops for is what sounds random.
      if (ev.k === "charge" || ev.shots > 0 || s.phase !== "live") this.whistle(0);
    } else if (ev.k === "period" || ev.k === "final") {
      if (!s.park) this.say("horn", 0.2);
      if (ev.k === "final" && people) {
        // (By his own side: at the fence they are for him. Losing never sounds like winning.)
        const us = s.ents[this.mine]?.team ?? 0;
        const won = s.score[us]! > s.score[1 - us]!;
        // (The last basket: the recorded cheer, where it went the right way.)
        if (this.stone ? won : s.score[0] > s.score[1]) this.cheers(0.3);
        if (!this.stone) {
          if (s.score[0] > s.score[1]) this.crowd("roar", 1, 0.5);
        } else if (won) this.goWild(0.4);
        else this.say("fenceAww", 0.34, undefined, 0.6);
      }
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
    this.checks(s);
    // One on one: the next man comes in by the gate. (Asked of the first picture: what the game says before that nobody passes on.)
    if (!this.came) {
      this.came = true;
      if (s.park?.rules?.run && s.n < 90 && s.score[0] + s.score[1] === 0 && this.venue === "cage")
        this.say("gate", 0.3, undefined, 0.05);
    }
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
