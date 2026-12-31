/**
 * Jump In — the game is played with the phone turned sideways (Cory, Dec 22, 2026: "sideways is better for
 * gameplay and visuals"). The app itself stays upright, so on an upright screen the whole game screen is drawn
 * turned a quarter turn: you rotate the phone to the left and it reads level (or to the right: turn.ts). On a screen that is already wide
 * (a tablet, a desktop, a phone that did rotate) nothing is turned.
 *
 * Anything that reads a touch position must go through localXY, because the browser still reports touches in
 * upright screen coordinates.
 */
import { createContext, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useBlocker } from "@tanstack/react-router";

import type { Team } from "@/lib/rebuild/types";
import { arcadeOn } from "@/lib/rebuild/arcade";
import { teamVars } from "../ui";
import { askTilt, flip, followPhone, onTurn, setTurnsAlone, tiltToAsk, turnedDelta, turnedStyle, turnedXY, turnsAlone, way } from "./turn";

/** True when the screen is taller than wide, so the game is drawn turned. */
export function isSideways(): boolean {
  return typeof window !== "undefined" && window.innerHeight > window.innerWidth;
}

export function useSideways(): boolean {
  const [side, setSide] = useState(isSideways);
  const [, bump] = useState(0);
  useEffect(() => {
    const on = () => {
      setSide(isSideways());
      bump((n) => n + 1);
    };
    window.addEventListener("resize", on);
    window.addEventListener("orientationchange", on);
    const off = onTurn(on);
    return () => {
      off();
      window.removeEventListener("resize", on);
      window.removeEventListener("orientationchange", on);
    };
  }, []);
  return side;
}

/**
 * A touch in the game's own coordinates: [x, y, width, height] of the element as the player sees it.
 * `r` is the element's box on the real screen.
 */
export function localXY(clientX: number, clientY: number, r: { left: number; top: number; right: number; width: number; height: number }): [number, number, number, number] {
  if (!isSideways()) return [clientX - r.left, clientY - r.top, r.width, r.height];
  return turnedXY(way(), clientX, clientY, r);
}

/** A drag on the real screen, turned into the game's directions. */
export function localDelta(dx: number, dy: number): [number, number] {
  return isSideways() ? turnedDelta(way(), dx, dy) : [dx, dy];
}

/** How close to a side of the real screen a touch has to start for iPhone to take it as its own back or forward swipe. */
const EDGE = 48;
/**
 * iPhone's own back swipe starts at the phone's left side, and a game drawn sideways has its bottom there: every thumb
 * coming up from the bottom was dragging the last page in, and the stick lost the finger. Nothing in CSS stops it; the
 * one thing that does is refusing the touch as it starts (WebKit, iOS 13.4 on). That also swallows the tap, so a
 * button pressed out there is clicked by hand when the finger comes up on it.
 */
const scrolls = (from: Element | null, box: Element) => {
  for (let n = from; n && n !== box; n = n.parentElement) if (n.scrollHeight > n.clientHeight + 2 && /auto|scroll/.test(getComputedStyle(n).overflowY)) return true;
  return false;
};
export function lockEdges(box: HTMLElement): () => void {
  const taps = new Map<number, { el: HTMLElement; x: number; y: number }>();
  const start = (e: TouchEvent) => {
    const w = window.innerWidth;
    for (const t of Array.from(e.changedTouches)) {
      const at = t.target instanceof Element ? t.target : null;
      // (A list that scrolls keeps all but the very edge, so it can still be pulled.)
      const edge = scrolls(at, box) ? 28 : EDGE;
      if (t.clientX > edge && t.clientX < w - edge) continue;
      if (at?.closest("input, textarea, select")) continue;
      // (Somebody else already refused it, like the field does: he is reading the touch himself.)
      if (e.defaultPrevented) continue;
      if (e.cancelable) e.preventDefault();
      const el = at?.closest<HTMLElement>("button, a, [role='button'], [role='switch'], [role='tab'], label");
      if (el) taps.set(t.identifier, { el, x: t.clientX, y: t.clientY });
    }
  };
  const end = (e: TouchEvent) => {
    for (const t of Array.from(e.changedTouches)) {
      const tap = taps.get(t.identifier);
      taps.delete(t.identifier);
      if (tap && e.type === "touchend" && tap.el.isConnected && Math.hypot(t.clientX - tap.x, t.clientY - tap.y) < 24) tap.el.click();
    }
  };
  box.addEventListener("touchstart", start, { passive: false });
  box.addEventListener("touchend", end);
  box.addEventListener("touchcancel", end);
  return () => {
    box.removeEventListener("touchstart", start);
    box.removeEventListener("touchend", end);
    box.removeEventListener("touchcancel", end);
  };
}

