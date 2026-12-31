/**
 * ONE ON ONE at the Lot: the moment after the fourth ball. What it says; how it goes off is both sports' (go-end.tsx). The go is Park game's
 * (football/one-on-one.tsx); this only tells today's man of it (lib/park/today.ts), once.
 */
import { many } from "@/lib/many";
import { useEffect, useRef, useState } from "react";
import { type BallFacts, MOST, shortOf } from "@/lib/park/football/one/go";
import { goldNow, goldSaid } from "@/lib/park/gold-gloves";
import { countGo, type Today, todayAfter } from "@/lib/park/today";
import { type Ball, GoEnd } from "./go-end";

/** So near to his best is worth saying. */
export const NEAR = 5;
/**
 * What stands under the number: how near it was, never what went wrong. Far off it is nothing: after one great go, "Best 35" under five
 * ordinary ones pulled nobody (tried with ten goes). Which ball cost it he sees in the four above.
 */
export function endWord(score: number, was: number, man: (Today & { now: boolean }) | null = null): string {
  // (Once: the go that got them. A better one later is a new best again.)
  if (goldNow(score, was)) return goldSaid();
  // (Today's man comes before his own best while he stands there: he is who this go was for.)
  if (man?.now) return `${man.man.n} beaten`;
  if (man && !man.beaten && score <= was) return man.num + 1 - score <= NEAR ? `${man.num + 1 - score} short of ${man.man.n}` : "";
  if (score > was) return "New best";
  const short = shortOf(score, was);
  return short ? (short <= NEAR ? `${short} short of your best` : "") : score ? "Even with your best" : "";
}

/** The same for the corner's side: his best, or how near he was to it. */
export const coverEnd = (score: number, was: number) => {
  const short = shortOf(score, was);
  return score > was ? "New best" : short ? (short <= NEAR ? `${short} short of your best` : "") : score ? "Even with your best" : "";
};
/** Under a ball that was worth nothing: what became of it. */
const LOST: Record<BallFacts["kind"], string> = { caught: "", saved: "", dropped: "Dropped", picked: "Picked off", knocked: "Swatted", missed: "Missed" };

export function OneEnd({ balls, kinds, score, was, cover = false, onAgain, onLeave }: {
  /** The points of each ball, in order. */
  balls: readonly number[];
  /** How each ended, in the same order: a zero then says why. */
  kinds?: readonly BallFacts["kind"][] | undefined;
  score: number;
  /** His best before this go. */
  was: number;
  /** He was the corner: today's man and the gloves belong to the other side of it. */
  cover?: boolean;
  onAgain: () => void;
  onLeave: () => void;
}) {
  // (What it did to today's man is looked up once, before it counts as one of his goes.)
  const [man] = useState(() => (cover ? null : todayAfter(score)));
  const counted = useRef(false);
  useEffect(() => {
    if (!counted.current && !cover) countGo(score);
    counted.current = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const best = score > was || !!man?.now;
  return (
    <GoEnd
      balls={balls.map((b, i): Ball => ({ text: String(b), look: b >= MOST.ball ? "gold" : b ? "full" : "ring", points: b, under: !b && kinds?.[i] ? (cover ? "Caught" : LOST[kinds[i]]) : "" }))}
      count={(n) => (n >= balls.length ? score : balls.slice(0, n).reduce((a, b) => a + b, 0))}
      room={!!kinds && balls.includes(0)}
      total={score}
      best={best}
      word={cover ? coverEnd(score, was) : endWord(score, was, man)}
      says={`${many(score, "point")}.`}
      button="Again"
      onNext={onAgain}
      onLeave={onLeave}
    />
  );
}
