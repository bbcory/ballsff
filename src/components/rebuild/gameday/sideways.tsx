/**
 * Jump In — the game is played with the phone turned sideways (Cory, Dec 22, 2026: "sideways is better for
 * gameplay and visuals"). The app itself stays upright, so on an upright screen the whole game screen is drawn
 * turned a quarter turn: you rotate the phone to the left and it reads level. On a screen that is already wide
 * (a tablet, a desktop, a phone that did rotate) nothing is turned.
 *
 * Anything that reads a touch position must go through localXY, because the browser still reports touches in
 * upright screen coordinates.
 */
import { createContext, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useBlocker } from "@tanstack/react-router";

import type { Team } from "@/lib/rebuild/types";
import { teamVars } from "../ui";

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
    return () => {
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
  return [clientY - r.top, r.right - clientX, r.height, r.width];
}

/** A drag on the real screen, turned into the game's directions. */
export function localDelta(dx: number, dy: number): [number, number] {
  return isSideways() ? [dy, -dx] : [dx, dy];
}

/** The pause menu is up (solo games stop while it is). */
let paused = false;
export const isPaused = () => paused;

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
export function GameScreen({ className = "", style: own, team, leaveNote, extra, children }: { className?: string; style?: CSSProperties; /** Your team: the game is drawn on the page body, so its colors have to come along. */ team?: Team | undefined; /** What leaving costs, said in the pause menu. (Never ask in the app's own confirm box from in here: it opens underneath the game, so the button looks dead.) */ leaveNote?: string | undefined; /** More buttons in the pause menu. */ extra?: ReactNode; children: ReactNode }) {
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
  // ends up on the left and the home bar on the right, so those become the side margins and the bottom has none.
  const turned = side
    ? ({
        ...style,
        top: 0,
        left: 0,
        width: h,
        height: w,
        transformOrigin: "top left",
        transform: `translateX(${w}px) rotate(90deg)`,
        "--safe-bottom": "0px",
        "--safe-top": "0px",
        "--side-l": "env(safe-area-inset-top, 0px)",
        "--side-r": "env(safe-area-inset-bottom, 0px)",
      } as CSSProperties)
    : style;
  const box = (
    <PauseCtx.Provider value={pause}>
      <div className={`rebuild fixed z-[1000] ${side ? "" : "inset-0"} ${className}`} style={turned} data-no-swipe-back data-no-pull>
        {children}
        {menu && (
          <div className="absolute inset-0 z-[80] flex items-center justify-center bg-background/85" style={{ touchAction: "none" }}>
            <div className="w-[min(320px,80%)] rounded-2xl border border-border bg-background p-4 text-center">
              <div className="font-display text-3xl">Paused</div>
              <div className="mt-3 grid gap-2">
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
                {extra}
                {leaveNote && <p className="text-[13px] leading-snug text-muted-foreground">{leaveNote}</p>}
              </div>
            </div>
          </div>
        )}
      </div>
    </PauseCtx.Provider>
  );
  return mounted ? createPortal(box, document.body) : box;
}
