/** Subtle highlight styling for the team the current visitor has claimed. */
export const MINE_ROW = "border-l-2 border-l-primary bg-primary/[0.06]";

export function YouTag({ className = "" }: { className?: string }) {
  return (
    <span
      className={`shrink-0 rounded border border-primary/50 bg-primary/10 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-widest text-primary ${className}`}
    >
      You
    </span>
  );
}
