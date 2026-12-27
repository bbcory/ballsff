/**
 * Park's shot bar, his own and the other man's (Cory, Dec 26: the gold's size is how good a shooter he is, what is let go in it goes in, and a man on him makes it smaller while he
 * shoots). So a miss explains itself: the hollow part is the gold that was taken from him. The other man's bar is the same one, beside him, while you guard him: there you see your own
 * defense work. The rule and its numbers are the game's (`shot.gold`, rebuild/nba/play); where it isn't there yet the bar is what it was. Pure but for the little component.
 */
import { forwardRef, useImperativeHandle, useRef } from "react";

/** What is read of a shot. `pw`: half of the gold right now; `gold.full`: ALL of it with nobody on him (both in steps); `gold.mid`: how far its middle is from the top of the jump. */
export interface ShotSeen {
  t: number;
  ideal: number;
  pw: number;
  /** Half of the green: a shot let go there is good about as often as not. */
  gw?: number | undefined;
  gold?: { full: number; mid: number } | null | undefined;
}
/** A piece of the bar, in shares of it from below. */
export interface Piece {
  at: number;
  high: number;
}
export interface Look {
  fill: number;
  gold: Piece;
  /** The green edge round it; without it such a basket of his would look like luck. */
  edge: Piece | null;
  /** As it would be with nobody on him; null: nothing has been taken from it that one could see. */
  was: Piece | null;
}
/** The middle of the gold stands always at the same height: the thumb learns one spot. */
const MID = 0.76;
/**
 * The bar shows the last part of the rise only, every step of the game `STEP` of it (5.4 px of 150), always at the same speed: a shot is timed by its rhythm, and a line that got faster
 * near the gold would make everybody late. Before that it stands empty, with the gold and what was taken of it to be seen already. (With all of the rise on it a step was 2.6 px, and a man
 * right on the shooter and one twelve feet away left the same thin line, seen Dec 26: the gold's size could not be read, and that is what the whole rule is about.)
 */
const STEP = 0.036;
export const barAt = (ideal: number, t: number): number => Math.min(1, Math.max(0, MID + (t - ideal) * STEP));
/** Shown from one step on: that is 0.036 of the bar, and of a small gold it is half. */
const SEEN = 0.012;
export function lookOf(s: ShotSeen): Look {
  const at = (v: number) => barAt(s.ideal, v);
  const piece = (half: number): Piece => {
    const mid = s.ideal + (s.gold?.mid ?? 0), low = at(mid - half);
    return { at: low, high: at(mid + half) - low };
  };
  // (As small as it really is: a gold drawn bigger than it counts would be a lie. Without the rule the old least size.)
  const gold = piece(s.gold ? s.pw : Math.max(s.pw, 1.2)), full = s.gold ? piece(s.gold.full / 2) : gold;
  return { fill: at(s.t), gold, edge: s.gw === undefined ? null : piece(s.gw), was: full.high - gold.high > SEEN ? full : null };
}

/** One word after a shot, small over the shooter: was there somebody on him? (A third is a man standing right in front of him, without a jump.) In between it says nothing. */
export const afterShot = (con: number | undefined): "Contested" | "Open" | null => (con === undefined ? null : con >= 0.33 ? "Contested" : con < 0.15 ? "Open" : null);

const pc = (v: number) => `${(v * 100).toFixed(2)}%`;
export function lay(el: HTMLElement | null, p: Piece | null) {
  if (!el) return;
  el.style.opacity = p ? "1" : "0";
  if (p) (el.style.bottom = pc(p.at)), (el.style.height = pc(p.high));
}

export interface FoeBarHandle {
  /** Drawn in every picture; null: he isn't shooting. `x`, `y`: his chest, `left`: on this side of him. */
  draw(l: Look | null, x: number, y: number, left: boolean, now: number): void;
  /** Your hand went up at the right moment: the bar gets a small push. */
  push(): void;
}
/** How long it stays after he has let go, so that one sees where the line was (milliseconds). */
const STAYS = 700;
export const FoeBar = forwardRef<FoeBarHandle>(function FoeBar(_, ref) {
  const box = useRef<HTMLDivElement>(null), bar = useRef<HTMLDivElement>(null), edge = useRef<HTMLDivElement>(null), was = useRef<HTMLDivElement>(null), gold = useRef<HTMLDivElement>(null), fill = useRef<HTMLDivElement>(null), last = useRef(-1e9);
  useImperativeHandle(ref, () => ({
    push() {
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      bar.current?.animate([{ transform: "scale(1)" }, { transform: "scale(1.16, 0.93)", offset: 0.35 }, { transform: "scale(1)" }], { duration: 240, easing: "ease-out" });
    },
    draw(l, x, y, left, now) {
      const b = box.current;
      if (!b) return;
      if (!l) return void (now - last.current > STAYS && (b.style.opacity = "0"));
      last.current = now;
      b.style.opacity = "1";
      b.style.transform = `translate(${(x + (left ? -58 : 34)).toFixed(0)}px, ${(y - 75).toFixed(0)}px)`;
      lay(edge.current, l.edge);
      lay(was.current, l.was);
      lay(gold.current, l.gold);
      if (fill.current) fill.current.style.height = pc(l.fill);
    },
  }));
  return (
    <div ref={box} data-foe-bar="" className="pointer-events-none absolute left-0 top-0 h-[150px] w-6" style={{ opacity: 0, transition: "opacity .12s" }} aria-hidden>
      {/* (Two of two people new to it weren't sure whose bar that was: it looks like his own. As YOU stands over him, HIM stands over this.) */}
      <span className="absolute bottom-full left-1/2 mb-1 -translate-x-1/2 rounded-md bg-background/90 px-1.5 py-1 text-[12px] font-extrabold leading-none text-foreground">HIM</span>
      <div ref={bar} className="nbp-meter !left-0 !top-0 !h-[150px]">
        <div ref={edge} className="nbp-meter-good" />
        <div ref={was} className="nbp-meter-was" />
        <div ref={gold} className="nbp-meter-best" />
        <div ref={fill} className="nbp-meter-fill" />
      </div>
    </div>
  );
});