/** The pause menu is up (solo games stop while it is). */
let paused = false;
export const isPaused = () => paused;
/** A screen's own sheet over a game played alone: it stands still as under the pause menu. */
export const holdGame = (on: boolean) => void (paused = on);

interface Pause {
  /** Open the pause menu. `leave` is what Leave game does. */
  open: (leave?: () => void) => void;
  /** The scoreboard tells the screen how to leave, so a back swipe can offer it too. */
  setLeave: (leave: () => void) => void;
}
const PauseCtx = createContext<Pause | null>(null);
/** For the X on the scoreboard: opens the pause menu when there is one, else just leaves. */
export function usePause(onLeave: () => void): () => void {
  const p = useContext(PauseCtx);
  useEffect(() => p?.setLeave(onLeave), [p, onLeave]);
  return () => (p ? p.open(onLeave) : onLeave());
}

const never = () => () => undefined;
const inBrowser = () => true;
const onServer = () => false;

/**
 * The full-screen box every in-game screen lives in. It is the whole screen and nothing else: drawn straight on
 * the page body above every bar, banner and button of the app, with page scrolling, pull-to-refresh and the app's
 * edge back-swipe switched off. A back gesture or the back button never leaves the game (Cory, Dec 22, 2026: "it
 * should be a locked screen… you should have to manually hit the pause or whatever and leave"): it opens the pause
 * menu, and Leave game there is the only way out.
 */
