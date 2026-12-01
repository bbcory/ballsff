/**
 * Player Cards and Moments: server-only I/O.
 *
 * - awardCardXp: after games go final, adds each game's XP to every card of that
 *   player bought before kickoff (matched by athlete ID, never names). Applied
 *   once per card + game by card_log_xp, so repeated runs are safe.
 * - dropMoments: once every game on a sport's date is final, picks that night's
 *   biggest games (under the per-sport cap) and creates Moments: 5 claimable
 *   copies (claiming opens an hour later, for 24 hours) plus 5 copies in packs.
 * - Multiplier Cards placed on a card add bonus XP to its next logged game.
 * Both run from the refresh-grading hook right after BB Scores are harvested.
 */
import { pagedQuery } from "@/lib/paged-read";
import {
  CARD_SPORTS,
  MOMENT_CAP,
  MOMENT_COPIES,
  MOMENT_LABEL,
  MOMENT_OPEN_DELAY_HOURS,
  MOMENT_PRICE,
  MOMENT_WINDOW_HOURS,
  TIER_LABEL,
  cardSeason,
  gameXp,
  milestoneFor,
  momentRarity,
  ownedBeforeGame,
  pickMoments,
  slateSettled,
  tierFor,
  tierIndex,
  type CardSport,
  type MomentRarity,
} from "./cards";

/* eslint-disable @typescript-eslint/no-explicit-any */

async function admin(): Promise<any> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

function chunks<T>(rows: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < rows.length; i += size) out.push(rows.slice(i, i + size));
  return out;
}

const NOT_STARTER = new Set(["BN", "IR"]);

/* ---------------------------------------------------------------- XP job */

interface ScoreRow {
  athlete_id: string;
  external_game_id: string;
  game_date: string;
  bb_score: number;
  stat_line: Record<string, number> | null;
}

interface GameRow {
  external_id: string;
  start_time: string | null;
  season_type: string;
  broadcast: string;
  game_date: string;
  status: string;
  home_code: string;
  away_code: string;
  home_score: number;
  away_score: number;
}

