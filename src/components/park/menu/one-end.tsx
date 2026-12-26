/**
 * ONE ON ONE: the moment after the fourth ball. The four balls count up into one big number over the picture (he stays behind it), a new best
 * goes off like something, and a tap anywhere is the next go. All of it has happened within a second, and nobody has to wait for it: AGAIN
 * works while it is still going on. It holds nothing: the go is Park game's (football/one-on-one.tsx).
 */
import { type CSSProperties, useEffect, useRef, useState } from "react";
import { oneEndQuiet, oneEndSound } from "@/components/rebuild/gameday/audio/one-end";
import { haptic } from "@/lib/haptics";
import { type BallFacts, MOST, shortOf } from "@/lib/park/football/one/go";
import { GOLD, goldNow } from "@/lib/park/gold-gloves";

/** Milliseconds: from one ball's number to the next, until the word under it, and until a tap counts (a thumb still on JUMP is no answer). */
export const END = { ball: 105, word: 520, armed: 280 } as const;

/** So near to his best is worth saying. */
export const NEAR = 5;
/**
 * What stands under the number: how near it was, never what went wrong. Far off it is nothing: after one great go, "Best 35" under five
 * ordinary ones pulled nobody (tried with ten goes). Which ball cost it he sees in the four above.
 */
export function endWord(score: number, was: number): string {
  // (Once: the go that got them. A better one later is a new best again.)
  if (goldNow(score, was)) return GOLD.name;
  if (score > was) return "New best";
  const short = shortOf(score, was);
  return short ? (short <= NEAR ? `${short} short of your best` : "") : score ? "Even with your best" : "";
}

/** Under a ball that was worth nothing: what became of it. */
const LOST: Record<BallFacts["kind"], string> = { caught: "", saved: "", dropped: "Dropped", picked: "Picked", knocked: "Swatted", missed: "Missed" };

export const CSS = `
@keyframes one-ball { 0% { opacity: 0; transform: translateY(-14px) scale(.5); } 60% { opacity: 1; transform: scale(1.18); } 100% { opacity: 1; transform: none; } }
@keyframes one-hit { 0% { transform: scale(1.32); } 100% { transform: none; } }
@keyframes one-slam { 0% { transform: scale(1.9) rotate(-4deg); } 55% { transform: scale(.94) rotate(-1deg); } 100% { transform: none; } }
@keyframes one-ring { 0% { opacity: .9; transform: translate(-50%, -50%) scale(.25); } 100% { opacity: 0; transform: translate(-50%, -50%) scale(1); } }
@keyframes one-word { 0% { opacity: 0; letter-spacing: .3em; } 100% { opacity: 1; letter-spacing: .02em; } }
@keyframes one-call { 0%, 100% { transform: none; } 50% { transform: scale(1.045); } }
.one-ball { animation: one-ball .2s cubic-bezier(.3, 1.5, .5, 1) backwards; }
.one-hit { animation: one-hit .1s ease-out; }
.one-slam { animation: one-slam .3s cubic-bezier(.2, .9, .3, 1); }
.one-ring { animation: one-ring .5s cubic-bezier(.1, .7, .3, 1) forwards; }
.one-word { animation: one-word .18s ease-out backwards; }
.one-call { animation: one-call 1.1s ease-in-out .9s infinite; }
@media (prefers-reduced-motion: reduce) { .one-ball, .one-hit, .one-slam, .one-word, .one-call { animation: none; } .one-ring { display: none; } }
`;

