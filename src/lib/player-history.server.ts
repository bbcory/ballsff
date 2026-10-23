/**
 * Every game a player has logged (ESPN game logs, one fetch per season),
 * with opponent, result and stat line. Filtering by season range, opponent
 * and head-to-head happens client-side so switching time ranges is instant.
 */
import { sportConfig, type SportKey } from "./sports-config";
import { espnJsonAny } from "./espn-http.server";
import type { HistoryGame, PlayerHistory } from "./player-history";

function athleteUrls(sport: SportKey, id: string, suffix: string) {
  const path = `sports/${sportConfig(sport).path}/athletes/${encodeURIComponent(id)}${suffix}`;
  return [`https://site.web.api.espn.com/apis/common/v3/${path}`, `https://site.api.espn.com/apis/common/v3/${path}`];
}

type Team = { id?: string; abbreviation?: string; displayName?: string; logo?: string };
type GameLog = {
  labels?: string[];
  names?: string[];
  events?: Record<string, { eventNote?: string; gameDate?: string; atVs?: string; score?: string; gameResult?: string; opponent?: Team; team?: Team }>;
  seasonTypes?: Array<{ displayName?: string; categories?: Array<{ events?: Array<{ eventId?: string; stats?: string[] }> }> }>;
};
type StatsFeed = { categories?: Array<{ statistics?: Array<{ season?: { year?: number; displayName?: string } }> }> };
type AthleteFeed = { athlete?: { displayName?: string; headshot?: { href?: string }; position?: { abbreviation?: string }; team?: Team } };

const EXHIBITION_TEXT = /all-?star|rising stars|exhibition|pro bowl|skills challenge|futures game|celebrity|4 nations|world team|team (usa|world|stars|stripes)/i;
const EXHIBITION_TEAMS = /^(AFC|NFC|AL|NL|EAST|WEST|LEB|GIA|DUR|CHK|KEN|SHQ|TEAM|USA|WORLD|STARS|STRIPES|ASW|ASE|ATL|MET|CEN|PAC)$/;
function isExhibition(ev: { eventNote?: string; opponent?: Team; team?: Team }) {
  const text = `${ev.eventNote ?? ""} ${ev.opponent?.displayName ?? ""} ${ev.team?.displayName ?? ""}`;
  if (EXHIBITION_TEXT.test(text)) return true;
  const names = [ev.team?.displayName ?? "", ev.opponent?.displayName ?? ""];
  if (names.some((n) => /^(AFC|NFC|American League|National League|Eastern Conference|Western Conference|Team \w+)$/i.test(n.trim()))) return true;
  // Real club abbreviations like ATL are fine unless the full name is also non-club.
  return [ev.team?.abbreviation ?? "", ev.opponent?.abbreviation ?? ""].some(
    (a) => /^(AFC|NFC|LEB|GIA|DUR|CHK|KEN|SHQ|TEAM|USA|WORLD|ASW|ASE)$/.test(a.toUpperCase()),
  ) || false;
}
void EXHIBITION_TEAMS;

const CACHE = new Map<string, { at: number; value: PlayerHistory }>();
const TTL = 6 * 60 * 60_000;

export async function getPlayerHistory(sport: SportKey, playerId: string): Promise<PlayerHistory | null> {
  const key = `${sport}|${playerId}`;
  const hit = CACHE.get(key);
  if (hit && Date.now() - hit.at < TTL) return hit.value;

  const [athlete, stats] = await Promise.all([
    espnJsonAny<AthleteFeed>(athleteUrls(sport, playerId, "")).catch(() => null),
    espnJsonAny<StatsFeed>(athleteUrls(sport, playerId, "/stats")).catch(() => null),
  ]);
  const labelByYear = new Map<number, string>();
  for (const c of stats?.categories ?? [])
    for (const s of c.statistics ?? []) {
      const y = s.season?.year ?? 0;
      if (y > 1980) labelByYear.set(y, s.season?.displayName ?? String(y));
    }
  const years = [...labelByYear.keys()].sort((a, b) => a - b);
  // Always include the current season (may not be in career stats yet).
  const seasons: Array<number | null> = years.length ? [...years, null] : [null];

  const games = new Map<string, HistoryGame>();
  let labels: string[] = [];
  let names: string[] = [];
  for (let i = 0; i < seasons.length; i += 5) {
    const logs = await Promise.all(
      seasons.slice(i, i + 5).map((y) =>
        espnJsonAny<GameLog>(athleteUrls(sport, playerId, `/gamelog${y ? `?season=${y}` : ""}`)).catch(() => null),
      ),
    );
    logs.forEach((log, j) => {
      if (!log) return;
      const y = seasons[i + j];
      // Keep the widest label set; stats are re-keyed by stat name below.
      if ((log.names?.length ?? 0) > names.length) {
        labels = log.labels ?? [];
        names = log.names ?? [];
      }
      const logNames = log.names ?? [];
      for (const st of log.seasonTypes ?? []) {
        const typeName = st.displayName ?? "";
        if (/preseason|all-star|spring/i.test(typeName)) continue;
        const post = /post|playoff/i.test(typeName);
        const seasonLabel = typeName.replace(/\s*(regular season|postseason|playoffs?).*$/i, "").trim();
        const yearFromLabel = Number(seasonLabel.match(/\d{4}/)?.[0] ?? 0);
        for (const cat of st.categories ?? [])
          for (const row of cat.events ?? []) {
            const id = row.eventId;
            const ev = id ? log.events?.[id] : undefined;
            if (!id || !ev || games.has(id)) continue;
            // All-Star, Pro Bowl and exhibition games sit inside the season.
            if (isExhibition(ev)) continue;
            const statMap: Record<string, string> = {};
            logNames.forEach((n, k) => {
              const v = row.stats?.[k];
              if (v !== undefined) statMap[n] = v;
            });
            // Season key: the year ESPN files the season under.
            const season =
              y ??
              ([...labelByYear.entries()].find(([, l]) => l === seasonLabel)?.[0] ??
                (sport === "nba" || sport === "nhl" || sport.startsWith("ncaa") && sport !== "ncaaf" ? yearFromLabel + 1 : yearFromLabel));
            if (y && !labelByYear.has(y)) labelByYear.set(y, seasonLabel || String(y));
            games.set(id, {
              id,
              date: (ev.gameDate ?? "").slice(0, 10),
              season,
              post,
              home: ev.atVs !== "@",
              result: ev.gameResult ?? "",
              score: ev.score ?? "",
              teamId: ev.team?.id ?? "",
              team: ev.team?.abbreviation ?? "",
              oppId: ev.opponent?.id ?? "",
              opp: ev.opponent?.abbreviation ?? "",
              oppName: ev.opponent?.displayName ?? ev.opponent?.abbreviation ?? "",
              oppLogo: ev.opponent?.logo ?? "",
              stats: statMap,
            });
          }
      }
    });
  }
  if (!games.size) return null;
  const list = [...games.values()].sort((a, b) => b.date.localeCompare(a.date));
  const seasonList = [...new Set(list.map((g) => g.season))].sort((a, b) => a - b);
  const value: PlayerHistory = {
    sport,
    playerId,
    name: athlete?.athlete?.displayName ?? "",
    headshot: athlete?.athlete?.headshot?.href ?? "",
    position: athlete?.athlete?.position?.abbreviation ?? "",
    team: athlete?.athlete?.team?.abbreviation ?? list[0]?.team ?? "",
    labels,
    names,
    seasons: seasonList.map((s) => ({ year: s, label: labelByYear.get(s) ?? String(s) })),
    games: list,
  };
  CACHE.set(key, { at: Date.now(), value });
  return value;
}
