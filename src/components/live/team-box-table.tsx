import { FantasyMark, useMyLiveFantasy } from "@/components/live/fantasy-mark";
import { EspnImg } from "@/components/espn-img";
import { Link } from "@tanstack/react-router";
import { ImageDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { StarterMark } from "./player-honor-marks";
import { bbTone } from "@/lib/bb-score";
import type { SportKey } from "@/lib/sports-config";
import type { BoxScoreTable } from "@/lib/sports-scores.server";
import { OwnedCardMark, useOwnedCards } from "@/components/cards/owned-mark";

type Row = BoxScoreTable["rows"][number];

/** Columns where the team high is worth lighting up (counting stats, not rates or minutes). */
const LEADER_COLUMNS = /^(PTS|REB|AST|STL|BLK|OREB|DREB|3PM|YDS|TD|REC|TGTS|CAR|SACKS|TOT|SOLO|INT|PD|TFL|QB HTS|H|R|RBI|HR|BB|K|SO|G|A|SOG|HITS|BS|SV)$/i;

/** The first number in a cell ("17-26" → 17, "45" → 45). */
function num(v: string): number | null {
  const m = String(v ?? "").match(/-?\d+(\.\d+)?/);
  return m ? Number(m[0]) : null;
}

/**
 * One team's player table: a pinned identity column (headshot ringed in the
 * team color, position, starter mark, BB Score) and one scroll surface for the
 * stats. The team's best number in each counting column is lit in gold, +/- is
 * green or red, and team totals sit in the footer.
 */
export function TeamBoxTable({ sport, table, groups, grades, onShare, title = "", teamColor = "var(--border)" }: {
  /** The category name shown as the table's gold heading ("Passing"). */
  title?: string;
  sport: SportKey;
  table: BoxScoreTable;
  groups: Array<{ label: string; rows: Row[] }>;
  grades: Map<string, { score: number }>;
  onShare: (id: string) => void;
  /** Ring color for headshots. */
  teamColor?: string;
}) {
  const owned = useOwnedCards(sport);
  const fantasy = useMyLiveFantasy(sport);
  const pin = "bg-surface-2";
  const allRows = groups.flatMap((g) => g.rows);
  const best = table.columns.map((column, ci) => {
    if (!LEADER_COLUMNS.test(column.trim())) return null;
    let top: number | null = null;
    let count = 0;
    for (const r of allRows) {
      const n = num(r.values[ci] ?? "");
      if (n == null) continue;
      if (top == null || n > top) { top = n; count = 1; } else if (n === top) count += 1;
    }
    // Light it only when someone actually leads (not a column of zeros or a tie across the board).
    return top != null && top > 0 && count < allRows.length ? top : null;
  });
  const isPlusMinus = (c: string) => c.trim() === "+/-";
  return (
    <div className="overflow-hidden rounded-[18px] border border-border bg-surface-2 shadow-[inset_0_1px_0_rgb(255_255_255/0.04)]">
      <div className="max-w-full overflow-x-auto overscroll-x-contain" data-team-stat-scroll tabIndex={0} role="region" aria-label={`${table.team} ${table.title} player statistics`}>
        <table className="w-full min-w-max border-collapse text-[13px] tabular-nums">
          <thead>
            <tr className="text-[10px] text-muted-foreground">
              <th className={`sticky left-0 z-10 w-40 min-w-40 max-w-40 ${pin} py-2.5 pl-3.5 text-left font-semibold`}>
                {title ? <span className="text-[11px] font-bold uppercase tracking-[0.18em] text-primary">{title}</span> : "Player"}
              </th>
              {table.columns.map((column, i) => <th key={`${column}-${i}`} className="min-w-12 px-2 py-2.5 text-right font-bold uppercase tracking-wide last:pr-3.5">{column}</th>)}
            </tr>
          </thead>
          {groups.filter((group) => group.rows.length).map((group) => (
            <tbody key={group.label || "all"}>
              {group.label ? (
                <tr className="border-t border-border/70 bg-background/40">
                  <th className={`sticky left-0 z-10 bg-surface-1 py-1.5 pl-3.5 text-left text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground`}>{group.label}</th>
                  <td colSpan={table.columns.length} className="bg-surface-1" />
                </tr>
              ) : null}
              {group.rows.map((row, i) => {
                const grade = grades.get(row.athleteId);
                const initials = row.name.split(/\s+/).map((n) => n[0]).slice(0, 2).join("");
                return (
                  <tr key={`${row.athleteId || row.name}-${i}`} className="border-t border-border/60">
                    <td className={`sticky left-0 z-10 w-40 min-w-40 max-w-40 ${pin} py-2 pl-3.5 pr-2`}>
                      <div className="flex items-center gap-2">
                        <span data-headshot className="flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-surface-1 text-[10px] font-bold text-muted-foreground" style={{ boxShadow: `0 0 0 2px ${teamColor}` }}>
                          {row.headshot ? <EspnImg src={row.headshot} px={36} alt="" className="size-full object-cover object-top" /> : initials}
                        </span>
                        <div className="min-w-0 flex-1">
                          <span className="flex min-w-0 items-center gap-1">
                            {row.athleteId
                              ? <Link to="/live/player/$sport/$playerId" params={{ sport, playerId: row.athleteId }} search={{ date: undefined }} className="block truncate text-[12.5px] font-bold" aria-label={`Open ${row.name} profile`}>{row.name}</Link>
                              : <span className="block truncate text-[12.5px] font-bold">{row.name}</span>}
                            <OwnedCardMark tier={owned.get(row.athleteId)} />
                            <FantasyMark athlete={row.athleteId ? fantasy.get(row.athleteId) : undefined} />
                            {row.athleteId ? (
                              <button type="button" onClick={() => onShare(row.athleteId)} aria-label={`Save ${row.name}'s stat line image`} title="Save stat line image" className="-my-1 ml-auto flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-muted-foreground active:bg-surface-1">
                                <ImageDown className="h-3.5 w-3.5" />
                              </button>
                            ) : null}
                          </span>
                          <div className="mt-0.5 flex items-center gap-1 text-[10px] font-semibold text-muted-foreground">
                            {row.detail}{row.starter ? <StarterMark sport={sport} /> : null}
                            {grade ? <span className={`rounded border px-1 text-[10px] font-bold ${bbTone(grade.score)}`} aria-label={`BB Score ${grade.score}`}>{grade.score}</span> : null}
                          </div>
                        </div>
                      </div>
                    </td>
                    {table.columns.map((column, ci) => {
                      const v = row.values[ci] || "–";
                      const lead = best[ci] != null && num(v) === best[ci];
                      const pm = isPlusMinus(column) ? (/^\+?[1-9]/.test(v) ? "text-success" : v.startsWith("-") && v !== "-" ? "text-destructive" : "") : "";
                      const strong = column === "PTS" || column.toUpperCase() === "YDS";
                      return (
                        <td key={`${column}-${ci}`} className={`min-w-12 px-2 py-2.5 text-right last:pr-3.5 ${lead ? "font-bold text-primary" : pm || (strong ? "font-bold text-foreground" : "text-foreground/80")}`}>
                          {row.athleteId
                            ? <Button variant="ghost" className="h-auto min-w-0 rounded-none p-0 text-[13px] font-inherit tabular-nums hover:bg-transparent" aria-label={`Share ${row.name} graphic`} onClick={() => onShare(row.athleteId)}>{v}</Button>
                            : v}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          ))}
          {table.totals.some(Boolean) ? (
            <tfoot>
              <tr className="border-t border-border bg-surface-1">
                <th className="sticky left-0 z-10 bg-surface-1 py-3 pl-3.5 text-left text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground">Team</th>
                {table.columns.map((c, i) => <td key={`${c}-${i}`} className="px-2 py-3 text-right font-display text-[17px] text-foreground last:pr-3.5">{table.totals[i] || "–"}</td>)}
              </tr>
            </tfoot>
          ) : null}
        </table>
      </div>
    </div>
  );
}
