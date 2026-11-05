import { EspnImg } from "@/components/espn-img";
import { Link } from "@tanstack/react-router";
import { ImageDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { StarterMark } from "./player-honor-marks";
import { bbTone } from "@/lib/bb-score";
import type { SportKey } from "@/lib/sports-config";
import type { BoxScoreTable } from "@/lib/sports-scores.server";
import { OwnedCardMark, useOwnedCards } from "@/components/cards/owned-mark";
import { useDesignMode } from "@/components/design-mode";

type Row = BoxScoreTable["rows"][number];

/** One scroll surface across every row; the athlete identity stays pinned. */
export function TeamBoxTable({ sport, table, groups, grades, onShare, title = "" }: {
  /** Premium: the category name shown as the table's gold heading ("Passing"). */
  title?: string;
  sport: SportKey;
  table: BoxScoreTable;
  groups: Array<{ label: string; rows: Row[] }>;
  grades: Map<string, { score: number }>;
  onShare: (id: string) => void;
}) {
  const owned = useOwnedCards(sport);
  const premium = useDesignMode() === "premium";
  // Sticky cells need a solid fill that matches the surface they sit on.
  const pin = premium ? "bg-surface-2" : "bg-background";
  const body = <div className="max-w-full overflow-x-auto overscroll-x-contain" data-team-stat-scroll tabIndex={0} role="region" aria-label={`${table.team} ${table.title} player statistics`}>
    <table className="w-full min-w-max border-collapse text-[13px] tabular-nums">
      <thead><tr className="border-b border-border/60 text-[10px] text-muted-foreground">
        <th className={`sticky left-0 z-10 w-40 min-w-40 max-w-40 ${pin} py-2 text-left font-semibold ${premium ? "pl-3.5" : ""}`}>{premium && title ? <span className="text-[11px] font-bold uppercase tracking-[0.18em] text-primary">{title}</span> : "Player"}</th>
        {table.columns.map((column, i) => <th key={`${column}-${i}`} className="min-w-14 px-2 py-2 text-right font-semibold">{column}</th>)}
      </tr></thead>
      {groups.filter(group => group.rows.length).map(group => <tbody key={group.label || "all"}>
        {group.label ? <tr className="border-b border-border/40"><th className={`sticky left-0 z-10 ${pin} py-2 text-left text-[11px] font-semibold text-muted-foreground ${premium ? "pl-3.5" : ""}`}>{group.label}</th><td colSpan={table.columns.length} /></tr> : null}
        {group.rows.map((row, i) => {
          const grade = grades.get(row.athleteId);
          const initials = row.name.split(/\s+/).map(n => n[0]).slice(0, 2).join("");
          return <tr key={`${row.athleteId || row.name}-${i}`} className="border-b border-border/40">
            <td className={`sticky left-0 z-10 w-40 min-w-40 max-w-40 ${pin} py-2 pr-2 ${premium ? "pl-3.5" : ""}`}>
              <div className="flex items-center gap-2">
                <span data-headshot className="flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-surface-2 text-[10px] text-muted-foreground">{row.headshot ? <EspnImg src={row.headshot} px={36} alt="" className="size-full object-cover object-top" /> : initials}</span>
                <div className="min-w-0 flex-1">
                  <span className="flex min-w-0 items-center gap-1">{row.athleteId ? <Link to="/live/player/$sport/$playerId" params={{ sport, playerId: row.athleteId }} search={{ date: undefined }} className="block truncate text-[12px] font-semibold" aria-label={`Open ${row.name} profile`}>{row.name}</Link> : <span className="block truncate text-[12px] font-semibold">{row.name}</span>}<OwnedCardMark tier={owned.get(row.athleteId)} />{row.athleteId ? <button type="button" onClick={() => onShare(row.athleteId)} aria-label={`Save ${row.name}'s stat line image`} title="Save stat line image" className="-my-1 ml-auto flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-muted-foreground active:bg-surface-2"><ImageDown className="h-3.5 w-3.5" /></button> : null}</span>
                  <div className="mt-1 flex items-center gap-1 text-[10px] text-muted-foreground">
                    {row.detail}<span>{row.starter ? <StarterMark sport={sport} /> : null}</span>
                    {grade ? <span className={`rounded border px-1 text-[10px] font-bold ${bbTone(grade.score)}`} aria-label={`BB Score ${grade.score}`}>{grade.score}</span> : null}
                  </div>
                </div>
              </div>
            </td>
            {table.columns.map((column, ci) => <td key={`${column}-${ci}`} className={`min-w-14 px-2 py-3 text-right ${column === "PTS" ? "font-bold text-foreground" : "text-foreground/85"}`}>
              {row.athleteId ? <Button variant="ghost" className="h-auto min-w-0 rounded-none p-0 text-[13px] font-inherit tabular-nums" aria-label={`Share ${row.name} graphic`} onClick={() => onShare(row.athleteId)}>{row.values[ci] || "–"}</Button> : row.values[ci] || "–"}
            </td>)}
          </tr>;
        })}
      </tbody>)}
      {table.totals.some(Boolean) ? <tfoot><tr className="border-t border-border bg-surface-2/40 font-bold"><th className={`sticky left-0 z-10 ${pin} py-3 text-left text-[11px] ${premium ? "pl-3.5 uppercase tracking-[0.14em] text-muted-foreground" : ""}`}>{premium ? "Team" : "Totals"}</th>{table.columns.map((c, i) => <td key={`${c}-${i}`} className={`px-2 py-3 text-right ${premium ? "font-display text-[17px] last:pr-3.5" : ""}`}>{table.totals[i] || "–"}</td>)}</tr></tfoot> : null}
    </table>
  </div>;
  return premium ? <div className="overflow-hidden rounded-[18px] border border-border bg-surface-2 shadow-[inset_0_1px_0_rgb(255_255_255/0.04)]">{body}</div> : body;
}