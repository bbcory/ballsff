import { scopeCompetition } from "./college-divisions";
import { sportConfig, type SportKey } from "./sports-config";
import { espnJson, espnJsonAny } from "./espn-http.server";
import { computeFightScore, computePlayScore, fightMethod, isClutch, sportFamily, stakesFromNote, type PlayStakes } from "./play-score";

/** Plays below this are not worth keeping in career history. */
const KEEP_PLAY = 2.5;
const KEEP_GAME = 4;
const PASS_GAMES = 6;

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

type QueueGame = { id: string; date: string; post: boolean; note: string; team: string; opp: string; stat: string };

function athleteUrls(sport: SportKey, id: string, suffix: string) {
  const path = `sports/${sportConfig(sport).path}/athletes/${encodeURIComponent(id)}${suffix}`;
  return [`https://site.web.api.espn.com/apis/common/v3/${path}`, `https://site.api.espn.com/apis/common/v3/${path}`];
}

const KEY_LABELS: Record<string, string[]> = {
  basketball: ["PTS", "REB", "AST"],
  football: ["YDS", "TD", "REC", "SACK", "INT"],
  baseball: ["H", "HR", "RBI", "K"],
  hockey: ["G", "A", "SV"],
  soccer: ["G", "A"],
  ufc: [],
};

type GameLog = {
  labels?: string[];
  events?: Record<string, { gameDate?: string; eventNote?: string; opponent?: { abbreviation?: string }; team?: { abbreviation?: string } }>;
  seasonTypes?: Array<{ displayName?: string; categories?: Array<{ events?: Array<{ eventId?: string; stats?: string[] }> }> }>;
};

async function listCareerGames(sport: SportKey, athleteId: string): Promise<QueueGame[]> {
  const stats = await espnJsonAny<{ categories?: Array<{ statistics?: Array<{ season?: { year?: number } }> }> }>(athleteUrls(sport, athleteId, "/stats")).catch(() => null);
  const years = [...new Set((stats?.categories ?? []).flatMap((c) => (c.statistics ?? []).map((s) => s.season?.year ?? 0)).filter((y) => y > 1990))].sort((a, b) => b - a);
  const seasons = years.length ? years : [0];
  const out = new Map<string, QueueGame>();
  const family = sportFamily(sport);
  for (let i = 0; i < seasons.length; i += 4) {
    const logs = await Promise.all(seasons.slice(i, i + 4).map((y) => espnJsonAny<GameLog>(athleteUrls(sport, athleteId, `/gamelog${y ? `?season=${y}` : ""}`)).catch(() => null)));
    for (const log of logs) {
      if (!log) continue;
      const labels = log.labels ?? [];
      for (const st of log.seasonTypes ?? []) {
        if (/preseason|all-star/i.test(st.displayName ?? "")) continue;
        const post = /post/i.test(st.displayName ?? "");
        for (const cat of st.categories ?? []) for (const row of cat.events ?? []) {
          const id = row.eventId;
          const ev = id ? log.events?.[id] : undefined;
          if (!id || !ev || out.has(id)) continue;
          const stat = KEY_LABELS[family]!.flatMap((l) => {
            const k = labels.indexOf(l);
            const v = k >= 0 ? row.stats?.[k] : undefined;
            return v && v !== "0" && v !== "-" ? [`${v} ${l}`] : [];
          }).join(" · ");
          out.set(id, { id, date: (ev.gameDate ?? "").slice(0, 10), post, note: ev.eventNote ?? "", team: ev.team?.abbreviation ?? "", opp: ev.opponent?.abbreviation ?? "", stat });
        }
      }
    }
  }
  const games = [...out.values()];
  const level = (g: QueueGame) => stakesFromNote(g.note, g.post).level;
  // Playoffs first (biggest stakes, newest), then regular seasons newest first.
  return games.sort((a, b) => Number(b.post) - Number(a.post) || level(b) - level(a) || b.date.localeCompare(a.date)).slice(0, 1200);
}

