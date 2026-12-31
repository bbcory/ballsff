import type { previously } from "@/lib/career/previously";

/** One card, once, after a week or more away (new look). A tap anywhere goes on. */
export function Previously({ lines, onDone }: { lines: ReturnType<typeof previously>; onDone: () => void }) {
  return (
    <div className="rx-sheet-back" role="dialog" aria-label="Previously" onClick={onDone}>
      <div className="rx-sheet">
        <h2 className="font-display text-[1.7rem] leading-none">Previously</h2>
        {[lines.where, lines.last, lines.waiting].map((t) => (t ? <p key={t} className="mt-2.5 text-[16px] leading-snug">{t}</p> : null))}
        <button type="button" autoFocus className="rx-cta mt-4">
          Go on
        </button>
      </div>
    </div>
  );
}
