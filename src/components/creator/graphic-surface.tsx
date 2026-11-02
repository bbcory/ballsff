import { useEffect, useRef, useState, type ReactNode } from "react";

/** Reserve the footer's space and fit all player details inside the remaining area. */
export function SocialContent({ children }: { children: ReactNode }) {
  const frame = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  useEffect(() => {
    const outer = frame.current, inner = content.current;
    if (!outer || !inner) return;
    const fit = () => {
      const available = outer.clientHeight;
      const natural = inner.scrollHeight;
      setScale(natural > 0 ? Math.min(1, available / natural) : 1);
    };
    const observer = new ResizeObserver(fit);
    observer.observe(outer);
    observer.observe(inner);
    fit();
    return () => observer.disconnect();
  }, [children]);
  return <div ref={frame} className="social-content social-content-fit"><div ref={content} className="social-content-inner" style={{ transform: `scale(${scale})`, transformOrigin: "top center" }}>{children}</div></div>;
}

/** Fit the print surface to the viewport without changing its export layout. */
export function GraphicSurface({ children, format }: { children: ReactNode; format: "story" | "square" }) {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(600);
  useEffect(() => {
    const node = ref.current; if (!node) return;
    const observer = new ResizeObserver(([entry]) => { if (entry) setWidth(Math.min(600, entry.contentRect.width)); });
    observer.observe(node); return () => observer.disconnect();
  }, []);
  const scale = width / 600, height = format === "story" ? 600 * 16 / 9 : 600;
  return <div ref={ref} className="mx-auto w-full max-w-[600px]" style={{ height: height * scale }}><div style={{ width: 600, transform: `scale(${scale})`, transformOrigin: "top left" }}>{children}</div></div>;
}