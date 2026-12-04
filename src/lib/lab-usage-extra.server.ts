/**
 * Snap share, red-zone touches, goal-line carries and play-by-play depth stats
 * (deep / end-zone / third-down targets, air yards on incompletions, QB deep
 * throws and scrambles) from the public nflverse data releases (our main feed
 * lacks them). Players link by ESPN id through the
 * nflverse player map — never by name. Durable per-season cache + job lease.
 */
import { runJob } from "./job-guard.server";
import type { Json } from "@/integrations/supabase/types";

const BASE = "https://github.com/nflverse/nflverse-data/releases/download";
const FRESH = 12 * 3600_000;
/** Air yards that make a target "deep". */
export const DEEP_AIR = 20;
/** Receiver keys from play-by-play (adv): deep targets/catches/yards, end-zone targets, air yards on incompletions, third-down targets. */
const RECEIVER_KEYS = ["deepTgt", "deepRec", "deepYd", "ezTgt", "uay", "tgt3d"] as const;

/** Per ESPN id: week -> value. */
export type UsageExtra = {
  snap: Record<string, number>; rz: Record<string, number>; gl: Record<string, number>;
  /** Advanced weekly stats (PFR advanced + FTN charting): stat -> week -> value. */
  adv?: Record<string, Record<string, number>>;
};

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
  let iG = 0, iP = 0, iPa = 0;
  const plays = new Map<string, { rec?: string | undefined; qb?: string | undefined; w: string }>();
  let iW = 0, iY = 0, iT = 0, iR = 0, iRu = 0, iS = 0;
  let iAir = 0, iCmp = 0, iRecYd = 0, iDown = 0, iScr = 0, i2pt = 0, iAtt = 0, iSack = 0;
  // Target depth & role counts. Every target (or pass attempt) writes 0s for its
  // week first, so "no deep targets" is a recorded 0, not a missing value.
  const bump = (espn: string, w: string, k: string, by: number) => { const a = (get(espn).adv ??= {}); const m = (a[k] ??= {}); m[w] = Math.round(((m[w] ?? 0) + by) * 10) / 10; };
  for await (const l of lines(`${BASE}/pbp/play_by_play_${season}.csv.gz`, true)) {
    if (!h) {
      h = splitCsv(l); iW = h.indexOf("week"); iY = h.indexOf("yardline_100"); iT = h.indexOf("play_type"); iR = h.indexOf("receiver_player_id"); iRu = h.indexOf("rusher_player_id"); iS = h.indexOf("season_type"); iG = h.indexOf("game_id"); iP = h.indexOf("play_id"); iPa = h.indexOf("passer_player_id");
      iAir = h.indexOf("air_yards"); iCmp = h.indexOf("complete_pass"); iRecYd = h.indexOf("receiving_yards"); iDown = h.indexOf("down"); iScr = h.indexOf("qb_scramble"); i2pt = h.indexOf("two_point_attempt"); iAtt = h.indexOf("pass_attempt"); iSack = h.indexOf("sack");
      continue;
    }
    if (!l.includes(",pass,") && !l.includes(",run,")) continue; // cheap prefilter
    const f = splitCsv(l);
    if (f[iS] !== "REG") continue;
    if (f[iT] === "pass") {
      const rec = gsis.get(f[iR] ?? ""), qb = gsis.get(f[iPa] ?? "");
      if (rec || qb) plays.set(`${f[iG]}#${f[iP]}`, { rec, qb, w: f[iW]! });
      const w = f[iW]!, air = num(f[iAir]), yl = num(f[iY]);
      if (f[i2pt] !== "1" && f[iSack] !== "1" && f[iAtt] === "1") {
        if (rec) {
          for (const k of RECEIVER_KEYS) bump(rec, w, k, 0);
          if (f[iDown] === "3") bump(rec, w, "tgt3d", 1);
          if (air !== null) {
            const caught = f[iCmp] === "1";
            if (air >= DEEP_AIR) { bump(rec, w, "deepTgt", 1); if (caught) { bump(rec, w, "deepRec", 1); bump(rec, w, "deepYd", num(f[iRecYd]) ?? 0); } }
            if (yl !== null && air >= yl) bump(rec, w, "ezTgt", 1);
            if (!caught && air > 0) bump(rec, w, "uay", air);
          }
        }
        if (qb) {
          bump(qb, w, "deepAtt", air !== null && air >= DEEP_AIR ? 1 : 0);
          bump(qb, w, "scr", 0);
        }
      }
    }
    if (f[iT] === "run" && f[iScr] === "1") { const e = gsis.get(f[iRu] ?? ""); if (e) bump(e, f[iW]!, "scr", 1); }
    if (f[iT] === "run" && Number(f[iY]) <= 10) { const e = gsis.get(f[iRu] ?? ""); if (e) { const a = (get(e).adv ??= {}); (a["in10"] ??= {})[f[iW]!] = (a["in10"][f[iW]!] ?? 0) + 1; } }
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
  await addAdvanced(season, get, pfr, plays);
  return out;
}

const num = (v: string | undefined) => { if (v == null || v === "") return null; const n = Number(v); return Number.isFinite(n) ? n : null; };

