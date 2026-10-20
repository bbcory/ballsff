import { parseCsv, deepWeekly } from "../src/lib/nfl-advanced.server";
import * as M from "../src/lib/breakout-model";
import type { LabPlayer } from "../src/lib/lab";
import type { LabIntel, UsageWeek } from "../src/lib/lab-boards";
import { writeFileSync, existsSync, readFileSync } from "fs";

const B = "https://github.com/nflverse/nflverse-data/releases/download";
async function get(url: string, file: string) {
  const f = `/tmp/breakout-cache_${file}`;
  if (existsSync(f)) return readFileSync(f, "utf8");
  const r = await fetch(url, { headers: { "user-agent": "curl/8.5.0" } });
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  const t = await r.text(); writeFileSync(f, t); return t;
}
const num = (v: string | undefined) => { const n = Number(v); return v === undefined || v === "" || v === "NA" || !Number.isFinite(n) ? null : n; };

const players = parseCsv(await get(`${B}/players/players.csv`, "players.csv"));
const gsisByPfr = new Map<string, string>(), prof = new Map<string, { birth: number | null; rookie: number | null; dpick: number }>();
for (const p of players) {
  if (p["gsis_id"] && p["pfr_id"]) gsisByPfr.set(p["pfr_id"], p["gsis_id"]);
  if (p["gsis_id"]) prof.set(p["gsis_id"], { birth: p["birth_date"] ? Number(p["birth_date"].slice(0, 4)) : null, rookie: num(p["rookie_season"]), dpick: num(p["draft_pick"]) ?? 300 });
}

type Sample = { season: number; cut: number; mode: M.BreakoutMode; pos: string; name: string; scores: Partial<Record<M.SignalKey, number | null>>; nowRank: number; ceilingRank: number; dependent: boolean; hit: boolean; tier: M.BreakoutTier; score: number };
const samples: Sample[] = [];
const POS = new Set(["QB", "RB", "WR", "TE"]);

