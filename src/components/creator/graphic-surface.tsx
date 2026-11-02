import { useEffect, useRef, useState, type ReactNode } from "react";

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