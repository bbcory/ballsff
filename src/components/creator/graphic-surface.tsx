import { useEffect, useRef, useState, type ReactNode } from "react";

/** Text never shrinks below this share of its designed size, so posts stay readable on a phone. */
export const MIN_CONTENT_SCALE = 0.85;
/** Reserve the footer's space and fit player details inside the remaining area, down to the minimum size; past that, say it's too full. */
export function SocialContent({ children }: { children: ReactNode }) {
  const frame = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  const [overfull, setOverfull] = useState(false);
  useEffect(() => {
    const outer = frame.current, inner = content.current;
    if (!outer || !inner) return;
    const fit = () => {
      const available = outer.clientHeight;
      const natural = inner.scrollHeight;
      const fit = natural > 0 ? Math.min(1, available / natural) : 1;
      setScale(Math.max(MIN_CONTENT_SCALE, fit));
      setOverfull(fit < MIN_CONTENT_SCALE - 0.001);
    };
    const observer = new ResizeObserver(fit);
    observer.observe(outer);
    observer.observe(inner);
    fit();
    return () => observer.disconnect();
  }, [children]);
  return <div ref={frame} className="social-content social-content-fit"><div ref={content} className="social-content-inner" style={{ transform: `scale(${scale})`, transformOrigin: "top center" }}>{children}</div>{overfull && <p data-noexport="true" role="status" className="absolute inset-x-2 bottom-2 z-10 rounded-md bg-destructive px-3 py-2 text-center text-xs font-semibold text-destructive-foreground">Too full to read on a phone. Remove a player, shorten a take or switch to Ranked list.</p>}</div>;
}

/** Fit the print surface to the viewport without changing its export layout. */
export function GraphicSurface({ children, format }: { children: ReactNode; format: "story" | "portrait" | "square" }) {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(600);
  useEffect(() => {
    const node = ref.current; if (!node) return;
    const observer = new ResizeObserver(([entry]) => { if (entry) setWidth(Math.min(600, entry.contentRect.width)); });
    observer.observe(node); return () => observer.disconnect();
  }, []);
  const scale = width / 600, height = format === "story" ? 600 * 16 / 9 : format === "portrait" ? 750 : 600;
  return <div ref={ref} className="mx-auto w-full max-w-[600px]" style={{ height: height * scale }}><div style={{ width: 600, transform: `scale(${scale})`, transformOrigin: "top left" }}>{children}</div></div>;
}