export async function awardCardXp(dates: string[]) {
  const db = await admin();
  const out: Record<string, number> = {};
  for (const sport of CARD_SPORTS) {
    const { data: scoreData } = await pagedQuery(db
      .from("player_game_scores")
      .select("athlete_id, external_game_id, game_date, bb_score, stat_line")
      .eq("sport", sport)
      .eq("is_final", true)
      .in("game_date", dates), 4000);
    const scores = (scoreData ?? []) as ScoreRow[];
    if (!scores.length) continue;

    const ids = [...new Set(scores.map((s) => s.athlete_id))];
    const cards: Array<{ id: string; user_id: string; athlete_id: string; xp: number; acquired_at: string }> = [];
    for (const part of chunks(ids, 200)) {
      const { data } = await db.from("user_cards").select("id, user_id, athlete_id, xp, acquired_at").eq("sport", sport).in("athlete_id", part);
      cards.push(...((data ?? []) as typeof cards));
    }
    if (!cards.length) continue;

    const gameIds = [...new Set(scores.map((s) => s.external_game_id))];
    const { data: gameData } = await db
      .from("sport_games")
      .select("external_id, start_time, season_type, broadcast, game_date, status, home_code, away_code, home_score, away_score")
      .eq("sport", sport)
      .in("external_id", gameIds);
    const games = new Map<string, GameRow>(((gameData ?? []) as GameRow[]).map((g) => [g.external_id, g]));

    // Skip pairs already logged, so a normal run sends only new games.
    const done = new Set<string>();
    for (const part of chunks(cards.map((c) => c.id), 200)) {
      const { data } = await db.from("card_xp_log").select("card_id, external_game_id").in("card_id", part).in("external_game_id", gameIds);
      for (const r of data ?? []) done.add(`${r.card_id}:${r.external_game_id}`);
    }

    const byAthlete = new Map<string, ScoreRow[]>();
    for (const s of scores) (byAthlete.get(s.athlete_id) ?? byAthlete.set(s.athlete_id, []).get(s.athlete_id)!).push(s);

    const pending: Array<{ card: (typeof cards)[number]; score: ScoreRow }> = [];
    for (const card of cards) {
      for (const score of byAthlete.get(card.athlete_id) ?? []) {
        if (done.has(`${card.id}:${score.external_game_id}`)) continue;
        if (!ownedBeforeGame(card.acquired_at, games.get(score.external_game_id), score.game_date)) continue;
        pending.push({ card, score });
      }
    }
    if (!pending.length) continue;

    const starters = await lineupStarters(db, sport, [...new Set(pending.map((p) => p.card.user_id))], pending.map((p) => p.score), games);

    const { multiplierBonuses, markMultipliersUsed } = await import("./packs.server");
    const multi = await multiplierBonuses(db, sport, pending.map(({ card, score }) => ({
      cardId: card.id,
      gameId: score.external_game_id,
      startTime: games.get(score.external_game_id)?.start_time ?? null,
      gameDate: score.game_date,
      stats: score.stat_line ?? {},
    }))).catch((e) => { console.error("[cards] multipliers", e); return new Map<string, { xp: number; ids: string[] }>(); });

    const rows = pending.map(({ card, score }) => {
      const g = games.get(score.external_game_id);
      const res = gameXp({
        sport,
        bbScore: Number(score.bb_score),
        stats: score.stat_line ?? {},
        seasonType: g?.season_type,
        startTime: g?.start_time,
        broadcast: g?.broadcast,
        inLineup: starters.has(`${card.user_id}:${score.athlete_id}:${score.external_game_id}`),
      });
      const bonus = multi.get(`${card.id}:${score.external_game_id}`);
      return {
        card_id: card.id,
        game_id: score.external_game_id,
        sport,
        game_date: score.game_date,
        season: cardSeason(sport, score.game_date),
        bb_score: Number(score.bb_score),
        xp: bonus ? Math.round((res.xp + bonus.xp) * 10) / 10 : res.xp,
        boosts: bonus ? [...res.boosts, "multiplier"] : res.boosts,
        milestone: res.milestone ?? "",
      };
    });

    const applied: Array<{ card_id: string; before: number; after: number }> = [];
    for (const part of chunks(rows, 200)) {
      const { data, error } = await db.rpc("card_log_xp", { _rows: part });
      if (error) throw error;
      applied.push(...((data ?? []) as typeof applied));
    }
    out[sport] = applied.length;
    // Multipliers are spent only when their game's XP was actually applied.
    const appliedKeys = new Set(applied.map((a) => a.card_id));
    const spent = [...multi.entries()].filter(([key]) => appliedKeys.has(key.split(":")[0]!)).flatMap(([, v]) => v.ids);
    await markMultipliersUsed(db, spent).catch((e) => console.error("[cards] multipliers used", e));
    await notifyLevelUps(db, sport, cards, applied).catch((e) => console.error("[cards] level-up alerts", e));
    await payCardGames(db, sport, cards, rows, applied).catch((e) => console.error("[cards] card pay", e));
  }
  return out;
}

/**
 * Card Pay (card-pay.ts): every card whose game was newly applied earns BB Points
 * from that game's BB Score × its tier multiplier (tier before the game, Set
 * Card collection XP included), once per card + game, under the daily cap.
 * card_pay_award (0250) is the guard; before 0250 the old big-game payout runs.
 */