type RawPlay = {
  id?: string; sequenceNumber?: string; text?: string; type?: { text?: string };
  period?: { number?: number }; clock?: { displayValue?: string };
  homeScore?: number; awayScore?: number; scoringPlay?: boolean; scoreValue?: number;
  team?: { id?: string }; participants?: Array<{ type?: string; athlete?: { id?: string; displayName?: string } }>;
};
type Summary = {
  header?: { competitions?: Array<{ date?: string; competitors?: Array<{ homeAway?: string; team?: { id?: string; abbreviation?: string } }> }> };
  boxscore?: { players?: Array<{ statistics?: Array<{ athletes?: Array<{ athlete?: { id?: string; displayName?: string } }> }> }> };
  plays?: RawPlay[];
  drives?: { previous?: Array<{ plays?: RawPlay[] }> };
  winprobability?: Array<{ playId?: string; homeWinPercentage?: number }>;
};

const LEAD_ORDER = ["scorer", "receiver", "rusher", "returner", "interceptor", "passer", "kicker", "batter", "shooter"];

function leadAthlete(sport: SportKey, play: RawPlay) {
  const parts = (play.participants ?? []).filter((p) => p.athlete?.id && !/tackl|assist|pitcher|goalie|blocked/i.test(p.type ?? ""));
  if (sportFamily(sport) === "football") {
    parts.sort((a, b) => {
      const ia = LEAD_ORDER.indexOf((a.type ?? "").toLowerCase());
      const ib = LEAD_ORDER.indexOf((b.type ?? "").toLowerCase());
      return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
    });
  }
  return parts[0]?.athlete;
}

