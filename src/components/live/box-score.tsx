import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Image } from "lucide-react";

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
export function BoxScore({ sport, gameId, live, game, competition = "" }: { sport: SportKey; gameId: string; live: boolean; game: ShareGame; competition?: string }) {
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
  const activeTeam = teams.includes(selectedTeam) ? selectedTeam : (teams[0] ?? "");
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
      <div className="flex items-center justify-between gap-3 border-y border-border/70 bg-surface-2/40 px-3 py-2">
        <span>
          <span className="block font-display text-[17px] uppercase text-foreground">Box score graphics</span>
          <span className="block text-[9px] font-semibold uppercase text-muted-foreground">Square · ready to share</span>
        </span>
        <Button type="button" size="sm" variant="outline" onClick={() => { setSharePlayerId(null); setShareOpen(true); }} aria-label="Create game box score graphic">
          <Image />Game graphic
        </Button>
      </div>
      {linescore && (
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

      {(tables.length > 0 || teamStats) && (
        <section className="overflow-hidden rounded-md border border-border/70 bg-card shadow-[var(--shadow-card)]">
          {teams.length > 1 && (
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

          <div>
            {activeTables.map((table, idx) => {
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
                <div className="overflow-x-auto">
                  <table className="w-full min-w-max border-collapse tabular-nums">
                    <thead>
                      <tr className="border-b border-border/60 bg-background/20 text-[9px] font-semibold uppercase text-muted-foreground">
                        <th className="sticky left-0 z-20 w-44 min-w-44 bg-card px-3 py-2 text-left">Player</th>
                        {table.columns.map((column, columnIndex) => (
                          <th key={`${column}-${columnIndex}`} className="min-w-14 px-2 py-2 text-center">{column}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/60">
                  {orderedRows.map((row, rowIndex) => {
                    const grade = gradeByAthlete.get(row.athleteId);
                    return (
                    <tr key={`${row.athleteId || row.name}-${rowIndex}`} className={rowIndex === 0 ? "bg-primary/[0.035]" : ""}>
                      <td className={`sticky left-0 z-10 w-44 min-w-44 border-r border-border/50 px-3 py-2 ${rowIndex === 0 ? "bg-surface-2" : "bg-card"}`}>
                        <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2">
                          {row.athleteId ? <Link to="/live/player/$sport/$playerId" params={{ sport, playerId: row.athleteId }} search={{ date: undefined }} className={`flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-full border bg-surface font-display text-[10px] text-muted-foreground ${rowIndex === 0 ? "border-primary/35" : "border-border"}`} aria-label={`Open ${row.name} profile`}>
                            {row.headshot ? <img src={row.headshot} alt="" loading="lazy" className="h-full w-full object-cover object-top" /> : initials(row.name)}
                          </Link> : <span className="flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-full border border-border bg-surface font-display text-[10px] text-muted-foreground">{initials(row.name)}</span>}
                          <span className="min-w-0">
                            {row.athleteId ? <Link to="/live/player/$sport/$playerId" params={{ sport, playerId: row.athleteId }} search={{ date: undefined }} className="line-clamp-2 break-words text-[12px] font-semibold leading-tight text-foreground active:text-primary">{row.name}</Link> : <span className="line-clamp-2 break-words text-[12px] font-semibold leading-tight text-foreground">{row.name}</span>}
                            {(row.detail || row.starter) ? <span className="mt-0.5 flex items-center gap-1 text-[8px] font-semibold uppercase text-muted-foreground">{row.detail}{row.starter ? <StarterMark sport={sport} /> : null}</span> : null}
                          </span>
                           <span className="flex shrink-0 items-center gap-1">
                             {grade ? <span className={`rounded border px-1 py-0.5 text-[10px] font-bold leading-none ${bbTone(grade.score)}`} aria-label={`BB Score ${grade.score}`}>{grade.score}</span> : null}
                             {row.athleteId ? <Button type="button" size="icon" variant="ghost" className="h-7 w-7" aria-label={`Create ${row.name} box score graphic`} onClick={() => { setSharePlayerId(row.athleteId); setShareOpen(true); }}><Image /></Button> : null}
                           </span>
                        </div>
                      </td>
                      {table.columns.map((column, columnIndex) => (
                        <td key={`${column}-${columnIndex}`} className={`min-w-14 px-2 py-3 text-center font-semibold text-foreground ${columnIndex < 2 ? "text-[13px]" : "text-[12px]"}`}>{row.values[columnIndex] || "–"}</td>
                      ))}
                    </tr>
                    );
                  })}
                  {table.totals.length > 0 ? (
                    <tr className="border-t border-primary/25 bg-primary/[0.045]">
                      <td className="sticky left-0 z-10 border-r border-primary/20 bg-surface-2 px-3 py-2 font-display text-[12px] uppercase text-primary">Team total</td>
                      {table.columns.map((column, columnIndex) => <td key={`${column}-${columnIndex}`} className="px-2 py-2 text-center text-[12px] font-bold text-foreground">{table.totals[columnIndex] || "–"}</td>)}
                    </tr>
                  ) : null}
                    </tbody>
                  </table>
                </div>
              </section>
            );})}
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
      <BoxScoreShare sport={sport} game={game} linescore={linescore} tables={tables} playerId={sharePlayerId} open={shareOpen} onOpenChange={setShareOpen} />
    </div>
  );
}
