/**
 * Implied vs actual team totals for one NFL week, game by game.
 * Lines come from our saved odds first, then ESPN's scoreboard. Missing lines
 * stay null — never estimated.
 */
import { canonicalTeamCode } from "./nfl-team-codes";
import { admin, nflState } from "./lab.server";

export interface TotalsSide { team: string; name: string | null; logo: string | null; record: string | null; implied: number | null; actual: number | null }
export interface TotalsGame {
  id: string; date: string; state: "pre" | "in" | "post"; detail: string | null;
  total: number | null; spreadHome: number | null; favorite: string | null;
  home: TotalsSide; away: TotalsSide;
}
export interface TotalsWeek { season: number; week: number; currentWeek: number; games: TotalsGame[] }

const cache = new Map<string, { at: number; v: TotalsWeek }>();
const num = (v: unknown) => (v === null || v === undefined || v === "" ? null : Number.isFinite(Number(v)) ? Number(v) : null);
const code = (t: string | null | undefined) => canonicalTeamCode(t) ?? (t ?? "");
const r1 = (n: number) => Math.round(n * 10) / 10;

type Comp = { homeAway: string; score?: string; records?: { summary?: string }[]; team?: { abbreviation?: string; displayName?: string; logo?: string } };
type Ev = { id: string; date: string; status?: { type?: { state?: string; shortDetail?: string } }; competitions?: { odds?: { spread?: number; overUnder?: number }[]; competitors?: Comp[] }[] };

export async function weekTotals(weekIn?: number | null): Promise<TotalsWeek> {
  const { season, week: currentWeek } = await nflState();
  const week = Math.min(18, Math.max(1, Math.round(weekIn ?? currentWeek)));
  const key = `${season}:${week}`;
  const hit = cache.get(key);
  const ttl = week < currentWeek ? 6 * 3600_000 : 90_000;
  if (hit && Date.now() - hit.at < ttl) return hit.v;

  const db = await admin();
  const { espnJson } = await import("./espn-http.server");
  const [body, saved] = await Promise.all([
    espnJson<{ events?: Ev[] }>(`https://site.api.espn.com/apis/site/v2/sports/football/nfl/scoreboard?seasontype=2&week=${week}&dates=${season}`),
    db.from("game_odds").select("home_team, away_team, total, spread_home").eq("season", season).eq("week", week),
  ]);
  const stored = new Map<string, { total: number | null; spread: number | null }>();
  for (const o of saved.data ?? []) stored.set(`${code(o.home_team)}|${code(o.away_team)}`, { total: num(o.total), spread: num(o.spread_home) });

  // Finished games drop the line from the scoreboard; the game summary keeps it.
  const closing = new Map<string, { total: number | null; spread: number | null }>();
  await Promise.all((body?.events ?? []).filter((e) => !e.competitions?.[0]?.odds?.[0]?.overUnder).map(async (e) => {
    const sum = await espnJson<{ pickcenter?: { overUnder?: number; spread?: number; homeTeamOdds?: { favorite?: boolean }; awayTeamOdds?: { favorite?: boolean } }[] }>(`https://site.api.espn.com/apis/site/v2/sports/football/nfl/summary?event=${e.id}`).catch(() => null);
    const pc = sum?.pickcenter?.find((x) => x.overUnder != null && x.spread != null);
    if (!pc) return;
    // Spread is quoted for the favorite; turn it into the home side's number.
    const mag = Math.abs(num(pc.spread) ?? 0);
    const spread = pc.homeTeamOdds?.favorite ? -mag : pc.awayTeamOdds?.favorite ? mag : num(pc.spread);
    closing.set(e.id, { total: num(pc.overUnder), spread });
  }));

  const games: TotalsGame[] = [];
  for (const e of body?.events ?? []) {
    const c = e.competitions?.[0];
    const h = c?.competitors?.find((x) => x.homeAway === "home"), a = c?.competitors?.find((x) => x.homeAway === "away");
    if (!h || !a) continue;
    const hc = code(h.team?.abbreviation), ac = code(a.team?.abbreviation);
    const s = stored.get(`${hc}|${ac}`);
    const o = c?.odds?.[0];
    const cl = closing.get(e.id);
    const total = s?.total ?? num(o?.overUnder) ?? cl?.total ?? null;
    const spreadHome = s?.spread ?? num(o?.spread) ?? cl?.spread ?? null;
    const state = (e.status?.type?.state ?? "pre") as TotalsGame["state"];
    const ok = total !== null && spreadHome !== null;
    const side = (x: Comp, c0: string, implied: number | null): TotalsSide => ({
      team: c0, name: x.team?.displayName ?? null, logo: x.team?.logo ?? null, record: x.records?.[0]?.summary ?? null,
      implied, actual: state === "pre" ? null : num(x.score),
    });
    games.push({
      id: e.id, date: e.date, state, detail: e.status?.type?.shortDetail ?? null, total, spreadHome,
      favorite: !ok || spreadHome === 0 ? null : spreadHome! < 0 ? hc : ac,
      home: side(h, hc, ok ? r1(total! / 2 - spreadHome! / 2) : null),
      away: side(a, ac, ok ? r1(total! / 2 + spreadHome! / 2) : null),
    });
  }
  games.sort((x, y) => x.date.localeCompare(y.date));
  const v = { season, week, currentWeek, games };
  cache.set(key, { at: Date.now(), v });
  return v;
}