/** Grade one finished game for everyone in it. Returns false when the feed failed. */
async function gradeGame(sport: SportKey, game: QueueGame): Promise<boolean> {
  const summary = await espnJson<Summary>(`https://site.api.espn.com/apis/site/v2/sports/${sportConfig(sport).path}/summary?event=${encodeURIComponent(game.id)}`, { timeoutMs: 8000 }).catch(() => null);
  if (!summary?.header) return false;
  const comp = summary.header.competitions?.[0];
  const teams = new Map((comp?.competitors ?? []).map((c) => [c.team?.id ?? "", { code: c.team?.abbreviation ?? "", home: c.homeAway === "home" }]));
  const names = new Map<string, string>();
  for (const side of summary.boxscore?.players ?? []) for (const s of side.statistics ?? []) for (const a of s.athletes ?? []) if (a.athlete?.id) names.set(a.athlete.id, a.athlete.displayName ?? "");
  const plays = summary.plays ?? (summary.drives?.previous ?? []).flatMap((d) => d.plays ?? []);
  const wp = new Map((summary.winprobability ?? []).map((w) => [w.playId ?? "", w.homeWinPercentage ?? 0.5]));
  const stakes: PlayStakes = stakesFromNote(game.note, game.post);
  const gameDate = (comp?.date ?? game.date).slice(0, 10) || game.date;
  const season = Number(gameDate.slice(0, 4)) || null;
  const homeCode = [...teams.values()].find((t) => t.home)?.code ?? "";
  const awayCode = [...teams.values()].find((t) => !t.home)?.code ?? "";

  // Final go-ahead: the scoring play after which the winner never trailed or tied.
  let winnerSeq = "";
  {
    const last = plays[plays.length - 1];
    const finalMargin = (last?.homeScore ?? 0) - (last?.awayScore ?? 0);
    if (finalMargin !== 0) {
      let prevMargin = 0;
      for (const p of plays) {
        const m = (p.homeScore ?? 0) - (p.awayScore ?? 0);
        if (Math.sign(m) === Math.sign(finalMargin) && Math.sign(prevMargin) !== Math.sign(finalMargin)) winnerSeq = p.id ?? p.sequenceNumber ?? "";
        prevMargin = m;
      }
    }
  }

  type Scored = { seq: number; athleteId: string; name: string; team: string; opp: string; text: string; period: number; clock: string; home: number; away: number; score: number; tags: string[]; clutchPts: number };
  const scored: Scored[] = [];
  let prevHome = 0, prevAway = 0, prevWp = 0.5;
  plays.forEach((p, index) => {
    const home = p.homeScore ?? prevHome;
    const away = p.awayScore ?? prevAway;
    const curWp = wp.get(p.id ?? "") ?? prevWp;
    const athlete = leadAthlete(sport, p);
    const team = teams.get(p.team?.id ?? "");
    const period = p.period?.number ?? 0;
    const clock = p.clock?.displayValue ?? "";
    const result = computePlayScore({
      sport, text: p.text ?? "", playType: p.type?.text, isScoring: p.scoringPlay, scoreValue: p.scoreValue,
      period, clock, homeScore: home, awayScore: away, prevHome, prevAway,
      wpSwing: wp.size ? Math.abs(curWp - prevWp) : null, stakes,
      gameWinner: Boolean(winnerSeq) && (p.id ?? p.sequenceNumber) === winnerSeq && isClutch(sport, period, clock, prevHome - prevAway),
    });
    if (athlete?.id && team) {
      const clutchPts = p.scoringPlay && isClutch(sport, period, clock, prevHome - prevAway) ? (p.scoreValue ?? 1) : 0;
      scored.push({
        seq: Number(p.sequenceNumber ?? index), athleteId: athlete.id, name: athlete.displayName || names.get(athlete.id) || "",
        team: team.code, opp: team.home ? awayCode : homeCode, text: p.text ?? "", period, clock, home, away,
        score: result.score, tags: result.tags, clutchPts,
      });
    }
    prevHome = home; prevAway = away; prevWp = curWp;
  });

  const db = await admin();
  const keep = scored.filter((s) => s.score >= KEEP_PLAY);
  if (keep.length) {
    const rows = keep.map((s) => ({
      sport, competition: "", game_id: game.id, sequence: s.seq, game_date: gameDate, season, athlete_id: s.athleteId,
      athlete_name: s.name, team_code: s.team, opponent_code: s.opp, text: s.text.slice(0, 400),
      period_label: periodLabel(sport, s.period), clock: s.clock, home_score: s.home, away_score: s.away,
      play_score: s.score, stakes_label: stakes.label ?? "", is_postseason: game.post, tags: s.tags,
    }));
    await db.from("scored_plays").upsert(rows, { onConflict: "sport,competition,game_id,sequence" });
  }

  // Signature games: aggregate each athlete's plays.
  const byAthlete = new Map<string, Scored[]>();
  for (const s of scored) byAthlete.set(s.athleteId, [...(byAthlete.get(s.athleteId) ?? []), s]);
  const sig: Array<{ sport: string; competition: string; game_id: string; athlete_id: string; athlete_name: string; team_code: string; opponent_code: string; game_date: string; season: number | null; title: string; summary: string; stat_line: string; moment_score: number; stakes_label: string; is_postseason: boolean; tags: string[] }> = [];
  const mult = [1, 1.12, 1.22, 1.35][stakes.level]! + (stakes.elimination && stakes.level ? 0.08 : 0);
  const family = sportFamily(sport);
  for (const [athleteId, list] of byAthlete) {
    const top = [...list].sort((a, b) => b.score - a.score).slice(0, 5);
    const sumTop = top.reduce((t, s) => t + s.score, 0);
    const clutchPts = list.reduce((t, s) => t + s.clutchPts, 0);
    const winner = list.some((s) => s.tags.includes("game-winner"));
    const clutchBar = family === "basketball" ? 8 : family === "football" ? 7 : 2;
    const raw = (sumTop * 0.28 + (clutchPts >= clutchBar ? 1.5 + clutchPts * 0.08 : 0) + (winner ? 1.5 : 0)) * mult;
    const score = Math.round(Math.min(10, raw) * 10) / 10;
    if (score < KEEP_GAME) continue;
    const first = list[0]!;
    const round = stakes.label ? stakes.label.replace(/\s*-\s*/, " · ") : "";
    const title = winner ? "Game-winner" : clutchPts >= clutchBar ? (stakes.level ? "Playoff clutch takeover" : "Clutch takeover") : stakes.level >= 3 ? "Finals performance" : stakes.level ? "Playoff performance" : "Big game";
    const summaryText = [
      clutchPts >= clutchBar && family === "basketball" ? `${clutchPts} points in crunch time` : "",
      winner ? "Scored the go-ahead play that held up" : "",
      (() => { const n = list.filter((s) => s.score >= 4).length; return n ? `${n} big play${n === 1 ? "" : "s"} vs ${first.opp}` : ""; })(),
    ].filter(Boolean).join(" · ");
    sig.push({
      sport, competition: "", game_id: game.id, athlete_id: athleteId, athlete_name: first.name, team_code: first.team, opponent_code: first.opp,
      game_date: gameDate, season, title, summary: summaryText, stat_line: "", moment_score: score, stakes_label: round,
      is_postseason: game.post, tags: [...new Set(list.flatMap((s) => s.tags))],
    });
  }
  if (sig.length) await db.from("signature_games").upsert(sig, { onConflict: "sport,competition,game_id,athlete_id" });
  await db.from("graded_games").upsert({ sport, competition: "", game_id: game.id, play_count: plays.length, graded_at: new Date().toISOString() }, { onConflict: "sport,competition,game_id" });
  return true;
}

