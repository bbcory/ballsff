/**
 * Small strip telling you whether live scores are current, plus a manual
 * refresh so you are never stuck waiting on the automatic cycle.
 */
import { useEffect, useRef, useState } from "react";
import { RefreshCw } from "lucide-react";

/**
 * Spin a refresh icon only for a refresh the person asked for. Live screens re-check every
 * few seconds on their own; spinning for each of those made the icon spin almost nonstop.
 * Returns [spinning, start]; call start() when the button is tapped.
 */
export function useManualSpin(fetching: boolean | undefined): [boolean, () => void] {
  const [spin, setSpin] = useState(false);
  const since = useRef(0);
  useEffect(() => {
    if (!spin || fetching) return;
    // At least 600 ms so a fast refresh still reads as "it did something"; never past 8 s.
    const t = setTimeout(() => setSpin(false), Math.max(0, 600 - (Date.now() - since.current)));
    return () => clearTimeout(t);
  }, [spin, fetching]);
  useEffect(() => {
    if (!spin) return;
    const t = setTimeout(() => setSpin(false), 8_000);
    return () => clearTimeout(t);
  }, [spin]);
  return [spin, () => { since.current = Date.now(); setSpin(true); }];
}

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
  const [spin, startSpin] = useManualSpin(refreshing);
  return (
    <div className="mb-1.5 flex items-center justify-between gap-2 text-[10px] text-muted-foreground">
      <span className="flex min-w-0 items-center gap-1.5 truncate">
        {live && !stale ? <span className="bb-pulse h-1.5 w-1.5 shrink-0 rounded-full bg-success" aria-hidden="true" /> : null}
        {stale
          ? `Delayed · last update ${ago(syncedAt)}`
          : live
            ? "Live · updating every few seconds"
            : syncedAt
              ? `Updated ${ago(syncedAt)}`
              : ""}
      </span>
      <button
        type="button"
        onClick={() => { startSpin(); onRefresh(); }}
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-muted-foreground active:bg-surface-2"
        aria-label="Refresh scores"
      >
        <RefreshCw className={`h-3.5 w-3.5 ${spin ? "animate-spin text-primary" : ""}`} />
      </button>
    </div>
  );
}