async function payCardGames(
  db: any,
  sport: CardSport,
  cards: Array<{ id: string; user_id: string; athlete_id: string }>,
  rows: Array<{ card_id: string; game_id: string; bb_score: number }>,
  applied: Array<{ card_id: string; before: number; after: number }>,
) {
  if (!applied.length) return;
  const { cardGamePay, normalizeCardPay } = await import("./card-pay");
  const { data: cfg } = await db.from("site_settings").select("value").eq("key", "card_pay").maybeSingle();
  const settings = normalizeCardPay(cfg?.value);
  if (!settings.on) return;
  const byId = new Map(cards.map((c) => [c.id, c]));
  // XP each card had before this run (the first applied row's "before").
  const before = new Map<string, number>();
  for (const a of applied) if (!before.has(a.card_id)) before.set(a.card_id, Number(a.before));
  const { collectionXpFor } = await import("./packs.server");
  const collection = await collectionXpFor(db, sport, [...before.keys()].map((id) => byId.get(id)!).filter(Boolean)).catch(() => new Map<string, number>());
  let legacy = false;
  for (const r of rows) {
    const card = byId.get(r.card_id);
    const xp = before.get(r.card_id);
    if (!card || xp === undefined) continue;
    const tier = tierFor(xp + (collection.get(`${card.user_id}:${card.athlete_id}`) ?? 0));
    const pay = cardGamePay(sport, Number(r.bb_score), tier, settings);
    if (!pay.total) continue;
    if (!legacy) {
      const { error } = await db.rpc("card_pay_award", { _uid: card.user_id, _card: card.id, _game: r.game_id, _amount: pay.total, _cap: settings.cap });
      if (!error) continue;
      // 0250 not applied yet: fall back to the old big-game payout for the rest of this run.
      if (!/card_pay_award|function|schema cache/i.test(String(error.message))) { console.error("[cards] card pay", error.message); continue; }
      legacy = true;
    }
    const { cardPayback } = await import("./points");
    const { awardOnce } = await import("./points.server");
    const amount = cardPayback(Number(r.bb_score));
    if (amount) await awardOnce(db, card.user_id, amount, "card_payback", "card_payback", `${r.card_id}:${r.game_id}`);
  }
}

/**
 * The morning Card Pay alert (7 AM Eastern or later, once per person per day):
 * what your cards earned yesterday and your top earner. Runs from refresh-reminders.
 */
export async function sendCardPayDigest(now = new Date()): Promise<{ sent: number; day: string } | null> {
  const { etDay, etHour, dayBefore } = await import("./card-pay");
  if (etHour(now) < 7) return null;
  const db = await admin();
  const day = dayBefore(etDay(now));
  const { once } = await import("./notify.server");
  if (!(await once(`card-pay-digest:${day}`))) return { sent: 0, day };
  // Yesterday in Eastern time is at most 25 hours wide; read a little either side and keep exact days.
  const from = new Date(Date.parse(`${day}T00:00:00Z`) - 6 * 3_600_000).toISOString();
  const to = new Date(Date.parse(`${day}T00:00:00Z`) + 31 * 3_600_000).toISOString();
  const rows: Array<{ user_id: string; amount: number; ref_id: string; created_at: string }> = [];
  for (let page = 0; page < 20; page += 1) {
    const { data } = await db.from("predict_ledger").select("user_id, amount, ref_id, created_at").eq("reason", "card_pay")
      .gte("created_at", from).lt("created_at", to).order("created_at", { ascending: true }).range(page * 1000, page * 1000 + 999);
    const got = (data ?? []) as typeof rows;
    rows.push(...got);
    if (got.length < 1000) break;
  }
  const per = new Map<string, { total: number; cards: Map<string, number> }>();
  for (const r of rows) {
    if (etDay(new Date(r.created_at)) !== day) continue;
    const e = per.get(r.user_id) ?? { total: 0, cards: new Map<string, number>() };
    const card = String(r.ref_id).split(":")[0] ?? "";
    e.total += Number(r.amount);
    e.cards.set(card, (e.cards.get(card) ?? 0) + Number(r.amount));
    per.set(r.user_id, e);
  }
  if (!per.size) return { sent: 0, day };
  const topIds = [...per.values()].map((e) => [...e.cards.entries()].sort((a, b) => b[1] - a[1])[0]?.[0]).filter((x): x is string => Boolean(x));
  const names = new Map<string, string>();
  for (const part of chunks([...new Set(topIds)], 200)) {
    const { data } = await db.from("user_cards").select("id, sport, athlete_id").in("id", part);
    const list = (data ?? []) as Array<{ id: string; sport: string; athlete_id: string }>;
    for (const sport of CARD_SPORTS) {
      const ids = list.filter((c) => c.sport === sport).map((c) => c.athlete_id);
      if (!ids.length) continue;
      const { data: ps } = await db.from("card_players").select("athlete_id, name").eq("sport", sport).in("athlete_id", ids);
      const n = new Map(((ps ?? []) as Array<{ athlete_id: string; name: string }>).map((p) => [p.athlete_id, p.name]));
      for (const c of list) if (c.sport === sport) names.set(c.id, n.get(c.athlete_id) ?? "");
    }
  }
  const { notify } = await import("./notify.server");
  let sent = 0;
  for (const [uid, e] of per) {
    if (e.total <= 0) continue;
    const top = [...e.cards.entries()].sort((a, b) => b[1] - a[1])[0];
    const who = top ? names.get(top[0]) : "";
    await notify([uid], "cards", {
      title: `Your cards earned ${e.total.toLocaleString()} BB Points`,
      body: who && top ? `${who} led the way with ${top[1].toLocaleString()}.` : "From last night's games.",
      path: "/cards?view=locker",
    }).catch(() => undefined);
    sent += 1;
  }
  return { sent, day };
}

