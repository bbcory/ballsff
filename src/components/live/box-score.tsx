import { useState } from "react";
import { useQuery } from "@tanstack/react-query";

import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { boxScoreQuery } from "@/lib/sports-scores-queries";
import type { SportKey } from "@/lib/sports-config";

const statGridClass = (count: number) =>
  ["grid-cols-1", "grid-cols-2", "grid-cols-3", "grid-cols-4", "grid-cols-5", "grid-cols-6"][
    Math.min(Math.max(count, 1), 6) - 1
  ] ?? "grid-cols-6";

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
  const teams = Array.from(new Set([
    ...(linescore?.rows.map((row) => row.team) ?? []),
    ...tables.map((table) => table.team),
  ].filter(Boolean)));
  const [selectedTeam, setSelectedTeam] = useState("");
  const activeTeam = teams.includes(selectedTeam) ? selectedTeam : (teams[0] ?? "");
  const activeTables = activeTeam ? tables.filter((table) => table.team === activeTeam) : tables;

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

      {tables.length > 0 && (
        <section className="border-y border-border/70 bg-surface-2/35">
          {teams.length > 1 && (
            <Tabs value={activeTeam} onValueChange={setSelectedTeam} className="border-b border-border/70">
              <TabsList className="grid h-11 w-full grid-cols-2 rounded-none bg-transparent p-0">
                {teams.slice(0, 2).map((team) => {
                  const logo = linescore?.rows.find((row) => row.team === team)?.logo;
                  return (
                    <TabsTrigger
                      key={team}
                      value={team}
                      className="h-11 gap-2 rounded-none border-b-2 border-transparent px-3 font-display text-base uppercase shadow-none data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:text-primary data-[state=active]:shadow-none"
                    >
                      {logo ? <img src={logo} alt="" className="h-6 w-6 object-contain" /> : null}
                      {team}
                    </TabsTrigger>
                  );
                })}
              </TabsList>
            </Tabs>
          )}

          <div>
            {activeTables.map((table, idx) => (
              <section key={`${table.team}-${table.title}-${idx}`} className="border-b border-border/70 last:border-b-0">
                <h3 className="px-3 pb-1.5 pt-3 text-[12px] font-semibold uppercase text-foreground">
                  {table.title}
                </h3>
                <div className="divide-y divide-border/60">
                  {table.rows.map((row, rowIndex) => (
                    <div key={`${row.name}-${rowIndex}`} className="px-3 py-2.5">
                      <div className="mb-1.5 flex min-w-0 items-baseline gap-1.5">
                        <span className="truncate text-[13px] font-semibold">{row.name}</span>
                        {row.detail ? (
                          <span className="shrink-0 text-[10px] uppercase text-muted-foreground">{row.detail}</span>
                        ) : null}
                      </div>
                      <dl
                        className={`grid gap-x-2 gap-y-1 tabular-nums ${statGridClass(table.columns.length)}`}
                      >
                        {table.columns.map((column, columnIndex) => (
                          <div key={`${column}-${columnIndex}`} className="min-w-0">
                            <dd className="truncate text-[15px] font-semibold leading-none text-foreground">
                              {row.values[columnIndex] || "–"}
                            </dd>
                            <dt className="mt-1 truncate text-[9px] uppercase leading-none text-muted-foreground">
                              {column}
                            </dt>
                          </div>
                        ))}
                      </dl>
                    </div>
                  ))}
                  {table.totals.length > 0 ? (
                    <div className="bg-background/35 px-3 py-2">
                      <p className="mb-1.5 text-[10px] font-semibold uppercase text-muted-foreground">Team total</p>
                      <dl
                        className={`grid gap-x-2 gap-y-1 tabular-nums ${statGridClass(table.columns.length)}`}
                      >
                        {table.columns.map((column, columnIndex) => (
                          <div key={`${column}-${columnIndex}`} className="min-w-0">
                            <dd className="truncate text-[13px] font-semibold">{table.totals[columnIndex] || "–"}</dd>
                            <dt className="mt-1 truncate text-[9px] uppercase leading-none text-muted-foreground">{column}</dt>
                          </div>
                        ))}
                      </dl>
                    </div>
                  ) : null}
                </div>
              </section>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
