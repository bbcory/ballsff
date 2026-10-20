import { useLabIntel } from "./lab-context";
import type { LabIntel } from "@/lib/lab-boards";

export function StatsStamp({ intel }: { intel?: LabIntel | null }) {
  const query = useLabIntel();
  const data = intel === undefined ? query.data : intel;
  const through = data?.statsThrough;
  const stale = data?.expectedThrough != null && (through == null || through < data.expectedThrough);
  const pulled = data?.statsPulledAt ? Date.parse(data.statsPulledAt) : NaN;
  const age = Number.isFinite(pulled) ? ` · updated ${Math.max(0, Math.floor((Date.now() - pulled) / 3600000))}h ago` : " · update time unavailable";
  return <p role="status" className={`mb-3 text-[11px] ${stale ? "text-warning" : "text-muted-foreground"}`}>{through != null ? `Stats through Week ${through} (all games final)` : "Completed-week stats unavailable"}{age}{stale ? " · latest finished week not loaded" : ""}</p>;
}
