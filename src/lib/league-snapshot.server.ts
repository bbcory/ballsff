/**
 * League Snapshot data (league-snapshot.ts formats it). Everything comes from the app's own loaders, matched by
 * player id. Every part is loaded on its own with a fallback: a part that fails is named in the text as missing
 * instead of failing the whole copy. Nothing private: pending trade offers, chat and credentials never go in.
 */
import {
  buildSnapshotText, lineupLine, ordinal,
  type SnapPlayer, type SnapRaceRow, type SnapSlot, type SnapTeam, type SnapshotInput,
} from "./league-snapshot";

type Db = any;
type J = any;

async function admin(): Promise<Db> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as Db;
}

const memo = new Map<string, { at: number; out: SnapshotResult }>();
const MEMO_MS = 45_000;

export interface SnapshotResult {
  text: string;
  builtAt: string;
  teams: number;
  players: number;
  missing: string[];
}

/** Runs one part; a failure is logged, named in `missing` and replaced by the fallback. */
async function part<T>(missing: string[], name: string, fn: () => Promise<T>, fallback: T): Promise<T> {
  try {
    return await fn();
  } catch (e) {
    console.error("[snapshot]", name, e);
    missing.push(name);
    return fallback;
  }
}

const ORDER_RULE: Record<string, string> = {
  max_pf: "reverse max potential points (each team's best possible lineup every week; lowest total picks first)",
  points: "reverse total points (lowest points scored picks first; empty or benched starter spots count at their best possible score)",
  toilet_bowl: "toilet bowl: the non-playoff teams play a bracket and the winner picks first",
  lottery: "lottery among the non-playoff teams",
  reverse: "reverse standings (worst record picks first)",
  manual: "set by the commissioner",
};

const FORMAT: Record<string, string> = {
  dynasty: "Dynasty", keeper: "Keeper", redraft: "Redraft", knockout: "Knockout (guillotine)", playoff: "Playoff League",
};

function dateET(iso: string | null | undefined): string {
  if (!iso) return "";
  return new Date(iso).toLocaleDateString("en-US", { timeZone: "America/New_York", month: "short", day: "numeric" });
}