function periodLabel(sport: SportKey, period: number) {
  const fam = sportFamily(sport);
  if (fam === "baseball") return `Inn ${period}`;
  if (fam === "hockey") return period > 3 ? "OT" : `P${period}`;
  if (fam === "basketball") return sport === "ncaam" ? (period > 2 ? "OT" : `H${period}`) : period > 4 ? "OT" : `Q${period}`;
  if (fam === "football") return period > 4 ? "OT" : `Q${period}`;
  if (fam === "soccer") return `H${period}`;
  return `R${period}`;
}

export type BackfillStatus = { status: string; total: number; done: number };

/** UFC: grade every fight in one pass (no play-by-play; whole fights are scored). */
async function advanceUfcCareer(athleteId: string, force = false): Promise<BackfillStatus> {
  const db = await admin();
  const { data: row } = await db.from("player_moment_backfill").select("status,total,done,lease_until,updated_at,listed_at").eq("sport", "ufc").eq("athlete_id", athleteId).maybeSingle();
  // Re-check finished fighters every 3 hours so new fights show up quickly.
  const fresh = row?.listed_at && new Date(row.listed_at) > new Date("2026-10-03T21:00:00Z") && row?.updated_at && Date.now() - new Date(row.updated_at).getTime() < 3 * 3_600_000;
  if (!force && row?.status === "done" && fresh) return { status: "done", total: row.total, done: row.done };
  if (row?.lease_until && new Date(row.lease_until) > new Date()) return { status: "running", total: row.total, done: row.done };
  await db.from("player_moment_backfill").upsert({ sport: "ufc", athlete_id: athleteId, lease_until: new Date(Date.now() + 60_000).toISOString(), status: "running", queue: [], total: 0, done: 0, updated_at: new Date().toISOString() }, { onConflict: "sport,athlete_id" });
  const { getUfcFightLog, getUfcFighter, getUfcFightStats } = await import("./ufc.server");
  const [fights, fighter] = await Promise.all([getUfcFightLog(athleteId, 60, force), getUfcFighter(athleteId).catch(() => null)]);
  const name = fighter?.name ?? "";
  const plays: Record<string, unknown>[] = [];
  const sig: Record<string, unknown>[] = [];
  const statPairs = await Promise.all(fights.map(async (f) => f.compRef && f.result !== "-"
    ? Promise.all([getUfcFightStats(f.compRef, athleteId).catch(() => null), getUfcFightStats(f.compRef, f.opponentId).catch(() => null)])
    : [null, null] as const));
  for (const [fi, f] of fights.entries()) {
    if (f.result === "-") continue;
    const [meStats, oppStats] = statPairs[fi]!;
    const blob = `${f.weightClass} ${f.event} ${f.methodDetail}`;
    const title = f.titleFight ?? /title|championship|belt/i.test(blob);
    const res = computeFightScore({ result: f.result, method: f.method, round: f.round ?? null, time: f.time, scheduledRounds: f.rounds ?? null, title, me: meStats, opp: oppStats });
    const date = (f.date ?? "").slice(0, 10);
    const season = Number(date.slice(0, 4)) || null;
    const opp = f.opponent || "Opponent";
    const verb = f.result === "W" ? "def." : f.result === "L" ? "lost to" : "drew with";
    const text = `${verb} ${opp} by ${f.methodDetail || f.method || "decision"}${f.event ? ` · ${f.event}` : ""}`;
    const stakes = title ? "Title fight" : (f.rounds ?? 3) >= 5 ? "Main event" : "";
    if (res.score >= KEEP_PLAY) plays.push({
      sport: "ufc", competition: "", game_id: f.id, sequence: Number(athleteId) % 2_000_000_000, game_date: date, season, athlete_id: athleteId,
      athlete_name: name, team_code: "", opponent_code: opp, text: text.slice(0, 400), period_label: f.round ? `R${f.round}` : "", clock: f.time,
      home_score: null, away_score: null, play_score: res.score, stakes_label: stakes, is_postseason: title, tags: res.tags,
    });
    if (f.result === "W" && res.score >= 6) {
      const kind = fightMethod(f.method);
      const fightTitle = title ? (kind === "ko" || kind === "sub" ? "Title-winning finish" : "Title fight win") : res.tags.includes("comeback") ? (kind === "ko" || kind === "sub" ? "Comeback finish" : "Comeback win") : res.tags.includes("war") ? "Five-star war" : res.tags.includes("first-minute finish") ? "Instant finish" : kind === "ko" ? "Knockout win" : kind === "sub" ? "Submission win" : "Big win";
      sig.push({
        sport: "ufc", competition: "", game_id: f.id, athlete_id: athleteId, athlete_name: name, team_code: "", opponent_code: opp,
        game_date: date, season, title: fightTitle, summary: [f.methodDetail || f.method, f.round ? `R${f.round}${f.time ? ` ${f.time}` : ""}` : "", meStats && oppStats ? `${meStats.sigLanded}-${oppStats.sigLanded} sig. strikes` : "", meStats?.kd ? `${meStats.kd} KD` : "", f.weightClass].filter(Boolean).join(" · "),
        stat_line: f.event, moment_score: res.score, stakes_label: stakes, is_postseason: title, tags: res.tags,
      });
    }
  }
  // sequence must be unique per fight row; each fighter gets their own row.
  if (plays.length) await db.from("scored_plays").upsert(plays as never, { onConflict: "sport,competition,game_id,sequence" });
  if (sig.length) await db.from("signature_games").upsert(sig as never, { onConflict: "sport,competition,game_id,athlete_id" });
  await db.from("player_moment_backfill").update({ status: "done", total: fights.length, done: fights.length, lease_until: null, listed_at: new Date().toISOString(), updated_at: new Date().toISOString() }).eq("sport", "ufc").eq("athlete_id", athleteId);
  return { status: "done", total: fights.length, done: fights.length };
}

