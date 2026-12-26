/**
 * The words of somebody's first go of ONE ON ONE (lib/park/football/one/first.ts says when). "Run here" stands on the field where the ball comes
 * down, the other two over the thumb they are for. ("Run under it", "JUMP" and "Take it in" were shown to three people new to it: under what, now,
 * and pull it in or run it in?)
 */
import { ArrowUp } from "lucide-react";
import type { RefObject } from "react";
import type { FirstWord } from "@/lib/park/football/one/first";
import type { CoverWord } from "@/lib/park/football/one/first-cover";

/** Every word there is, on either side of the ball. */
export type Word = FirstWord | CoverWord;

const TEXT: Record<Word, string> = { run: "Run here", jump: "Jump now", take: "Run it in", stay: "Stay with him", back: "Run it in", stop: "Get him" };
const AT: Record<Word, string> = { stay: "bottom-[152px] left-6", back: "bottom-[152px] left-6", stop: "bottom-[152px] left-6", run: "left-0 top-0", jump: "bottom-[152px] right-6", take: "bottom-[152px] left-6" };
/** Room for it at the edges of the picture (pixels): beside it, over it, under it. */
const EDGE = { side: 84, top: 170, foot: 24 };
/** As tall as he is on the picture, about. */
const POLE = 62;

export function FirstWords({ word, spot }: { word: Word | null; /** Moved to where the ball comes down, in every picture (`standAt`). */ spot: RefObject<HTMLDivElement | null> }) {
  if (!word) return null;
  return (
    <div key={word} ref={word === "run" ? spot : undefined} role="status" className={`absolute ${AT[word]} ${word === "run" ? "invisible" : ""}`}>
      <div className="flex animate-in zoom-in-75 items-center gap-1.5 whitespace-nowrap rounded-2xl bg-foreground px-4 py-2 font-display text-3xl leading-none text-background duration-150 motion-reduce:animate-none">
        {TEXT[word]}
        {(word === "take" || word === "back") && <ArrowUp className="h-6 w-6" strokeWidth={3} aria-hidden />}
      </div>
      {word === "run" ? (
        // (A sign on a pole: right over the spot it hid the man who stands beside it.)
        <i className="mx-auto block w-1 rounded-b-full bg-foreground" style={{ height: POLE }} aria-hidden />
      ) : (
        <i className={`absolute -bottom-1.5 h-4 w-4 rotate-45 bg-foreground ${word === "jump" ? "right-10" : "left-10"}`} aria-hidden />
      )}
    </div>
  );
}
/** Stands it with its foot on that point of the picture, or as near as the picture goes. */
export function standAt(el: HTMLElement | null, x: number, y: number): void {
  const box = el?.offsetParent;
  if (!el || !box) return;
  const px = Math.min(box.clientWidth - EDGE.side, Math.max(EDGE.side, x)), py = Math.min(box.clientHeight - EDGE.foot, Math.max(EDGE.top, y));
  el.style.transform = `translate(calc(${px.toFixed(1)}px - 50%), calc(${py.toFixed(1)}px - 100%))`;
  el.style.visibility = "visible";
}
