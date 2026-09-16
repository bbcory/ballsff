import { useQuery } from "@tanstack/react-query";

import { boxScoreQuery } from "@/lib/sports-scores-queries";
import type { SportKey } from "@/lib/sports-config";

/** The full statistical view of a game, refreshed while it is being played. */
export function BoxScore({ sport, gameId, live }: { sport: SportKey; gameId: string; live: boolean }) {
  const { data, isPending } = useQuery(boxScoreQuery(sport, gameId, live));

  if (isPending && !data) {
    return (
      <p className="rounded-xl border border-border bg-surface-2 p-4 text-sm text-muted-foreground">
        Loading the box score…
      </p>
    );
  }

  const linescore = data?.linescore ?? null;
  const teamStats = data?.teamStats ?? null;
  const tables = data?.tables ?? [];

  if (!linescore && !teamStats && tables.length === 0) {
    return (
      <p className="rounded-xl border border-border bg-surface-2 p-4 text-sm text-muted-foreground">
        {sport === "ufc"
          ? "Basic UFC fight card and results are available here; detailed public round stats are not reliably published yet."
          : "No box score yet for this game."}
      </p>
    );
  }

  return (
    <div className="space-y-3">
      {linescore && (
        <section className="overflow-hidden rounded-2xl border border-border bg-surface-2">
          <div className="overflow-x-auto">
            <table className="w-full min-w-max text-[12px] tabular-nums">
              <thead>
                <tr className="text-[10px] uppercase tracking-wide text-muted-foreground">
                  <th className="px-3 py-2 text-left font-semibold">Team</th>
                  {linescore.periods.map((p) => (
                    <th key={p} className="w-8 px-1.5 py-2 text-center font-semibold">
                      {p}
                    </th>
                  ))}
                  <th className="px-3 py-2 text-center font-semibold text-foreground">T</th>
                </tr>
              </thead>
              <tbody>
                {linescore.rows.map((row) => (
                  <tr key={row.team} className="border-t border-border/60">
                    <td className="px-3 py-2">
                      <span className="flex items-center gap-1.5">
                        {row.logo && <img src={row.logo} alt="" className="h-4 w-4 object-contain" />}
                        <span className="font-display text-[12px] uppercase">{row.team}</span>
                      </span>
                    </td>
                    {row.values.map((v, i) => (
                      <td key={i} className="px-1.5 py-2 text-center text-muted-foreground">
                        {v || "–"}
                      </td>
                    ))}
                    <td className="px-3 py-2 text-center text-[13px] font-semibold">{row.total}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {teamStats && (
        <section className="overflow-hidden rounded-2xl border border-border bg-surface-2">
          <h3 className="border-b border-border/60 px-3 py-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
            Team stats
          </h3>
          <table className="w-full text-[12px] tabular-nums">
            <thead>
              <tr className="text-[10px] uppercase tracking-wide text-muted-foreground">
                <th className="px-3 py-1.5 text-left font-semibold"> </th>
                {teamStats.columns.map((c) => (
                  <th key={c} className="px-3 py-1.5 text-right font-semibold">
                    {c}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {teamStats.rows.map((row) => (
                <tr key={row.label} className="border-t border-border/60">
                  <td className="px-3 py-1.5 text-muted-foreground">{row.label}</td>
                  {row.values.map((v, i) => (
                    <td key={i} className="px-3 py-1.5 text-right">
                      {v}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      {tables.map((table, idx) => (
        <section key={`${table.team}-${table.title}-${idx}`} className="overflow-hidden rounded-2xl border border-border bg-surface-2">
          <h3 className="flex items-center gap-2 border-b border-border/60 px-3 py-2 text-[11px] font-semibold uppercase tracking-wide">
            <span className="rounded bg-primary/15 px-1.5 py-0.5 text-[10px] text-primary">{table.team}</span>
            <span className="text-muted-foreground">{table.title}</span>
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full min-w-max text-[12px] tabular-nums">
              <thead>
                <tr className="text-[10px] uppercase tracking-wide text-muted-foreground">
                  <th className="sticky left-0 bg-surface-2 px-3 py-1.5 text-left font-semibold">Player</th>
                  {table.columns.map((c, i) => (
                    <th key={`${c}-${i}`} className="px-2 py-1.5 text-right font-semibold">
                      {c}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {table.rows.map((row, i) => (
                  <tr key={`${row.name}-${i}`} className="border-t border-border/60">
                    <td className="sticky left-0 bg-surface-2 px-3 py-1.5">
                      <span className="whitespace-nowrap">{row.name}</span>
                      {row.detail && (
                        <span className="ml-1.5 text-[10px] uppercase text-muted-foreground">{row.detail}</span>
                      )}
                    </td>
                    {row.values.map((v, j) => (
                      <td key={j} className="px-2 py-1.5 text-right">
                        {v}
                      </td>
                    ))}
                  </tr>
                ))}
                {table.totals.length > 0 && (
                  <tr className="border-t border-border bg-background/40 text-[11px] font-semibold">
                    <td className="sticky left-0 bg-background/40 px-3 py-1.5 uppercase text-muted-foreground">Total</td>
                    {table.totals.map((v, j) => (
                      <td key={j} className="px-2 py-1.5 text-right">
                        {v}
                      </td>
                    ))}
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      ))}
    </div>
  );
}