/** PFR weekly advanced (by pfr id) + FTN play charting (joined to pbp plays). Each source is optional. */
async function addAdvanced(season: number, get: (id: string) => UsageExtra, pfr: Map<string, string>, plays: Map<string, { rec?: string | undefined; qb?: string | undefined; w: string }>) {
  const put = (espn: string, k: string, w: string, v: number | null) => { if (v == null) return; const a = (get(espn).adv ??= {}); (a[k] ??= {})[w] = v; };
  const add = (espn: string, k: string, w: string, by = 1) => { const a = (get(espn).adv ??= {}); (a[k] ??= {})[w] = (a[k][w] ?? 0) + by; };
  const pfrFile = async (kind: string, cols: [string, string, number?][]) => {
    try {
      let h: string[] | null = null;
      for await (const l of lines(`${BASE}/pfr_advstats/advstats_week_${kind}_${season}.csv`, false)) {
        const f = splitCsv(l);
        if (!h) { h = f; continue; }
        if (f[h.indexOf("game_type")] !== "REG") continue;
        const espn = pfr.get(f[h.indexOf("pfr_player_id")] ?? "");
        if (!espn) continue;
        const w = f[h.indexOf("week")]!;
        for (const [col, key, scale] of cols) { const v = num(f[h.indexOf(col)]); put(espn, key, w, v == null ? null : Math.round(v * (scale ?? 1) * 10) / 10); }
      }
    } catch (e) { console.error("[lab] pfr adv", kind, e instanceof Error ? e.message : e); }
  };
  await pfrFile("rec", [["receiving_drop", "drops"], ["receiving_broken_tackles", "brkRec"]]);
  await pfrFile("rush", [["rushing_yards_before_contact_avg", "ybc"], ["rushing_yards_after_contact_avg", "yaco"], ["rushing_broken_tackles", "brkRush"]]);
  await pfrFile("pass", [["passing_bad_throw_pct", "badThrow", 100], ["times_pressured_pct", "pressure", 100], ["times_sacked", "sacked"], ["times_blitzed", "blitzed"]]);

  try {
    let h: string[] | null = null;
    const qbDb: Record<string, Record<string, { n: number; pa: number; oop: number }>> = {};
    for await (const l of lines(`${BASE}/ftn_charting/ftn_charting_${season}.csv`, false)) {
      const f = splitCsv(l);
      if (!h) { h = f; continue; }
      const play = plays.get(`${f[h.indexOf("nflverse_game_id")]}#${f[h.indexOf("nflverse_play_id")]}`);
      if (!play) continue;
      const T = (c: string) => f[h!.indexOf(c)] === "TRUE";
      const pa = T("is_play_action");
      if (play.rec) {
        if (T("is_catchable_ball")) add(play.rec, "catchable", play.w);
        if (T("is_contested_ball")) add(play.rec, "contested", play.w);
        if (pa) add(play.rec, "paTgt", play.w);
      }
      if (play.qb) {
        const d = ((qbDb[play.qb] ??= {})[play.w] ??= { n: 0, pa: 0, oop: 0 });
        d.n++; if (pa) d.pa++; if (T("is_qb_out_of_pocket")) d.oop++;
      }
    }
    for (const [qb, wk] of Object.entries(qbDb)) for (const [w, d] of Object.entries(wk)) {
      if (d.n < 5) continue;
      put(qb, "paRate", w, Math.round((d.pa / d.n) * 100));
      put(qb, "oop", w, Math.round((d.oop / d.n) * 100));
    }
  } catch (e) { console.error("[lab] ftn charting", e instanceof Error ? e.message : e); }
}

/** Cached extra usage keyed by ESPN id; refreshes in the background of a request when stale. */
export async function readUsageExtra(season: number): Promise<Record<string, UsageExtra>> {
  const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
  const { data } = await db.from("lab_usage_extra").select("players, fetched_at").eq("season", season).maybeSingle();
  const cached = (data?.players ?? {}) as unknown as Record<string, UsageExtra>;
  // Rebuild early once when the cached copy predates the depth stats (deep/end-zone targets).
  const current = Object.values(cached).some((p) => p.adv?.["deepTgt"] !== undefined);
  if (data && Date.now() - Date.parse(data.fetched_at) < FRESH && (current || Object.keys(cached).length === 0)) return cached;
  try {
    const r = await runJob(`lab-usage-extra-${season}`, 120_000, async () => {
      const players = await buildUsageExtra(season);
      if (Object.keys(players).length < 100) throw new Error("Incomplete nflverse data");
      await db.from("lab_usage_extra").upsert({ season, players: players as unknown as NonNullable<Json>, fetched_at: new Date().toISOString() });
      return players;
    });
    if (!r.skipped) return r.result;
    // Another request is already rebuilding. If our copy predates the depth
    // stats, wait for that rebuild (up to ~60 s) instead of handing back a copy
    // without them — the Lab would cache that for hours.
    if (!current) {
      const since = data?.fetched_at ?? "";
      for (let i = 0; i < 20; i += 1) {
        await new Promise((ok) => setTimeout(ok, 3000));
        const { data: next } = await db.from("lab_usage_extra").select("players, fetched_at").eq("season", season).maybeSingle();
        if (next && next.fetched_at !== since) return (next.players ?? {}) as unknown as Record<string, UsageExtra>;
      }
    }
    return cached;
  } catch (e) {
    console.error("[lab] usage extra failed", e instanceof Error ? e.message : e);
    return cached;
  }
}
