/**
 * Arcade: one line under "Loading the court…" that is some use in the very game that is loading. Another one the next time. Only what the game itself
 * teaches there (nba/gameday/teach.ts, gameday/how-to-play.tsx, park/football), so nothing here may name a button that game hasn't got.
 */
import { useState } from "react";
import { arcadeOn } from "@/lib/rebuild/arcade";

export const TIPS = {
  /** Basketball, everywhere: these hold for swipes and for buttons. */
  hoops: ["Hold SHOOT and let go in the gold.", "On defense, stay in front of your man first. Then go for the ball.", "When STEAL turns gold, tap it."],
  /** With swipes, if he has them on. */
  swipes: ["Swipe up to attack the basket.", "Swipe sideways for a crossover.", "Swipe down to step back and make room.", "On defense, swipe up to block a shot."],
  /** Somebody to pass to. */
  mates: ["Tap a teammate to pass to him."],
  /** Three on three. */
  three: ["After a rebound or a steal on defense, take it back past the arc before you score."],
  /** Football, both sides of the ball his. */
  football: ["Pull back and let go to throw. Point the pull at a receiver and the ball finds him.", "Hold a finger on a receiver before the snap to change his route.", "Keep calling the same play and the defense starts waiting for it.", "Send a man in motion. If a defender runs with him, it's man coverage.", "Ball in the air on defense: tap SWAT or PICK as the ring closes."],
  /** Football career, by what he plays. */
  qb: ["Pull back and let go to throw. Point the pull at a receiver and the ball finds him.", "Drag toward the defense and you take off with it."],
  skill: ["Swipe left or right to juke, up to hurdle.", "With a tackler low in front of you, hurdle him. Square in front of you, juke him."],
  def: ["Blocked? See how he's set. Off balance, swipe up and go straight through him."],
  /** Park: catching and covering. */
  catch: ["JUMP for a high ball, DIVE for one out of reach.", "Your left thumb runs you."],
  lot: ["Five on five, and you play one man all game, offense and defense.", "Two lights by the score. When both are out, somebody may come for the passer."],
  /** Football, any game: FIRE. */
  fire: ["When FIRE shows, tap it. Your whole team plays better for that one play."],
  /** Football against the computer, where he throws: the two halves of the screen. */
  halves: ["Your left thumb moves the quarterback. Only a pull on the right half throws."],
  /** Football outside a career: what the franchise has new. */
  franchise: ["In your franchise, the assistant can re-sign players for you, and you can undo it."],
  /** Football career. */
  footballCareer: ["A school that promises you a shot to start means it. Look for that before you sign.", "In college and the pros, Skip ahead plays your next games from your ratings.", "Got a takeover? It's the ring in the corner. Tap it when it's full."],
  /** Basketball career. */
  hoopsCareer: ["Got a takeover? It fills at the top right as you play well. Tap it when it's full.", "Short on time? Skip ahead plays your next games from your ratings."],
} as const;
export type TipKind = keyof typeof TIPS;

/** Pure: which line this time, `n` counted up by one with every loading screen. */
export const footballTips = (o: { job: "qb" | "skill" | "def" | null; two: boolean }): TipKind[] => [o.job ?? "football", "fire", ...(!o.two && (!o.job || o.job === "qb") ? (["halves"] as const) : []), o.job ? "footballCareer" : "franchise"];
export function tipFor(kinds: readonly TipKind[], n: number): string {
  const all = kinds.flatMap((k) => TIPS[k] as readonly string[]);
  return all.length ? all[((n % all.length) + all.length) % all.length]! : "";
}
/** Pure: what fits a basketball game of so many men. */
export const hoopTips = (o: { men: number; park: boolean; swipes: boolean; career?: boolean | undefined }): TipKind[] => ["hoops", ...(o.career ? (["hoopsCareer"] as const) : []), ...(o.swipes ? (["swipes"] as const) : []), ...(o.men > 2 ? (["mates"] as const) : []), ...(o.park && o.men === 6 ? (["three"] as const) : [])];

/** One wait can have two screens (the field, then the men coming out): the second says what the first did, for so long (ms). */
const SAME = 20_000;
let last: { tip: string; at: number } | null = null;
/** Pure but for that memory: the line for a screen that opens at `now`. */
export function sameOr(now: number, kinds: readonly TipKind[], pick: () => number): string {
  const fits = kinds.some((k) => (TIPS[k] as readonly string[]).includes(last?.tip ?? ""));
  if (!last || !fits || now - last.at > SAME) last = { tip: tipFor(kinds, pick()), at: now };
  return last.tip;
}
const KEY = "bb-loading-tip";
function next(): number {
  try {
    const n = (Number(localStorage.getItem(KEY)) || 0) + 1;
    localStorage.setItem(KEY, String(n));
    return n;
  } catch {
    return Math.floor(Math.random() * 97);
  }
}

/** The line for the scene a game starts with; the screens after it, for a while, say the same. */
export const nextTip = (kinds: readonly TipKind[]): string => sameOr(performance.now(), kinds, next);

/** (It comes a moment later than the word above it: whoever is in at once isn't shown a line he can't read.) */
export function LoadingTip({ kinds }: { kinds: readonly TipKind[] }) {
  const [{ tip, again }] = useState(() => {
    const before = last, now = arcadeOn() ? sameOr(performance.now(), kinds, next) : "";
    return { tip: now, again: !!before && before === last };
  });
  if (!tip) return null;
  return (
    <span data-tip-line="" className={`block max-w-[34ch] text-balance text-center font-sans text-[15px] font-semibold leading-snug text-foreground ${again ? "" : "animate-in fade-in delay-500 duration-300 fill-mode-both motion-reduce:animate-none"}`}>
      {tip}
    </span>
  );
}
