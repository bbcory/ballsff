import { useEffect, useState } from "react";

export interface KeyboardFrame { top: number; height: number; open: boolean }

/**
 * The part of the screen that is actually visible, for full-screen chat-style screens.
 *
 * On iPhones the page does not get shorter when the keyboard opens: the keyboard covers the
 * bottom and the browser slides the whole page up to show the text box. A screen sized with
 * 100dvh then loses its header under the status bar and leaves a gap above the keyboard.
 * Size the screen from this instead (position: fixed, top + height) and it always fills
 * exactly the space above the keyboard. Null until measured (and on browsers without it):
 * fall back to 100dvh.
 */
export function useKeyboardFrame(): KeyboardFrame | null {
  const [frame, setFrame] = useState<KeyboardFrame | null>(null);
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    let raf = 0;
    const update = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const open = window.innerHeight - vv.height > 120;
        // Undo the slide-up: the screen is pinned to the visible area, so the page never needs to scroll.
        if (open && (window.scrollY > 0 || document.documentElement.scrollTop > 0)) window.scrollTo(0, 0);
        const next = { top: Math.max(0, Math.round(vv.offsetTop)), height: Math.round(vv.height), open };
        setFrame((cur) => (cur && cur.top === next.top && cur.height === next.height && cur.open === next.open ? cur : next));
      });
    };
    update();
    vv.addEventListener("resize", update);
    vv.addEventListener("scroll", update);
    window.addEventListener("orientationchange", update);
    return () => {
      cancelAnimationFrame(raf);
      vv.removeEventListener("resize", update);
      vv.removeEventListener("scroll", update);
      window.removeEventListener("orientationchange", update);
    };
  }, []);
  return frame;
}
