import { sportConfig, type SportKey } from "@/lib/sports-config";
import { statusLevel, type StatusEntry } from "@/lib/status-board";

const cache = new Map<SportKey, { at: number; rows: StatusEntry[] }>();
const TTL = 10 * 60_000;

interface RawInjury {
  status?: string;
  date?: string;
  shortComment?: string;
  details?: { type?: string; detail?: string; location?: string; returnDate?: string };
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

/** ESPN's league injury report, normalized. Never invents rows. */
export async function getStatusBoard(sport: SportKey): Promise<StatusEntry[]> {
  const hit = cache.get(sport);
  if (hit && Date.now() - hit.at < TTL) return hit.rows;
  const res = await fetch(`https://site.api.espn.com/apis/site/v2/sports/${sportConfig(sport).path}/injuries`, { headers: { "user-agent": "curl/8.5.0" } });
  if (!res.ok) return hit?.rows ?? [];
  const json = (await res.json()) as { injuries?: Array<{ id?: string; displayName?: string; injuries?: RawInjury[] }> };
  const rows: StatusEntry[] = [];
  for (const team of json.injuries ?? []) {
    for (const i of team.injuries ?? []) {
      const level = statusLevel(i.status);
      const a = i.athlete;
      if (!level || !a?.displayName) continue;
      const reason = (i.details?.type ?? "").trim();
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
        reason: reason && reason.toLowerCase() !== "other" ? reason : "",
        detail: i.shortComment ?? "",
        updated: i.date ?? "",
        returnDate: i.details?.returnDate ?? "",
      });
    }
  }
  cache.set(sport, { at: Date.now(), rows });
  // Injury history grows from each fresh board read.
  const { recordStints } = await import("@/lib/injury-detail.server");
  await recordStints(sport, rows).catch(() => null);
  return rows;
}
