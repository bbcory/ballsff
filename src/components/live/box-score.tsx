import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Image, Share2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { bbTone, hasBBScore } from "@/lib/bb-score";
import { gameGradesQuery } from "@/lib/bb-score-queries";
import { orderBoxScoreRows } from "@/lib/box-score-order";
import { boxScoreQuery } from "@/lib/sports-scores-queries";
import type { SportKey } from "@/lib/sports-config";
import { StarterMark } from "@/components/live/player-honor-marks";
import { BoxScoreShare, type ShareGame } from "@/components/live/box-score-share";

function initials(name: string) {
  return name
    .split(/\s+/)
    .map((part) => part.replace(/[^A-Za-z]/g, "").slice(0, 1))
    .filter(Boolean)
    .slice(-2)
    .join("");
}

/** The full statistical view of a game, refreshed while it is being played. */
export function BoxScore({ sport, gameId, live, game, competition = "", view = "game" }: { sport: SportKey; gameId: string; live: boolean; game: ShareGame; competition?: string; view?: "game" | "away" | "home" }) {
  const { data, isPending } = useQuery(boxScoreQuery(sport, gameId, live, competition));
  const grades = useQuery({ ...gameGradesQuery(sport, gameId, live), enabled: hasBBScore(sport) });
  const [selectedTeam, setSelectedTeam] = useState("");
  const [shareOpen, setShareOpen] = useState(false);
  const [sharePlayerId, setSharePlayerId] = useState<string | null>(null);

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
  const sideCode = view === "home" ? game.home.code : view === "away" ? game.away.code : "";
  const sideTeam = view === "game" ? "" : teams.find((t) => t.toUpperCase() === sideCode.toUpperCase())
    ?? teams.find((t) => sideCode.toUpperCase().startsWith(t.toUpperCase()) || t.toUpperCase().startsWith(sideCode.toUpperCase()))
    ?? teams[view === "home" ? 1 : 0] ?? "";
  const activeTeam = sideTeam || (teams.includes(selectedTeam) ? selectedTeam : (teams[0] ?? ""));
  const activeTables = activeTeam ? tables.filter((table) => table.team === activeTeam) : tables;
  const gradeRows = grades.data?.grades ?? [];
  const gradeByAthlete = useMemo(
    () => new Map(gradeRows.map((grade) => [grade.athleteId, grade])),
    [gradeRows],
  );

  if (!linescore && !teamStats && tables.length === 0) {
    if (sport === "ufc") return (
      <div className="space-y-3" data-no-game-swipe data-no-swipe-back>
        <section className="border-y border-border/70 bg-surface-2/45 px-3 py-3">
          <div className="flex items-center justify-between gap-3">
            <span><span className="block font-display text-[17px] uppercase text-foreground">Fight graphics</span><span className="block text-[9px] font-semibold uppercase text-muted-foreground">Square · ready to share</span></span>
            <Button type="button" size="sm" variant="outline" onClick={() => { setSharePlayerId(null); setShareOpen(true); }}><Image />Fight graphic</Button>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2">
            {[{ id: "ufc-away", side: game.away }, { id: "ufc-home", side: game.home }].map(({ id, side }) => <Button key={id} type="button" variant="secondary" className="min-w-0 justify-start" onClick={() => { setSharePlayerId(id); setShareOpen(true); }}><Image /><span className="truncate">{side.name || side.code}</span></Button>)}
          </div>
        </section>
        <p className="px-3 text-sm text-muted-foreground">Detailed public round stats are not reliably published yet.</p>
        <BoxScoreShare sport={sport} game={game} linescore={null} tables={[]} playerId={sharePlayerId} open={shareOpen} onOpenChange={setShareOpen} />
      </div>
    );
    return (
      <p className="rounded-xl border border-border bg-surface-2 p-4 text-sm text-muted-foreground">
        No box score yet for this game.
      </p>
    );
  }

  return (
    <div className="space-y-4" data-no-game-swipe data-no-swipe-back>
      {view === "game" ? (
        <div className="flex justify-end px-1">
          <Button type="button" size="sm" variant="ghost" className="h-7 px-2 text-[11px]" onClick={() => { setSharePlayerId(null); setShareOpen(true); }}>
            <Share2 />Share game
          </Button>
        </div>
      ) : null}
      {view === "game" && linescore && (
        <section className="overflow-hidden rounded-md border border-border/70 bg-card shadow-[var(--shadow-card)]">
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-b border-border/60 px-3 py-2.5">
            <span className="font-display text-[15px] uppercase text-foreground">Game summary</span>
            <span className="shrink-0 text-[9px] font-semibold uppercase text-muted-foreground">Scoring by period</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-max border-collapse text-[12px] tabular-nums">
              <thead>
                <tr className="bg-surface/55 text-[9px] uppercase text-muted-foreground">
                  <th className="sticky left-0 z-10 min-w-24 bg-surface px-3 py-2 text-left font-semibold">Team</th>
                  {linescore.periods.map((p) => (
                    <th key={p} className="w-8 px-1.5 py-2 text-center font-semibold">
                      {p}
                    </th>
                  ))}
                  <th className="border-l border-border/60 bg-primary/10 px-3 py-2 text-center font-semibold text-primary">T</th>
                </tr>
              </thead>
              <tbody>
                {linescore.rows.map((row) => (
                  <tr key={row.team} className="border-t border-border/60">
                    <td className="sticky left-0 z-10 bg-card px-3 py-3">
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
                    <td className="border-l border-border/60 bg-primary/10 px-3 py-3 text-center font-display text-[18px] text-foreground">{row.total}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {view !== "game" && activeTables.length === 0 ? (
        <p className="rounded-xl border border-border bg-surface-2 p-4 text-sm text-muted-foreground">No player stats yet for this team.</p>
      ) : null}
      {view !== "game" && activeTables.length > 0 && (
        <section data-team-view>
          {activeTables.map((table, idx) => {
            const orderedRows = orderBoxScoreRows(table.rows, table.columns, table.title, sport, gradeRows);
            const hasStarters = orderedRows.some((r) => r.starter) && orderedRows.some((r) => !r.starter);
            const groups = hasStarters
              ? [{ label: sport === "nhl" || sport === "mlb" ? "Starters" : sport === "nba" || sport === "ncaam" || sport === "ncaaw" ? "Starters" : "Starters", rows: orderedRows.filter((r) => r.starter) }, { label: "Bench", rows: orderedRows.filter((r) => !r.starter) }]
              : [{ label: "", rows: orderedRows }];
            const logo = linescore?.rows.find((r) => r.team === table.team)?.logo || (view === "home" ? game.home.logo : game.away.logo);
            return (
              <section key={`${table.team}-${table.title}-${idx}`} className="mb-4 last:mb-0">
                {table.totals.length > 0 ? (
                  <div className="flex items-start gap-3 border-b border-border/60 pb-3">
                    {logo ? <img src={logo} alt="" className="mt-1 h-11 w-11 shrink-0 object-contain" /> : null}
                    <div className="min-w-0 flex-1 overflow-x-auto overscroll-x-contain">
                      <p className="text-[12px] font-semibold text-muted-foreground">{activeTables.length > 1 ? table.title : (view === "home" ? game.home.name : game.away.name) || table.team}</p>
                      <StatLine columns={table.columns} values={table.totals} big />
                    </div>
                  </div>
                ) : activeTables.length > 1 ? (
                  <h3 className="border-b border-border/60 pb-2 font-display text-[16px] uppercase text-foreground">{table.title}</h3>
                ) : null}
                {groups.map((group) => group.rows.length === 0 ? null : (
                  <div key={group.label || "all"}>
                    {group.label ? <h4 className="pb-1 pt-3 text-[15px] font-semibold text-muted-foreground">{group.label}</h4> : <div className="h-2" />}
                    <ul>
                      {group.rows.map((row, rowIndex) => {
                        const grade = gradeByAthlete.get(row.athleteId);
                        const openShare = () => { if (!row.athleteId) return; setSharePlayerId(row.athleteId); setShareOpen(true); };
                        return (
                          <li key={`${row.athleteId || row.name}-${rowIndex}`} role={row.athleteId ? "button" : undefined} tabIndex={row.athleteId ? 0 : undefined} onClick={openShare} onKeyDown={(e) => { if (e.key === "Enter") openShare(); }} className="flex cursor-pointer items-start gap-3 py-2 active:bg-primary/5">
                            {row.athleteId ? (
                              <Link onClick={(e) => e.stopPropagation()} to="/live/player/$sport/$playerId" params={{ sport, playerId: row.athleteId }} search={{ date: undefined }} className="mt-0.5 flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-full bg-surface-2 font-display text-[12px] text-muted-foreground" aria-label={`Open ${row.name} profile`}>
                                {row.headshot ? <img src={row.headshot} alt="" loading="lazy" className="h-full w-full object-cover object-top" /> : initials(row.name)}
                              </Link>
                            ) : <span className="mt-0.5 flex size-12 shrink-0 items-center justify-center rounded-full bg-surface-2 font-display text-[12px] text-muted-foreground">{initials(row.name)}</span>}
                            <div className="min-w-0 flex-1">
                              <span className="flex min-w-0 items-center gap-1.5 text-[14px] leading-tight">
                                <span className="truncate font-medium text-foreground">{row.name}</span>
                                {row.detail ? <span className="shrink-0 text-[12px] text-muted-foreground">· {row.detail}</span> : null}
                                {grade ? <span className={`shrink-0 rounded border px-1 py-0.5 text-[10px] font-bold leading-none ${bbTone(grade.score)}`} aria-label={`BB Score ${grade.score}`}>{grade.score}</span> : null}
                              </span>
                              <div className="overflow-x-auto overscroll-x-contain">
                                <StatLine columns={table.columns} values={row.values} />
                              </div>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                ))}
              </section>
            );
          })}
        </section>
      )}

      {view === "game" && teamStats && (
        <section className="overflow-hidden rounded-md border border-border/70 bg-card shadow-[var(--shadow-card)]">
          {false && (
              <Tabs value={activeTeam} onValueChange={setSelectedTeam} className="border-b border-border/70">
              <TabsList className="grid h-11 w-full grid-cols-2 rounded-none bg-surface/65 p-0">
                {teams.slice(0, 2).map((team) => {
                  const logo = linescore?.rows.find((row) => row.team === team)?.logo;
                  return (
                    <TabsTrigger
                      key={team}
                      value={team}
                      className="relative h-11 gap-2 rounded-none border-b-2 border-transparent px-3 font-display text-[16px] uppercase shadow-none data-[state=active]:border-primary data-[state=active]:bg-primary/10 data-[state=active]:text-primary data-[state=active]:shadow-none"
                    >
                      {logo ? <img src={logo} alt="" className="h-6 w-6 object-contain" /> : null}
                      {team}
                    </TabsTrigger>
                  );
                })}
              </TabsList>
            </Tabs>
          )}

          <div hidden>
            {[].map((table: (typeof tables)[number], idx: number) => {
              const orderedRows = orderBoxScoreRows(table.rows, table.columns, table.title, sport, gradeRows);
              return (
              <section key={`${table.team}-${table.title}-${idx}`} className="border-b border-border/70 last:border-b-0">
                <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-b border-border/70 bg-surface-2/45 px-3 py-2.5">
                  <span className="flex items-center gap-2">
                    <span aria-hidden className="h-4 w-0.5 rounded-full bg-primary" />
                    <h3 className="font-display text-[15px] uppercase text-foreground">{table.title}</h3>
                  </span>
                  <span className="shrink-0 text-[8px] font-semibold uppercase text-muted-foreground">
                    {hasBBScore(sport) ? "BB ranked" : "Player stats"}
                  </span>
                </div>
                <div className="overflow-x-auto overscroll-x-contain">
                  <div className="min-w-max divide-y divide-border/50">
                    {table.totals.length > 0 ? (
                      <div className="flex items-stretch bg-primary/[0.05]">
                        <div className="sticky left-0 z-10 flex w-16 shrink-0 items-center justify-center bg-surface-2">
                          {linescore?.rows.find((r) => r.team === table.team)?.logo ? <img src={linescore?.rows.find((r) => r.team === table.team)?.logo} alt="" className="h-9 w-9 object-contain" /> : <span className="font-display text-[14px] text-primary">{table.team}</span>}
                        </div>
                        <div className="py-2 pr-3">
                          <span className="sticky left-16 block text-[11px] font-semibold uppercase text-primary">{table.team} · Team</span>
                          <StatLine columns={table.columns} values={table.totals} />
                        </div>
                      </div>
                    ) : null}
                    {orderedRows.map((row, rowIndex) => {
                      const grade = gradeByAthlete.get(row.athleteId);
                      const openShare = () => { if (!row.athleteId) return; setSharePlayerId(row.athleteId); setShareOpen(true); };
                      return (
                        <div key={`${row.athleteId || row.name}-${rowIndex}`} role={row.athleteId ? "button" : undefined} tabIndex={row.athleteId ? 0 : undefined} onClick={openShare} onKeyDown={(e) => { if (e.key === "Enter") openShare(); }} aria-label={row.athleteId ? `Open ${row.name} box score card` : undefined} className={`flex cursor-pointer items-stretch transition-colors active:bg-primary/10 ${rowIndex === 0 ? "bg-primary/[0.03]" : ""}`}>
                          <div className={`sticky left-0 z-10 flex w-16 shrink-0 items-center justify-center ${rowIndex === 0 ? "bg-surface-2" : "bg-card"}`}>
                            {row.athleteId ? <Link onClick={(e) => e.stopPropagation()} to="/live/player/$sport/$playerId" params={{ sport, playerId: row.athleteId }} search={{ date: undefined }} className={`flex size-11 items-center justify-center overflow-hidden rounded-full border bg-surface font-display text-[12px] text-muted-foreground ${rowIndex === 0 ? "border-primary/40" : "border-border"}`} aria-label={`Open ${row.name} profile`}>
                              {row.headshot ? <img src={row.headshot} alt="" loading="lazy" className="h-full w-full object-cover object-top" /> : initials(row.name)}
                            </Link> : <span className="flex size-11 items-center justify-center rounded-full border border-border bg-surface font-display text-[12px] text-muted-foreground">{initials(row.name)}</span>}
                          </div>
                          <div className="py-2 pr-3">
                            <span className="sticky left-16 flex max-w-[calc(100vw-5rem)] items-center gap-1.5 text-[12px] leading-tight">
                              {row.athleteId ? <Link onClick={(e) => e.stopPropagation()} to="/live/player/$sport/$playerId" params={{ sport, playerId: row.athleteId }} search={{ date: undefined }} className="truncate font-semibold text-foreground active:text-primary">{row.name}</Link> : <span className="truncate font-semibold text-foreground">{row.name}</span>}
                              {row.detail ? <span className="shrink-0 text-[10px] font-semibold uppercase text-muted-foreground">· {row.detail}</span> : null}
                              {row.starter ? <span className="shrink-0"><StarterMark sport={sport} /></span> : null}
                              {grade ? <span className={`shrink-0 rounded border px-1 py-0.5 text-[10px] font-bold leading-none ${bbTone(grade.score)}`} aria-label={`BB Score ${grade.score}`}>{grade.score}</span> : null}
                            </span>
                            <StatLine columns={table.columns} values={row.values} />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </section>
            );})}
          </div>

          {teamStats ? (
            <section className="border-t border-border/70">
              <div className="flex items-center gap-2 bg-surface-2/60 px-3 py-2">
                <span aria-hidden className="h-4 w-0.5 rounded-full bg-primary" />
                <h3 className="flex-1 font-display text-[15px] uppercase text-foreground">Team stats</h3>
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
      <BoxScoreShare sport={sport} game={game} linescore={linescore} tables={tables} playerId={sharePlayerId} open={shareOpen} onOpenChange={setShareOpen} />
    </div>
  );
}


function StatLine({ columns, values, big = false }: { columns: string[]; values: string[]; big?: boolean }) {
  return (
    <div className={`mt-1 flex tabular-nums ${big ? "gap-4" : "gap-3"}`}>
      {columns.map((column, i) => {
        const v = values[i] || "–";
        const tone = column === "+/-" && /^\+?[1-9]/.test(v) ? "text-success" : column === "+/-" && v.startsWith("-") && v !== "-" ? "text-destructive" : "text-foreground";
        return (
          <span key={`${column}-${i}`} className="flex min-w-[2.4rem] flex-col">
            <span className={`font-display leading-none ${big ? "text-[24px]" : "text-[21px]"} ${tone}`}>{v}</span>
            <span className="mt-0.5 text-[9px] font-semibold uppercase text-muted-foreground">{column}</span>
          </span>
        );
      })}
    </div>
  );
}