/** Keys "user:athlete:game" for players in a starting slot of a lineup the user manages (owner or co-manager). */
async function lineupStarters(db: any, sport: CardSport, userIds: string[], scores: ScoreRow[], games: Map<string, GameRow>) {
  const hits = new Set<string>();
  if (!userIds.length) return hits;
  // Who manages each team: the owner plus any co-managers (team_managers).
  const teams: Array<{ id: string; league_id: string }> = [];
  const managers = new Map<string, Set<string>>();
  const addManager = (teamId: string, uid: string) => { const m = managers.get(teamId) ?? new Set<string>(); m.add(uid); managers.set(teamId, m); };
  for (const part of chunks(userIds, 200)) {
    const [{ data: owned }, { data: co }] = await Promise.all([
      db.from("teams_v2").select("id, owner_user_id, league_id").in("owner_user_id", part),
      db.from("team_managers").select("team_id, user_id").in("user_id", part),
    ]);
    for (const t of (owned ?? []) as Array<{ id: string; owner_user_id: string; league_id: string }>) { teams.push(t); addManager(t.id, t.owner_user_id); }
    const coRows = (co ?? []) as Array<{ team_id: string; user_id: string }>;
    for (const r of coRows) addManager(r.team_id, r.user_id);
    const missing = [...new Set(coRows.map((r) => r.team_id))].filter((id) => !teams.some((t) => t.id === id));
    if (missing.length) {
      const { data: coTeams } = await db.from("teams_v2").select("id, league_id").in("id", missing);
      teams.push(...((coTeams ?? []) as Array<{ id: string; league_id: string }>));
    }
  }
  if (!teams.length) return hits;
  const { data: leagues } = await db.from("leagues").select("id, sport").in("id", [...new Set(teams.map((t) => t.league_id))]);
  const sportLeagues = new Set(((leagues ?? []) as Array<{ id: string; sport: string }>).filter((l) => l.sport === sport).map((l) => l.id));
  const myTeams = teams.filter((t) => sportLeagues.has(t.league_id));
  if (!myTeams.length) return hits;
  const managersOf = new Map(myTeams.map((t) => [t.id, [...(managers.get(t.id) ?? [])]]));

  if (sport === "nba") {
    const dates = [...new Set(scores.map((s) => s.game_date))];
    const { data } = await db.from("daily_lineups").select("team_id, player_id, slot, lineup_date").in("team_id", [...managersOf.keys()]).in("lineup_date", dates);
    const started = new Set<string>();
    for (const r of data ?? []) if (!NOT_STARTER.has(String(r.slot))) for (const uid of managersOf.get(r.team_id) ?? []) started.add(`${uid}:${r.player_id}:${r.lineup_date}`);
    for (const s of scores) for (const uid of userIds) if (started.has(`${uid}:${s.athlete_id}:${s.game_date}`)) hits.add(`${uid}:${s.athlete_id}:${s.external_game_id}`);
    return hits;
  }

  // NFL: lineup for the game's fantasy week; slots point at nfl_players, linked by ESPN id.
  const gameIds = [...new Set(scores.map((s) => s.external_game_id))];
  const { data: nflGames } = await db.from("nfl_games").select("external_id, week").in("external_id", gameIds);
  const weekOf = new Map(((nflGames ?? []) as Array<{ external_id: string; week: number }>).map((g) => [g.external_id, g.week]));
  const weeks = [...new Set([...weekOf.values()])];
  if (!weeks.length) return hits;
  const { data: lineups } = await db.from("lineups").select("id, team_id, week").in("team_id", [...managersOf.keys()]).in("week", weeks);
  const lineupInfo = new Map(((lineups ?? []) as Array<{ id: string; team_id: string; week: number }>).map((l) => [l.id, l]));
  if (!lineupInfo.size) return hits;
  const slots: Array<{ lineup_id: string; player_id: string | null; slot_type: string }> = [];
  for (const part of chunks([...lineupInfo.keys()], 200)) {
    const { data } = await db.from("lineup_slots").select("lineup_id, player_id, slot_type").in("lineup_id", part);
    slots.push(...((data ?? []) as typeof slots));
  }
  const playerIds = [...new Set(slots.filter((s) => s.player_id && !NOT_STARTER.has(s.slot_type)).map((s) => s.player_id!))];
  const espnOf = new Map<string, string>();
  for (const part of chunks(playerIds, 200)) {
    const { data } = await db.from("nfl_players").select("id, espn_id").in("id", part);
    for (const p of data ?? []) if (p.espn_id) espnOf.set(p.id, String(p.espn_id));
  }
  const started = new Set<string>();
  for (const s of slots) {
    if (!s.player_id || NOT_STARTER.has(s.slot_type)) continue;
    const l = lineupInfo.get(s.lineup_id);
    const espn = espnOf.get(s.player_id);
    if (l && espn) for (const uid of managersOf.get(l.team_id) ?? []) started.add(`${uid}:${espn}:${l.week}`);
  }
  for (const s of scores) {
    const week = weekOf.get(s.external_game_id);
    if (week == null) continue;
    for (const uid of userIds) if (started.has(`${uid}:${s.athlete_id}:${week}`)) hits.add(`${uid}:${s.athlete_id}:${s.external_game_id}`);
  }
  void games;
  return hits;
}

