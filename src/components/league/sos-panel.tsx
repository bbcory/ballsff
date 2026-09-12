import { useMemo, useState } from "react";

import { useLeague } from "@/lib/league-hooks";
import { useMyTeam } from "@/lib/my-team";
import { computeStrengthOfSchedule, difficultyTone } from "@/lib/strength-of-schedule";
import { MINE_ROW, YouTag } from "@/components/league/you-tag";

interface Props {
  matchups: { week: number; homeTeamId: number; awayTeamId: number | null }[];
  espnTeams: { id: number; name: string }[];
  currentWeek: number;
}

export function SosPanel({ matchups, espnTeams, currentWeek }: Props) {
  const data = useLeague();
  const { teamId: myEspnId } = useMyTeam();
  const [scope, setScope] = useState<"rest" | "full">("rest");
  const [openTeam, setOpenTeam] = useState<number | null>(null);

  const edition = data.posEditions[0];
  const rows = useMemo(
    () =>
      computeStrengthOfSchedule({
        entries: data.posEntries,
        editionId: edition?.id,
        teams: data.teams,
        matchups,
        espnTeams,
        fromWeek: scope === "rest" ? currentWeek : 1,
      }),
    [data.posEntries, data.teams, edition, matchups, espnTeams, scope, currentWeek],
  );

  if (rows.length === 0) return null;

  return (
    <section className="panel mb-5 overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3">
        <div>
          <h2 className="text-sm font-bold uppercase tracking-tight">Strength of Schedule</h2>
          <p className="text-[11px] text-muted-foreground">
            1 = easiest, 10 = hardest · based on {edition?.label || "roster rankings"}
          </p>
        </div>
        <div className="flex gap-1">
          {(["rest", "full"] as const).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setScope(s)}
              className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                s === scope
                  ? "border-primary/60 bg-primary/10 text-foreground"
                  : "border-border bg-surface-2 text-muted-foreground hover:text-foreground"
              }`}
            >
              {s === "rest" ? `Week ${currentWeek}+` : "Full season"}
            </button>
          ))}
        </div>
      </div>

      <ol className="divide-y divide-border">
        {rows.map((row, i) => {
          const tone = difficultyTone(row.rating);
          const mine = myEspnId === row.espnTeamId;
          const open = openTeam === row.espnTeamId;
          return (
            <li key={row.espnTeamId} className={mine ? MINE_ROW : ""}>
              <button
                type="button"
                onClick={() => setOpenTeam(open ? null : row.espnTeamId)}
                className="flex w-full items-center gap-3 px-4 py-2.5 text-left"
              >
                <span className="num w-5 shrink-0 text-right text-sm font-bold text-muted-foreground">
                  {i + 1}
                </span>
                <span className="min-w-0 flex-1 truncate text-sm font-semibold">{row.teamName}</span>
                {mine && <YouTag />}
                <span className="hidden h-1.5 w-24 shrink-0 overflow-hidden rounded-full bg-surface-2 sm:block">
                  <span
                    className={`block h-full rounded-full ${tone.bg} ${tone.border} border`}
                    style={{ width: `${(row.rating / 10) * 100}%` }}
                  />
                </span>
                <span
                  className={`num shrink-0 rounded-md border px-1.5 py-0.5 text-[11px] font-bold ${tone.border} ${tone.bg} ${tone.text}`}
                >
                  {row.rating.toFixed(1)}
                </span>
              </button>
              {open && (
                <div className="flex flex-wrap gap-1.5 px-4 pb-3">
                  {row.games.map((g) => {
                    const gt = g.difficulty == null ? null : difficultyTone(g.difficulty);
                    const opp = espnTeams.find((t) => t.id === g.opponentEspnId);
                    return (
                      <span
                        key={g.week}
                        className={`num rounded-md border px-1.5 py-0.5 text-[10px] font-semibold ${
                          gt ? `${gt.border} ${gt.bg} ${gt.text}` : "border-border text-muted-foreground"
                        }`}
                        title={opp?.name ?? "Bye"}
                      >
                        W{g.week} · {g.difficulty?.toFixed(1) ?? "—"}
                      </span>
                    );
                  })}
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
