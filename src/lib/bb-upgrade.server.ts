/**
 * BB Score v2 upgrade: calibrate, then re-grade every stored game and move
 * everything that copied a BB Score onto the new numbers.
 *
 *   1. Calibrate (per sport): re-score recent stored lines with the v2 engine,
 *      build a curve per position group from the real distribution
 *      (CALIBRATION_TARGETS) and opponent defense factors; saved to site_settings.
 *   2. Re-grade (per sport, in batches): every player_game_scores row below
 *      BB_VERSION gets its v2 score, and the same batch updates Set Card prints,
 *      Moment drops, Card XP (bb_regrade_xp keeps XP differences exact), Pick 5
 *      selections and entry totals, and re-marks mini games for recent days.
 *
 * State lives in site_settings (bb_upgrade_v2). Runs from the owner's BB Score
 * page and a small slice on every refresh-grading run until it's done.
 */
import { pagedQuery } from "@/lib/paged-read";
import {
  BB_SPORTS,
  BB_VERSION,
  calibrateCurve,
  computeBBScore,
  computeImpact,
  positionGroup,
  type BBCurves,
  type BBSport,
  type BBStats,
} from "./bb-score";
import { CURVES_KEY, OPPONENT_KEY, loadCalibration, type OpponentFactors } from "./bb-score.server";
import { SPORT_XP_SCALE, XP_BOOSTS, type CardSport } from "./cards";

/* eslint-disable @typescript-eslint/no-explicit-any */

async function admin(): Promise<any> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

const STATE_KEY = "bb_upgrade_v2";
const CAL_PAGES = 25;
const PAGE = 1000;
const REGRADE_BATCH = 400;

export interface UpgradeState {
  status: "idle" | "calibrating" | "regrading" | "done" | "paused";
  queue: string[];
  calibrated: string[];
  regraded: Record<string, number>;
  remaining: Record<string, number>;
  groups: Record<string, number>;
  startedAt: string;
  finishedAt: string;
  lastError: string;
}

const EMPTY: UpgradeState = { status: "idle", queue: [], calibrated: [], regraded: {}, remaining: {}, groups: {}, startedAt: "", finishedAt: "", lastError: "" };

async function getSetting<T>(db: any, key: string, fallback: T): Promise<T> {
  const { data } = await db.from("site_settings").select("value").eq("key", key).maybeSingle();
  return (data?.value ?? fallback) as T;
}
async function setSetting(db: any, key: string, value: unknown) {
  const { error } = await db.from("site_settings").upsert({ key, value, updated_at: new Date().toISOString() }, { onConflict: "key" });
  if (error) throw error;
}

export async function upgradeStatus(): Promise<UpgradeState & { ready: boolean }> {
  const db = await admin();
  const [state, cal] = await Promise.all([getSetting<UpgradeState>(db, STATE_KEY, EMPTY), loadCalibration(true)]);
  return { ...EMPTY, ...state, ready: cal.v2 };
}

export async function startUpgrade(restart = false) {
  const db = await admin();
  const cal = await loadCalibration(true);
  if (!cal.v2) throw new Error("BB_V2_NOT_READY");
  const prev = await getSetting<UpgradeState>(db, STATE_KEY, EMPTY);
  if (!restart && (prev.status === "calibrating" || prev.status === "regrading")) return upgradeStatus();
  if (restart) {
    // Send every row back through the re-grade.
    for (const sport of BB_SPORTS) await db.from("player_game_scores").update({ bb_version: 1 }).eq("sport", sport).eq("bb_version", BB_VERSION);
  }
  await setSetting(db, STATE_KEY, { ...EMPTY, status: "calibrating", queue: [...BB_SPORTS], startedAt: new Date().toISOString() });
  return upgradeStatus();
}

export async function pauseUpgrade(paused: boolean) {
  const db = await admin();
  const s = await getSetting<UpgradeState>(db, STATE_KEY, EMPTY);
  const next: UpgradeState["status"] = paused ? "paused" : s.queue.length ? "calibrating" : "regrading";
  await setSetting(db, STATE_KEY, { ...s, status: next });
  return upgradeStatus();
}

/* ---------------------------------------------------------------- context */

interface GameCtx { home: string; away: string; homeScore: number; awayScore: number; final: boolean; period: number }

async function gameContext(db: any, sport: string, ids: string[]): Promise<Map<string, GameCtx>> {
  const out = new Map<string, GameCtx>();
  const uniq = [...new Set(ids)];
  for (let i = 0; i < uniq.length; i += 200) {
    const { data } = await db.from("sport_games").select("external_id, home_code, away_code, home_score, away_score, status, period").eq("sport", sport).in("external_id", uniq.slice(i, i + 200));
    for (const g of (data ?? []) as any[]) {
      out.set(String(g.external_id), { home: g.home_code ?? "", away: g.away_code ?? "", homeScore: Number(g.home_score ?? 0), awayScore: Number(g.away_score ?? 0), final: g.status === "post", period: Number(g.period ?? 0) });
    }
  }
  return out;
}

