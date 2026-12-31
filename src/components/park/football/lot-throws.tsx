/** The Lot, he is the passer: his men's buttons (lib/park/football/lot/throws.ts), low on the right where TWO ON TWO has its two. */
import { forwardRef, useImperativeHandle, useRef, useState } from "react";
import { gameBuzz } from "@/lib/buzz";
import { type LotTarget, lotJoins, lotOrder, lotTargets, lotThrow } from "@/lib/park/football/lot/throws";
import type { PlaySim } from "@/lib/rebuild/play/sim";

export interface LotThrowsHandle {
  /** Every picture: the down that is on, or null when he is not its passer. */
  frame(s: PlaySim | null): void;
}
export const LotThrows = forwardRef<LotThrowsHandle>(function LotThrows(_, ref) {
  const [row, setRow] = useState<{ men: LotTarget[]; live: boolean } | null>(null);
  const now = useRef<{ s: PlaySim | null; order: string[]; key: string }>({ s: null, order: [], key: "" });
  const held = useRef<{ s: PlaySim; id: string; at: number; pointer: number } | null>(null);
  useImperativeHandle(ref, () => ({
    frame(s) {
      const n = now.current;
      if (n.s !== s) (n.s = s), (n.order = s ? lotOrder(s) : []);
      else if (s && s.targets.some((e) => !n.order.includes(e.id))) n.order = lotJoins(s, n.order);
      const men = s ? lotTargets(s, n.order) : null, live = s?.phase === "live";
      const key = men ? `${live}${men.map((m) => m.id + m.no + m.open).join()}` : "";
      if (key === n.key) return;
      n.key = key;
      setRow(men ? { men, live } : null);
    },
  }));
  if (!row) return null;
  const down = (id: string) => (e: React.PointerEvent) => {
    e.stopPropagation();
    const s = now.current.s;
    if (!s || s.phase !== "live" || held.current) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    held.current = { s, id, at: performance.now(), pointer: e.pointerId };
    // (He turns to the man whose button is down.)
    s.look(id);
  };
  const up = (id: string) => (e: React.PointerEvent) => {
    e.stopPropagation();
    const h = held.current;
    if (!h || h.pointer !== e.pointerId) return;
    held.current = null;
    if (h.id === id && h.s === now.current.s && lotThrow(h.s, id, performance.now() - h.at)) gameBuzz("football", "medium");
  };
  return (
    <div data-lot-throws className={`pointer-events-none absolute bottom-[max(1.25rem,var(--safe-bottom,0px))] right-[max(1rem,var(--side-r,0px))] z-20 grid gap-2 landscape:flex ${row.live ? "" : "opacity-50"} grid-cols-2`}>
      {row.men.map((m) => (
        <button key={m.id} type="button" aria-label={`Throw to number ${m.no}. Hold for a high ball`} onPointerDown={down(m.id)} onPointerUp={up(m.id)} onPointerCancel={() => (held.current = null)} className={`${row.live ? "pointer-events-auto" : ""} flex h-[76px] w-[76px] touch-none select-none items-center justify-center rounded-full bg-primary font-display text-3xl leading-none text-primary-foreground active:scale-95 ${m.open ? "ring-[5px] ring-success" : ""}`}>
          {m.no}
        </button>
      ))}
    </div>
  );
});
