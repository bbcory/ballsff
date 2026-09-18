import { useRef, useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

/**
 * Deck-of-cards paging for the game screen: swipe left or right to move to the
 * next or previous game of the day. Vertical scrolling is never captured.
 */
export function GamePager({
  index,
  total,
  hasPrev,
  hasNext,
  onPrev,
  onNext,
  children,
}: {
  index: number;
  total: number;
  hasPrev: boolean;
  hasNext: boolean;
  onPrev: () => void;
  onNext: () => void;
  children: ReactNode;
}) {
  const start = useRef<{ x: number; y: number } | null>(null);
  const axis = useRef<"none" | "x" | "y">("none");
  const [dx, setDx] = useState(0);
  const [animating, setAnimating] = useState(false);

  const enabled = hasPrev || hasNext;

  const onTouchStart = (e: React.TouchEvent) => {
    if (!enabled || e.touches.length !== 1) return;
    const t = e.touches[0]!;
    start.current = { x: t.clientX, y: t.clientY };
    axis.current = "none";
    setAnimating(false);
  };

  const onTouchMove = (e: React.TouchEvent) => {
    const s = start.current;
    if (!s) return;
    const t = e.touches[0]!;
    const moveX = t.clientX - s.x;
    const moveY = t.clientY - s.y;
    if (axis.current === "none") {
      if (Math.abs(moveX) < 12 && Math.abs(moveY) < 12) return;
      axis.current = Math.abs(moveX) > Math.abs(moveY) * 1.5 ? "x" : "y";
    }
    if (axis.current !== "x") return;
    // Resist swiping past the ends of the slate.
    const blocked = (moveX > 0 && !hasPrev) || (moveX < 0 && !hasNext);
    setDx(blocked ? moveX * 0.2 : moveX);
  };

  const finish = () => {
    const moved = dx;
    start.current = null;
    axis.current = "none";
    setAnimating(true);
    setDx(0);
    if (moved <= -60 && hasNext) onNext();
    else if (moved >= 60 && hasPrev) onPrev();
  };

  return (
    <div className="min-w-0">
      {total > 1 && index >= 0 && (
        <div className="mb-2 flex items-center justify-between gap-2 rounded-md border border-border bg-surface-2/50 px-1 py-1">
          <button
            type="button"
            aria-label="Previous game"
            disabled={!hasPrev}
            onClick={onPrev}
            className="flex h-7 w-8 items-center justify-center rounded text-muted-foreground disabled:opacity-30 active:bg-surface-2"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground tabular-nums">
            {index + 1} of {total} · swipe
          </span>
          <button
            type="button"
            aria-label="Next game"
            disabled={!hasNext}
            onClick={onNext}
            className="flex h-7 w-8 items-center justify-center rounded text-muted-foreground disabled:opacity-30 active:bg-surface-2"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      )}
      <div
        onTouchStart={onTouchStart}
        onTouchMove={onTouchMove}
        onTouchEnd={finish}
        onTouchCancel={finish}
        style={{
          transform: dx ? `translateX(${dx}px)` : undefined,
          transition: animating ? "transform 180ms ease-out" : undefined,
        }}
        className="min-w-0 touch-pan-y"
      >
        {children}
      </div>
    </div>
  );
}
