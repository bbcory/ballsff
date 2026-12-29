/**
 * The words of somebody's first go of ONE ON ONE (lib/park/football/one/first.ts says when). "Run here" stands on the field where the ball comes
 * down, the other two over the thumb they are for. ("Run under it", "JUMP" and "Take it in" were shown to three people new to it: under what, now,
 * and pull it in or run it in? And "Run it in" left three of three unsure whether they had it.)
 */
import { ArrowUp } from "lucide-react";
import type { RefObject } from "react";
import type { FirstWord } from "@/lib/park/football/one/first";
import type { CoverWord } from "@/lib/park/football/one/first-cover";
import type { SideWord } from "@/lib/park/football/two/sides";

/** Every word there is, on either side of the ball. */
export type Word = FirstWord | CoverWord | SideWord;

const TEXT: Record<Word, string> = { cut: "Cut to get open", run: "Run here", jump: "Jump now", take: "Caught! Run", stay: "Stay with him", back: "Caught! Run", stop: "Get him", move: "Move", pass: "Throw: tap hard, hold high", aside: "Step aside!", on: "Stay on him", eyes: "Watch his eyes" };
const AT: Record<Word, string> = { cut: "bottom-[152px] left-[var(--al,1.5rem)]", move: "bottom-[152px] left-[var(--al,1.5rem)]", aside: "bottom-[152px] left-[var(--al,1.5rem)]", on: "bottom-[152px] left-[var(--al,1.5rem)]", eyes: "bottom-[152px] left-[var(--al,1.5rem)]", pass: "bottom-[152px] right-[var(--ar,1.5rem)]", stay: "bottom-[152px] left-[var(--al,1.5rem)]", back: "bottom-[152px] left-[var(--al,1.5rem)]", stop: "bottom-[152px] left-[var(--al,1.5rem)]", run: "left-0 top-0", jump: "bottom-[152px] right-[var(--ar,1.5rem)]", take: "bottom-[152px] left-[var(--al,1.5rem)]" };
/** Room for it at the edges of the picture (pixels): beside it, over it, under it. */
const EDGE = { side: 84, top: 170, foot: 24 };
/** As tall as he is on the picture, about. */
const POLE = 62;

export function FirstWords({ word, spot, push }: { /** Turned to where his thumb has to push for it (`pushTo`). */ push?: RefObject<HTMLDivElement | null> | undefined; word: Word | null; /** Moved to where the ball comes down, in every picture (`standAt`). */ spot: RefObject<HTMLDivElement | null> }) {
  if (!word) return null;
  return (
    <>
    {/* (Far up the field looks like right beside him: two of three people new to it didn't see where "here" was. So the thumb is shown the way too, on the stick's rim: its middle is 82 from both edges, air-practice.tsx.) */}
    {word === "run" && (
      <div ref={push} data-push="" className="invisible absolute bottom-[82px] left-[calc(var(--al,1.5rem)+58px)] h-0 w-0" aria-hidden>
        <i className="absolute -left-5 -top-[78px] grid h-10 w-10 place-items-center rounded-full bg-foreground text-background">
          <ArrowUp className="h-7 w-7" strokeWidth={3.5} />
        </i>
      </div>
    )}
    <div key={word} ref={word === "run" ? spot : undefined} role="status" className={`absolute ${AT[word]} ${word === "run" ? "invisible" : ""}`}>
      <div className="flex animate-in zoom-in-75 items-center gap-1.5 whitespace-nowrap rounded-2xl bg-foreground px-4 py-2 font-display text-3xl leading-none text-background duration-150 motion-reduce:animate-none">
        {TEXT[word]}
        {(word === "take" || word === "back") && <ArrowUp className="h-6 w-6" strokeWidth={3} aria-hidden />}
      </div>
      {word === "run" ? (
        // (A sign on a pole: right over the spot it hid the man who stands beside it.)
        <i className="mx-auto block w-1 rounded-b-full bg-foreground" style={{ height: POLE }} aria-hidden />
      ) : (
        <i className={`absolute -bottom-1.5 h-4 w-4 rotate-45 bg-foreground ${word === "jump" || word === "pass" ? "right-10" : "left-10"}`} aria-hidden />
      )}
    </div>
    </>
  );
}
/** Turns the stick's arrow: so far to the right and so far up the field from him (the thumb goes as the field does, up is up). */
export function pushTo(el: HTMLElement | null, right: number, up: number): void {
  if (!el || Math.hypot(right, up) < 0.3) return;
  el.style.transform = `rotate(${((Math.atan2(right, up) * 180) / Math.PI).toFixed(1)}deg)`;
  el.style.visibility = "visible";
}
/** Stands it with its foot on that point of the picture, or as near as the picture goes. */
export function standAt(el: HTMLElement | null, x: number, y: number): void {
  const box = el?.offsetParent;
  if (!el || !box) return;
  const px = Math.min(box.clientWidth - EDGE.side, Math.max(EDGE.side, x)), py = Math.min(box.clientHeight - EDGE.foot, Math.max(EDGE.top, y));
  el.style.transform = `translate(calc(${px.toFixed(1)}px - 50%), calc(${py.toFixed(1)}px - 100%))`;
  el.style.visibility = "visible";
}
