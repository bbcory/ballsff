import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";

import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { bbTone, hasBBScore } from "@/lib/bb-score";
import { gameGradesQuery } from "@/lib/bb-score-queries";
import { orderBoxScoreRows } from "@/lib/box-score-order";
import { boxScoreQuery } from "@/lib/sports-scores-queries";
import type { SportKey } from "@/lib/sports-config";
import { StarterMark } from "@/components/live/player-honor-marks";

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
  const grades = useQuery({ ...gameGradesQuery(sport, gameId, live), enabled: hasBBScore(sport) });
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
  const gradeRows = grades.data?.grades ?? [];
  const gradeByAthlete = useMemo(
    () => new Map(gradeRows.map((grade) => [grade.athleteId, grade])),
    [gradeRows],
  );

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
        <section className="overflow-hidden rounded-md border border-border/80 bg-surface-2 shadow-[var(--shadow-card)]">
          <div className="flex items-center justify-between border-b border-border/60 bg-card/55 px-3 py-1.5">
            <span className="font-display text-[13px] uppercase text-foreground">Scoring by period</span>
            <span className="text-[8px] font-semibold uppercase text-muted-foreground">Official line</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-max text-[12px] tabular-nums">
              <thead>
                <tr className="bg-background/25 text-[9px] uppercase text-muted-foreground">
                  <th className="px-3 py-2 text-left font-semibold">Team</th>
                  {linescore.periods.map((p) => (
                    <th key={p} className="w-8 px-1.5 py-2 text-center font-semibold">
                      {p}
                    </th>
                  ))}
                  <th className="border-l border-border/60 bg-primary/5 px-3 py-2 text-center font-semibold text-primary">T</th>
                </tr>
              </thead>
              <tbody>
                {linescore.rows.map((row) => (
                  <tr key={row.team} className="border-t border-border/60">
                    <td className="px-3 py-2.5">
                      <span className="flex items-center gap-1.5">
                         {row.logo && <span className="flex h-7 w-7 items-center justify-center rounded bg-background/40"><img src={row.logo} alt="" className="h-6 w-6 object-contain" /></span>}
                        <span className="font-display text-[14px] uppercase">{row.team}</span>
                      </span>
                    </td>
                    {row.values.map((v, i) => (
                      <td key={i} className="px-1.5 py-2.5 text-center text-muted-foreground">
                        {v || "–"}
                      </td>
                    ))}
                    <td className="border-l border-border/60 bg-primary/5 px-3 py-2.5 text-center font-display text-[17px] text-foreground">{row.total}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {(tables.length > 0 || teamStats) && (
        <section className="overflow-hidden rounded-md border border-border/80 bg-card/35 shadow-[var(--shadow-card)]">
          {teams.length > 1 && (
              <Tabs value={activeTeam} onValueChange={setSelectedTeam} className="border-b border-border/70">
              <TabsList className="grid h-12 w-full grid-cols-2 rounded-none bg-surface-2/80 p-0">
                {teams.slice(0, 2).map((team) => {
                  const logo = linescore?.rows.find((row) => row.team === team)?.logo;
                  return (
                    <TabsTrigger
                      key={team}
                      value={team}
                      className="relative h-12 gap-2 rounded-none border-b-2 border-transparent px-3 font-display text-[17px] uppercase shadow-none data-[state=active]:border-primary data-[state=active]:bg-primary/10 data-[state=active]:text-primary data-[state=active]:shadow-none"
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
                <div className="flex items-center justify-between border-b border-border/70 bg-surface-2/55 px-3 py-2">
                  <span className="flex items-center gap-2">
                    <span aria-hidden className="h-4 w-0.5 rounded-full bg-primary" />
                    <h3 className="font-display text-[15px] uppercase text-foreground">{table.title}</h3>
                  </span>
                  <span className="text-[8px] font-semibold uppercase text-muted-foreground">
                    {hasBBScore(sport) ? "BB ranked" : "Player stats"}
                  </span>
                </div>
                <div className="divide-y divide-border/60">
                  {orderBoxScoreRows(table.rows, table.columns, table.title, sport, gradeRows).map((row, rowIndex) => {
                    const grade = gradeByAthlete.get(row.athleteId);
                    return (
                    <div key={`${row.athleteId || row.name}-${rowIndex}`} className={`relative px-3 py-2.5 transition-colors active:bg-surface-2/70 ${rowIndex === 0 ? "bg-primary/[0.035] before:absolute before:inset-y-0 before:left-0 before:w-0.5 before:bg-primary" : ""}`}>
                      <div className="mb-2 flex min-w-0 items-center gap-2 pr-12">
                        <span className="w-3 shrink-0 text-[9px] font-semibold tabular-nums text-muted-foreground">{rowIndex + 1}</span>
                        {row.athleteId ? <Link to="/live/player/$sport/$playerId" params={{ sport, playerId: row.athleteId }} search={{ date: undefined }} className={`flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-md border bg-surface font-display text-[11px] text-muted-foreground ${rowIndex === 0 ? "border-primary/35" : "border-border"}`} aria-label={`Open ${row.name} profile`}>
                          {row.headshot ? <img src={row.headshot} alt="" loading="lazy" className="h-full w-full object-cover object-top" /> : initials(row.name)}
                        </Link> : <span className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-md border border-border bg-surface font-display text-[11px] text-muted-foreground">{initials(row.name)}</span>}
                        <span className="min-w-0 flex-1">
                          {row.athleteId ? <Link to="/live/player/$sport/$playerId" params={{ sport, playerId: row.athleteId }} search={{ date: undefined }} className="block truncate text-[13px] font-semibold leading-tight text-foreground active:text-primary">{row.name}</Link> : <span className="block truncate text-[13px] font-semibold leading-tight text-foreground">{row.name}</span>}
                          {(row.detail || row.starter) ? <span className="mt-0.5 flex items-center gap-1 text-[8px] font-semibold uppercase text-muted-foreground">{row.detail}{row.starter ? <StarterMark sport={sport} /> : null}</span> : null}
                        </span>
                      </div>
                      {grade ? (
                        <span className={`absolute right-3 top-3 rounded border px-1.5 py-1 text-[11px] font-bold leading-none tabular-nums shadow-sm ${bbTone(grade.score)}`} aria-label={`BB Score ${grade.score}`}>
                          {grade.score}
                        </span>
                      ) : null}
                      <dl
                        className={`grid gap-x-1.5 gap-y-2 pl-[3.75rem] tabular-nums ${statGridClass(table.columns.length)}`}
                      >
                        {table.columns.map((column, columnIndex) => (
                          <div key={`${column}-${columnIndex}`} className="min-w-0">
                            <dd className={`truncate font-semibold leading-none text-foreground ${columnIndex < 2 ? "text-[14px]" : "text-[12px]"}`}>
                              {row.values[columnIndex] || "–"}
                            </dd>
                            <dt className="mt-1 truncate text-[7px] font-semibold uppercase leading-none text-muted-foreground">
                              {column}
                            </dt>
                          </div>
                        ))}
                      </dl>
                    </div>
                    );
                  })}
                  {table.totals.length > 0 ? (
                    <div className="border-t border-primary/20 bg-primary/[0.035] px-3 py-2.5">
                      <p className="mb-2 font-display text-[12px] uppercase text-primary">Team total</p>
                      <dl
                        className={`grid gap-x-2 gap-y-1 tabular-nums ${statGridClass(table.columns.length)}`}
                      >
                        {table.columns.map((column, columnIndex) => (
                          <div key={`${column}-${columnIndex}`} className="min-w-0">
                            <dd className="truncate text-[13px] font-semibold text-foreground">{table.totals[columnIndex] || "–"}</dd>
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
            <section className="border-t border-border/70">
              <div className="flex items-center gap-2 bg-surface-2/60 px-3 py-2">
                <span aria-hidden className="h-4 w-0.5 rounded-full bg-primary" />
                <h3 className="font-display text-[15px] uppercase text-foreground">Team comparison</h3>
              </div>
              <div className="divide-y divide-border/60">
                {teamStats.rows.map((row) => (
                  <div key={row.label} className="grid grid-cols-[1fr_minmax(7rem,1.5fr)_1fr] items-center gap-2 px-3 py-2.5 text-center tabular-nums odd:bg-background/15">
                    <span className="font-display text-[16px] text-foreground">{row.values[0] || "–"}</span>
                    <span className="text-[9px] font-semibold uppercase leading-tight text-muted-foreground">{row.label}</span>
                    <span className="font-display text-[16px] text-foreground">{row.values[1] || "–"}</span>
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