/**
 * Grade a UFC fight the moment it goes final, for both fighters, so Moments are
 * ready before anyone opens a profile. Marks the bout in graded_games only once
 * the fighter's log actually includes it, so a lagging feed retries next time.
 */
export async function gradeUfcFinal(fightId: string, fighterIds: string[]): Promise<boolean> {
  const db = await admin();
  const { data: done } = await db.from("graded_games").select("game_id").eq("sport", "ufc").eq("competition", "").eq("game_id", fightId).maybeSingle();
  if (done) return true;
  const { getUfcFightLog } = await import("./ufc.server");
  let found = false;
  for (const id of fighterIds.slice(0, 2)) {
    await advanceUfcCareer(id, true).catch(() => null);
    const log = await getUfcFightLog(id, 60).catch(() => []);
    if (log.some((f) => f.id === fightId && f.result !== "-")) found = true;
  }
  if (found) await db.from("graded_games").upsert({ sport: "ufc", competition: "", game_id: fightId, play_count: 1, graded_at: new Date().toISOString() }, { onConflict: "sport,competition,game_id" });
  return found;
}

/** One bounded pass of career grading for a player, guarded by a lease. */
export async function advanceCareer(sport: SportKey, athleteId: string): Promise<BackfillStatus> {
  if (sport === "ufc") return advanceUfcCareer(athleteId);
  const db = await admin();
  const now = new Date();
  const { data: row } = await db.from("player_moment_backfill").select("*").eq("sport", sport).eq("athlete_id", athleteId).maybeSingle();
  if (row?.status === "done") return { status: "done", total: row.total, done: row.done };
  if (row?.lease_until && new Date(row.lease_until) > now) return { status: "running", total: row.total, done: row.done };
  const lease = new Date(now.getTime() + 45_000).toISOString();
  await db.from("player_moment_backfill").upsert({ sport, athlete_id: athleteId, lease_until: lease, status: "running", updated_at: now.toISOString(), queue: row?.queue ?? [], total: row?.total ?? 0, done: row?.done ?? 0, listed_at: row?.listed_at ?? null }, { onConflict: "sport,athlete_id" });

  let queue = (row?.queue as QueueGame[] | undefined) ?? [];
  let done = row?.done ?? 0;
  if (!row?.listed_at) {
    queue = await listCareerGames(sport, athleteId);
    done = 0;
  }
  // Skip games another player's pass already graded.
  const slice = queue.slice(done, done + 60);
  const { data: graded } = slice.length
    ? await db.from("graded_games").select("game_id").eq("sport", sport).eq("competition", "").in("game_id", slice.map((g) => g.id))
    : { data: [] };
  const gradedSet = new Set((graded ?? []).map((g) => g.game_id));
  const todo: QueueGame[] = [];
  let cursor = done;
  while (cursor < queue.length && todo.length < PASS_GAMES && cursor < done + 60) {
    const g = queue[cursor]!;
    if (!gradedSet.has(g.id)) todo.push(g);
    cursor++;
  }
  await Promise.all(todo.map((g) => gradeGame(sport, g).catch(() => false)));
  // Attach this player's own box line to their signature games.
  for (const g of todo.concat(slice.filter((g) => gradedSet.has(g.id)).slice(0, 20))) {
    if (g.stat) await db.from("signature_games").update({ stat_line: g.stat }).eq("sport", sport).eq("game_id", g.id).eq("athlete_id", athleteId);
  }
  done = cursor;
  const status = done >= queue.length ? "done" : "pending";
  await db.from("player_moment_backfill").update({ queue, total: queue.length, done, status, lease_until: null, listed_at: row?.listed_at ?? now.toISOString(), updated_at: new Date().toISOString() }).eq("sport", sport).eq("athlete_id", athleteId);
  return { status, total: queue.length, done };
}

