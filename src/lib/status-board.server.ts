import { sportConfig, type SportKey } from "@/lib/sports-config";
import { injuryLabel, isStatusSport, statusLevel, type StatusEntry } from "@/lib/status-board";

/** Per-instance copy so repeat reads on a warm server skip the database too. */
const memory = new Map<SportKey, { at: number; rows: StatusEntry[] }>();
const MEMORY_MS = 45_000;
/** Durable copy: served as-is while fresh, served instantly (with a background refresh) while stale. */
const FRESH_MS = 90_000;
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
    const base = await durableFeed(`status-board:v2:${sport}`, FRESH_MS, STALE_MS, () => fetchBoard(sport));
    // NFL: statuses read from news that are newer than ESPN's report show here too, so
    // Status and the rest of the app never disagree while the report catches up.
    const rows = sport === "nfl" ? await withNewsStatuses(base).catch(() => base) : base;
    memory.set(sport, { at: Date.now(), rows });
    return rows;
  } catch {
    // Feed down and nothing cached: keep showing the last copy this server had.
    return hit?.rows ?? [];
  }
}

/** Overlay news-read NFL statuses (news.server applyNewsStatuses) that are newer than the report row. */
async function withNewsStatuses(rows: StatusEntry[]): Promise<StatusEntry[]> {
  const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
  const { data } = await db.from("site_settings").select("value").eq("key", "news_injury_status").maybeSingle();
  const news = ((data?.value as { ids?: Record<string, { code: string; at: string; headline: string }> } | null)?.ids ?? {});
  const fresh = Object.entries(news).filter(([, v]) => Date.now() - Date.parse(v.at) < 4 * 86400_000);
  if (!fresh.length) return rows;
  const { data: players } = await db.from("nfl_players").select("id, full_name, position, nfl_team, espn_id, headshot_url").in("id", fresh.map(([id]) => id));
  const out = [...rows];
  for (const p of players ?? []) {
    const n = news[p.id as string]!;
    const espn = String(p.espn_id ?? "");
    if (!espn) continue;
    const i = out.findIndex((r) => r.athleteId === espn);
    if (i >= 0 && Date.parse(out[i]!.updated) >= Date.parse(n.at)) continue; // report is newer
    const level = statusLevel(n.code === "" ? "active" : n.code);
    if (i >= 0) {
      if (!level) { out.splice(i, 1); continue; }
      out[i] = { ...out[i]!, status: n.code === "IR" ? "Injured Reserve" : n.code, level, detail: n.headline, updated: n.at };
    } else if (level) {
      const code = (p.nfl_team as string | null) ?? "";
      out.push({
        athleteId: espn, name: p.full_name as string, headshot: (p.headshot_url as string | null) ?? "", position: (p.position as string | null) ?? "",
        teamId: "", teamCode: code, teamName: code, teamLogo: code ? `https://a.espncdn.com/i/teamlogos/nfl/500/${code.toLowerCase()}.png` : "",
        status: n.code === "IR" ? "Injured Reserve" : n.code, level, reason: "", detail: n.headline, updated: n.at, returnDate: "",
      });
    }
  }
  return out;
}