function ctxFor(row: any, g: GameCtx | undefined) {
  if (!g) return { opp: "", ctx: { position: String(row.position ?? "") } };
  const isHome = row.team_code === g.home;
  const team = isHome ? g.homeScore : g.awayScore, opp = isHome ? g.awayScore : g.homeScore;
  const lev = Number((row.components ?? {}).leverage ?? 0);
  return {
    opp: isHome ? g.away : g.home,
    ctx: { won: g.final ? team > opp : null, margin: team - opp, periods: g.final ? g.period || undefined : undefined, position: String(row.position ?? ""), ...(lev ? { leverage: lev } : {}) },
  };
}

/* ------------------------------------------------------------- calibration */

/** Build curves + opponent factors for one sport from its most recent stored lines. */
export async function calibrateSport(sport: BBSport) {
  const db = await admin();
  const impacts = new Map<string, number[]>();
  const allowed = new Map<string, { sum: number; n: number }>();
  const groupMean = new Map<string, { sum: number; n: number }>();
  for (let page = 0; page < CAL_PAGES; page += 1) {
    const { data, error } = await db.from("player_game_scores")
      .select("external_game_id, team_code, position, stat_line, components, is_final")
      .eq("sport", sport).eq("is_final", true)
      .order("game_date", { ascending: false }).order("id", { ascending: true })
      .range(page * PAGE, page * PAGE + PAGE - 1);
    if (error) throw error;
    const rows = (data ?? []) as any[];
    if (!rows.length) break;
    const games = await gameContext(db, sport, rows.map((r) => String(r.external_game_id)));
    for (const r of rows) {
      const stats = (r.stat_line ?? {}) as BBStats;
      const { opp, ctx } = ctxFor(r, games.get(String(r.external_game_id)));
      const { impact } = computeImpact(sport, stats, ctx);
      if (!(impact > 0)) continue;
      const group = positionGroup(sport, stats, ctx.position);
      (impacts.get(group) ?? impacts.set(group, []).get(group)!).push(impact);
      if (opp) {
        const k = `${opp}|${group}`;
        const a = allowed.get(k) ?? { sum: 0, n: 0 }; a.sum += impact; a.n += 1; allowed.set(k, a);
      }
      const m = groupMean.get(group) ?? { sum: 0, n: 0 }; m.sum += impact; m.n += 1; groupMean.set(group, m);
    }
    if (rows.length < PAGE) break;
  }

  const curves: BBCurves = {};
  const counts: Record<string, number> = {};
  for (const [group, list] of impacts) {
    counts[`${sport}:${group}`] = list.length;
    const c = calibrateCurve(list);
    if (c) curves[`${sport}:${group}`] = c;
  }
  // Opponent factors: a defense that allows less than average makes a line worth more (shrunk toward 1 on small samples).
  const opponent: Record<string, Record<string, number>> = {};
  for (const [k, a] of allowed) {
    const [team, group] = k.split("|") as [string, string];
    const mean = groupMean.get(group);
    if (!mean || mean.n < 200 || a.n < 15) continue;
    const league = mean.sum / mean.n, theirs = a.sum / a.n;
    const shrink = a.n / (a.n + 40);
    const f = 1 + ((league - theirs) / league) * 0.5 * shrink;
    (opponent[team] ??= {})[group] = Math.round(Math.max(0.94, Math.min(1.06, f)) * 1000) / 1000;
  }

  const [allCurves, allOpp] = await Promise.all([getSetting<BBCurves>(db, CURVES_KEY, {}), getSetting<OpponentFactors>(db, OPPONENT_KEY, {})]);
  for (const k of Object.keys(allCurves)) if (k.startsWith(`${sport}:`)) delete allCurves[k];
  await setSetting(db, CURVES_KEY, { ...allCurves, ...curves });
  await setSetting(db, OPPONENT_KEY, { ...allOpp, [sport]: opponent });
  await loadCalibration(true);
  return { curves: Object.keys(curves).length, counts };
}

/* ---------------------------------------------------------------- regrade */

const XP_MULT = (boosts: string[]) => (boosts.includes("playoffs") ? XP_BOOSTS.playoffs : 1) * (boosts.includes("primetime") ? XP_BOOSTS.primetime : 1) * (boosts.includes("lineup") ? XP_BOOSTS.lineup : 1);

