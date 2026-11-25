/** All 32 teams, best first, to pick the one you play as (online, practice). */
import { TeamMark } from "@/components/rebuild/kit";
import { teamOverall, type RebuildSave } from "@/lib/rebuild/season";

export function TeamGrid({ base, value, busy, onPick }: { base: RebuildSave; value?: number | null | undefined; busy?: boolean | undefined; onPick: (team: number) => void }) {
  const rows = base.teams.map((t, i) => ({ t, i, ovr: teamOverall(base, i).ovr })).sort((a, b) => b.ovr - a.ovr);
  return (
    <div className="grid grid-cols-4 gap-1.5">
      {rows.map((r) => (
        <button key={r.i} type="button" disabled={busy} onClick={() => onPick(r.i)} className={`flex flex-col items-center gap-0.5 rounded-xl border py-1.5 active:bg-surface-2 disabled:opacity-50 ${value === r.i ? "border-primary bg-primary/10" : "border-border bg-surface"}`}>
          <TeamMark team={r.t} size={32} />
          <span className="text-[11px] font-semibold tabular-nums text-muted-foreground">{r.ovr}</span>
        </button>
      ))}
    </div>
  );
}
