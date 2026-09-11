import { ArrowDown, ArrowUp } from "lucide-react";

function fmt(n: number) {
  return n.toLocaleString(undefined, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}

/** Shows the live projection, the original pre-game projection, and which way it moved. */
export function ProjTrend({
  live,
  original,
  className = "",
}: {
  live: number;
  original: number;
  className?: string;
}) {
  const delta = live - original;
  const moved = Math.abs(delta) >= 0.1;
  return (
    <span className={`num inline-flex items-center gap-1 ${className}`}>
      <span>Proj {fmt(live)}</span>
      {moved && (
        <span className={delta > 0 ? "inline-flex items-center text-emerald-400" : "inline-flex items-center text-destructive"}>
          {delta > 0 ? <ArrowUp className="h-2.5 w-2.5" /> : <ArrowDown className="h-2.5 w-2.5" />}
          {fmt(Math.abs(delta))}
        </span>
      )}
      {moved && <span className="opacity-60">from {fmt(original)}</span>}
    </span>
  );
}
