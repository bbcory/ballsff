/**
 * The words of somebody's first go of ONE ON ONE (lib/park/football/one/first.ts says when). "Run here" stands on the field where the ball comes
 * down, the other two over the thumb they are for. ("Run under it", "JUMP" and "Take it in" were shown to three people new to it: under what, now,
 * and pull it in or run it in?)
 */
import { ArrowUp } from "lucide-react";
import type { RefObject } from "react";
import type { FirstWord } from "@/lib/park/football/one/first";

const TEXT: Record<FirstWord, string> = { run: "Run here", jump: "Jump now", take: "Run it in" };
const AT: Record<FirstWord, string> = { run: "left-0 top-0", jump: "bottom-[152px] right-6", take: "bottom-[152px] left-6" };
/** Room for it at the edges of the picture (pixels): beside it, over it, under it. */
const EDGE = { side: 84, top: 118, foot: 40 };

export function FirstWords({ word, spot }: { word: FirstWord | null; /** Moved to where the ball comes down, in every picture (`standAt`). */ spot: RefObject<HTMLDivElement | null> }) {
  if (!word) return null;
  return (
    <div key={word} ref={word === "run" ? spot : undefined} role="status" className={`absolute ${AT[word]} ${word === "run" ? "invisible" : ""}`}>
      <div className="flex animate-in zoom-in-75 items-center gap-1.5 whitespace-nowrap rounded-2xl bg-foreground px-4 py-2 font-display text-3xl leading-none text-background duration-150 motion-reduce:animate-none">
        {TEXT[word]}
        {word === "take" && <ArrowUp className="h-6 w-6" strokeWidth={3} aria-hidden />}
      </div>
      <i className={`absolute -bottom-1.5 h-4 w-4 rotate-45 bg-foreground ${word === "run" ? "left-1/2 -ml-2" : word === "jump" ? "right-10" : "left-10"}`} aria-hidden />
    </div>
  );
}
/** Stands it with its tip on that point of the picture, or as near as the picture goes. */
export function standAt(el: HTMLElement | null, x: number, y: number): void {
  const box = el?.offsetParent;
  if (!el || !box) return;
  const px = Math.min(box.clientWidth - EDGE.side, Math.max(EDGE.side, x)), py = Math.min(box.clientHeight - EDGE.foot, Math.max(EDGE.top, y));
  el.style.transform = `translate(calc(${px.toFixed(1)}px - 50%), calc(${py.toFixed(1)}px - 100% - 12px))`;
  el.style.visibility = "visible";
}