export type CareerPlay = { id: string; gameId: string; date: string; text: string; score: number; team: string; opp: string; when: string; stakes: string; post: boolean; tags: string[]; homeScore: number | null; awayScore: number | null };
export type SignatureGame = { id: string; gameId: string; date: string; title: string; summary: string; statLine: string; score: number; stakes: string; team: string; opp: string; post: boolean; tags: string[] };

export async function readCareer(sport: SportKey, athleteId: string, filter: "all" | "post" | "reg" | "season") {
  const db = await admin();
  const season = new Date().getFullYear();
  let plays = db.from("scored_plays").select("*").eq("sport", sport).eq("athlete_id", athleteId).order("play_score", { ascending: false }).limit(10);
  let games = db.from("signature_games").select("*").eq("sport", sport).eq("athlete_id", athleteId).order("moment_score", { ascending: false }).limit(10);
  if (filter === "post") { plays = plays.eq("is_postseason", true); games = games.eq("is_postseason", true); }
  if (filter === "reg") { plays = plays.eq("is_postseason", false); games = games.eq("is_postseason", false); }
  if (filter === "season") { plays = plays.gte("game_date", `${season - 1}-08-01`); games = games.gte("game_date", `${season - 1}-08-01`); }
  const [p, g, b] = await Promise.all([plays, games, db.from("player_moment_backfill").select("status,total,done").eq("sport", sport).eq("athlete_id", athleteId).maybeSingle()]);
  return {
    status: (b.data ?? { status: "new", total: 0, done: 0 }) as BackfillStatus,
    plays: (p.data ?? []).map((r): CareerPlay => ({ id: r.id, gameId: r.game_id, date: r.game_date, text: r.text, score: Number(r.play_score), team: r.team_code, opp: r.opponent_code, when: [r.period_label, r.clock].filter(Boolean).join(" · "), stakes: r.stakes_label, post: r.is_postseason, tags: r.tags ?? [], homeScore: r.home_score, awayScore: r.away_score })),
    games: (g.data ?? []).map((r): SignatureGame => ({ id: r.id, gameId: r.game_id, date: r.game_date, title: r.title, summary: r.summary, statLine: r.stat_line, score: Number(r.moment_score), stakes: r.stakes_label, team: r.team_code, opp: r.opponent_code, post: r.is_postseason, tags: r.tags ?? [] })),
  };
}

