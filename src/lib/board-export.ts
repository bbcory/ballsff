/**
 * Draft board export (pure): turns the league's draft board — the same order
 * live picks, autopick and mocks use (draft-ranking.server.ts) — into a CSV
 * file and a plain-text list people can paste anywhere.
 */

export interface ExportBoardRow {
  rank: number;
  name: string;
  position: string;
  nflTeam: string;
  age: number | null;
  bye: number | null;
  tierLabel: string;
  /** Dynasty boards only: the blended dynasty value the order comes from. */
  dynastyValue: number | null;
  /** Projected points per game under the league's scoring. */
  proj: number;
  injury: string;
  /** Team that drafted the player in this league's current draft, if any. */
  draftedBy: string | null;
}

export interface ExportBoardMeta {
  leagueName: string;
  /** e.g. "Dynasty board · superflex values" */
  boardLabel: string;
  /** ISO date the export was made. */
  exportedAt: string;
}

/** Choices offered for how many players to export. */
export const EXPORT_SIZES = [100, 200, 300, 400] as const;

/**
 * Default export size: enough to cover every pick in the draft with a little
 * room to spare, rounded up to the next offered size.
 */
export function defaultExportSize(teams: number, rounds: number): number {
  const picks = Math.max(0, teams) * Math.max(0, rounds);
  const want = Math.ceil(picks * 1.05);
  return EXPORT_SIZES.find((s) => s >= want) ?? EXPORT_SIZES[EXPORT_SIZES.length - 1]!;
}

/** Position ranks (QB1, RB12…) in board order. */
export function positionRanks(rows: Pick<ExportBoardRow, "position">[]): string[] {
  const seen = new Map<string, number>();
  return rows.map((r) => {
    const pos = r.position || "?";
    const n = (seen.get(pos) ?? 0) + 1;
    seen.set(pos, n);
    return `${pos}${n}`;
  });
}

function csvCell(v: string | number | null | undefined): string {
  if (v === null || v === undefined) return "";
  const s = String(v);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

const CSV_HEADER = ["Rank", "Player", "Pos", "Pos Rank", "NFL Team", "Age", "Bye", "Tier", "Dynasty Value", "Proj Pts/Game", "Injury", "Drafted By"];

export function boardToCsv(rows: ExportBoardRow[]): string {
  const pr = positionRanks(rows);
  const lines = [CSV_HEADER.join(",")];
  rows.forEach((r, i) => {
    lines.push([
      r.rank, r.name, r.position, pr[i], r.nflTeam, r.age, r.bye, r.tierLabel,
      r.dynastyValue === null ? null : Math.round(r.dynastyValue),
      r.proj, r.injury, r.draftedBy,
    ].map(csvCell).join(","));
  });
  return lines.join("\n") + "\n";
}

/** Short readable list, one player per line, for pasting into a chat. */
export function boardToText(rows: ExportBoardRow[], meta: ExportBoardMeta): string {
  const pr = positionRanks(rows);
  const head = [`${meta.leagueName} — ${meta.boardLabel}`, `Exported ${meta.exportedAt.slice(0, 10)} · ${rows.length} players`, ""];
  const body = rows.map((r, i) => {
    const bits = [pr[i], r.nflTeam || "FA"];
    if (r.age !== null) bits.push(`age ${r.age}`);
    if (r.dynastyValue !== null) bits.push(`value ${Math.round(r.dynastyValue)}`);
    if (r.injury) bits.push(r.injury);
    if (r.draftedBy) bits.push(`drafted by ${r.draftedBy}`);
    return `${r.rank}. ${r.name} — ${bits.join(", ")}`;
  });
  return [...head, ...body].join("\n") + "\n";
}

/** File name like "my-league-draft-board-2026-11-14.csv". */
export function exportFileName(leagueName: string, isoDate: string): string {
  const slug = leagueName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40) || "league";
  return `${slug}-draft-board-${isoDate.slice(0, 10)}.csv`;
}
