/**
 * Jump In — the game is played with the phone turned sideways (Cory, Dec 22, 2026: "sideways is better for
 * gameplay and visuals"). The app itself stays upright, so on an upright screen the whole game screen is drawn
 * turned a quarter turn: you rotate the phone to the left and it reads level. On a screen that is already wide
 * (a tablet, a desktop, a phone that did rotate) nothing is turned.
 *
 * Anything that reads a touch position must go through localXY, because the browser still reports touches in
 * upright screen coordinates.
 */
import { useEffect, useState, type CSSProperties, type ReactNode } from "react";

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

/** The full-screen box every in-game screen lives in. */
export function GameScreen({ className = "", style, children }: { className?: string; style?: CSSProperties; children: ReactNode }) {
  const side = useSideways();
  if (!side) return <div className={`fixed inset-0 z-50 ${className}`} style={style}>{children}</div>;
  const w = window.innerWidth;
  const h = window.innerHeight;
  // Turned a quarter turn about its top-left corner and slid across, so it exactly covers the screen. The notch
  // ends up on the left and the home bar on the right, so those become the side margins and the bottom has none.
  const turned = {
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
  } as CSSProperties;
  return (
    <div className={`fixed z-50 ${className}`} style={turned}>
      {children}
    </div>
  );
}