/** What the phone keeps free at both ends when it has turned the picture itself (turned by us, `turned` below says it). Nothing on a phone without a notch. */
const SIDES = { "--side-l": "env(safe-area-inset-left, 0px)", "--side-r": "env(safe-area-inset-right, 0px)" } as CSSProperties;
export function GameScreen({ className = "", style: given, team, leaveNote, extra, live, children }: { className?: string; style?: CSSProperties; /** Your team: the game is drawn on the page body, so its colors have to come along. */ team?: Team | undefined; /** What leaving costs, said in the pause menu. (Never ask in the app's own confirm box from in here: it opens underneath the game, so the button looks dead.) */ leaveNote?: string | undefined; /** More buttons in the pause menu. */ extra?: ReactNode; /** A game between two phones: nothing may stand in front of it. */ live?: boolean | undefined; children: ReactNode }) {
  const own = { ...SIDES, ...given };
  const style = team ? { ...teamVars(team), ...own } : own;
  const side = useSideways();
  // On the page body from the very first draw. It used to start in place and move there a moment later, which threw
  // away every canvas inside: a court or field that was quick to load was then drawn on the one nobody could see.
  const mounted = useSyncExternalStore(never, inBrowser, onServer);
  const [menu, setMenu] = useState(false);
  const leave = useRef<(() => void) | null>(null);
  const pause = useMemo<Pause>(
    () => ({
      open: (fn) => {
        if (fn) leave.current = fn;
        paused = true;
        setMenu(true);
      },
      setLeave: (fn) => void (leave.current = fn),
    }),
    [],
  );
  const resume = () => {
    paused = false;
    setMenu(false);
  };
  const root = useRef<HTMLDivElement>(null);
  useEffect(followPhone, []);
  // iPhone's question about motion: only where the game lies turned (so the tilt can flip it), before the game gets going, with our own line first.
  // Never in a game between two phones (`live`): that one can't stand still for it.
  const [tilt, setTilt] = useState(false);
  useEffect(() => {
    if (!side || live) return;
    let here = true;
    void tiltToAsk().then((ask) => {
      if (!here || !ask) return;
      paused = true;
      setTilt(true);
    });
    return () => void (here = false);
  }, [side, live]);
  useEffect(() => (root.current ? lockEdges(root.current) : undefined), [mounted]);
  useEffect(() => {
    // Nothing behind the game scrolls or bounces while it's up.
    const html = document.documentElement;
    const was = [html.style.overflow, document.body.style.overflow, html.style.overscrollBehavior];
    html.style.overflow = "hidden";
    document.body.style.overflow = "hidden";
    html.style.overscrollBehavior = "none";
    return () => {
      paused = false;
      [html.style.overflow, document.body.style.overflow, html.style.overscrollBehavior] = was as [string, string, string];
    };
  }, []);
  // Back (gesture or button) pauses instead of leaving. The game's own buttons navigate forward, so they still work.
  useBlocker({
    shouldBlockFn: ({ action }) => {
      if (action !== "BACK" && action !== "GO") return false;
      pause.open();
      return true;
    },
    enableBeforeUnload: false,
  });

  const w = typeof window !== "undefined" ? window.innerWidth : 390;
  const h = typeof window !== "undefined" ? window.innerHeight : 844;
  // Turned a quarter turn about its top-left corner and slid across, so it exactly covers the screen. The notch
  // ends up on the left and the home bar on the right (the other way round when flipped), so those become the side
  // margins and the bottom has none.
  const to = way();
  const turned = side
    ? ({
        ...style,
        ...turnedStyle(to, w, h),
        "--safe-bottom": "0px",
        "--safe-top": "0px",
        "--side-l": `env(safe-area-inset-${to === 1 ? "top" : "bottom"}, 0px)`,
        "--side-r": `env(safe-area-inset-${to === 1 ? "bottom" : "top"}, 0px)`,
      } as CSSProperties)
    : style;
  const beside = !!extra && (side || (typeof window !== "undefined" && window.innerWidth > window.innerHeight));
  const box = (
    <PauseCtx.Provider value={pause}>
      <div ref={root} className={`rebuild fixed z-[1000] ${side ? "" : "inset-0"} ${className}`} style={turned} data-no-swipe-back data-no-pull>
        {children}
        {tilt && !menu && (
          <div className="absolute inset-0 z-[79] flex items-center justify-center bg-background/85" style={{ touchAction: "none" }}>
            <div role="dialog" aria-label="Your phone's tilt" className="w-[min(340px,84%)] rounded-2xl border border-border bg-background p-4 text-center">
              <p className="text-base leading-snug">Your phone's tilt flips the game to the way you hold it. You can say no.</p>
              <button
                type="button"
                onClick={() => {
                  askTilt();
                  paused = false;
                  setTilt(false);
                }}
                className="mt-3 h-12 w-full rounded-xl bg-primary text-sm font-semibold text-primary-foreground"
              >
                OK
              </button>
            </div>
          </div>
        )}
        {menu && (
          <div className="absolute inset-0 z-[80] flex items-center justify-center bg-background/85" style={{ touchAction: "none" }}>
            {/* (Sideways there is no height to spare: what a game adds goes beside the buttons, and whatever still doesn't fit scrolls.) */}
            <div className={`max-h-[calc(100%-1rem)] overflow-y-auto overscroll-contain rounded-2xl border border-border bg-background p-4 text-center ${beside ? "w-[min(660px,94%)]" : "w-[min(320px,80%)]"}`} style={{ touchAction: "pan-y" }}>
              <div className="font-display text-3xl">Paused</div>
              <div className={beside ? "mt-3 grid grid-cols-2 items-start gap-4" : ""}>
              <div className={`grid gap-2 ${beside ? "" : "mt-3"}`}>
                <button type="button" onClick={resume} className="h-12 rounded-xl bg-primary text-sm font-semibold text-primary-foreground">
                  Resume
                </button>
                <button
                  type="button"
                  onClick={() => {
                    resume();
                    leave.current?.();
                  }}
                  className="h-12 rounded-xl border border-border bg-surface text-sm font-semibold"
                >
                  Leave game
                </button>
                {side && arcadeOn() && (
                  <div className="grid grid-cols-2 gap-2">
                    <button type="button" onClick={flip} className="h-12 rounded-xl border border-border bg-surface text-[13px] font-semibold">
                      Flip screen
                    </button>
                    <button type="button" aria-pressed={turnsAlone()} onClick={() => setTurnsAlone(!turnsAlone())} className="h-12 rounded-xl border border-border bg-surface text-[13px] font-semibold">
                      Auto-flip: {turnsAlone() ? "on" : "off"}
                    </button>
                  </div>
                )}
                {!beside && extra}
                {leaveNote && <p className="text-[13px] leading-snug text-muted-foreground">{leaveNote}</p>}
              </div>
              {beside && <div className="grid gap-3">{extra}</div>}
              </div>
            </div>
          </div>
        )}
      </div>
    </PauseCtx.Provider>
  );
  return mounted ? createPortal(box, document.body) : box;
}
