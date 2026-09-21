import { useEffect, useRef, useState } from "react";

/**
 * Holds a section back until the top of the screen has its numbers and the
 * section is about to scroll into view, so panels below the fold never
 * compete with your matchup for the connection.
 */
export function Deferred({
  children,
  minHeight = 420,
  ready = true,
}: {
  children: React.ReactNode;
  minHeight?: number;
  /** Nothing below the fold starts until this is true. */
  ready?: boolean;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [near, setNear] = useState(false);

  useEffect(() => {
    if (near) return;
    const node = ref.current;
    if (!node) return;
    if (typeof IntersectionObserver === "undefined") {
      setNear(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setNear(true);
          io.disconnect();
        }
      },
      { rootMargin: "150px 0px" },
    );
    io.observe(node);
    return () => io.disconnect();
  }, [near]);

  if (near && ready) return <>{children}</>;
  return <div ref={ref} style={{ minHeight }} aria-hidden />;
}
