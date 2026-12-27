/**
 * What TWO ON TWO draws over the picture: YOU over his man, the ring at his feet that turns gold while the passer would throw to him (gold means now, as everywhere in the Park), and in his
 * first drive two short sentences (lib/park/football/two/words.ts). All of it is moved in every picture without React; only a new word draws again.
 */
import { ArrowUp } from "lucide-react";
import { forwardRef, useImperativeHandle, useRef, useState } from "react";
import { TWO_TEXT, type TwoWord } from "@/lib/park/football/two/words";
import { pushTo } from "./first-words";

type At = (x: number, y: number, z: number) => readonly [number, number, number, boolean];
export interface TwoPicture {
  me: { x: number; y: number };
  passer: { x: number; y: number };
  /** Where the drawn way goes first; null: none any more. */
  way: readonly [number, number] | null;
  you: boolean;
  open: boolean;
  word: TwoWord | null;
  /** The two who have just walked in, each with his name, and the line about them; null: nothing. */
  them?: { men: readonly { x: number; y: number; n: string }[]; does: string } | null;
  /** The man who comes for the one who throws: nothing stands over him. */
  rusher?: { x: number; y: number } | null;
}
export interface TwoWordsHandle {
  frame(p: TwoPicture | null, at: At): void;
}
const put = (el: HTMLElement | null, p: readonly [number, number, number, boolean] | null, how = "translate(-50%, -100%)") => {
  const box = el?.offsetParent;
  if (!el || !box) return;
  const on = !!p && p[3];
  el.style.visibility = on ? "visible" : "hidden";
  if (!on) return;
  const w = el.offsetWidth / 2 + 8, x = Math.min(box.clientWidth - w, Math.max(w, p[0])), y = Math.min(box.clientHeight - 8, Math.max(el.offsetHeight + 64, p[1]));
  el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) ${how}`;
};
export const TwoWords = forwardRef<TwoWordsHandle>(function TwoWords(_, ref) {
  const you = useRef<HTMLDivElement>(null), ring = useRef<HTMLElement>(null), bubble = useRef<HTMLDivElement>(null), push = useRef<HTMLDivElement>(null), last = useRef<TwoWord | null>(null), names = [useRef<HTMLDivElement>(null), useRef<HTMLDivElement>(null)], line = useRef<HTMLDivElement>(null), was = useRef("");
  const [word, setWord] = useState<TwoWord | null>(null);
  const [them, setThem] = useState<{ names: readonly string[]; does: string } | null>(null);
  useImperativeHandle(ref, () => ({
    frame(p, at) {
      if ((p?.word ?? null) !== last.current) setWord((last.current = p?.word ?? null));
      // (Not over the man who comes for him: from straight ahead he would be behind it.)
      const r9 = p?.rusher, hides = !!p && !!r9 && Math.hypot(r9.x - p.me.x, r9.y - p.me.y) < 6.2;
      put(you.current, p?.you && !hides ? at(p.me.x, p.me.y, 2.5) : null);
      const r = ring.current, a = p?.open ? at(p.me.x - 1.25, p.me.y, 0.03) : null, b = p?.open ? at(p.me.x + 1.25, p.me.y, 0.03) : null;
      if (r) {
        r.style.visibility = a?.[3] && b?.[3] ? "visible" : "hidden";
        if (a && b) {
          const w = Math.max(24, b[0] - a[0]);
          r.style.width = `${w.toFixed(1)}px`;
          r.style.height = `${(w * 0.36).toFixed(1)}px`;
          r.style.transform = `translate(${((a[0] + b[0]) / 2).toFixed(1)}px, ${((a[1] + b[1]) / 2).toFixed(1)}px) translate(-50%, -50%)`;
        }
      }
      const t = p?.them ?? null, key = t ? `${t.men.map((m) => m.n).join()}|${t.does}` : "";
      if (key !== was.current) (was.current = key), setThem(t ? { names: t.men.map((m) => m.n), does: t.does } : null);
      names.forEach((el, i) => put(el.current, t ? at(t.men[i]!.x, t.men[i]!.y, 2.6) : null));
      if (!p) return;
      const w = p.word;
      // (To the one who throws it is said beyond the field's middle, where nobody stands; "Step aside!" at his feet.)
      if (w) put(bubble.current, w === "away" ? at(p.passer.x, p.passer.y, 2.7) : w === "throws" ? at(p.passer.x, p.passer.y + 25, 0) : w === "step" ? at(p.me.x, p.me.y - 2.2, 0) : at(p.me.x, p.me.y, 3.9));
      if (w === "away" && p.way) pushTo(push.current, p.way[0] - p.me.x, p.way[1] - p.me.y);
    },
  }));
  return (
    <>
      <i ref={ring} className="invisible absolute left-0 top-0 rounded-[50%] border-[5px] border-warning shadow-[0_0_20px_var(--warning)]" aria-hidden />
      <div ref={you} className="invisible absolute left-0 top-0 rounded-xl border-[3px] border-background bg-warning px-2.5 py-1 font-display text-xl leading-none text-background" aria-hidden>YOU</div>
      {word === "away" && (
        <div ref={push} className="invisible absolute bottom-[82px] left-[calc(var(--al,1.5rem)+58px)] h-0 w-0" aria-hidden>
          <i className="absolute -left-5 -top-[78px] grid h-10 w-10 place-items-center rounded-full bg-foreground text-background">
            <ArrowUp className="h-7 w-7" strokeWidth={3.5} />
          </i>
        </div>
      )}
      {them?.names.map((n, i) => (
        <div key={n} ref={names[i]} className="invisible absolute left-0 top-0 whitespace-nowrap rounded-lg bg-background/85 px-2 py-1 font-display text-lg leading-none text-foreground">
          {n}
        </div>
      ))}
      {them && (
        <div ref={line} role="status" className="absolute left-1/2 top-[4.5rem] -translate-x-1/2 whitespace-nowrap rounded-xl bg-background/85 px-3 py-1.5 text-[13px] font-bold leading-none text-foreground">
          {them.does}
        </div>
      )}
      {word && (
        <div key={word} ref={bubble} role="status" className="invisible absolute left-0 top-0 whitespace-nowrap rounded-2xl bg-foreground px-4 py-2 font-display text-[26px] leading-none text-background">
          {TWO_TEXT[word]}
        </div>
      )}
    </>
  );
});
