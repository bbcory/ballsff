import { useEffect, useRef, useState } from "react";
import { FIRST_LINES, lineBeforeSnap, linesTold, lineTold, type FirstLine } from "@/lib/first-lines";

/** (A line that flashed past under a quick snap isn't counted: it comes again.) */
const READ_MS = 1500;

function useCounted(k: FirstLine | null) {
  useEffect(() => {
    if (!k) return;
    const t = setTimeout(() => lineTold(k), READ_MS);
    return () => clearTimeout(t);
  }, [k]);
}

/**
 * Before a snap on defense: the one thing not yet said. Put on the screen as the men line up, gone at the snap.
 * "This is you" sits over his man; the others are a small card over the buttons.
 */
export function BeforeSnapLine({ ball, at }: { /** He may be asked to play a pass in the air. */ ball: boolean; /** Where the top of his man's head is on the field, or nothing. */ at: () => [number, number] | null }) {
  const [k] = useState(() => lineBeforeSnap(linesTold(), ball));
  useCounted(k);
  const tag = useRef<HTMLSpanElement>(null), look = useRef(at);
  look.current = at;
  useEffect(() => {
    if (k !== "you") return;
    let raf = requestAnimationFrame(function place() {
      const el = tag.current, p = look.current();
      if (el && p) {
        el.style.transform = `translate(${p[0]}px, ${p[1]}px) translate(-50%, -135%)`;
        el.style.opacity = "1";
      }
      raf = requestAnimationFrame(place);
    });
    return () => cancelAnimationFrame(raf);
  }, [k]);
  if (!k) return null;
  if (k === "you")
    return (
      <span ref={tag} role="status" className="jp-chip pointer-events-none absolute left-0 top-0 z-[6] whitespace-nowrap" style={{ opacity: 0 }}>
        {FIRST_LINES.you}
      </span>
    );
  return (
    <div role="status" className="jp-glass pointer-events-none absolute bottom-[calc(9rem+var(--safe-bottom,0px))] right-2.5 z-[11] w-[230px] rounded-2xl px-3 py-2 text-[13px] font-semibold leading-snug text-foreground">
      {FIRST_LINES[k]}
    </div>
  );
}

/** Under his takeover, the first time one is ready. */
export function TakeoverLine() {
  const [first] = useState(() => !linesTold().has("take"));
  useCounted(first ? "take" : null);
  return first ? <div role="status" className="text-[13px] font-semibold leading-snug">{FIRST_LINES.take}</div> : null;
}
