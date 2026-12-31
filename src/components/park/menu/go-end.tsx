/**
 * ONE ON ONE's last moment, the same in both sports: balls count up into one big number over the picture (he stays behind it), a new best goes off
 * like something, and a tap anywhere is the next go. All of it has happened within a second, and nobody has to wait for it: the next go works
 * while it is still going on. What it says is each sport's own (one-end.tsx, row-end.tsx).
 */
import { type CSSProperties, type ReactNode, useEffect, useRef, useState } from "react";
import { oneEndQuiet, oneEndSound } from "@/components/rebuild/gameday/audio/one-end";
import { gameBuzz } from "@/lib/buzz";

/** Milliseconds: from one ball's number to the next, until the word under it, and until a tap counts (a thumb still on JUMP is no answer). */
export const END = { ball: 105, word: 520, armed: 280 } as const;

const CSS = `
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

export interface Ball {
  text: string;
  /** Gold: as good as it gets. Full: his. Ring: nothing came of it. Open: still to come. Goal: the one that would be a new best. */
  look: "gold" | "full" | "ring" | "open" | "goal";
  /** How it sounds as it is counted, 0 to 10. Left out: it is there from the start and says nothing. */
  points?: number | undefined;
  /** A small word under it. */
  under?: string | undefined;
}
const LOOK: Record<Ball["look"], string> = {
  gold: "bg-warning text-warning-foreground",
  full: "bg-foreground text-background",
  ring: "border-2 border-foreground/35 text-foreground/55",
  open: "border-2 border-foreground/35 text-foreground/55",
  goal: "border-2 border-dashed border-warning text-warning",
};

export function GoEnd({ balls, count, unit, small = false, room, total, best, word, note, says, button, stake, leave = "Done", onNext, onLeave }: {
  balls: readonly Ball[];
  /** The big number when so many of the counted balls are in. */
  count: (n: number) => ReactNode;
  /** What the big number counts, small under it. */
  unit?: string | undefined;
  /** More than a number on a ball: a little smaller. */
  small?: boolean;
  /** There is a word under one of the balls. */
  room: boolean;
  /** What the whole of it is worth, for the hit under it: 0 is silent. */
  total: number;
  best: boolean;
  word: string;
  /** One more line under it: who comes next. */
  note?: string | undefined;
  /** All of it, for somebody who can't see it. */
  says: string;
  button: string;
  /** What hangs on it, small in the button. */
  stake?: string | undefined;
  /** What the small button says: "Later" where something waits for him. */
  leave?: string | undefined;
  onNext: () => void;
  onLeave: () => void;
}) {
  /** The balls that are counted now, and how many of them are in so far. */
  const counted = balls.flatMap((b, i) => (b.points === undefined ? [] : [{ i, points: b.points }]));
  const [n, setN] = useState(0);
  const [told, setTold] = useState(false);
  const armed = useRef(false);
  useEffect(() => {
    const t = [setTimeout(() => (armed.current = true), END.armed), setTimeout(() => (setTold(true), best && (gameBuzz("football", "success"), oneEndSound("best"))), END.word)];
    counted.forEach(({ points }, k) =>
      t.push(
        setTimeout(() => {
          setN(k + 1);
          if (points > 0) gameBuzz("football", "light");
          oneEndSound("ball", points);
          if (k === counted.length - 1) oneEndSound("total", total);
        }, END.ball * k),
      ),
    );
    // (Whatever still rings is gone with it: nothing runs into the next go.)
    return () => (t.forEach(clearTimeout), oneEndQuiet());
    // (One end, one count: it is made anew for every go.)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const all = n >= counted.length;
  const isIn = (i: number) => {
    const k = counted.findIndex((c) => c.i === i);
    return k < 0 ? "" : k < n ? "one-ball" : "invisible";
  };
  return (
    <div className="pointer-events-auto absolute inset-0 select-none overflow-hidden" role="group" aria-label={`${says}${word && ` ${word.replace(/\.$/, "")}.`}${note ? ` ${note}` : ""}`}>
      <style>{CSS}</style>
      {/* (The picture stays: dark at the edges and behind the number, him in between.) */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,color-mix(in_oklab,var(--background)_62%,transparent),color-mix(in_oklab,var(--background)_84%,transparent))]" aria-hidden />
      <button type="button" autoFocus aria-label={stake ? `${button}. ${stake}` : button} onClick={() => {
        // (Once: two quick taps are one next go.)
        if (!armed.current) return;
        armed.current = false;
        oneEndQuiet();
        onNext();
      }} className="absolute inset-0 flex flex-col items-center justify-center gap-[clamp(.35rem,2dvh,1rem)] pb-[max(.5rem,var(--safe-bottom,0px))] pt-[max(.5rem,var(--safe-top,0px))]">
        {balls.length > 0 && <span className={`flex h-11 items-center gap-2.5 ${room ? "mb-4" : ""}`} aria-hidden>
          {balls.map((b, i) => (
            <span key={i} className={`relative grid h-11 w-11 place-items-center rounded-full font-display ${small ? "text-xl" : "text-2xl"} leading-none ${isIn(i)} ${LOOK[b.look]}`}>
              {b.text}
              {b.under && <small className="absolute left-1/2 top-full mt-1 -translate-x-1/2 whitespace-nowrap font-sans text-[13px] font-bold leading-none text-foreground/85">{b.under}</small>}
            </span>
          ))}
        </span>}
        <span className="relative" aria-hidden>
          {told && best && [0, 90].map((ms) => <i key={ms} className="one-ring absolute left-1/2 top-1/2 aspect-square w-[min(92vw,34rem)] rounded-full border-[6px] border-warning" style={{ animationDelay: `${ms}ms`, opacity: 0 } as CSSProperties} />)}
          <span key={told && best ? "best" : n} className={`relative block font-display text-[clamp(8rem,46dvh,13rem)] leading-[.82] tabular-nums ${told && best ? "one-slam text-warning" : `one-hit ${best && all ? "text-warning" : "text-foreground"}`}`}>{count(n)}</span>
          {unit && <span className="relative mt-1.5 block text-center text-[15px] font-bold leading-none text-foreground/85">{unit}</span>}
        </span>
        <span className={`h-8 font-display text-3xl leading-none ${told ? "one-word" : "invisible"} ${best ? "text-warning" : "text-foreground/85"}`} aria-hidden>
          {word}
        </span>
        {note && <span className="px-3 text-center text-[15px] font-bold leading-tight text-foreground" aria-hidden>{note}</span>}
        <span className="one-call grid h-14 min-w-[14rem] place-items-center rounded-2xl bg-primary px-8 font-display text-3xl leading-none text-primary-foreground" aria-hidden>
          <span>
            {button}
            {stake && <span className="mt-0.5 block text-center font-sans text-[14px] font-bold leading-none">{stake}</span>}
          </span>
        </span>
      </button>
      <button type="button" onClick={onLeave} className="absolute right-[max(0.75rem,var(--side-r,0px))] top-[max(0.75rem,var(--safe-top,0px))] h-11 rounded-xl bg-background/85 px-4 text-[14px] font-bold">
        {leave}
      </button>
    </div>
  );
}
