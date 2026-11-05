import { sportConfig, type SportKey } from "@/lib/sports-config";
import { injuryLabel, isStatusSport, statusLevel, type StatusEntry } from "@/lib/status-board";

/** Per-instance copy so repeat reads on a warm server skip the database too. */
const memory = new Map<SportKey, { at: number; rows: StatusEntry[] }>();
const MEMORY_MS = 2 * 60_000;
/** Durable copy: served as-is while fresh, served instantly (with a background refresh) while stale. */
const FRESH_MS = 5 * 60_000;
const STALE_MS = 12 * 60 * 60_000;

interface RawInjury {
  status?: string;
  date?: string;
  shortComment?: string;
  details?: { type?: string; detail?: string; side?: string; location?: string; returnDate?: string };
  type?: { description?: string };
  athlete?: {
    displayName?: string;
    headshot?: { href?: string };
    position?: { abbreviation?: string };
    links?: Array<{ href?: string }>;
    team?: { id?: string; abbreviation?: string; displayName?: string; logos?: Array<{ href?: string }> };
  };
}

function athleteIdFrom(links: Array<{ href?: string }> | undefined) {
  for (const l of links ?? []) {
    const m = /\/id\/(\d+)/.exec(l.href ?? "");
    if (m) return m[1]!;
  }
  return "";
}

/** One live pull of ESPN's league injury report. Throws on a failed pull so a bad read is never cached. */
async function fetchBoard(sport: SportKey): Promise<StatusEntry[]> {
  const res = await fetch(`https://site.api.espn.com/apis/site/v2/sports/${sportConfig(sport).path}/injuries`, {
    headers: { "user-agent": "curl/8.5.0" },
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`injury feed ${res.status}`);
  const json = (await res.json()) as { injuries?: Array<{ id?: string; displayName?: string; injuries?: RawInjury[] }> };
  const rows: StatusEntry[] = [];
  for (const team of json.injuries ?? []) {
    for (const i of team.injuries ?? []) {
      const level = statusLevel(i.status);
      const a = i.athlete;
      if (!level || !a?.displayName) continue;
      const side = (i.details?.side ?? "").trim();
      rows.push({
        athleteId: athleteIdFrom(a.links),
        name: a.displayName,
        headshot: a.headshot?.href ?? "",
        position: a.position?.abbreviation ?? "",
        teamId: a.team?.id ?? team.id ?? "",
        teamCode: a.team?.abbreviation ?? "",
        teamName: a.team?.displayName ?? team.displayName ?? "",
        teamLogo: a.team?.logos?.[0]?.href ?? "",
        status: i.status ?? "",
        level,
        // "Left Knee Sprain" from the structured fields, not just "Knee".
        reason: injuryLabel(i.details?.type, i.details?.detail, side),
        detail: i.shortComment ?? "",
        updated: i.date ?? "",
        returnDate: i.details?.returnDate ?? "",
        side: /^(left|right)$/i.test(side) ? side : "",
      });
    }
  }
  // Injury history grows from each fresh pull; a history write failure never blocks the board.
  const { recordStints } = await import("@/lib/injury-detail.server");
  await recordStints(sport, rows).catch(() => null);
  return rows;
}

/** ESPN's league injury report, normalized. Never invents rows; unsupported sports return none. */
export async function getStatusBoard(sport: SportKey): Promise<StatusEntry[]> {
  if (!isStatusSport(sport)) return [];
  const hit = memory.get(sport);
  if (hit && Date.now() - hit.at < MEMORY_MS) return hit.rows;
  try {
    const { durableFeed } = await import("@/lib/lab-cache.server");
    const rows = await durableFeed(`status-board:v2:${sport}`, FRESH_MS, STALE_MS, () => fetchBoard(sport));
    memory.set(sport, { at: Date.now(), rows });
    return rows;
  } catch {
    // Feed down and nothing cached: keep showing the last copy this server had.
    return hit?.rows ?? [];
  }
}
