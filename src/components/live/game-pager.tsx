import { useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

import { periodText, sportHasClock, type SportKey } from "@/lib/sports-config";

interface SlateGame {
  externalId: string;
  status: string;
  startTime: string | null;
  statusDetail: string;
  period: number;
  periodLabel: string;
  clock: string;
  home: { code: string; score: number };
  away: { code: string; score: number };
}

function gameStatus(game: SlateGame, sport: SportKey) {
  if (game.status === "post") return "Final";
  if (game.status === "in") {
    return sportHasClock(sport)
      ? `${periodText(sport, game.period, game.periodLabel)} ${game.clock}`.trim()
      : game.statusDetail || periodText(sport, game.period, game.periodLabel);
  }
  if (!game.startTime) return "TBD";
  return new Date(game.startTime).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
}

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
  games,
  activeGameId,
  sport,
  onSelect,
  children,
}: {
  index: number;
  total: number;
  hasPrev: boolean;
  hasNext: boolean;
  onPrev: () => void;
  onNext: () => void;
  games?: SlateGame[];
  activeGameId?: string;
  sport?: SportKey;
  onSelect?: (gameId: string) => void;
  children: ReactNode;
}) {
  const start = useRef<{ x: number; y: number } | null>(null);
  const axis = useRef<"none" | "x" | "y">("none");
  const [dx, setDx] = useState(0);
  const [animating, setAnimating] = useState(false);
  const stripRef = useRef<HTMLDivElement | null>(null);

  const enabled = hasPrev || hasNext;

  useEffect(() => {
    if (!activeGameId) return;
    const active = stripRef.current?.querySelector<HTMLElement>(`[data-game-id="${CSS.escape(activeGameId)}"]`);
    active?.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "center" });
  }, [activeGameId, games?.length]);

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
      {total > 1 && index >= 0 && games && activeGameId && sport && onSelect ? (
        <div className="sticky top-[calc(var(--safe-top)+3.25rem)] z-30 -mx-3 mb-2 border-y border-border bg-background/95 py-1.5 shadow-sm backdrop-blur">
          <div className="flex items-center">
          <button
            type="button"
            aria-label="Previous game"
            disabled={!hasPrev}
            onClick={onPrev}
            className="flex h-12 w-8 shrink-0 items-center justify-center text-muted-foreground disabled:opacity-30 active:bg-surface-2"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <div ref={stripRef} className="flex min-w-0 flex-1 snap-x gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {games.map((slateGame) => {
              const active = slateGame.externalId === activeGameId;
              const live = slateGame.status === "in";
              return (
                <button
                  key={slateGame.externalId}
                  type="button"
                  data-game-id={slateGame.externalId}
                  aria-current={active ? "page" : undefined}
                  onClick={() => onSelect(slateGame.externalId)}
                  className={`h-12 w-[7.4rem] shrink-0 snap-center border-b-2 px-1.5 text-left transition-colors ${
                    active ? "border-primary bg-primary/10" : "border-transparent bg-surface-2/55 active:bg-surface-2"
                  }`}
                >
                  <span className="flex items-center justify-between gap-1 text-[10px] font-semibold tabular-nums">
                    <span className="truncate">{slateGame.away.code} {sport === "ufc" ? "vs" : "@"} {slateGame.home.code}</span>
                    {live && <span className="h-1.5 w-1.5 shrink-0 animate-pulse rounded-full bg-destructive" />}
                  </span>
                  <span className={`mt-0.5 flex items-center justify-between gap-1 text-[10px] ${live ? "text-foreground" : "text-muted-foreground"}`}>
                    <span className="truncate font-medium">{gameStatus(slateGame, sport)}</span>
                    {slateGame.status !== "pre" && sport !== "ufc" && (
                      <span className="shrink-0 font-semibold tabular-nums">{slateGame.away.score}–{slateGame.home.score}</span>
                    )}
                  </span>
                </button>
              );
            })}
          </div>
          <button
            type="button"
            aria-label="Next game"
            disabled={!hasNext}
            onClick={onNext}
            className="flex h-12 w-8 shrink-0 items-center justify-center text-muted-foreground disabled:opacity-30 active:bg-surface-2"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
          </div>
        </div>
      ) : total > 1 && index >= 0 ? (
        <div className="mb-2 flex items-center justify-between gap-2 rounded-md border border-border bg-surface-2/50 px-1 py-1">
          <button type="button" aria-label="Previous game" disabled={!hasPrev} onClick={onPrev} className="flex h-7 w-8 items-center justify-center rounded text-muted-foreground disabled:opacity-30 active:bg-surface-2"><ChevronLeft className="h-4 w-4" /></button>
          <span className="text-[10px] font-semibold uppercase text-muted-foreground tabular-nums">{index + 1} of {total} · swipe</span>
          <button type="button" aria-label="Next game" disabled={!hasNext} onClick={onNext} className="flex h-7 w-8 items-center justify-center rounded text-muted-foreground disabled:opacity-30 active:bg-surface-2"><ChevronRight className="h-4 w-4" /></button>
        </div>
      ) : null}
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