async function notifyLevelUps(
  db: any,
  sport: CardSport,
  cards: Array<{ id: string; user_id: string; athlete_id: string }>,
  applied: Array<{ card_id: string; before: number; after: number }>,
) {
  if (!applied.length) return;
  const byId = new Map(cards.map((c) => [c.id, c]));
  // Net change per card across this run, with each owner's collection XP (Set Cards) included.
  const net = new Map<string, { before: number; after: number }>();
  for (const a of applied) {
    const cur = net.get(a.card_id);
    net.set(a.card_id, { before: cur ? cur.before : Number(a.before), after: Number(a.after) });
  }
  const { collectionXpFor } = await import("./packs.server");
  const collection = await collectionXpFor(db, sport, [...net.keys()].map((id) => byId.get(id)!).filter(Boolean));
  const ups: Array<{ card: (typeof cards)[number]; tier: ReturnType<typeof tierFor> }> = [];
  for (const [id, n] of net) {
    const card = byId.get(id);
    if (!card) continue;
    const extra = collection.get(`${card.user_id}:${card.athlete_id}`) ?? 0;
    const from = tierFor(n.before + extra);
    const to = tierFor(n.after + extra);
    if (tierIndex(to) > tierIndex(from)) ups.push({ card, tier: to });
  }
  if (!ups.length) return;
  const { data: players } = await db.from("card_players").select("athlete_id, name").eq("sport", sport).in("athlete_id", [...new Set(ups.map((u) => u.card.athlete_id))]);
  const nameOf = new Map(((players ?? []) as Array<{ athlete_id: string; name: string }>).map((p) => [p.athlete_id, p.name]));
  const { notify } = await import("./notify.server");
  for (const u of ups) {
    const name = nameOf.get(u.card.athlete_id) || "Your player";
    await notify([u.card.user_id], "cards", {
      title: `${name} reached ${TIER_LABEL[u.tier]}`,
      body: `Your ${name} card leveled up to ${TIER_LABEL[u.tier]}.`,
      path: "/cards",
    });
  }
}