export async function leagueSnapshot(leagueId: string, userId: string, note?: string | null): Promise<SnapshotResult> {
  const key = `${leagueId}:${userId}:${note ?? ""}`;
  const hit = memo.get(key);
  if (hit && Date.now() - hit.at < MEMO_MS) return hit.out;

  const db = await admin();
  const missing: string[] = [];
  const { isDailySport } = await import("./fantasy-sports");
  const { isDynastyFormat } = await import("./dynasty");
  const { getLeagueSettings } = await import("./engine.server");

  const [{ data: league }, { data: teamRows }, settings, mine] = await Promise.all([
    db.from("leagues").select("id, name, sport, league_format, season_year").eq("id", leagueId).maybeSingle(),
    db.from("teams_v2").select("id, name, owner_user_id, draft_slot").eq("league_id", leagueId).order("draft_slot"),
    getLeagueSettings(leagueId).catch(() => null),
    import("./team-access.server").then((m) => m.myTeamInLeague<{ id: string; name: string }>(leagueId, userId, "id, name")).catch(() => null),
  ]);
  if (!league) throw new Error("League not found.");
  const teams = (teamRows ?? []) as J[];
  const owners = [...new Set(teams.map((t) => t.owner_user_id).filter(Boolean))] as string[];
  const { data: profs } = owners.length ? await db.from("profiles").select("user_id, display_name, username").in("user_id", owners) : { data: [] };
  const managerOf = new Map<string, string>(((profs ?? []) as J[]).map((p) => [String(p.user_id), String(p.display_name || p.username || "")]));
  const teamName = new Map<string, string>(teams.map((t) => [String(t.id), String(t.name)]));

  const sport = String(league.sport ?? "nfl");
  const daily = isDailySport(sport);
  const format = String(settings?.format ?? league.league_format ?? "redraft");
  const dynasty = isDynastyFormat(format);
  const { isSuperflexSlots, scoringLabel, regularWeeks } = await import("./league-settings");
  const superflex = settings ? isSuperflexSlots(settings.slots) : false;

  const base: SnapTeam[] = teams.map((t) => ({
    id: String(t.id),
    name: String(t.name),
    manager: t.owner_user_id ? managerOf.get(String(t.owner_user_id)) || null : null,
    mine: mine?.id === t.id,
    seed: null,
    record: "0-0",
    pointsFor: null,
    pointsAgainst: null,
    playoffSpot: null,
    players: [],
  }));
  const byId = new Map(base.map((t) => [t.id, t]));

  /* ---------------- rules ---------------- */
  const rules: string[] = [];
  if (settings) {
    const taxi = dynasty && settings.dynasty.taxiEnabled ? ` · Taxi ${settings.dynasty.taxiSize}` : "";
    rules.push(`Lineup: ${lineupLine(settings.slots)}${taxi}`);
    if (!daily) {
      const sc = settings.scoring;
      rules.push(`Scoring: ${scoringLabel(sc)} — ${sc.rec} per catch${sc.rec_te_bonus ? ` (+${sc.rec_te_bonus} for tight ends)` : ""}, passing TD ${sc.pass_td}, interception ${sc.pass_int}, rushing/receiving TD ${sc.rush_td}`);
      const weeks = regularWeeks(settings.schedule);
      rules.push(`Season: regular season weeks ${weeks[0]}–${weeks[weeks.length - 1]}, ${settings.schedule.playoff_teams} of ${settings.teamCount} make the playoffs${settings.schedule.playoff_weeks?.length ? ` (weeks ${settings.schedule.playoff_weeks.join(", ")})` : ""}, tiebreaker ${settings.schedule.tiebreaker.replace(/_/g, " ")}`);
      { const { irRuleWords } = await import("./ir-rules"); rules.push(`IR: players have to be listed ${irRuleWords(settings.waivers.ir_rule)}${settings.waivers.ir_healthy_lock ? "; a team with a player on IR who no longer qualifies can't add players until he moves off" : ""}`); }
      if (settings.schedule.median_game) rules.push("League median game: every week each team also plays the league median score (top half gets an extra win, bottom half an extra loss); records include it");
      if ((settings.schedule.points_wildcards ?? 0) > 0) rules.push(`Points wildcard: the last ${settings.schedule.points_wildcards} playoff spot(s) go to the most points among teams that missed on record`);
    }
    if (dynasty) {
      const d = settings.dynasty;
      rules.push(`Rookie draft: ${d.rookieRounds} rounds; order = ${ORDER_RULE[d.orderRule] ?? d.orderRule}. Teams that miss the playoffs always pick before playoff teams.`);
      if (d.contractsEnabled) rules.push(`Contracts: $${d.capTotal} hard salary cap; contracts up to ${d.maxContractYears} seasons; rookie deals ${d.rookieContractYears ?? 3} seasons by draft slot; waiver pickups cost the winning bid for 1 season, free agents $${d.minSalary ?? 1}; cutting a player leaves ${d.deadCapPct}% of what's left as dead money this season; expiring deals re-sign at current value${d.franchiseTag !== false ? " or take the franchise tag (one a year)" : ""}`);
      if (d.taxiEnabled) rules.push(`Taxi squad: ${d.taxiSize} spots, players with ${d.taxiMaxYears} or fewer NFL seasons${d.taxiDeadlineWeek ? `, no new stashes after week ${d.taxiDeadlineWeek}` : ""}${d.taxiLocksInSeason ? ", locked during the season" : d.taxiMovesPerSeason > 0 ? `, ${d.taxiMovesPerSeason} taxi moves per team during the season (a swap is one)` : ""}${d.taxiNoReturn ? ", a player moved up can't go back to that team's taxi" : ""}; taxi players don't count toward the roster limit or the rookie order`);
    }
    if (format === "keeper" && settings.dynasty.keeperCount) rules.push(`Keepers: ${settings.dynasty.keeperCount} per team`);
    rules.push(`Trades: ${settings.trades.deadline_week ? `deadline week ${settings.trades.deadline_week}` : "no deadline"}, review ${settings.trades.review.replace(/_/g, " ")}`);
    rules.push(`Waivers: ${settings.waivers.type === "faab" ? `FAAB, $${settings.waivers.faab_budget} budget` : settings.waivers.type}`);
  } else missing.push("league rules");

  let week: number | null = null;
  let season: number | null = Number(league.season_year) || null;
  let race: SnapshotInput["race"] = null;
  let trades: SnapshotInput["trades"] = [];
  let draft: SnapshotInput["draft"] = null;
  let moves: SnapshotInput["moves"] = [];
  const legend: string[] = [];

  if (!daily) {
    /* ---------------- football ---------------- */
    const lineup = await import("./lineup.server");
    const now = await lineup.leagueNow(leagueId).catch(() => null);
    week = now?.week ?? null;
    season = now?.season ?? season;

    const [standings, spots, taxiRows, slots, values, lab, schedule] = await Promise.all([
      part(missing, "standings", () => lineup.getStandings(leagueId), null as J),
      part(missing, "rosters", async () => {
        const { data, error } = await db.from("roster_spots").select("team_id, player_id, nfl_players(id, full_name, position, nfl_team, injury_status, age, years_exp)").eq("league_id", leagueId);
        if (error) throw error;
        return (data ?? []) as J[];
      }, [] as J[]),
      part(missing, "taxi squads", async () => ((await db.from("taxi_spots").select("team_id, player_id").eq("league_id", leagueId)).data ?? []) as J[], [] as J[]),
      part(missing, "this week's lineups", async () => {
        if (!week) return new Map<string, string>();
        const { data: lus } = await db.from("lineups").select("id, team_id").eq("league_id", leagueId).eq("week", week);
        const ids = ((lus ?? []) as J[]).map((l) => l.id);
        const out = new Map<string, string>();
        if (!ids.length) return out;
        const teamOf = new Map(((lus ?? []) as J[]).map((l) => [l.id, l.team_id]));
        const { data: rows } = await db.from("lineup_slots").select("lineup_id, slot_type, player_id").in("lineup_id", ids).not("player_id", "is", null);
        for (const r of (rows ?? []) as J[]) out.set(`${teamOf.get(r.lineup_id)}:${r.player_id}`, String(r.slot_type));
        return out;
      }, new Map<string, string>()),
      dynasty || format === "keeper"
        ? part(missing, "dynasty values", () => import("./dynasty.server").then((m) => m.dynastyValueMap()), new Map() as Map<string, J>)
        : Promise.resolve(new Map() as Map<string, J>),
      part(missing, "season stats", async () => {
        const { data } = await db.from("public_lab_snapshots").select("pool").eq("preset", "ppr").maybeSingle();
        return new Map<string, J>((((data?.pool?.players ?? []) as J[])).map((p) => [String(p.id), p]));
      }, new Map<string, J>()),
      part(missing, "schedule", async () => {
        if (!week) return [] as J[];
        const { data } = await db.from("schedule_matchups").select("week, home_team_id, away_team_id, is_playoff").eq("league_id", leagueId).gte("week", week).order("week");
        return ((data ?? []) as J[]).filter((m) => !m.is_playoff);
      }, [] as J[]),
    ]);

    // Standings
    const playoffN = settings?.schedule.playoff_teams ?? 0;
    const playedAny = ((standings?.standings ?? []) as J[]).some((r) => r.wins + r.losses + r.ties > 0);
    for (const r of (standings?.standings ?? []) as J[]) {
      const t = byId.get(String(r.id));
      if (!t) continue;
      t.seed = r.seed;
      t.record = `${r.wins}-${r.losses}${r.ties ? `-${r.ties}` : ""}`;
      t.pointsFor = r.pointsFor;
      t.pointsAgainst = r.pointsAgainst;
      t.playoffSpot = playedAny && playoffN ? r.seed <= playoffN : null;
    }

    // Dynasty value position ranks, computed once over the whole board.
    const rankOf = new Map<string, number>();
    if (values.size) {
      const byPos = new Map<string, { id: string; v: number }[]>();
      for (const [id, v] of values) {
        const val = superflex ? v.sf : v.value;
        if (!(val > 0) || !v.position) continue;
        (byPos.get(v.position) ?? byPos.set(v.position, []).get(v.position)!).push({ id, v: val });
      }
      for (const list of byPos.values()) list.sort((a, b) => b.v - a.v).forEach((x, i) => rankOf.set(x.id, i + 1));
    }

    // Rosters
    const taxi = new Set(taxiRows.map((t) => `${t.team_id}:${t.player_id}`));
    const slotOrder = (settings?.slots ?? []).map((s: J) => s.slot as string);
    for (const s of spots) {
      const t = byId.get(String(s.team_id));
      const p = s.nfl_players;
      if (!t || !p) continue;
      const keyTP = `${s.team_id}:${s.player_id}`;
      const slotType = slots.get(keyTP);
      const slot: SnapSlot = taxi.has(keyTP) ? "taxi" : slotType === "IR" ? "ir" : slotType && slotType !== "BN" ? "start" : "bench";
      const v = values.get(String(p.id));
      const l = lab.get(String(p.id));
      t.players.push({
        name: String(p.full_name),
        pos: String(p.position ?? ""),
        team: String(p.nfl_team ?? "") || "FA",
        age: p.age ?? v?.age ?? null,
        yearsExp: p.years_exp ?? null,
        slot,
        slotLabel: slot === "start" ? (slotType === "SUPERFLEX" || slotType === "OP" ? "SF" : slotType) : undefined,
        value: v ? Math.round(superflex ? v.sf : v.value) : null,
        valueRank: rankOf.get(String(p.id)) ?? null,
        ppg: l?.ppg ?? null,
        games: l?.games ?? null,
        proj: l?.week ?? null,
        injury: p.injury_status ?? l?.injury ?? null,
      });
    }
    for (const t of base) {
      const idx = (x: SnapPlayer) => { const i = slotOrder.indexOf(x.slotLabel === "SF" ? (slotOrder.includes("SUPERFLEX") ? "SUPERFLEX" : "OP") : x.slotLabel ?? ""); return i < 0 ? 99 : i; };
      t.players.sort((a, b) => (a.slot === "start" && b.slot === "start" ? idx(a) - idx(b) : 0));
    }

    // Schedule: this week and what's left
    for (const m of schedule) {
      for (const [me, opp] of [[m.home_team_id, m.away_team_id], [m.away_team_id, m.home_team_id]] as const) {
        const t = byId.get(String(me));
        if (!t) continue;
        const name = teamName.get(String(opp)) ?? "Team";
        if (m.week === week) t.thisWeek = `vs ${name}`;
        else (t.schedule ??= []).push(`W${m.week} ${name}`);
      }
    }

    // The latest draft (the startup until a rookie draft replaces it), with how each pick looks today.
    await part(missing, "draft results", async () => {
      const { data: dr } = await db.from("drafts").select("id, kind, type, season, status").eq("league_id", leagueId).maybeSingle();
      if (!dr) return;
      const { data: picks } = await db.from("draft_picks_v2").select("round, pick_in_round, overall_pick, team_id, player_id, is_autopick, nfl_players(full_name, position, nfl_team)").eq("draft_id", dr.id).not("player_id", "is", null).order("overall_pick");
      const holder = new Map<string, string>(spots.map((s) => [String(s.player_id), String(s.team_id)]));
      const rows = ((picks ?? []) as J[]).map((pk) => {
        const p = pk.nfl_players;
        const v = values.get(String(pk.player_id));
        const l = lab.get(String(pk.player_id));
        const now = holder.get(String(pk.player_id));
        const bits = [
          v ? `value ${Math.round(superflex ? v.sf : v.value).toLocaleString("en-US")}${rankOf.get(String(pk.player_id)) ? ` (${p?.position ?? ""}${rankOf.get(String(pk.player_id))})` : ""}` : "",
          l?.games ? `${(Math.round(l.ppg * 10) / 10).toFixed(1)} pts/g in ${l.games}` : "",
          now ? (now === String(pk.team_id) ? "still on this team" : `now on ${teamName.get(now) ?? "another team"}`) : "not on a roster",
        ].filter(Boolean);
        return {
          pick: `${pk.round}.${String(pk.pick_in_round).padStart(2, "0")}`,
          team: teamName.get(String(pk.team_id)) ?? "Team",
          player: `${p?.full_name ?? "Player"} (${p?.position ?? ""}${p?.nfl_team ? `, ${p.nfl_team}` : ""})${pk.is_autopick ? " [autopick]" : ""}`,
          now: bits.join(", "),
        };
      });
      const kind = String(dr.kind ?? dr.type ?? "");
      draft = { title: `${/rookie/i.test(kind) ? "ROOKIE" : "STARTUP"} DRAFT${dr.season ? ` (${dr.season})` : ""}${dr.status !== "complete" ? ` — ${dr.status}` : ""}`, picks: rows };
    }, undefined);

    if (dynasty) {
      const d = await import("./dynasty.server");
      const [picks, raceData, rankings] = await Promise.all([
        part(missing, "draft picks", () => d.listPickAssets(leagueId), [] as J[]),
        part(missing, "race to the 1.01", () => d.pickRace(leagueId), null as J),
        part(missing, "dynasty outlook", () => import("./dynasty-outlook.server").then((m) => m.dynastyRankings(leagueId, null)), null as J),
      ]);
      for (const t of base) {
        const own = (picks as J[]).filter((p) => p.currentTeamId === t.id && !p.used).sort((a, b) => a.season - b.season || a.round - b.round);
        t.picks = own.map((p) => {
          const where = p.slot ? `${p.round}.${String(p.slot).padStart(2, "0")}` : p.projectedSlot ? `proj ${p.round}.${String(p.projectedSlot).padStart(2, "0")}` : "";
          const from = p.originalTeamId === t.id ? "own" : `from ${teamName.get(String(p.originalTeamId)) ?? "another team"}`;
          return `${p.season} ${ordinal(p.round)} (${[from, where].filter(Boolean).join(", ")})`;
        });
      }
      const n = rankings?.teams?.length ?? 0;
      for (const r of (rankings?.teams ?? []) as J[]) {
        const t = byId.get(String(r.teamId));
        if (t) t.outlook = `${r.window} · ${ordinal(r.nowRank)} of ${n} now, ${ordinal(r.futureRank)} of ${n} for the future · ${r.firsts} first-round picks${r.reason ? ` · ${r.reason}` : ""}`;
      }
      if (raceData?.enabled) {
        const rows: SnapRaceRow[] = [...(raceData.race ?? []), ...(raceData.playoff ?? [])].map((r: J) => ({
          pick: r.pick, team: r.name, record: r.record, value: r.value, gap: r.gap,
          first: r.first, top3: r.top3, miss: r.miss, left: r.left, inPlayoffSpot: r.inPlayoffSpot, ifOut: r.ifOut,
        }));
        race = { how: `${raceData.basis ? `${raceData.basis}. ` : ""}${raceData.how ?? ""}${raceData.decided ? " The order is decided." : ""}`.trim(), quick: Boolean(raceData.building), rows };
      }
    }

    legend.push(
      "Players are listed by roster spot: starters in lineup order (this week's saved lineup), then bench, IR and taxi squad, best long-term value first.",
      dynasty || format === "keeper"
        ? `"value" = long-term trade value on the app's dynasty board (FantasyCalc market blended with the app's own model, 0–10,000 scale${superflex ? ", superflex values" : ""}); "(WR12)" = his rank at the position on that board.`
        : "No long-term values in a redraft league; judge players on points and projections.",
      `"pts/g in N" = full-PPR fantasy points per game this season over N games (the app's Lab board, not this league's exact scoring); "proj" = this week's projection.`,
      "Injury tags in capitals (OUT, IR, Q, D). A rookie is marked.",
    );
  } else {
    /* ---------------- daily sports ---------------- */
    const hoops = await import("./hoops.server");
    const { FANTASY_SPORTS } = await import("./fantasy-sports");
    const [standings, rows, pool] = await Promise.all([
      part(missing, "standings", () => hoops.getHoopsStandings(leagueId), null as J),
      part(missing, "rosters", async () => ((await db.from("fantasy_rosters").select("team_id, player_id, taxi").eq("league_id", leagueId)).data ?? []) as J[], [] as J[]),
      part(missing, "player numbers", async () => {
        const { data: ls } = await db.from("league_settings").select("scoring_json").eq("league_id", leagueId).maybeSingle();
        const def = (FANTASY_SPORTS as J)[sport];
        const sj = ls?.scoring_json as Record<string, number> | null;
        const weights = sj && typeof sj === "object" && Object.keys(def.defaultPoints).some((k) => k in sj) ? sj : def.defaultPoints;
        return new Map<string, J>(((await hoops.loadPool(db, weights, sport as J)) as J[]).map((p) => [String(p.id), p]));
      }, new Map<string, J>()),
    ]);
    week = standings?.week ?? null;
    season = standings?.season ?? season;
    ((standings?.standings ?? []) as J[]).forEach((r, i) => {
      const t = byId.get(String(r.id));
      if (!t) return;
      t.seed = i + 1;
      t.record = r.roto ? `${r.roto.points} roto pts` : `${r.wins}-${r.losses}${r.ties ? `-${r.ties}` : ""}`;
      t.pointsFor = r.roto ? null : r.pointsFor;
    });
    for (const r of rows) {
      const t = byId.get(String(r.team_id));
      if (!t) continue;
      const p = pool.get(String(r.player_id));
      t.players.push({
        name: String(p?.name ?? "Player"),
        pos: ((p?.positions ?? []) as string[]).join("/"),
        team: String(p?.team ?? "") || "FA",
        age: p?.age ?? null,
        yearsExp: p?.experience ?? null,
        slot: r.taxi ? "taxi" : "roster",
        overall: p?.rank ?? null,
        proj: p?.proj ?? null,
        injury: p?.injury ?? null,
      });
    }
    if (dynasty) {
      await part(missing, "draft picks", async () => {
        const { data } = await db.from("hoops_draft_picks").select("season, round, original_team, owner_team, used").eq("league_id", leagueId).eq("used", false).order("season").order("round");
        for (const t of base) {
          t.picks = ((data ?? []) as J[]).filter((p) => p.owner_team === t.id).map((p) => `${p.season} ${ordinal(p.round)} (${p.original_team === t.id ? "own" : `from ${teamName.get(String(p.original_team)) ?? "another team"}`})`);
        }
      }, undefined);
    }
    legend.push(
      "Rosters change by the day in this sport, so players are listed as the roster plus taxi squad, best overall rank first.",
      `"rank N overall" = his rank among all players in this league's scoring; "proj" = projected fantasy points per game.`,
      "Injury tags in capitals.",
    );
  }

  /* ---------------- trades and moves (every sport) ---------------- */
  const tx = await import("./transactions.server");
  const [tradeList, moveList] = await Promise.all([
    part(missing, "trades", () => tx.listTrades(leagueId), { trades: [] } as J),
    part(missing, "adds and drops", () => tx.listTransactions(leagueId, 30), { rows: [] } as J),
  ]);
  // Only finished or in-review deals: pending offers are private to the teams in them.
  trades = ((tradeList.trades ?? []) as J[])
    .filter((tr) => ["executed", "accepted", "in_review"].includes(tr.status))
    .slice(0, 25)
    .map((tr) => {
      const sides = (tr.parties as J[]).map((pt) => {
        const got = (tr.items as J[]).filter((i) => i.toTeamId === pt.teamId).map((i) => (i.position === "PICK" ? `${i.name} pick` : `${i.name} (${i.position}${i.nflTeam ? `, ${i.nflTeam}` : ""})`));
        return `${teamName.get(String(pt.teamId)) ?? "Team"} got ${got.length ? got.join(", ") : "nothing"}`;
      });
      return { date: dateET(tr.resolvedAt ?? tr.createdAt), text: `${sides.join("; ")}${tr.status === "in_review" ? " (in review)" : ""}` };
    });
  moves = ((moveList.rows ?? []) as J[])
    .filter((r) => r.kind !== "trade" && r.kind !== "commissioner" && !/trade accepted|lineup/i.test(String(r.summary ?? "")) && (r.added || r.dropped || r.summary))
    .slice(0, 30)
    .map((r) => {
      const who = teamName.get(String(r.teamId)) ?? "";
      const bits = [
        r.added ? `added ${r.added.name} (${r.added.position}${r.added.nflTeam ? `, ${r.added.nflTeam}` : ""})${r.via === "waiver" ? " on waivers" : ""}` : "",
        r.dropped ? `dropped ${r.dropped.name} (${r.dropped.position})` : "",
      ].filter(Boolean);
      return { date: dateET(r.createdAt), text: bits.length ? `${who} ${bits.join(", ")}` : String(r.summary ?? "") };
    });

  const input: SnapshotInput = {
    builtAt: new Date(),
    league: {
      name: String(league.name),
      sport: sport.toUpperCase(),
      format: `${FORMAT[format] ?? format}${superflex ? " · Superflex" : ""}`,
      teamCount: teams.length,
      rules,
    },
    season,
    week,
    forTeam: mine?.name ?? null,
    forManager: mine ? (managerOf.get(userId) || null) : null,
    note: note ?? null,
    teams: base,
    race,
    trades,
    draft,
    moves,
    legend,
    missing,
  };
  const out: SnapshotResult = {
    text: buildSnapshotText(input),
    builtAt: input.builtAt.toISOString(),
    teams: base.length,
    players: base.reduce((n, t) => n + t.players.length, 0),
    missing,
  };
  memo.set(key, { at: Date.now(), out });
  return out;
}