for (const season of [2021, 2022, 2023, 2024, 2025]) {
  const wk = parseCsv(await get(`${B}/stats_player/stats_player_week_${season}.csv`, `w${season}.csv`)).filter((r) => r["season_type"] === "REG" && POS.has(r["position"] ?? ""));
  const snaps = parseCsv(await get(`${B}/snap_counts/snap_counts_${season}.csv`, `s${season}.csv`));
  const deep = await deepWeekly(season, gsisByPfr);
  const snapBy = new Map<string, number>();
  for (const s of snaps) { const g = gsisByPfr.get(s["pfr_player_id"] ?? ""); const v = num(s["offense_pct"]); if (g && v !== null && s["game_type"] === "REG") snapBy.set(`${g}|${Number(s["week"])}`, v * 100); }
  const teamCar = new Map<string, number>();
  for (const r of wk) teamCar.set(`${r["team"]}|${r["week"]}`, (teamCar.get(`${r["team"]}|${r["week"]}`) ?? 0) + (num(r["carries"]) ?? 0));
  const usage = new Map<string, UsageWeek[]>(), meta = new Map<string, { name: string; pos: string; team: string }>();
  for (const r of wk) {
    const id = r["player_id"]!, w = Number(r["week"]);
    if (w > 17) continue;
    const tc = teamCar.get(`${r["team"]}|${r["week"]}`) ?? 0;
    const x = { ...(deep.get(`${id}|${w}`) ?? {}) } as Record<string, number>;
    for (const [k, c] of [["air_yd", "receiving_air_yards"], ["yac", "receiving_yards_after_catch"], ["rec_fd", "receiving_first_downs"], ["rush_fd", "rushing_first_downs"], ["rec_20", "receiving_20"], ["rush_20", "rushing_20"]] as const) { const v = num(r[c]); if (v !== null) x[k] = v; }
    x["dpick"] = prof.get(id)?.dpick ?? 300;
    const u: UsageWeek = {
      w, tgt: num(r["targets"]), tgtShare: num(r["target_share"]), air: num(r["air_yards_share"]), car: num(r["carries"]) ?? 0, carShare: tc > 0 ? (num(r["carries"]) ?? 0) / tc : null,
      ppr: num(r["fantasy_points_ppr"]) ?? 0, wopr: num(r["wopr"]), rec: num(r["receptions"]), recYd: num(r["receiving_yards"]), rushYd: num(r["rushing_yards"]),
      recEpa: num(r["receiving_epa"]), rushEpa: num(r["rushing_epa"]), passEpa: num(r["passing_epa"]), att: num(r["attempts"]), cpoe: num(r["passing_cpoe"]),
      explosive: (num(r["rushing_10"]) ?? 0) + (num(r["receiving_10"]) ?? 0), tds: (num(r["rushing_tds"]) ?? 0) + (num(r["receiving_tds"]) ?? 0), x,
    };
    if ((u.tgt ?? 0) + u.car === 0 && u.ppr === 0 && (u.att ?? 0) === 0) continue;
    (usage.get(id) ?? usage.set(id, []).get(id)!).push(u);
    meta.set(id, { name: r["player_display_name"]!, pos: r["position"]!, team: r["team"]! });
  }
  for (const cut of [4, 6, 8, 10]) {
    const u0: Record<string, UsageWeek[]> = {}, extra: NonNullable<LabIntel["extra"]> = {}, profile: NonNullable<LabIntel["profile"]> = {};
    const list: LabPlayer[] = [];
    for (const [id, u] of usage) {
      const past = u.filter((x) => x.w <= cut);
      if (!past.length) continue;
      u0[id] = past;
      const sn: Record<string, number> = {};
      for (const x of past) { const v = snapBy.get(`${id}|${x.w}`); if (v !== undefined) sn[String(x.w)] = v; }
      extra[id] = { snap: sn, rz: {}, gl: {} };
      const pr = prof.get(id);
      profile[id] = { age: pr?.birth ? season - pr.birth : null, exp: pr?.rookie ? season - pr.rookie : null };
      const m = meta.get(id)!;
      const ppg = past.reduce((s, x) => s + x.ppr, 0) / past.length;
      list.push({ id, name: m.name, pos: m.pos, team: m.team, headshot: null, injury: "", sleeperId: null, espnId: null, week: ppg, next: ppg, trend: 0, ppg, games: past.length, floor: 0, ceiling: 0, boom: 0, perWeek: ppg, ros: 0, vor: 0, value: 0, opp: null, kickoff: null, matchup: null, playoff: [], playoffTotal: 0, schedule: 50 } as LabPlayer);
    }
    const intel = { season, week: cut + 1, lastWeek: cut, usage: u0, allowed: [], games: [], odds: [], weather: [], rostered: {}, extra, rosPrev: {}, profile } as LabIntel;
    for (const mode of ["ros", "next"] as const) {
      const end = mode === "ros" ? 17 : cut + 3, minG = mode === "ros" ? 4 : 2;
      const fut = new Map<string, number>();
      for (const [id, u] of usage) { const f = u.filter((x) => x.w > cut && x.w <= end); if (f.length >= minG) fut.set(id, f.reduce((s, x) => s + x.ppr, 0) / f.length); }
      const futRank = new Map<string, number>();
      for (const pos of POS) { const ids = [...fut.keys()].filter((id) => meta.get(id)?.pos === pos).sort((a, b) => fut.get(b)! - fut.get(a)!); ids.forEach((id, i) => futRank.set(id, i + 1)); }
      for (const p of M.footballBreakouts(list, intel, mode)) {
        const fr = futRank.get(p.id);
        if (fr === undefined) continue; // didn't play enough after — can't grade
        const start = M.STARTABLE[p.pos] ?? 30;
        const hit = fr <= Math.round(start * 0.8) && fr <= p.nowRank - Math.max(6, Math.round(p.nowRank * 0.3));
        samples.push({ season, cut, mode, pos: p.pos, name: p.player.name, scores: Object.fromEntries(p.signals.map((s) => [s.key, s.score])), nowRank: p.nowRank, ceilingRank: p.ceilingRank, dependent: p.dependent, hit, tier: p.tier, score: p.score });
      }
    }
  }
  console.error("season", season, "samples", samples.length);
}
writeFileSync("/tmp/breakout-samples.json", JSON.stringify(samples));
