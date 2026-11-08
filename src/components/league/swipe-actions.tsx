import { useRef, useState, type ReactNode } from "react";

const TRIGGER = 72;
/** Leave the left edge to the app's swipe-back gesture. */
const EDGE = 28;

/**
 * One-handed row actions: swipe right for the main action (add / claim),
 * left for the secondary one (watch). Taps and vertical scrolling pass
 * through untouched; buttons on the row still work for anyone who doesn't swipe.
 */
export function SwipeActions({
  children,
  right,
  left,
}: {
  children: ReactNode;
  right?: { label: string; icon: ReactNode; tone: string; run: () => void } | null;
  left?: { label: string; icon: ReactNode; tone: string; run: () => void } | null;
}) {
  const [dx, setDx] = useState(0);
  const start = useRef<{ x: number; y: number } | null>(null);
  const horizontal = useRef<boolean | null>(null);

  const reset = () => {
    start.current = null;
    horizontal.current = null;
    setDx(0);
  };

  return (
    <div className="relative overflow-hidden">
      {dx > 0 && right ? (
        <div className={`absolute inset-y-0 left-0 flex items-center gap-1.5 px-4 text-xs font-bold ${right.tone}`} style={{ width: Math.max(dx, 0) }}>
          {right.icon}
          {dx > TRIGGER ? right.label : null}
        </div>
      ) : null}
      {dx < 0 && left ? (
        <div className={`absolute inset-y-0 right-0 flex items-center justify-end gap-1.5 px-4 text-xs font-bold ${left.tone}`} style={{ width: Math.max(-dx, 0) }}>
          {-dx > TRIGGER ? left.label : null}
          {left.icon}
        </div>
      ) : null}
      <div
        className="relative bg-background"
        style={{ transform: dx ? `translateX(${dx}px)` : undefined, transition: start.current ? "none" : "transform 160ms ease-out" }}
        onTouchStart={(e) => {
          const t = e.touches[0]!;
          if (t.clientX < EDGE) return;
          start.current = { x: t.clientX, y: t.clientY };
          horizontal.current = null;
        }}
        onTouchMove={(e) => {
          const s = start.current;
          if (!s) return;
          const t = e.touches[0]!;
          const ddx = t.clientX - s.x;
          const ddy = t.clientY - s.y;
          if (horizontal.current === null && (Math.abs(ddx) > 8 || Math.abs(ddy) > 8)) horizontal.current = Math.abs(ddx) > Math.abs(ddy) * 1.3;
          if (!horizontal.current) return;
          const allowed = ddx > 0 ? (right ? ddx : 0) : left ? ddx : 0;
          setDx(Math.max(-120, Math.min(120, allowed)));
        }}
        onTouchEnd={() => {
          const done = dx;
          reset();
          if (done > TRIGGER) right?.run();
          else if (done < -TRIGGER) left?.run();
        }}
        onTouchCancel={reset}
      >
        {children}
      </div>
    </div>
  );
}
