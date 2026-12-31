/**
 * Rebuild — the sheet that confirms your team pick. It has to fit one phone
 * screen with the "Take the job" button always showing (Cory, Nov 25, 2026:
 * this was the screen with things cut off), so players sit in two columns and
 * the button is outside the part that can scroll.
 */
import { Face, Ovr, Panel, TeamMark } from "@/components/rebuild/kit";
import { rebuildDifficulty, rosterOf, teamOverall, type RebuildSave } from "@/lib/rebuild/season";

export function Difficulty({ n }: { n: number }) {
  return (
    <span className="flex items-center gap-0.5" aria-label={`Rebuild difficulty ${n} of 5`}>
      {Array.from({ length: 5 }, (_, i) => (
        <span key={i} className={`h-1.5 w-3 rounded-full ${i < n ? (n >= 4 ? "bg-destructive" : n >= 3 ? "bg-warning" : "bg-success") : "bg-surface-2"}`} />
      ))}
    </span>
  );
}

export function TeamPreview({ save, team, saving, onClose, onStart, change }: { save: RebuildSave; team: number; saving: boolean; onClose: () => void; onStart: () => void; /** He came here with a team picked. */ change?: boolean }) {
  const t = save.teams[team];
  const roster = rosterOf(save, team).filter((p) => p.st === "act");
  const stars = [...roster].sort((a, b) => b.ovr - a.ovr).slice(0, 6);
  const qb = roster.filter((p) => p.p === "QB").sort((a, b) => b.ovr - a.ovr)[0];
  const young = [...roster].filter((p) => p.age <= 24).sort((a, b) => b.pot - a.pot).slice(0, 3);
  const o = teamOverall(save, team);
  const hard = rebuildDifficulty(save, team);
  if (!t) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end bg-background/80 backdrop-blur-sm" onClick={onClose}>
      {/* Fits one phone screen: two columns of players, and the button never scrolls away. */}
      <div className="ps-preview flex max-h-[94dvh] w-full flex-col border-t border-border bg-background px-3 pb-[calc(0.75rem+var(--safe-bottom,0px))] pt-3 desk:mx-auto desk:max-w-xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-3">
          <TeamMark team={t} size={40} />
          <div className="min-w-0 flex-1">
            <div className="truncate font-display text-xl leading-tight">{t.n}</div>
            <div className="flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
              <span>
                {t.conf} {t.div} · Off {o.off} · Def {o.def}
              </span>
              <span className="flex items-center gap-1">
                Difficulty <Difficulty n={hard} />
              </span>
            </div>
          </div>
          <Ovr v={o.ovr} size="lg" />
        </div>
        <div className="mt-2 min-h-0 flex-1 overflow-y-auto">
          <Panel title="Best players">
            <div className="grid grid-cols-2 gap-x-3 gap-y-1.5">
              {(qb && !stars.includes(qb) ? [qb, ...stars.slice(0, 5)] : stars).map((p) => (
                <PlayerLine key={p.id} p={p} team={t} />
              ))}
            </div>
          </Panel>
          {young.length > 0 && (
            <Panel className="mt-2" title="Young core">
              <div className="grid grid-cols-2 gap-x-3 gap-y-1.5">
                {young.slice(0, 2).map((p) => (
                  <PlayerLine key={p.id} p={p} team={t} />
                ))}
              </div>
            </Panel>
          )}
        </div>
        <button type="button" disabled={saving} onClick={onStart} className="ps-cta mt-3 h-12 w-full shrink-0 bg-primary font-semibold text-primary-foreground disabled:opacity-60">
          {saving ? "Setting up…" : `Take the ${t.nick} job`}
        </button>
        {change && (
          <button type="button" onClick={onClose} className="mt-1 h-11 w-full shrink-0 text-sm font-semibold text-muted-foreground">
            Change team
          </button>
        )}
      </div>
    </div>
  );
}

function PlayerLine({ p, team }: { p: RebuildSave["players"][number]; team: RebuildSave["teams"][number] }) {
  const parts = p.n.split(" ");
  return (
      <div className="flex min-w-0 items-center gap-1.5">
        <Face p={p} team={team} size={28} />
        <div className="min-w-0 flex-1">
          <div className="truncate text-[13px] font-semibold leading-tight">{parts.length > 1 ? `${parts[0]?.[0]}. ${parts.slice(1).join(" ")}` : p.n}</div>
          <div className="truncate text-[11px] leading-tight text-muted-foreground">
            {p.p} · {p.age}
          </div>
        </div>
        <Ovr v={p.ovr} size="sm" />
      </div>
  );
}
