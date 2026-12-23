/** A sheet from the bottom you can pull down to close. */
import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";

export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const from = useRef<number | null>(null);
  const [pull, setPull] = useState(0);
  const [out, setOut] = useState(false);
  const close = () => {
    if (out) return;
    setOut(true);
    window.setTimeout(onClose, 190);
  };
  useEffect(() => {
    const key = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });
  // Only the top of it pulls, so the list inside scrolls like any list.
  const drag = {
    onPointerDown: (e: PointerEvent<HTMLDivElement>) => {
      if ((e.target as HTMLElement).closest("button")) return;
      from.current = e.clientY;
      e.currentTarget.setPointerCapture(e.pointerId);
    },
    onPointerMove: (e: PointerEvent) => from.current !== null && setPull(Math.max(0, e.clientY - from.current)),
    onPointerUp: () => {
      if (from.current === null) return;
      from.current = null;
      if (pull > 90) close();
      else setPull(0);
    },
    onPointerCancel: () => ((from.current = null), setPull(0)),
  };
  return createPortal(
    <div className="rebuild gmd rx-sheet-back" data-out={out ? "1" : undefined} onClick={close} data-no-pull data-no-swipe-back>
      <div ref={box} className="rx-sheet" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()} style={pull ? { transform: `translateY(${pull}px)`, transition: "none" } : undefined}>
        <div className="rx-sheet-top" {...drag}>
          <h2>{title}</h2>
          <button type="button" onClick={close} aria-label="Close" className="rx-round">
            <X className="h-5 w-5" aria-hidden />
          </button>
        </div>
        <div className="rx-sheet-body">{children}</div>
      </div>
    </div>,
    document.body,
  );
}
