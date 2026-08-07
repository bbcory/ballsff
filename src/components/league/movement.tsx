import { ArrowDown, ArrowUp } from "lucide-react";

/**
 * Shared rank-movement indicator.
 * `delta` is positive when something moved UP (improved) since the last ranking.
 */
export function Movement({
  delta,
  hasPrev,
  showNew = true,
}: {
  delta: number;
  hasPrev: boolean;
  showNew?: boolean;
}) {
  if (!hasPrev)
    return showNew ? (
      <span className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
        new
      </span>
    ) : null;
  if (delta === 0)
    return <span className="num text-[11px] text-muted-foreground">—</span>;
  const up = delta > 0;
  return (
    <span
      className={`num inline-flex items-center gap-0.5 text-[11px] font-semibold ${
        up ? "text-success" : "text-destructive"
      }`}
      title={`${up ? "Up" : "Down"} ${Math.abs(delta)} since last ranking`}
    >
      {up ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />}
      {Math.abs(delta)}
    </span>
  );
}
