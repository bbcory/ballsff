/** Pure text for the Standings tile (league-pulse.tsx). Tested in tests/league-pulse.test.ts. */
const ord = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? "th" : ["th", "st", "nd", "rd"][n % 10] ?? "th"}`;
const games = (x: number) => `${x % 1 ? x.toFixed(1) : x} game${x === 1 ? "" : "s"}`;

/**
 * "7-6", "5th · in by 1 game" for a team in standings already sorted best first. `field` is the
 * number of playoff teams (0 = no playoff line to measure against). Null before any game is played,
 * for roto leagues, or when the team isn't in the standings.
 */
export function standingLine(rows: { id: string; wins: number; losses: number; ties: number; roto?: unknown }[], teamId: string | null, field: number): { record: string; sub: string; inField: boolean } | null {
  const i = rows.findIndex((r) => r.id === teamId);
  const me = rows[i];
  if (!me || me.roto || rows.every((r) => r.wins + r.losses + r.ties === 0)) return null;
  const pts = (r: { wins: number; ties: number }) => r.wins + r.ties / 2;
  const record = `${me.wins}-${me.losses}${me.ties ? `-${me.ties}` : ""}`;
  const place = ord(i + 1);
  if (!(field > 0) || field >= rows.length) return { record, sub: `${place} of ${rows.length}`, inField: field >= rows.length && field > 0 };
  if (i < field) {
    const lead = pts(me) - pts(rows[field]!);
    return { record, sub: `${place} · ${lead > 0 ? `in by ${games(lead)}` : "in on a tiebreaker"}`, inField: true };
  }
  const back = pts(rows[field - 1]!) - pts(me);
  return { record, sub: `${place} · ${back > 0 ? `${games(back)} out` : "out on a tiebreaker"}`, inField: false };
}
