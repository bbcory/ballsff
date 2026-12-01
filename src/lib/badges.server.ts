import { pagedQuery } from "@/lib/paged-read";
/**
 * Badge engine.
 *
 * Reads what a person has actually done and grants anything they've earned.
 * Runs on demand when the badge case opens and after picks, mini games and
 * league results, so it has to stay cheap and idempotent.
 */

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

/* eslint-disable @typescript-eslint/no-explicit-any */
async function grant(db: any, uid: string, slug: string, detail = "", leagueId: string | null = null) {
  const { data } = await db.rpc("grant_badge", {
    _uid: uid,
    _slug: slug,
    _detail: detail,
    _league: leagueId,
  });
  return Boolean(data);
}

async function bump(db: any, uid: string, slug: string, value: number) {
  await db.rpc("badge_bump", { _uid: uid, _slug: slug, _value: value, _absolute: true });
}

/** Grants everything the account has earned. Returns newly granted slugs. */
export async function evaluateBadges(userId: string): Promise<string[]> {
  const db = await admin();
  const fresh: string[] = [];
  const add = async (slug: string, detail = "", leagueId: string | null = null) => {
    if (await grant(db, userId, slug, detail, leagueId)) fresh.push(slug);
  };

  /* ---------------------------------------------------------- predict */
  const { data: picks } = await pagedQuery(db
    .from("predict_picks")
    .select("mode, result, status, created_at")
    .eq("user_id", userId), 2000);
  const allPicks = picks ?? [];
  const graded = allPicks.filter((p: any) => p.status === "graded");
  if (allPicks.length) await add("pr_first");
  if (allPicks.some((p: any) => p.mode === "play")) await add("pr_first_play");
  await bump(db, userId, "pr_ten", graded.length);
  if (graded.length >= 10) await add("pr_ten");

  const { data: wallet } = await db
    .from("predict_wallets")
    .select("best_free_streak, best_play_streak, checkin_streak")
    .eq("user_id", userId)
    .maybeSingle();
  const bestFree = Number(wallet?.best_free_streak ?? 0);
  for (const [slug, need] of [
    ["pr_streak5", 5],
    ["pr_streak15", 15],
    ["pr_streak30", 30],
  ] as const) {
    await bump(db, userId, slug, bestFree);
    if (bestFree >= need) await add(slug, `${bestFree} in a row`);
  }

  const { data: runs } = await db
    .from("predict_mini_runs")
    .select("game_type, correct, total, status")
    .eq("user_id", userId)
    .eq("status", "graded")
    .limit(500);
  for (const r of runs ?? []) {
    if (r.correct > 0) await add("pr_mini");
    if (r.game_type === "quick_snap" && r.correct === 4) await add("pr_snap");
    if (r.game_type === "hot_take" && r.correct === 5) await add("pr_trivia");
  }

  const weekAgo = new Date(Date.now() - 7 * 86_400_000).toISOString();
  const week = graded.filter((p: any) => p.created_at >= weekAgo && (p.result === "win" || p.result === "loss"));
  if (week.length >= 10) {
    const pct = week.filter((p: any) => p.result === "win").length / week.length;
    if (pct >= 0.6) await add("pr_sixty", `${Math.round(pct * 100)}% over a week`);
  }

  /* ----------------------------------------------------------- scores */
  const { count: follows } = await db
    .from("sports_follows")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId);
  const followCount = follows ?? 0;
  if (followCount > 0) await add("sc_follow");
  await bump(db, userId, "sc_five", followCount);
  await bump(db, userId, "sc_ten_follows", followCount);
  if (followCount >= 5) await add("sc_five");
  if (followCount >= 10) await add("sc_ten_follows");
  await bump(db, userId, "sc_twenty_follows", followCount);
  if (followCount >= 20) await add("sc_twenty_follows");

  const { count: watched } = await db
    .from("game_follows")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId);
  const watchCount = watched ?? 0;
  if (watchCount > 0) await add("sc_watch1");
  await bump(db, userId, "sc_box", watchCount);
  await bump(db, userId, "sc_hundred", watchCount);
  if (watchCount >= 10) await add("sc_box");
  if (watchCount >= 100) await add("sc_hundred");
  await bump(db, userId, "sc_watch25", watchCount);
  if (watchCount >= 25) await add("sc_watch25");

  const streak = Number(wallet?.checkin_streak ?? 0);
  for (const [slug, need] of [
    ["sc_week", 7],
    ["sc_month", 30],
    ["sc_season", 100],
  ] as const) {
    await bump(db, userId, slug, streak);
    if (streak >= need) await add(slug, `${streak} days`);
  }

  /* ---------------------------------------------------------- fantasy */
  const { data: teams } = await db
    .from("teams_v2")
    .select("id, league_id, name")
    .eq("owner_user_id", userId);
  const teamIds = (teams ?? []).map((t: any) => t.id);
  if (teamIds.length) {
    const { data: weeks } = await db
      .from("team_week_scores")
      .select("team_id, league_id, week, actual, is_final")
      .in("team_id", teamIds)
      .eq("is_final", true)
      .limit(500);
    const scores = weeks ?? [];
    const best = scores.reduce((m: number, w: any) => Math.max(m, Number(w.actual ?? 0)), 0);
    await bump(db, userId, "ff_100", Math.min(1, best >= 100 ? 1 : 0));
    if (best >= 100) await add("ff_100", `${Math.round(best)} points`);
    if (best >= 150) await add("ff_150", `${Math.round(best)} points`);

    const leagueIds = [...new Set((teams ?? []).map((t: any) => t.league_id))];
    const { data: matchups } = await db
      .from("schedule_matchups")
      .select("league_id, week, home_team_id, away_team_id")
      .or(`home_team_id.in.(${teamIds.join(",")}),away_team_id.in.(${teamIds.join(",")})`)
      .limit(400);
    const { data: leagueScores } = leagueIds.length
      ? await pagedQuery(db
          .from("team_week_scores")
          .select("team_id, league_id, week, actual, is_final")
          .in("league_id", leagueIds)
          .eq("is_final", true), 4000)
      : { data: [] as any[] };
    const scoreAt = new Map<string, number>();
    for (const s of leagueScores ?? []) {
      scoreAt.set(`${s.league_id}|${s.week}|${s.team_id}`, Number(s.actual ?? 0));
    }
    let wins = 0;
    for (const m of matchups ?? []) {
      const mineHome = teamIds.includes(m.home_team_id);
      const myId = mineHome ? m.home_team_id : m.away_team_id;
      const theirId = mineHome ? m.away_team_id : m.home_team_id;
      const my = scoreAt.get(`${m.league_id}|${m.week}|${myId}`);
      const them = scoreAt.get(`${m.league_id}|${m.week}|${theirId}`);
      if (my === undefined || them === undefined) continue;
      if (my > them) wins += 1;
    }
    if (wins > 0) await add("ff_week1");
    await bump(db, userId, "ff_five_wins", wins);
    if (wins >= 5) await add("ff_five_wins", `${wins} wins`);
    await bump(db, userId, "ff_ten_wins", wins);
    if (wins >= 10) await add("ff_ten_wins", `${wins} wins`);

    const { count: adds } = await db
      .from("league_transactions")
      .select("id", { count: "exact", head: true })
      .in("team_id", teamIds);
    if ((adds ?? 0) > 0) await add("ff_waiver");
    await bump(db, userId, "ff_waiver25", adds ?? 0);
    if ((adds ?? 0) >= 25) await add("ff_waiver25");

    const { count: trades } = await db
      .from("league_trades")
      .select("id", { count: "exact", head: true })
      .eq("status", "accepted")
      .or(`from_team_id.in.(${teamIds.join(",")}),to_team_id.in.(${teamIds.join(",")})`);
    if ((trades ?? 0) > 0) await add("ff_trade");
    await bump(db, userId, "ff_trade5", trades ?? 0);
    if ((trades ?? 0) >= 5) await add("ff_trade5");

    const { count: drafted } = await db
      .from("draft_picks_v2")
      .select("id", { count: "exact", head: true })
      .in("team_id", teamIds);
    if ((drafted ?? 0) > 0) await add("ff_draft");
  }

  /* ------------------------------------------------------- basketball */
  // Finished basketball weeks (hoops_team_weeks) against the league schedule (hoops_matchups).
  if (teamIds.length) {
    const { data: hoopsWeeks } = await (db as any).from("hoops_team_weeks").select("league_id, team_id, week, points").in("team_id", teamIds).limit(500);
    const mineWeeks = (hoopsWeeks ?? []) as { league_id: string; team_id: string; week: number; points: number }[];
    if (mineWeeks.length) {
      const hLeagues = [...new Set(mineWeeks.map((w) => w.league_id))];
      const [{ data: allWeeks }, { data: hGames }] = await Promise.all([
        pagedQuery((db as any).from("hoops_team_weeks").select("league_id, team_id, week, points").in("league_id", hLeagues), 5000),
        pagedQuery((db as any).from("hoops_matchups").select("league_id, week, team_a, team_b").in("league_id", hLeagues), 2000),
      ]);
      const pts = new Map<string, number>();
      for (const w of (allWeeks ?? []) as any[]) pts.set(`${w.league_id}|${w.week}|${w.team_id}`, Number(w.points));
      const top = new Map<string, number>();
      for (const w of (allWeeks ?? []) as any[]) top.set(`${w.league_id}|${w.week}`, Math.max(top.get(`${w.league_id}|${w.week}`) ?? 0, Number(w.points)));
      let hWins = 0, streak = 0, bestStreak = 0, bestMargin = 0, bestWeek = 0;
      const mine = new Set(teamIds);
      const games = ((hGames ?? []) as any[]).filter((g) => g.team_b && (mine.has(g.team_a) || mine.has(g.team_b))).sort((a, b) => a.week - b.week);
      for (const g of games) {
        const me = mine.has(g.team_a) ? g.team_a : g.team_b;
        const them = me === g.team_a ? g.team_b : g.team_a;
        const a = pts.get(`${g.league_id}|${g.week}|${me}`), b = pts.get(`${g.league_id}|${g.week}|${them}`);
        if (a === undefined || b === undefined) continue;
        if (a > b) { hWins += 1; streak += 1; bestStreak = Math.max(bestStreak, streak); bestMargin = Math.max(bestMargin, a - b); } else streak = 0;
      }
      for (const w of mineWeeks) {
        bestWeek = Math.max(bestWeek, Number(w.points));
        if (Number(w.points) > 0 && Number(w.points) >= (top.get(`${w.league_id}|${w.week}`) ?? Infinity)) await add("hb_high", `Week ${w.week}: ${Math.round(Number(w.points))}`, w.league_id);
      }
      if (hWins > 0) await add("hb_win");
      if (bestStreak >= 3) await add("hb_streak3", `${bestStreak} in a row`);
      if (bestWeek >= 1500) await add("hb_1500", `${Math.round(bestWeek)} points`);
      if (bestMargin >= 400) await add("hb_blowout", `Won by ${Math.round(bestMargin)}`);
    }
  }

  /* ------------------------------------------------------------ stubs */
  const { data: stubs } = await pagedQuery(db
    .from("attendance")
    .select("sport, venue, stage, status, side, home_score, away_score, created_at, game_date")
    .eq("user_id", userId), 2000);
  const all = (stubs ?? []) as any[];
  if (all.length) await add("st_first");
  for (const [slug, need] of [["st_10", 10], ["st_25", 25], ["st_50", 50], ["st_100", 100]] as const) {
    await bump(db, userId, slug, all.length);
    if (all.length >= need) await add(slug, `${all.length} games`);
  }
  const venues = new Set(all.map((s) => (s.venue ?? "").trim().toLowerCase()).filter(Boolean));
  await bump(db, userId, "st_venues5", venues.size);
  if (venues.size >= 5) await add("st_venues5", `${venues.size} venues`);
  const sports = new Set(all.map((s) => s.sport));
  await bump(db, userId, "st_sports3", sports.size);
  if (sports.size >= 3) await add("st_sports3", `${sports.size} sports`);
  if (all.some((s) => /playoff|championship|final|bowl/i.test(s.stage ?? ""))) await add("st_playoff");
  if (all.some((s) => s.sport === "ufc" && /title/i.test(s.stage ?? ""))) await add("st_title");
  // Live check-in: logged while the game was in progress, on game day.
  if (all.some((s) => s.status === "in" || (s.game_date && String(s.created_at ?? "").slice(0, 10) === s.game_date))) await add("st_live");
  // Home team winning streak among games you picked a side for, oldest first.
  let run = 0, best = 0;
  for (const s of [...all].sort((a, b) => String(a.game_date).localeCompare(String(b.game_date)))) {
    if (s.side === "neutral" || s.home_score == null || s.away_score == null) continue;
    const mine = s.side === "home" ? s.home_score - s.away_score : s.away_score - s.home_score;
    run = mine > 0 ? run + 1 : 0;
    best = Math.max(best, run);
  }
  await bump(db, userId, "st_lucky3", best);
  if (best >= 3) await add("st_lucky3", `${best} straight wins`);

  return fresh;
}