/** New XP for a logged game when its BB Score changes (boosts and Multiplier bonus kept). */
export function regradedXp(sport: CardSport, oldBb: number, newBb: number, oldXp: number, boosts: string[]): number {
  const mult = XP_MULT(boosts);
  const mil = boosts.includes("milestone") ? XP_BOOSTS.milestone : 0;
  const scale = SPORT_XP_SCALE[sport];
  const plain = (Math.max(0, oldBb) * mult + mil) * scale;
  const bonus = boosts.includes("multiplier") ? Math.max(0, oldXp - plain) : 0;
  return Math.round(((Math.max(0, newBb) * mult + mil) * scale + bonus) * 10) / 10;
}

/** Re-grade one batch for a sport. Returns rows done (0 = sport finished). */
export async function regradeBatch(sport: BBSport, limit = REGRADE_BATCH): Promise<number> {
  const db = await admin();
  const cal = await loadCalibration();
  const { data, error } = await db.from("player_game_scores")
    .select("id, sport, external_game_id, game_date, athlete_id, athlete_name, team_code, position, role, stat_line, components, headline, is_final, bb_score")
    .eq("sport", sport).lt("bb_version", BB_VERSION).order("id", { ascending: true }).limit(limit);
  if (error) throw error;
  const rows = (data ?? []) as any[];
  if (!rows.length) return 0;
  const games = await gameContext(db, sport, rows.map((r) => String(r.external_game_id)));
  const next = new Map<string, number>();
  const upserts = rows.map((r) => {
    const stats = (r.stat_line ?? {}) as BBStats;
    const { opp, ctx } = ctxFor(r, games.get(String(r.external_game_id)));
    const pre = computeBBScore(sport, stats, ctx);
    const res = computeBBScore(sport, stats, { ...ctx, opponent: cal.opponent?.[sport]?.[opp]?.[pre.group] });
    next.set(`${r.external_game_id}:${r.athlete_id}`, res.score);
    return {
      sport: r.sport, external_game_id: r.external_game_id, game_date: r.game_date, athlete_id: r.athlete_id, athlete_name: r.athlete_name,
      team_code: r.team_code, position: r.position, role: r.role, stat_line: stats, headline: r.headline, is_final: r.is_final,
      impact: res.impact, bb_score: res.score, components: res.components, bb_version: BB_VERSION, pos_group: res.group, updated_at: new Date().toISOString(),
    };
  });
  for (let i = 0; i < upserts.length; i += 200) {
    const { error: e } = await db.from("player_game_scores").upsert(upserts.slice(i, i + 200), { onConflict: "sport,external_game_id,athlete_id" });
    if (e) throw e;
  }
  await propagate(db, sport, next, rows).catch((e) => console.error("[bb-upgrade] propagate", e));
  return rows.length;
}

