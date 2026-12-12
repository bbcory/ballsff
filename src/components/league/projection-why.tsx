import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ChevronDown, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/lib/auth";
import { rebuildProjectionEngine } from "@/lib/projection.functions";
import type { ProjectionWhy } from "@/lib/player-detail.server";

/** "Why this number": what a weekly projection is made of and when it was built (player card). */
export function ProjectionWhyCard({ why, projected }: { why: ProjectionWhy | undefined; projected: number }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const { isSiteAdmin } = useAuth();
  const rebuild = useServerFn(rebuildProjectionEngine);
  const qc = useQueryClient();
  if (!why) return null;
  // Site admin only: rebuild every projection for this week and next right now (about a minute).
  const rebuildNow = async () => {
    setBusy(true);
    try {
      await rebuild({ data: { refreshInputs: false } });
      await qc.invalidateQueries({ queryKey: ["engine"] });
      toast.success("Projections rebuilt.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Rebuild failed.");
    } finally {
      setBusy(false);
    }
  };
  const built = why.builtAt ? builtLabel(why.builtAt) : null;
  const head = why.source === "bb" ? (built ? `Updated ${built}` : "BB projection") : why.source === "feed" ? "Outside feed's number" : "Didn't load";
  return (
    <div className="mt-2 rounded-xl border bg-card text-xs">
      <button type="button" onClick={() => setOpen((v) => !v)} className="flex w-full items-center justify-between gap-2 px-3 py-2.5 text-left" aria-expanded={open}>
        <span className="min-w-0">
          <span className="block text-[10px] font-bold uppercase text-muted-foreground">Why {projected.toFixed(1)}</span>
          <span className="block truncate text-muted-foreground">{head}</span>
        </span>
        <ChevronDown className={`h-4 w-4 shrink-0 text-muted-foreground transition-transform ${open ? "rotate-180" : ""}`} aria-hidden />
      </button>
      {open && (
        <div className="space-y-2 border-t px-3 py-2.5">
          {why.lines.length > 0 && (
            <ul className="space-y-1">
              {why.lines.map((l) => (
                <li key={l.label} className="flex items-baseline justify-between gap-3">
                  <span className="text-muted-foreground">{l.label}</span>
                  <span className={`font-semibold tabular-nums ${l.label === "His own play this season" ? "text-foreground" : l.points > 0 ? "text-success" : "text-destructive"}`}>
                    {l.label === "His own play this season" ? l.points.toFixed(1) : `${l.points > 0 ? "+" : ""}${l.points.toFixed(1)}`}
                  </span>
                </li>
              ))}
            </ul>
          )}
          {why.notes.length > 0 && (
            <ul className="space-y-1 text-muted-foreground">
              {why.notes.map((n) => <li key={n} className="leading-snug">• {n}</li>)}
            </ul>
          )}
          {isSiteAdmin && (
            <button type="button" disabled={busy} onClick={rebuildNow} className="flex w-full items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold disabled:opacity-60">
              <RefreshCw className={`h-3.5 w-3.5 ${busy ? "animate-spin" : ""}`} aria-hidden />
              {busy ? "Rebuilding… about a minute" : "Rebuild projections now (admin)"}
            </button>
          )}
          {why.source === "bb" && (
            <p className="text-[11px] leading-snug text-muted-foreground">
              Steps are in standard scoring; your league's scoring is applied to the final number.{why.version ? ` Model ${why.version.replace("proj-", "")}.` : ""}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

function builtLabel(iso: string): string {
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return "";
  const mins = Math.max(0, Math.round((Date.now() - t) / 60_000));
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} min ago`;
  if (mins < 60 * 24) return `${Math.round(mins / 60)} hr ago`;
  return new Date(t).toLocaleDateString(undefined, { weekday: "short", hour: "numeric", minute: "2-digit" });
}
