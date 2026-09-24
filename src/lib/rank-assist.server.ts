/**
 * Ranking assistant for the site admin's master board.
 *
 * Pulls three trusted signals for every fantasy player and blends them into
 * one position rank ("engine rank"):
 *   - ESPN's live expert consensus board (refreshed weekly by ESPN)
 *   - our rest-of-season projection (Sleeper-fed, recalibrated weekly)
 *   - actual fantasy points per game this season (PPR)
 */
import { fetchEspnPlayerCatalog } from "./espn-players.server";

type Db = { from: (t: string) => any };

export interface AssistRow {
  player_id: string;
  full_name: string;
  position: string;
  nfl_team: string;
  headshot_url: string | null;
  injury_status: string;
  proj_ppr: number;
  espnRank: number | null;
  espnPosRank: number | null;
  projPosRank: number | null;
  ppg: number | null;
  games: number;
  ppgPosRank: number | null;
  engineScore: number;
  enginePosRank: number;
}

const POS = ["QB", "RB", "WR", "TE", "K", "DEF"];
const DEPTH: Record<string, number> = { QB: 50, RB: 90, WR: 120, TE: 45, K: 34, DEF: 32 };

function norm(p: string | null | undefined) {
  const x = (p ?? "").toUpperCase();
  if (x === "DST" || x === "D/ST" || x === "DEF") return "DEF";
  if (x === "PK") return "K";
  return x;
}
const key = (name: string, pos: string) => `${name.toLowerCase().replace(/jr\.?|sr\.?|iii|ii|iv/g, "").replace(/[^a-z]/g, "")}|${pos}`;

async function paged<T>(build: (f: number, t: number) => any): Promise<T[]> {
  const out: T[] = [];
  for (let f = 0; f < 60_000; f += 1000) {
    const { data } = await build(f, f + 999);
    out.push(...((data ?? []) as T[]));
    if (!data || data.length < 1000) break;
  }
  return out;
}

export async function buildRankAssist(conn: Db) {
  const { data: state } = await conn.from("nfl_state").select("season, week").eq("sport", "nfl").maybeSingle();
  const season = Number(state?.season ?? new Date().getFullYear());
  const week = Math.max(1, Number(state?.week ?? 1));

  const players = (
    await Promise.all(
      POS.map(async (pos) => {
        const { data } = await conn
          .from("nfl_players")
          .select("id, full_name, position, nfl_team, headshot_url, injury_status, proj_ppr")
          .eq("is_fantasy", true)
          .eq("is_active", true)
          .eq("position", pos)
          .order("proj_ppr", { ascending: false, nullsFirst: false })
          .limit(DEPTH[pos]! * 2);
        return (data ?? []) as any[];
      }),
    )
  ).flat();
  const ids = players.map((p) => p.id);

  // Actual production this season (regular season rows).
  const stats = await paged<any>((f, t) =>
    conn.from("player_stats").select("player_id, week, pts_ppr").eq("season", season).in("player_id", ids).range(f, t),
  );
  const prod = new Map<string, { pts: number; g: number }>();
  for (const s of stats) {
    if (s.pts_ppr == null) continue;
    const cur = prod.get(s.player_id) ?? { pts: 0, g: 0 };
    cur.pts += Number(s.pts_ppr);
    cur.g += 1;
    prod.set(s.player_id, cur);
  }

  // ESPN expert consensus (live).
  const espn = await fetchEspnPlayerCatalog(week).catch(() => null);
  const espnByKey = new Map<string, { rank: number; posRank: number }>();
  for (const e of espn?.players ?? []) {
    const pos = norm(e.position);
    if (!POS.includes(pos)) continue;
    const k = pos === "DEF" ? `def|${(e.proTeam ?? "").toUpperCase()}` : key(e.name, pos);
    if (!espnByKey.has(k)) espnByKey.set(k, { rank: e.rank, posRank: e.posRank });
  }

  const rows: AssistRow[] = players.map((p) => {
    const pos = norm(p.position);
    const team = (p.nfl_team ?? "").toUpperCase();
    const e = espnByKey.get(pos === "DEF" ? `def|${team}` : key(p.full_name, pos));
    const pr = prod.get(p.id);
    return {
      player_id: p.id,
      full_name: p.full_name,
      position: pos,
      nfl_team: team,
      headshot_url: p.headshot_url,
      injury_status: p.injury_status ?? "",
      proj_ppr: Number(p.proj_ppr ?? 0),
      espnRank: e?.rank ?? null,
      espnPosRank: e?.posRank && e.posRank > 0 ? e.posRank : null,
      projPosRank: null,
      ppg: pr && pr.g > 0 ? Math.round((pr.pts / pr.g) * 10) / 10 : null,
      games: pr?.g ?? 0,
      ppgPosRank: null,
      engineScore: 0,
      enginePosRank: 0,
    };
  });

  // Per-position ranks for each signal, then a weighted blend of ranks.
  for (const pos of POS) {
    const group = rows.filter((r) => r.position === pos);
    [...group].sort((a, b) => b.proj_ppr - a.proj_ppr).forEach((r, i) => (r.projPosRank = r.proj_ppr > 0 ? i + 1 : null));
    // Only players with a real sample get a production rank.
    const minGames = Math.min(3, Math.max(1, Math.floor(week / 3)));
    [...group]
      .filter((r) => r.ppg != null && r.games >= minGames)
      .sort((a, b) => b.ppg! - a.ppg!)
      .forEach((r, i) => (r.ppgPosRank = i + 1));
    // Early in the season production is noisy; it earns weight as games pile up.
    const wProd = Math.min(0.35, 0.05 + week * 0.03);
    const wEspn = 0.45;
    const wProj = 1 - wProd - wEspn;
    const fallback = group.length + 10;
    for (const r of group) {
      let score = 0, w = 0;
      if (r.espnPosRank) { score += wEspn * r.espnPosRank; w += wEspn; }
      if (r.projPosRank) { score += wProj * r.projPosRank; w += wProj; }
      if (r.ppgPosRank) { score += wProd * r.ppgPosRank; w += wProd; }
      let s = w > 0 ? score / w : fallback;
      const inj = r.injury_status.toLowerCase();
      if (/^(out|ir|injured reserve|pup|sus)/.test(inj)) s += 12;
      else if (/doubt/.test(inj)) s += 4;
      r.engineScore = Math.round(s * 10) / 10;
    }
    group.sort((a, b) => a.engineScore - b.engineScore).forEach((r, i) => (r.enginePosRank = i + 1));
  }

  return {
    season,
    week,
    espnUpdated: espn?.updatedAt ?? null,
    espnOk: (espn?.players.length ?? 0) > 0,
    rows: rows.filter((r) => r.enginePosRank <= DEPTH[r.position]!),
  };
}
