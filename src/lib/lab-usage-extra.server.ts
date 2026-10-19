/**
 * Snap share, red-zone touches and goal-line carries from the public nflverse
 * data releases (our main feed lacks them). Players link by ESPN id through the
 * nflverse player map — never by name. Durable per-season cache + job lease.
 */
import { runJob } from "./job-guard.server";
import type { Json } from "@/integrations/supabase/types";

const BASE = "https://github.com/nflverse/nflverse-data/releases/download";
const FRESH = 12 * 3600_000;

/** Per ESPN id: week -> value. */
export type UsageExtra = { snap: Record<string, number>; rz: Record<string, number>; gl: Record<string, number> };

/** Quote-aware CSV split for one line. */
export function splitCsv(line: string): string[] {
  const out: string[] = [];
  let cur = "", q = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (q) {
      if (c === '"') { if (line[i + 1] === '"') { cur += '"'; i++; } else q = false; }
      else cur += c;
    } else if (c === '"') q = true;
    else if (c === ",") { out.push(cur); cur = ""; }
    else cur += c;
  }
  out.push(cur);
  return out;
}

async function* lines(url: string, gz: boolean) {
  const res = await fetch(url, { signal: AbortSignal.timeout(40_000), headers: { "user-agent": "curl/8.5.0" } });
  if (!res.ok || !res.body) throw new Error(`nflverse ${res.status}`);
  let stream: ReadableStream<Uint8Array> = res.body;
  if (gz) stream = stream.pipeThrough(new DecompressionStream("gzip") as unknown as TransformStream<Uint8Array, Uint8Array>);
  const reader = stream.pipeThrough(new TextDecoderStream() as unknown as TransformStream<Uint8Array, string>).getReader();
  let buf = "";
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buf += value;
    let nl: number;
    while ((nl = buf.indexOf("\n")) >= 0) { yield buf.slice(0, nl).replace(/\r$/, ""); buf = buf.slice(nl + 1); }
  }
  if (buf) yield buf;
}

export async function buildUsageExtra(season: number): Promise<Record<string, UsageExtra>> {
  // ID map: gsis and pfr ids -> ESPN id.
  const gsis = new Map<string, string>(), pfr = new Map<string, string>();
  let h: string[] | null = null;
  for await (const l of lines(`${BASE}/players/players.csv`, false)) {
    const f = splitCsv(l);
    if (!h) { h = f; continue; }
    const espn = f[h.indexOf("espn_id")];
    if (!espn) continue;
    const g = f[h.indexOf("gsis_id")], p = f[h.indexOf("pfr_id")];
    if (g) gsis.set(g, espn);
    if (p) pfr.set(p, espn);
  }
  const out: Record<string, UsageExtra> = {};
  const get = (id: string) => (out[id] ??= { snap: {}, rz: {}, gl: {} });

  h = null;
  for await (const l of lines(`${BASE}/snap_counts/snap_counts_${season}.csv`, false)) {
    const f = splitCsv(l);
    if (!h) { h = f; continue; }
    if (f[h.indexOf("game_type")] !== "REG") continue;
    const espn = pfr.get(f[h.indexOf("pfr_player_id")] ?? "");
    const pct = Number(f[h.indexOf("offense_pct")]);
    if (espn && Number.isFinite(pct) && pct > 0) get(espn).snap[f[h.indexOf("week")]!] = Math.round(pct * 100);
  }

  h = null;
  let iW = 0, iY = 0, iT = 0, iR = 0, iRu = 0, iS = 0;
  for await (const l of lines(`${BASE}/pbp/play_by_play_${season}.csv.gz`, true)) {
    if (!h) { h = splitCsv(l); iW = h.indexOf("week"); iY = h.indexOf("yardline_100"); iT = h.indexOf("play_type"); iR = h.indexOf("receiver_player_id"); iRu = h.indexOf("rusher_player_id"); iS = h.indexOf("season_type"); continue; }
    if (!l.includes(",pass,") && !l.includes(",run,")) continue; // cheap prefilter
    const f = splitCsv(l);
    if (f[iS] !== "REG") continue;
    const yl = Number(f[iY]);
    if (!Number.isFinite(yl) || yl > 20) continue;
    const t = f[iT], w = f[iW]!;
    const id = t === "pass" ? f[iR] : t === "run" ? f[iRu] : null;
    const espn = id ? gsis.get(id) : undefined;
    if (!espn) continue;
    const u = get(espn);
    u.rz[w] = (u.rz[w] ?? 0) + 1;
    if (t === "run" && yl <= 5) u.gl[w] = (u.gl[w] ?? 0) + 1;
  }
  return out;
}

/** Cached extra usage keyed by ESPN id; refreshes in the background of a request when stale. */
export async function readUsageExtra(season: number): Promise<Record<string, UsageExtra>> {
  const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
  const { data } = await db.from("lab_usage_extra").select("players, fetched_at").eq("season", season).maybeSingle();
  const cached = (data?.players ?? {}) as unknown as Record<string, UsageExtra>;
  if (data && Date.now() - Date.parse(data.fetched_at) < FRESH) return cached;
  try {
    const r = await runJob(`lab-usage-extra-${season}`, 120_000, async () => {
      const players = await buildUsageExtra(season);
      if (Object.keys(players).length < 100) throw new Error("Incomplete nflverse data");
      await db.from("lab_usage_extra").upsert({ season, players: players as unknown as Json, fetched_at: new Date().toISOString() });
      return players;
    });
    return r.skipped ? cached : r.result;
  } catch (e) {
    console.error("[lab] usage extra failed", e instanceof Error ? e.message : e);
    return cached;
  }
}