/* ------------------------------------------------------------ Moment drops */

export async function dropMoments(dates: string[], now = new Date()) {
  const db = await admin();
  const out: Array<{ sport: string; date: string; dropped: number }> = [];
  for (const sport of CARD_SPORTS) {
    for (const date of dates) {
      const { data: ran } = await db.from("card_drop_runs").select("sport").eq("sport", sport).eq("game_date", date).maybeSingle();
      if (ran) continue;
      const { data: gameData } = await db
        .from("sport_games")
        .select("external_id, start_time, season_type, broadcast, game_date, status, home_code, away_code, home_score, away_score")
        .eq("sport", sport)
        .eq("game_date", date);
      const games = (gameData ?? []) as GameRow[];
      if (!games.length) continue;
      if (!slateSettled(games, now)) continue;

      const finals = new Map(games.filter((g) => g.status === "post").map((g) => [g.external_id, g]));
      // Wait until every final game has its BB Scores stored, so no big night is missed.
      if (finals.size) {
        const { data: graded } = await pagedQuery(db.from("player_game_scores").select("external_game_id").eq("sport", sport).eq("game_date", date).eq("is_final", true), 5000);
        const gradedGames = new Set(((graded ?? []) as Array<{ external_game_id: string }>).map((r) => r.external_game_id));
        const missing = [...finals.keys()].some((id) => !gradedGames.has(id));
        const overdue = now.getTime() > Date.parse(`${date}T12:00:00Z`) + 36 * 3_600_000;
        if (missing && !overdue) continue;
      }
      let dropped = 0;
      if (finals.size) dropped = await dropForSlate(db, sport, date, finals, now);
      await db.from("card_drop_runs").upsert({ sport, game_date: date, dropped }, { onConflict: "sport,game_date", ignoreDuplicates: true });
      out.push({ sport, date, dropped });
    }
  }
  return out;
}

