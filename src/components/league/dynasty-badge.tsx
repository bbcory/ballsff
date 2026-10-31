import { Crown } from "lucide-react";

/** Small gold crown marking a dynasty league — used wherever a league name shows. */
export function DynastyCrown({ compact = false }: { compact?: boolean }) {
  if (compact) {
    return (
      <span title="Dynasty league" aria-label="Dynasty league" className="inline-flex shrink-0 items-center text-dynasty">
        <Crown className="h-3.5 w-3.5" fill="currentColor" />
      </span>
    );
  }
  return (
    <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-dynasty/40 bg-dynasty/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-widest text-dynasty">
      <Crown className="h-3 w-3" fill="currentColor" /> Dynasty
    </span>
  );
}
