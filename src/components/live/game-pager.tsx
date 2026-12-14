import { useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

import { Button } from "@/components/ui/button";
import { periodText, sportHasClock, type SportKey } from "@/lib/sports-config";

interface SlateGame {
  externalId: string;
  status: string;
  startTime: string | null;
  statusDetail: string;
  period: number;
  periodLabel: string;
  clock: string;
  home: { code: string; score: number; logo?: string };
  away: { code: string; score: number; logo?: string };
  /** Spoiler shield: the viewer hid this game. */
  hidden?: boolean;
}

function gameStatus(game: SlateGame, sport: SportKey) {
  if (game.hidden) return "Hidden";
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
  hideBar = false,
  children,
}: {
  /** The page draws its own arrows (compact matchup header); swiping still works. */
  hideBar?: boolean;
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
  const start = useRef<{ x: number; y: number; at: number } | null>(null);
  const axis = useRef<"none" | "x" | "y">("none");
  const [dx, setDx] = useState(0);
  const [animating, setAnimating] = useState(false);
  const dxRef = useRef(0);
  const navigating = useRef(false);
  const pendingDirection = useRef<-1 | 1 | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const stripRef = useRef<HTMLDivElement | null>(null);

  const enabled = hasPrev || hasNext;

  // Keep the selected game centered in the strip — also once the slate loads
  // or reorders (live games move up), not just when the game changes.
  const stripKey = (games ?? []).map((g) => g.externalId).join(",");
  const centeredOnce = useRef(false);
  const lastCenteredId = useRef<string | undefined>(undefined);
  const stripTouchedAt = useRef(0);
  useEffect(() => {
    if (!activeGameId) return;
    // Don't yank the strip away while the user is scrolling it themselves;
    // only re-center on a slate refresh if they haven't touched it recently.
    const sameGame = lastCenteredId.current === activeGameId;
    if (sameGame && performance.now() - stripTouchedAt.current < 4000) return;

    let raf = 0;
    let anim = 0;
    let restoreSnap: (() => void) | null = null;
    // Wait a frame so the new highlight is laid out before measuring.
    raf = requestAnimationFrame(() => {
      const strip = stripRef.current;
      if (!strip) return;
      const active = strip.querySelector<HTMLElement>(`[data-game-id="${CSS.escape(activeGameId)}"]`);
      if (!active) return;
      const sr = strip.getBoundingClientRect();
      const ar = active.getBoundingClientRect();
      const max = Math.max(0, strip.scrollWidth - strip.clientWidth);
      const target = Math.min(max, Math.max(0, strip.scrollLeft + (ar.left - sr.left) - (sr.width - ar.width) / 2));
      const from = strip.scrollLeft;
      const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
      if (!centeredOnce.current || reduce || Math.abs(target - from) < 2) {
        strip.scrollLeft = target;
        centeredOnce.current = true;
        lastCenteredId.current = activeGameId;
        return;
      }
      centeredOnce.current = true;
      // Animate by hand: native smooth scrolling is often dropped by iOS
      // web views when scroll-snap or leftover momentum is in play.
      const prevSnap = strip.style.scrollSnapType;
      strip.style.scrollSnapType = "none";
      restoreSnap = () => { strip.style.scrollSnapType = prevSnap; };
      const startAt = performance.now();
      const step = (now: number) => {
        const t = Math.min(1, (now - startAt) / 260);
        const eased = 1 - Math.pow(1 - t, 3);
        strip.scrollLeft = from + (target - from) * eased;
        if (t < 1) anim = requestAnimationFrame(step);
        else { restoreSnap?.(); restoreSnap = null; lastCenteredId.current = activeGameId; }
      };
      anim = requestAnimationFrame(step);
    });
    return () => {
      cancelAnimationFrame(raf);
      cancelAnimationFrame(anim);
      restoreSnap?.();
    };
  }, [activeGameId, stripKey]);

  // What page is showing. Game screens pass the game id; pagers without one
  // (fantasy matchups) are told apart by position. Without this the new page never
  // slid in after a swipe and sat off-screen until the 0.9 s failsafe pulled it back.
  const pageKey = activeGameId ?? (index >= 0 ? `#${index}` : undefined);
  useEffect(() => {
    if (!pageKey) return;

    const direction = pendingDirection.current;
    if (direction == null) return;

    const width = Math.max(window.innerWidth, 320);
    setAnimating(false);
    dxRef.current = direction * width;
    setDx(direction * width);

    let secondFrame = 0;
    const firstFrame = requestAnimationFrame(() => {
      secondFrame = requestAnimationFrame(() => {
        setAnimating(true);
        dxRef.current = 0;
        setDx(0);
        timer.current = setTimeout(() => {
          navigating.current = false;
          pendingDirection.current = null;
          setAnimating(false);
        }, 220);
      });
    });

    return () => {
      cancelAnimationFrame(firstFrame);
      cancelAnimationFrame(secondFrame);
    };
  }, [pageKey, games?.length]);

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  const failsafe = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (failsafe.current) clearTimeout(failsafe.current);
  }, []);

  const moveToGame = (direction: -1 | 1, navigate: () => void) => {
    if (navigating.current) return;
    navigating.current = true;
    pendingDirection.current = direction;
    setAnimating(true);
    const width = Math.max(window.innerWidth, 320);
    dxRef.current = direction * -width;
    setDx(direction * -width);
    timer.current = setTimeout(navigate, 155);
    // If the game never changes (slow load, same game, interrupted animation),
    // unlock and slide the card back so swiping can't get stuck.
    if (failsafe.current) clearTimeout(failsafe.current);
    failsafe.current = setTimeout(() => {
      if (!navigating.current) return;
      navigating.current = false;
      pendingDirection.current = null;
      setAnimating(true);
      dxRef.current = 0;
      setDx(0);
      setTimeout(() => setAnimating(false), 220);
    }, 900);
  };

  const goPrev = () => {
    if (hasPrev) moveToGame(-1, onPrev);
  };

  const goNext = () => {
    if (hasNext) moveToGame(1, onNext);
  };

  const selectGame = (gameId: string) => {
    if (!onSelect || gameId === activeGameId) return;
    const targetIndex = games?.findIndex((game) => game.externalId === gameId) ?? -1;
    moveToGame(targetIndex >= 0 && targetIndex < index ? -1 : 1, () => onSelect(gameId));
  };

  const onTouchStart = (e: React.TouchEvent) => {
    if (!enabled || navigating.current || e.touches.length !== 1) return;
    // Swipes inside the box score (or any sideways-scrolling area) belong to
    // that area, never to game-to-game paging.
    const target = e.target instanceof Element ? e.target : null;
    if (target?.closest("[data-no-game-swipe], .overflow-x-auto, .overflow-x-scroll")) {
      start.current = null;
      return;
    }
    const t = e.touches[0]!;
    start.current = { x: t.clientX, y: t.clientY, at: performance.now() };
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
    const nextDx = blocked ? moveX * 0.18 : moveX;
    dxRef.current = nextDx;
    setDx(nextDx);
  };

  const finish = () => {
    const gesture = start.current;
    const moved = dxRef.current;
    const elapsed = Math.max(performance.now() - (gesture?.at ?? performance.now()), 1);
    const velocity = moved / elapsed;
    start.current = null;
    axis.current = "none";
    if ((moved <= -56 || velocity <= -0.45) && hasNext) {
      goNext();
    } else if ((moved >= 56 || velocity >= 0.45) && hasPrev) {
      goPrev();
    } else {
      setAnimating(true);
      dxRef.current = 0;
      setDx(0);
      timer.current = setTimeout(() => setAnimating(false), 220);
    }
  };

  return (
    <div className="min-w-0">
      {total > 1 && index >= 0 && games && activeGameId && sport && onSelect ? (
        <div data-no-swipe-back className="sticky top-[calc(var(--safe-top)+3.25rem)] z-30 -mx-3 mb-2 border-y border-border bg-background/95 py-1.5 shadow-sm backdrop-blur-md">
          <div className="flex items-center">
          <Button
            variant="ghost"
            size="icon"
            aria-label="Previous game"
            disabled={!hasPrev}
            onClick={goPrev}
            className="h-12 w-8 shrink-0 rounded-none text-muted-foreground disabled:opacity-30 active:bg-surface-2"
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <div
            ref={stripRef}
            onTouchStart={() => { stripTouchedAt.current = performance.now(); }}
            onTouchMove={() => { stripTouchedAt.current = performance.now(); }}
            onScroll={() => { if (performance.now() - stripTouchedAt.current < 1500) stripTouchedAt.current = performance.now(); }}
            className="flex min-w-0 flex-1 snap-x snap-proximity gap-1.5 overflow-x-auto overscroll-x-contain touch-pan-x [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {games.map((slateGame) => {
              const active = slateGame.externalId === activeGameId;
              const live = slateGame.status === "in";
              return (
                <Button
                  key={slateGame.externalId}
                  type="button"
                  variant="ghost"
                  data-game-id={slateGame.externalId}
                  aria-current={active ? "page" : undefined}
                  onClick={() => selectGame(slateGame.externalId)}
                  className={`block h-12 w-[7.4rem] shrink-0 snap-center rounded-none border-b-2 px-1.5 text-left transition-colors ${
                    active ? "border-primary bg-primary/10" : "border-transparent bg-surface-2/55 active:bg-surface-2"
                  }`}
                >
                  <span className="flex items-center justify-between gap-1 text-[10px] font-semibold tabular-nums">
                    <span className="flex min-w-0 items-center gap-1">
                      {slateGame.away.logo ? <img loading="lazy" decoding="async" src={slateGame.away.logo} alt="" className="size-3 shrink-0 object-contain" /> : null}
                      <span>{slateGame.away.code}</span>
                      <span className="text-muted-foreground">{sport === "ufc" ? "vs" : "@"}</span>
                      {slateGame.home.logo ? <img loading="lazy" decoding="async" src={slateGame.home.logo} alt="" className="size-3 shrink-0 object-contain" /> : null}
                      <span>{slateGame.home.code}</span>
                    </span>
                    {live && <span className="h-1.5 w-1.5 shrink-0 animate-pulse rounded-full bg-destructive" />}
                  </span>
                  <span className={`mt-0.5 flex items-center justify-between gap-1 text-[10px] ${live ? "text-foreground" : "text-muted-foreground"}`}>
                    <span className="truncate font-medium">{gameStatus(slateGame, sport)}</span>
                    {slateGame.status !== "pre" && sport !== "ufc" && (
                      <span className="flex shrink-0 items-center gap-1 font-semibold tabular-nums">
                        {slateGame.away.logo ? <img loading="lazy" decoding="async" src={slateGame.away.logo} alt="" className="size-3 object-contain" /> : null}
                        {slateGame.away.score}–{slateGame.home.score}
                        {slateGame.home.logo ? <img loading="lazy" decoding="async" src={slateGame.home.logo} alt="" className="size-3 object-contain" /> : null}
                      </span>
                    )}
                  </span>
                </Button>
              );
            })}
          </div>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Next game"
            disabled={!hasNext}
            onClick={goNext}
            className="h-12 w-8 shrink-0 rounded-none text-muted-foreground disabled:opacity-30 active:bg-surface-2"
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
          </div>
        </div>
      ) : total > 1 && index >= 0 && !hideBar ? (
        <div className="mb-2 flex items-center justify-between gap-2 rounded-md border border-border bg-surface-2/50 px-1 py-1">
          <Button variant="ghost" size="icon" aria-label="Previous game" disabled={!hasPrev} onClick={goPrev} className="h-7 w-8 text-muted-foreground disabled:opacity-30 active:bg-surface-2"><ChevronLeft className="h-4 w-4" /></Button>
          <span className="text-[10px] font-semibold uppercase text-muted-foreground tabular-nums">{index + 1} of {total} · swipe</span>
          <Button variant="ghost" size="icon" aria-label="Next game" disabled={!hasNext} onClick={goNext} className="h-7 w-8 text-muted-foreground disabled:opacity-30 active:bg-surface-2"><ChevronRight className="h-4 w-4" /></Button>
        </div>
      ) : null}
      {/* Sideways swipes here move between games, so the edge back-swipe is off: a swipe that
          starts at the screen edge used to leave Scores instead of going to the previous game
          (Dec 13, 2026). The back arrow still goes back. */}
      <div
        {...(enabled ? { "data-no-swipe-back": "" } : {})}
        onTouchStart={onTouchStart}
        onTouchMove={onTouchMove}
        onTouchEnd={finish}
        onTouchCancel={finish}
        style={{
          transform: `translate3d(${dx}px, 0, 0)`,
          opacity: Math.max(0.72, 1 - Math.abs(dx) / Math.max(typeof window === "undefined" ? 400 : window.innerWidth, 320) * 0.28),
          transition: animating ? "transform 210ms cubic-bezier(0.22, 1, 0.36, 1), opacity 170ms ease-out" : "none",
        }}
        className="min-w-0 touch-pan-y will-change-transform motion-reduce:transform-none motion-reduce:transition-none"
      >
        {children}
      </div>
    </div>
  );
}