export type DayTopPlay = { sport: SportKey; gameId: string; competition: string; athleteId: string; athleteName: string; team: string; text: string; score: number; when: string; tags: string[] };

/** Best plays across every sport in roughly the last day of live action. */
export async function topPlaysToday(sport?: SportKey, competition = ""): Promise<DayTopPlay[]> {
  const db = await admin();
  const since = new Date(Date.now() - 20 * 3600_000).toISOString();
  let query = db.from("game_plays")
    .select("sport,competition,external_game_id,sequence,period,clock,period_label,team,play_type,text,is_scoring,is_turnover,home_score,away_score,score_value,athlete_id,athlete_name")
    .gte("created_at", since).not("athlete_id", "is", null).or("is_scoring.eq.true,is_turnover.eq.true");
  // A specific league only sees its own moments.
  if (sport) query = query.eq("sport", sport).eq("competition", scopeCompetition(sport, competition));
  const { data } = await query
    .order("created_at", { ascending: false }).limit(2500);
  const out: DayTopPlay[] = [];
  for (const r of data ?? []) {
    const playSport = r.sport as SportKey;
    const res = computePlayScore({ sport: playSport, text: r.text, playType: r.play_type, isScoring: r.is_scoring, isTurnover: r.is_turnover, scoreValue: r.score_value, period: r.period, clock: r.clock, homeScore: r.home_score, awayScore: r.away_score, prevHome: r.home_score, prevAway: r.away_score });
    if (res.score < 3) continue;
    out.push({ sport: playSport, gameId: r.external_game_id, competition: r.competition, athleteId: r.athlete_id ?? "", athleteName: r.athlete_name ?? "", team: r.team, text: r.text, score: res.score, when: [r.period_label, r.clock].filter(Boolean).join(" · "), tags: res.tags });
  }
  return out.sort((a, b) => b.score - a.score).slice(0, 12);
}
