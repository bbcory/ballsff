import { isHoops } from "@/lib/sports-config";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Image, Share2, Trophy } from "lucide-react";

import { Button } from "@/components/ui/button";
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
/** "31-70" / "44.3" style values -> the leading number, main text and a percentage when present. */
function splitStat(value: string) {
  const v = value.trim();
  const made = v.match(/^(\d+)\s*[-/]\s*(\d+)$/);
  if (made) {
    const m = Number(made[1]), a = Number(made[2]);
    return { main: `${m}/${a}`, pct: a > 0 ? `${((m / a) * 100).toFixed(1).replace(/\.0$/, "")}%` : "", n: a > 0 ? m / a : 0 };
  }
  const n = Number.parseFloat(v.replace(/[^0-9.\-]/g, ""));
  return { main: v, pct: "", n: Number.isFinite(n) ? Math.max(0, n) : 0 };
}

export function BoxScore({ sport, gameId, live, game, competition = "", view = "game", part }: { sport: SportKey; gameId: string; live: boolean; game: ShareGame; competition?: string; view?: "game" | "away" | "home"; part?: "linescore" | "stats" }) {
  const { data, isPending } = useQuery(boxScoreQuery(sport, gameId, live, competition));
  const grades = useQuery({ ...gameGradesQuery(sport, gameId, live), enabled: hasBBScore(sport) });
  const [selectedTeam] = useState("");
  const [shareOpen, setShareOpen] = useState(false);
  const [sharePlayerId, setSharePlayerId] = useState<string | null>(null);
  const [shareTop, setShareTop] = useState(false);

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
    if (part === "stats") return null;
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
        <BoxScoreShare sport={sport} competition={competition} game={game} linescore={null} tables={[]} playerId={sharePlayerId} open={shareOpen} onOpenChange={setShareOpen} />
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
      {view === "game" && part !== "stats" ? (
        <div className="flex justify-end px-1">
          <Button type="button" size="sm" variant="ghost" className="h-7 px-2 text-[11px]" onClick={() => { setSharePlayerId(null); setShareTop(false); setShareOpen(true); }}>
            <Share2 />Share game
          </Button>
          {tables.length > 0 ? <Button type="button" size="sm" variant="ghost" className="h-7 px-2 text-[11px]" onClick={() => { setSharePlayerId(null); setShareTop(true); setShareOpen(true); }}>
            <Trophy />Top performers
          </Button> : null}
        </div>
      ) : null}
      {view === "game" && part !== "stats" && linescore && (
        <section className="overflow-x-auto">
          <table className="w-full border-collapse tabular-nums">
            <thead>
              <tr className="text-[14px] text-muted-foreground">
                <th className="w-12 border-r border-border/60 px-1 pb-1.5 text-left font-semibold">Box</th>
                {linescore.periods.map((p) => (
                  <th key={p} className="border-r border-border/60 px-1 pb-1.5 text-center font-semibold last:border-r-0">{p}</th>
                ))}
                <th className="px-2 pb-1.5 text-center font-semibold text-foreground">T</th>
              </tr>
            </thead>
            <tbody>
              {linescore.rows.map((row, ri) => {
                const other = linescore.rows[1 - ri];
                return (
                  <tr key={row.team}>
                    <td className="border-r border-border/60 px-1 py-1.5">
                      {row.logo ? <img src={row.logo} alt={row.team} className="size-7 object-contain" /> : <span className="font-display text-[13px] uppercase">{row.team}</span>}
                    </td>
                    {row.values.map((v, i) => {
                      const won = other ? Number(v) > Number(other.values[i]) : false;
                      return (
                        <td key={i} className={`border-r border-border/60 px-1 py-1.5 text-center text-[16px] last:border-r-0 ${won ? "font-bold text-foreground" : "text-muted-foreground"}`}>
                          {v || "–"}
                        </td>
                      );
                    })}
                    <td className={`px-2 py-1.5 text-center font-display text-[18px] ${other && Number(row.total) > Number(other.total) ? "text-foreground" : "text-muted-foreground"}`}>{row.total}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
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
              ? [{ label: isHoops(sport) ? "Starters" : "Starters", rows: orderedRows.filter((r) => r.starter) }, { label: "Bench", rows: orderedRows.filter((r) => !r.starter) }]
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
                        const openShare = () => { if (!row.athleteId) return; setShareTop(false); setSharePlayerId(row.athleteId); setShareOpen(true); };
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

      {view === "game" && part !== "linescore" && teamStats && (
        <section className="border-t border-border/60 pt-3">
          <h3 className="px-1 text-[15px] font-semibold text-muted-foreground">Head-to-head</h3>
          <div className="mt-2 flex items-center justify-between px-1">
            {game.away.logo ? <img src={game.away.logo} alt={game.away.code} className="size-9 object-contain" /> : <span className="font-display text-sm">{game.away.code}</span>}
            {game.home.logo ? <img src={game.home.logo} alt={game.home.code} className="size-9 object-contain" /> : <span className="font-display text-sm">{game.home.code}</span>}
          </div>
          <div className="mt-1">
            {h2hRows(teamStats.rows).map((row) => {
              const a = splitStat(row.values[0] ?? "");
              const b = splitStat(row.values[1] ?? "");
              const share = a.n + b.n > 0 ? (a.n / (a.n + b.n)) * 100 : 50;
              return (
                <div key={row.label} className="px-1 py-2">
                  <div className="grid grid-cols-[1fr_auto_1fr] items-baseline gap-2 tabular-nums">
                    <span className="truncate text-left"><span className="text-[16px] font-bold text-foreground">{a.main || "–"}</span>{a.pct ? <span className="ml-1.5 text-[13px] text-muted-foreground">{a.pct}</span> : null}</span>
                    <span className="text-center text-[12px] text-muted-foreground">{row.label}</span>
                    <span className="truncate text-right">{b.pct ? <span className="mr-1.5 text-[13px] text-muted-foreground">{b.pct}</span> : null}<span className="text-[16px] font-bold text-foreground">{b.main || "–"}</span></span>
                  </div>
                  <div className="relative mt-1.5 h-1.5 overflow-hidden rounded-full bg-surface-2">
                    <span className="absolute inset-y-0 left-0 bg-primary/70" style={{ width: `${share}%` }} />
                    <span className="absolute inset-y-0 right-0 bg-chart-5/70" style={{ width: `${100 - share}%` }} />
                    <span className="absolute inset-y-0 w-0.5 bg-background" style={{ left: `calc(${share}% - 1px)` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}
      {part !== "stats" ? <BoxScoreShare sport={sport} competition={competition} game={game} linescore={linescore} tables={tables} playerId={sharePlayerId} open={shareOpen} onOpenChange={setShareOpen} grades={gradeRows} initialTop={shareTop && !sharePlayerId} /> : null}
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

/** Head-to-head rows without repeats: percentage rows when a made/att row covers them, and empty bookkeeping rows. */
function h2hRows<T extends { label: string; values: string[] }>(rows: T[]): T[] {
  const hasMadeAtt = rows.some((r) => /^\d+\s*[-/]\s*\d+$/.test((r.values[0] ?? "").trim()));
  return rows.filter((r) => {
    if (hasMadeAtt && /%|percent(?!.*led)/i.test(r.label)) return false;
    const zero = r.values.every((v) => !v || v.trim() === "0");
    if (zero && /technical|flagrant|team turnover/i.test(r.label)) return false;
    if (/^total technical/i.test(r.label)) return false;
    return true;
  });
}
