/**
 * Small strip telling you whether live scores are current, plus a manual
 * refresh so you are never stuck waiting on the automatic cycle.
 */
import { RefreshCw } from "lucide-react";

function ago(iso: string | null | undefined) {
  if (!iso) return "unknown";
  const secs = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 1000));
  if (secs < 60) return `${secs}s ago`;
  const mins = Math.round(secs / 60);
  if (mins < 60) return `${mins} min ago`;
  return `${Math.round(mins / 60)} hr ago`;
}

export function LiveStatusBar({
  live,
  stale,
  syncedAt,
  onRefresh,
  refreshing,
}: {
  live?: boolean | undefined;
  stale?: boolean | undefined;
  syncedAt?: string | null | undefined;
  onRefresh: () => void;
  refreshing?: boolean | undefined;
}) {
  return (
    <div className="mb-2 flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
      <span className="min-w-0 truncate">
        {stale
          ? `Scores delayed — last update ${ago(syncedAt)}`
          : live
            ? "Live · updating every 20 seconds"
            : `Scores updated ${ago(syncedAt)}`}
      </span>
      <button
        type="button"
        onClick={onRefresh}
        className="flex min-h-8 shrink-0 items-center gap-1 rounded-lg border border-border bg-surface-2 px-2 font-semibold uppercase tracking-wide"
        aria-label="Refresh scores"
      >
        <RefreshCw className={`h-3 w-3 ${refreshing ? "animate-spin" : ""}`} />
        Refresh
      </button>
    </div>
  );
}