async function dropForSlate(db: any, sport: CardSport, date: string, finals: Map<string, GameRow>, now: Date) {
  const cap = MOMENT_CAP[sport];
  let room = cap.count;
  if (cap.per === "week") {
    const since = new Date(Date.parse(`${date}T12:00:00Z`) - 6 * 86_400_000).toISOString().slice(0, 10);
    const { count } = await db.from("card_moments").select("id", { count: "exact", head: true }).eq("sport", sport).gte("game_date", since).lte("game_date", date);
    room -= count ?? 0;
  }
  if (room <= 0) return 0;

  const { data: scoreData } = await db
    .from("player_game_scores")
    .select("athlete_id, athlete_name, team_code, position, external_game_id, bb_score, headline, stat_line")
    .eq("sport", sport)
    .eq("game_date", date)
    .eq("is_final", true)
    .gte("bb_score", 80)
    .order("bb_score", { ascending: false })
    .limit(40);
  const rows = ((scoreData ?? []) as Array<ScoreRow & { athlete_name: string; team_code: string; position: string; headline: string }>)
    .filter((r) => finals.has(r.external_game_id));
  if (!rows.length) return 0;

  const season = cardSeason(sport, date);
  const { data: bestData } = await db
    .from("player_game_scores")
    .select("bb_score")
    .eq("sport", sport)
    .eq("is_final", true)
    .gte("game_date", seasonStart(sport, season))
    .lt("game_date", date)
    .order("bb_score", { ascending: false })
    .limit(1);
  const seasonBest = Number(bestData?.[0]?.bb_score ?? 0);

  const candidates = rows.flatMap((r) => {
    const milestone = milestoneFor(sport, r.stat_line ?? {});
    const rarity = momentRarity(Number(r.bb_score), milestone, seasonBest);
    return rarity ? [{ ...r, athleteId: r.athlete_id, gameId: r.external_game_id, score: Number(r.bb_score), rarity, milestone }] : [];
  });
  const picked = pickMoments(candidates, room);
  if (!picked.length) return 0;

  // Claiming opens an hour after the drop is created; owners hear about it now.
  const opens = now.getTime() + MOMENT_OPEN_DELAY_HOURS * 3_600_000;
  // Full names (box scores carry "S. Gilgeous-Alexander"), matched by athlete ID.
  const { fullNamesFor } = await import("./packs.server");
  const { bestName } = await import("./packs");
  const fullNames = await fullNamesFor(db, sport, picked.map((p) => p.athleteId)).catch(() => new Map<string, string>());
  const inserts = picked.map((p) => {
    const g = finals.get(p.gameId)!;
    const home = p.team_code === g.home_code;
    const opp = home ? g.away_code : g.home_code;
    const us = home ? g.home_score : g.away_score;
    const them = home ? g.away_score : g.home_score;
    return {
      sport,
      external_game_id: p.gameId,
      athlete_id: p.athleteId,
      athlete_name: bestName(p.athlete_name, fullNames.get(p.athleteId)).slice(0, 80),
      team_code: p.team_code,
      opponent_code: opp,
      position: p.position,
      game_date: date,
      season,
      rarity: p.rarity,
      bb_score: p.score,
      headline: p.headline,
      milestone: p.milestone ?? "",
      final_score: `${us > them ? "W" : us < them ? "L" : "T"} ${us}-${them} ${home ? "vs" : "@"} ${opp}`,
      stat_line: p.stat_line ?? {},
      price: MOMENT_PRICE[sport][p.rarity],
      copies: MOMENT_COPIES,
      opens_at: new Date(opens).toISOString(),
      owners_until: new Date(opens).toISOString(),
      pack_copies: 5,
      closes_at: new Date(opens + MOMENT_WINDOW_HOURS * 3_600_000).toISOString(),
    };
  });
  const { data: created, error } = await db
    .from("card_moments")
    .upsert(inserts, { onConflict: "sport,external_game_id,athlete_id", ignoreDuplicates: true })
    .select("id, athlete_id, athlete_name, rarity");
  if (error) throw error;
  await notifyDrops(db, sport, (created ?? []) as Array<{ id: string; athlete_id: string; athlete_name: string; rarity: MomentRarity }>)
    .catch((e) => console.error("[cards] drop alerts", e));
  return (created ?? []).length;
}

function seasonStart(sport: CardSport, season: string) {
  return sport === "nfl" ? `${season}-03-01` : `${season}-08-01`;
}

/** Owners of that player's card get a heads-up before claiming opens. */
async function notifyDrops(db: any, sport: CardSport, created: Array<{ id: string; athlete_id: string; athlete_name: string; rarity: MomentRarity }>) {
  if (!created.length) return;
  const { notify } = await import("./notify.server");
  for (const m of created) {
    const { data: owners } = await pagedQuery(db.from("user_cards").select("user_id").eq("sport", sport).eq("athlete_id", m.athlete_id), 5000);
    const users = [...new Set(((owners ?? []) as Array<{ user_id: string }>).map((o) => o.user_id))];
    if (!users.length) continue;
    await notify(users, "cards", {
      title: `${m.athlete_name} ${MOMENT_LABEL[m.rarity]} Moment Card`,
      body: `Claiming opens in ${MOMENT_OPEN_DELAY_HOURS} hour — ${MOMENT_COPIES} claimable copies, 5 more in packs.`,
      path: "/cards?view=drops",
    });
  }
}
