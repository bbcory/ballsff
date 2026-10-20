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
    <div className="mb-1.5 flex items-center justify-between gap-2 text-[10px] text-muted-foreground">
      <span className="min-w-0 truncate">
        {stale
          ? `Delayed — last update ${ago(syncedAt)}`
          : live
            ? "Live · updating every few seconds"
            : syncedAt
              ? `Updated ${ago(syncedAt)}`
              : ""}
      </span>
      <button
        type="button"
        onClick={onRefresh}
        className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-muted-foreground active:bg-surface-2"
        aria-label="Refresh scores"
      >
        <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin text-primary" : ""}`} />
      </button>
    </div>
  );
}
