/**
 * THE CONTACT (BB Players/CATCH.md): one decision, made early and kept. Rules only, no drawing.
 *
 * As soon as it can be known, the rules play the next moment ahead, write down what happens when the ball gets to a man, and then that IS what happens. The drawing picks
 * its move FOR it and brings the hands there. There is no other way for a ball to be caught, tipped or missed.
 *
 * WHEN IT IS THERE
 *  - In a jump or a dive: from the step of the press, if the ball comes near him in it at all.
 *  - On his feet: AHEAD seconds before the ball is at him.
 *  - `man.contact` is his own part in it. Two men at one ball both have one, with the same `t` or nearly, and each names the other in `foe`. Null: no ball is coming to him.
 *
 * WHAT CAN CHANGE IT, AND NOTHING ELSE
 *  - Somebody in it presses (JUMP, DIVE, DIVE in a jump), or a man is bumped, or another pair of hands touches the ball first. Then it is settled anew: a new object with a
 *    new `n`. A moved thumb does NOT change it: in the air he can't steer from then on, and on his feet his legs take him to `body`.
 *  - After a bobble the ball is a new ball: a new contact follows for whoever can get it.
 *
 * WHAT THE DRAWING MAY ASK: `bring(world, man, dx, dy)`: move the MAN himself (so shadow, camera and the other man agree with the picture) so that his feet are this much
 * farther at `t`. At most BRING yards in all, spread over the time that is left. Never more, never after `t`.
 */

/** Seconds before the ball is at a man on his feet when it is settled; and how far the drawing may have him moved, yards. */
export const AHEAD = 0.35;
export const BRING = 0.6;

/** How he gets to it. `stretch`: DIVE pressed in the middle of a jump. */
export type Stance = "stand" | "run" | "jump" | "dive" | "stretch";
/** Where on him the ball is at `t`, from the soles up. The number is in `at3.high`: ankles < 0.18, knees < 0.38, chest < 0.72, head < 1.02, high above that. */
export type Height = "ankles" | "knees" | "chest" | "head" | "high";
/** As HE sees it. `behind`: past his shoulder, he has to turn or reach back for it. */
export type Side = "left" | "middle" | "right" | "behind";
/** What he is doing, seen from the ball: standing, running away from where it comes from (over the shoulder), toward it, or across its path. */
export type Way = "still" | "away" | "toward" | "across";
export type Hands = "both" | "left" | "right";
/**
 * How it ends FOR HIM.
 *  caught    his: palms on it at `t`, in them from then on (a defender's catch too: then `side` "d", that is a pick)
 *  bobbled   his hands are on it at `t` and somebody (`by`) is the reason that it hops: it is alive again
 *  knocked   this man knocks it away (his hand is on it at `t`)
 *  robbed    it was coming to him, and `by` takes it or knocks it away first, in front of his hands: his arms close on nothing
 *  short     nobody else in it: he doesn't get there. `gap` says by how much. The picture has to SHOW that: hands clearly not at the ball
 */
export type Ends = "caught" | "bobbled" | "knocked" | "robbed" | "short";

export interface Contact {
  /** Counts up through the whole world: a new number is a new decision (choose the move again), the same number is the same one (keep it). */
  readonly n: number;
  readonly who: string;
  /** World seconds: when it was settled, and when the ball is at his hands (short: when it is nearest to them). */
  readonly at: number;
  readonly t: number;
  /** The ball at `t`: where, and how fast it comes (yards, yards a second; z is height). */
  readonly ball: { readonly x: number; readonly y: number; readonly z: number; readonly vx: number; readonly vy: number; readonly vz: number };
  /** He at `t`, before any `bring`: his feet on the map, how high they are off the grass, which way he faces, how fast he is. */
  readonly body: { readonly x: number; readonly y: number; readonly up: number; readonly dir: number; readonly speed: number };
  readonly stance: Stance;
  /** World seconds of the press he is in (null: on his feet). */
  readonly press: number | null;
  readonly way: Way;
  readonly height: Height;
  readonly side: Side;
  /** The same as numbers, in shares of his height, from his feet as he faces: ahead of him, to his right, up from his soles. */
  readonly at3: { readonly ahead: number; readonly right: number; readonly high: number };
  readonly hands: Hands;
  readonly ends: Ends;
  /** Yards his hands are short of it (0 when they are on it). */
  readonly gap: number;
  /** He met it at the very top of his jump, or at the best moment: a clean, sure one. */
  readonly clean: boolean;
  /** The man of the other side who is in it with him: who, how far his body is (yards), whether his hands are at the ball too, whether he is off the grass. */
  readonly foe: { readonly id: string; readonly far: number; readonly hands: boolean; readonly up: boolean } | null;
  /** Whose doing it is when it is bobbled or robbed. */
  readonly by: string | null;
  /** What comes after: he runs on, he lands on his feet, he goes down (after a dive always). World seconds he is back on the grass (null: he never leaves it). */
  readonly after: "run" | "feet" | "down";
  readonly lands: number | null;
}