/** Move every copy of these scores (cards, moments, XP, picks, mini games). */
async function propagate(db: any, sport: BBSport, next: Map<string, number>, rows: any[]) {
  const gameIds = [...new Set(rows.map((r) => String(r.external_game_id)))];
  const athletes = new Set(rows.map((r) => String(r.athlete_id)));
  const score = (g: string, a: string) => next.get(`${g}:${a}`);

  for (let i = 0; i < gameIds.length; i += 100) {
    const part = gameIds.slice(i, i + 100);
    // Set Card prints (and the Duo partner's half).
    const { data: prints, error: pe } = await db.from("set_prints").select("id, external_game_id, athlete_id, partner_id").eq("sport", sport).in("external_game_id", part);
    const plain = pe ? ((await db.from("set_prints").select("id, external_game_id, athlete_id").eq("sport", sport).in("external_game_id", part)).data ?? []) : (prints ?? []);
    for (const p of plain as any[]) {
      const s = score(p.external_game_id, p.athlete_id);
      const ps = p.partner_id ? score(p.external_game_id, String(p.partner_id)) : undefined;
      if (s == null && ps == null) continue;
      await db.from("set_prints").update({ ...(s != null ? { bb_score: s } : {}), ...(ps != null ? { partner_bb_score: ps } : {}) }).eq("id", p.id);
    }
    // Moment drops.
    const { data: moments } = await db.from("card_moments").select("id, external_game_id, athlete_id").eq("sport", sport).in("external_game_id", part);
    for (const m of (moments ?? []) as any[]) {
      const s = score(m.external_game_id, m.athlete_id);
      if (s != null) await db.from("card_moments").update({ bb_score: s }).eq("id", m.id);
    }
    // Card XP.
    if (sport === "nba" || sport === "nfl") {
      const { data: logs } = await pagedQuery(db.from("card_xp_log").select("card_id, external_game_id, bb_score, xp, boosts").eq("sport", sport).in("external_game_id", part), 20000);
      const list = (logs ?? []) as any[];
      if (list.length) {
        const cardAthlete = new Map<string, string>();
        const ids = [...new Set(list.map((l) => String(l.card_id)))];
        for (let j = 0; j < ids.length; j += 200) {
          const { data: cards } = await db.from("user_cards").select("id, athlete_id").in("id", ids.slice(j, j + 200));
          for (const c of (cards ?? []) as any[]) cardAthlete.set(String(c.id), String(c.athlete_id));
        }
        const updates = list.flatMap((l) => {
          const a = cardAthlete.get(String(l.card_id));
          const s = a ? score(l.external_game_id, a) : undefined;
          if (s == null) return [];
          return [{ card_id: l.card_id, game_id: l.external_game_id, bb_score: s, xp: regradedXp(sport, Number(l.bb_score), s, Number(l.xp), (l.boosts ?? []) as string[]) }];
        });
        for (let j = 0; j < updates.length; j += 200) await db.rpc("bb_regrade_xp", { _rows: updates.slice(j, j + 200) });
      }
    }
    // Pick 5: selections and their entry totals (no result notifications).
    const { data: sels } = await db.from("daily_pick_selections").select("id, entry_id, athlete_id, external_game_id").in("external_game_id", part);
    const entries = new Set<string>();
    for (const sel of (sels ?? []) as any[]) {
      if (!athletes.has(String(sel.athlete_id))) continue;
      const s = score(sel.external_game_id, sel.athlete_id);
      if (s == null) continue;
      await db.from("daily_pick_selections").update({ bb_score: s }).eq("id", sel.id);
      entries.add(String(sel.entry_id));
    }
    for (const entryId of entries) {
      const { data: all } = await db.from("daily_pick_selections").select("bb_score").eq("entry_id", entryId);
      const total = ((all ?? []) as any[]).reduce((a, x) => a + Number(x.bb_score ?? 0), 0);
      await db.from("daily_pick_entries").update({ total_score: Math.round(total * 10) / 10, updated_at: new Date().toISOString() }).eq("id", entryId);
    }
  }
  // Mini games: re-mark recent finished days (the top-graded player can change).
  const days = [...new Set(rows.map((r) => String(r.game_date)))].filter((d) => d >= "2026-08-01");
  if (days.length) {
    const { gradeDay } = await import("./mini-games.server");
    for (const d of days) await gradeDay(sport as never, d).catch(() => null);
  }
}

async function remainingFor(db: any, sport: string): Promise<number> {
  const { count } = await db.from("player_game_scores").select("id", { count: "exact", head: true }).eq("sport", sport).lt("bb_version", BB_VERSION);
  return count ?? 0;
}

/** Work through the upgrade inside a time budget. Safe to call often. */
export async function runUpgradeBatch(budgetMs = 25_000) {
  const started = Date.now();
  const db = await admin();
  let state = { ...EMPTY, ...(await getSetting<UpgradeState>(db, STATE_KEY, EMPTY)) };
  if (state.status !== "calibrating" && state.status !== "regrading") return state;
  const save = async () => setSetting(db, STATE_KEY, state);
  try {
    while (Date.now() - started < budgetMs) {
      if (state.status === "calibrating") {
        const sport = state.queue[0] as BBSport | undefined;
        if (!sport) { state.status = "regrading"; await save(); continue; }
        const res = await calibrateSport(sport);
        state = { ...state, queue: state.queue.slice(1), calibrated: [...state.calibrated, sport], groups: { ...state.groups, ...res.counts } };
        await save();
        continue;
      }
      // Re-grade: sports in order, one batch at a time.
      let worked = false;
      for (const sport of BB_SPORTS) {
        if (Date.now() - started > budgetMs) break;
        const n = await regradeBatch(sport);
        if (!n) continue;
        worked = true;
        state.regraded = { ...state.regraded, [sport]: (state.regraded[sport] ?? 0) + n };
        await save();
      }
      if (!worked) {
        const remaining: Record<string, number> = {};
        for (const sport of BB_SPORTS) remaining[sport] = await remainingFor(db, sport);
        state = { ...state, remaining, status: Object.values(remaining).some((x) => x > 0) ? "regrading" : "done", finishedAt: new Date().toISOString() };
        await save();
        break;
      }
    }
    if (state.status === "regrading") {
      const remaining: Record<string, number> = {};
      for (const sport of BB_SPORTS) remaining[sport] = await remainingFor(db, sport);
      state.remaining = remaining;
      await save();
    }
  } catch (e) {
    state.lastError = e instanceof Error ? e.message.slice(0, 200) : "failed";
    await save();
  }
  return state;
}