export function OneEnd({ balls, kinds, score, was, onAgain, onLeave }: {
  /** The points of each ball, in order. */
  balls: readonly number[];
  /** How each ended, in the same order: a zero then says why. */
  kinds?: readonly BallFacts["kind"][] | undefined;
  score: number;
  /** His best before this go. */
  was: number;
  onAgain: () => void;
  onLeave: () => void;
}) {
  /** How many balls are counted in so far. */
  const [n, setN] = useState(0);
  const [told, setTold] = useState(false);
  const armed = useRef(false);
  const best = score > was;
  useEffect(() => {
    const t = [setTimeout(() => (armed.current = true), END.armed), setTimeout(() => (setTold(true), best && (haptic("success"), oneEndSound("best"))), END.word)];
    for (let i = 0; i < balls.length; i++) t.push(
      setTimeout(() => {
        setN(i + 1);
        if (balls[i]! > 0) haptic("light");
        oneEndSound("ball", balls[i]!);
        if (i === balls.length - 1) oneEndSound("total", score);
      }, END.ball * i));
    // (Whatever still rings is gone with it: nothing runs into the next snap.)
    return () => (t.forEach(clearTimeout), oneEndQuiet());
    // (One end, one count: it is made anew for every go.)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const all = n >= balls.length;
  const shown = all ? score : balls.slice(0, n).reduce((a, b) => a + b, 0);
  return (
    <div className="pointer-events-auto absolute inset-0 select-none overflow-hidden" role="group" aria-label={`${score} points.${endWord(score, was) && ` ${endWord(score, was)}.`}`}>
      <style>{CSS}</style>
      {/* (The picture stays: dark at the edges and behind the number, him in between.) */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,color-mix(in_oklab,var(--background)_62%,transparent),color-mix(in_oklab,var(--background)_84%,transparent))]" aria-hidden />
      <button type="button" autoFocus aria-label="Again" onClick={() => {
        // (Once: two quick taps are one next go.)
        if (!armed.current) return;
        armed.current = false;
        oneEndQuiet();
        onAgain();
      }} className="absolute inset-0 flex flex-col items-center justify-center gap-[clamp(.35rem,2dvh,1rem)] pb-[max(.5rem,env(safe-area-inset-bottom))] pt-[max(.5rem,env(safe-area-inset-top))]">
        <span className={`flex h-11 items-center gap-2.5 ${kinds && balls.includes(0) ? "mb-4" : ""}`} aria-hidden>
          {balls.map((b, i) => (
            <span key={i} className={`relative grid h-11 w-11 place-items-center rounded-full font-display text-2xl leading-none ${i < n ? "one-ball" : "invisible"} ${b >= MOST.ball ? "bg-warning text-warning-foreground" : b ? "bg-foreground text-background" : "border-2 border-foreground/35 text-foreground/55"}`}>
              {b}
              {!b && kinds?.[i] && <small className="absolute left-1/2 top-full mt-1 -translate-x-1/2 whitespace-nowrap font-sans text-[13px] font-bold leading-none text-foreground/85">{LOST[kinds[i]]}</small>}
            </span>
          ))}
        </span>
        <span className="relative" aria-hidden>
          {told && best && [0, 90].map((ms) => <i key={ms} className="one-ring absolute left-1/2 top-1/2 aspect-square w-[min(92vw,34rem)] rounded-full border-[6px] border-warning" style={{ animationDelay: `${ms}ms`, opacity: 0 } as CSSProperties} />)}
          <span key={told && best ? "best" : n} className={`relative block font-display text-[clamp(8rem,46dvh,13rem)] leading-[.82] tabular-nums ${told && best ? "one-slam text-warning" : `one-hit ${best && all ? "text-warning" : "text-foreground"}`}`}>{shown}</span>
        </span>
        <span className={`h-8 font-display text-3xl leading-none ${told ? "one-word" : "invisible"} ${best ? "text-warning" : "text-foreground/85"}`} aria-hidden>
          {endWord(score, was)}
        </span>
        <span className="one-call grid h-14 min-w-[14rem] place-items-center rounded-2xl bg-primary px-8 font-display text-3xl leading-none text-primary-foreground" aria-hidden>
          Again
        </span>
      </button>
      <button type="button" onClick={onLeave} className="absolute right-[max(0.75rem,env(safe-area-inset-right))] top-[max(0.75rem,env(safe-area-inset-top))] h-11 rounded-xl bg-background/85 px-4 text-[14px] font-bold">
        Done
      </button>
    </div>
  );
}
