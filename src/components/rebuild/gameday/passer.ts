/**
 * The quarterback of free football (TWO ON TWO, BB Players/FREE-FOOTBALL.md): what he is seen to do. The rules say it in one thing to read (`Passer`), nothing is told in words, so no
 * word can get lost; this decides nothing. He is looked at from 20 to 30 yards off on a phone: whole shapes, his shoulders turned to the man he looks at, a wind-up long enough to be read.
 */
import { FIELD_W } from "@/lib/rebuild/play/design";
import { RELEASE } from "../athlete/football-set";
import { ready } from "../athlete/packs";
import type { Man } from "./football-moves";
import type { ToBall } from "./in-the-air";
import { dropOf, holdOf, snapOf, type Pocket } from "./quarterback";

/** What the rules say of him. */
export interface Passer {
  who: string;
  does: "waits" | "snap" | "drop" | "stands" | "winds" | "threw" | "runs" | "down";
  /** The game's clock as that began. */
  since: number;
  /** The man he has his eyes on. */
  looks: string | null;
  looksSince: number;
  /** Settled before the ball goes: when it leaves his hand, to whom, long and high or short and flat. */
  throws: { at: number; to: string; high: boolean } | null;
  fakes: { at: number; to: string } | null;
  /** Nobody is open: arms out. */
  begs: boolean;
  /** Receivers who are open just now: a hand goes up. */
  open: readonly string[];
}
/** Of the stage's Rig, what is used here. */
export interface PasserRig {
  doing: string;
  watch: number | null;
  /** What his eyes and his trunk are after (Rig.toBall): here only those, his hands stay on the ball. */
  toBall: ToBall | null;
  /** How tall he is (yards). */
  tall: number;
  pocket: { at: Pocket; hold: string; ways: Readonly<Record<string, string>> } | null;
  show(id: string, o: { flip?: boolean; in?: number; out?: number; speed?: number; hold?: boolean; top?: boolean; from?: number }): boolean;
  quit(out?: number): void;
}
/** A pump fake is at its farthest at this frame of its drawing (thirty a second). */
const PUMPED = 9;
/** His shoulders come round to the next man this fast (radians a second), and how eagerly. */
const ROUND = 7.5, EAGER = 11;
/** From so far off a small turn is no turn: looking at a man he comes round by this much more than the man is off, and never past this (radians). Throwing he is turned as he throws. */
const MORE = 1.6, MOST = 1.2;
/** Holding it he has one shoulder in front, so his chest shows to his right: he is turned back by this much, or a look to his left would be hardly a look (radians). */
const SQUARE = -0.4;
/** Seen from behind, hips alone say little: his trunk goes on round that way by this share of how far off the man is, at most so far to his left and to his right (radians; he can turn farther to his left, the shoulder in front is his left one). */
const TWIST = 1.1, LEFT = 0.65, RIGHT = 0.3;
const HALF = FIELD_W / 2;
/** So long after the ball has gone his arm is let go of (seconds). */
const THROUGH = 0.4;
const turned = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

export class PasserShow {
  private did = "";
  private of: object | null = null;
  private way: number | null = null;
  /** Once a picture, before he is drawn. `at` = where a man is, `me` = where he is himself (map); `ahead` = the way the attack goes (radians, 0 = up the field). */
  step(r: PasserRig, q: Passer, t: number, dt: number, me: { x: number; y: number }, at: (id: string) => { x: number; y: number } | undefined, m: Man, down: number, ahead = 0) {
    r.pocket ??= { at: "easy", hold: holdOf(m, down, "easy"), ways: dropOf(m, down, "easy") };
    if (q.does !== this.did) {
      if (q.does === "snap") r.show(snapOf(m, down), { in: 0.08, out: 0.2 });
      if (/^(clArms|qbPump)/.test(r.doing) && q.does !== "stands") r.quit(0.12);
      if (q.does === "runs" && r.doing) r.quit(0.14);
      this.did = q.does;
      this.of = null;
    }
    // Where his shoulders go: to the man he throws to, else to the one he looks at, else straight ahead. (Running he is a runner: his legs say it.)
    const man = q.throws?.to ?? q.fakes?.to ?? q.looks, p = man ? at(man) : undefined;
    if (q.does !== "runs" && q.does !== "down") {
      const to = p ? turned(Math.atan2(p.x - me.x, p.y - me.y) - ahead) : 0, want = ahead + (q.throws ? to : p ? SQUARE + Math.max(-MOST, Math.min(MOST, to * MORE)) : 0), off = turned(want - (this.way ??= ahead));
      this.way = turned(this.way + Math.sign(off) * Math.min(Math.abs(off), ROUND * dt, Math.abs(off) * EAGER * dt + 0.002));
      r.watch = this.way;
      // (His helmet right on the man: a head seen from the side is what tells left from right from behind.)
      const see = p ? ([p.x - HALF, r.tall * 0.8, -p.y] as const) : null;
      r.toBall = see && !q.throws ? { at: [...see], k: [0, 0], palm: 0, trunk: [0, Math.max(-RIGHT, Math.min(LEFT, -to * TWIST))], look: [...see], eyes: 1 } : null;
    } else [this.way, r.toBall] = [null, null];
    // The wind-up: slowed or hurried so that his arm comes through in the picture in which the ball goes.
    if (q.throws && q.throws !== this.of && q.does === "winds") {
      this.of = q.throws;
      const left = Math.max(0.1, q.throws.at - t);
      r.show(ready(q.throws.high ? "thLob" : "thBullet", "nfl"), { in: 0.07, out: 0.25, speed: RELEASE / 30 / left });
    } else if (q.fakes && q.fakes !== this.of && q.does === "stands") {
      this.of = q.fakes;
      r.show(ready("qbPumpBig", "nfl"), { in: 0.06, out: 0.2, speed: PUMPED / 30 / Math.max(0.1, q.fakes.at - t) });
    }
    if (q.does === "threw" && t - q.since > THROUGH && r.doing.startsWith("th")) r.quit(0.25);
    if (q.begs && q.does === "stands" && !r.doing) r.show("clArms", { in: 0.16, out: 0.24, top: true, hold: true });
    else if (!q.begs && r.doing === "clArms") r.quit(0.2);
  }
}
