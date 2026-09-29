import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ChevronRight } from "lucide-react";

import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { boxScoreQuery } from "@/lib/sports-scores-queries";
import type { SportKey } from "@/lib/sports-config";

const statGridClass = (count: number) =>
  ["grid-cols-1", "grid-cols-2", "grid-cols-3", "grid-cols-4", "grid-cols-5", "grid-cols-6"][
    Math.min(Math.max(count, 1), 6) - 1
  ] ?? "grid-cols-6";

function initials(name: string) {
  return name
    .split(/\s+/)
    .map((part) => part.replace(/[^A-Za-z]/g, "").slice(0, 1))
    .filter(Boolean)
    .slice(-2)
    .join("");
}

/** The full statistical view of a game, refreshed while it is being played. */
export function BoxScore({ sport, gameId, live, competition = "" }: { sport: SportKey; gameId: string; live: boolean; competition?: string }) {
  const { data, isPending } = useQuery(boxScoreQuery(sport, gameId, live, competition));
  const [selectedTeam, setSelectedTeam] = useState("");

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
        <section className="overflow-hidden rounded-md border border-border bg-surface-2">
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
                         {row.logo && <img src={row.logo} alt="" className="h-6 w-6 object-contain" />}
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

      {(tables.length > 0 || teamStats) && (
        <section className="overflow-hidden rounded-md border border-border bg-box-background text-box-foreground">
          {teams.length > 1 && (
            <Tabs value={activeTeam} onValueChange={setSelectedTeam} className="border-b border-border">
              <TabsList className="grid h-12 w-full grid-cols-2 rounded-none bg-box-surface/60 p-0">
                {teams.slice(0, 2).map((team) => {
                  const logo = linescore?.rows.find((row) => row.team === team)?.logo;
                  return (
                    <TabsTrigger
                      key={team}
                      value={team}
                      className="relative h-12 gap-2 rounded-none border-b-2 border-transparent px-3 font-display text-lg uppercase shadow-none data-[state=active]:border-box-highlight data-[state=active]:bg-background/25 data-[state=active]:text-box-foreground data-[state=active]:shadow-none"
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
              <section key={`${table.team}-${table.title}-${idx}`} className="border-b border-border last:border-b-0">
                <div className="flex items-center justify-between border-b border-border/70 bg-box-surface/50 px-3 py-2">
                  <h3 className="font-display text-base uppercase text-box-foreground">{table.title}</h3>
                  <span className="text-[9px] font-semibold uppercase text-muted-foreground">Player stats</span>
                </div>
                <div className="divide-y divide-border/60">
                  {table.rows.map((row, rowIndex) => (
                    <div key={`${row.name}-${rowIndex}`} className="relative px-3 py-3 transition-colors active:bg-box-surface/70">
                      <span className="absolute inset-y-2 left-0 w-0.5 rounded-r bg-box-highlight/0 transition-colors" />
                      <div className="mb-2 flex min-w-0 items-center gap-2.5">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-sm border border-border bg-box-surface font-display text-sm text-muted-foreground">
                          {row.headshot ? <img src={row.headshot} alt="" loading="lazy" className="h-full w-full object-cover object-top" /> : initials(row.name)}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[14px] font-semibold leading-tight">{row.name}</span>
                          {row.detail ? <span className="block text-[9px] font-semibold uppercase text-muted-foreground">{row.detail}</span> : null}
                        </span>
                        <ChevronRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground/50" aria-hidden />
                      </div>
                      <dl
                        className={`grid gap-x-2 gap-y-1 pl-11 tabular-nums ${statGridClass(table.columns.length)}`}
                      >
                        {table.columns.map((column, columnIndex) => (
                          <div key={`${column}-${columnIndex}`} className="min-w-0">
                            <dd className={`truncate font-display leading-none text-box-foreground ${columnIndex === 0 ? "text-xl" : "text-base"}`}>
                              {row.values[columnIndex] || "–"}
                            </dd>
                            <dt className="mt-1 truncate text-[8px] font-semibold uppercase leading-none text-muted-foreground">
                              {column}
                            </dt>
                          </div>
                        ))}
                      </dl>
                    </div>
                  ))}
                  {table.totals.length > 0 ? (
                    <div className="bg-box-surface/35 px-3 py-2.5">
                      <p className="mb-2 font-display text-sm uppercase text-muted-foreground">Team total</p>
                      <dl
                        className={`grid gap-x-2 gap-y-1 tabular-nums ${statGridClass(table.columns.length)}`}
                      >
                        {table.columns.map((column, columnIndex) => (
                          <div key={`${column}-${columnIndex}`} className="min-w-0">
                            <dd className="truncate font-display text-base text-box-foreground">{table.totals[columnIndex] || "–"}</dd>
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

          {teamStats ? (
            <section className="border-t border-border">
              <div className="bg-box-surface/70 px-3 py-2">
                <h3 className="font-display text-base uppercase text-box-foreground">Team comparison</h3>
              </div>
              <div className="divide-y divide-border/60">
                {teamStats.rows.map((row) => (
                  <div key={row.label} className="grid grid-cols-[1fr_minmax(7rem,1.5fr)_1fr] items-center gap-2 px-3 py-2.5 text-center tabular-nums">
                    <span className="font-display text-lg text-box-foreground">{row.values[0] || "–"}</span>
                    <span className="text-[9px] font-semibold uppercase leading-tight text-muted-foreground">{row.label}</span>
                    <span className="font-display text-lg text-box-foreground">{row.values[1] || "–"}</span>
                  </div>
                ))}
              </div>
            </section>
          ) : null}
        </section>
      )}
    </div>
  );
}
