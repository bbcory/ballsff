/**
 * ESPN league-wide NFL injury report — pure helpers (tested in
 * tests/injury-report.test.ts). Players are matched by ESPN id, never by name
 * alone: the report's athlete object has no id field, so the id is read from
 * its profile link or headshot URL.
 */

/** The report's athlete object has no id field; the ESPN id lives in its links/headshot URLs. */
export function espnAthleteId(a: { id?: string; links?: { href?: string }[]; headshot?: { href?: string } } | undefined): string | null {
  if (!a) return null;
  if (a.id && /^\d+$/.test(String(a.id))) return String(a.id);
  for (const l of a.links ?? []) {
    const m = /\/id\/(\d+)/.exec(l.href ?? "");
    if (m) return m[1]!;
  }
  const h = /\/players\/full\/(\d+)\./.exec(a.headshot?.href ?? "");
  return h ? h[1]! : null;
}

export function statusText(row: { status?: string | { name?: string; type?: string }; type?: { description?: string } }): string {
  if (typeof row.status === "string") return row.status.trim();
  return (row.status?.name ?? row.type?.description ?? "").trim();
}

