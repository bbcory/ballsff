/**
 * Gameday on the server: the queue, rooms, results, ranks and seasons, for every playable sport.
 * Written against a small store so the whole thing runs in tests (and in screen checks) over plain
 * objects; the real store is store.server.ts. The rules themselves are in ranked.ts.
 */
import { cleanRules, DEFAULT_RULES, type MatchRules } from "@/lib/rebuild/play/match";
import { MATCH_PAY } from "./pay";
import { powerOf, TEAM_POWER } from "./power";
import {
  canMeet, CHAMPION_ITEM, decide, isPreseason, monthBefore, PLACE_BACK, PLACE_NEW, rankOf, RANKED_SPORTS, rankStep, ratingMove, SAME_FOE_A_DAY, SEASON_MIN,
  seasonDaysLeft, seasonKey, seasonLabel, seasonPay, softReset, START, type Beat, type Rank, type RankedSport, type Report,
} from "./ranked";

export type Mode = "ranked" | "casual" | "friend";
export type Seat = 0 | 1;
export interface MatchRow {
  id: string;
  sport: RankedSport;
  code: string;
  mode: Mode;
  status: "lobby" | "active" | "done" | "expired";
  host: string;
  guest: string | null;
  host_team: number;
  guest_team: number | null;
  seed: number;
  seek: number;
  season: string;
  settings: Record<string, unknown>;
  host_beat: Beat | null;
  guest_beat: Beat | null;
  host_report: Report | null;
  guest_report: Report | null;
  score: [number, number] | null;
  winner: string | null;
  why: string | null;
  rated: boolean;
  moves: Record<string, Move> | null;
  paid: Record<string, number> | null;
  started_at: string | null;
  created_at: string;
  updated_at: string;
}
export interface Move {
  from: number;
  to: number;
  /** Placement games left after this one. */
  left: number;
  /** This was the game that gave you your rank. */
  just?: boolean | undefined;
}
export interface RankRow {
  user_id: string;
  sport: RankedSport;
  season: string;
  rating: number;
  peak: number;
  games: number;
  need: number;
  placed: boolean;
  wins: number;
  losses: number;
  draws: number;
  streak: number;
}
export interface SeasonRow {
  sport: RankedSport;
  season: string;
  preseason: boolean;
  champion: string | null;
  players: number;
  done: boolean;
  started_at: string;
}
export interface ResultRow {
  user_id: string;
  sport: RankedSport;
  season: string;
  place: number;
  rating: number;
  wins: number;
  losses: number;
  champion: boolean;
  points: number;
  paid: boolean;
}

export interface GamedayStore {
  match(id: string): Promise<MatchRow | null>;
  byCode(code: string): Promise<MatchRow | null>;
  /** Your newest room that is waiting or being played. */
  mine(user: string): Promise<MatchRow | null>;
  /** Waiting rooms in a queue, oldest first, heard from since `since`. */
  waiting(sport: RankedSport, mode: Mode, since: string): Promise<MatchRow[]>;
  add(row: Omit<MatchRow, "id" | "created_at" | "updated_at">): Promise<MatchRow | null>;
  /** Change a room only while it still has this status (and, with `free`, no guest). Null when someone got there first. */
  change(id: string, status: MatchRow["status"], patch: Partial<MatchRow>, free?: boolean): Promise<MatchRow | null>;
  closeLobbies(user: string): Promise<void>;
  recent(user: string, n: number): Promise<MatchRow[]>;
  /** Ranked games these two played since then. */
  metSince(a: string, b: string, since: string): Promise<number>;

  rank(user: string, sport: RankedSport, season: string): Promise<RankRow | null>;
  lastRank(user: string, sport: RankedSport, before: string): Promise<RankRow | null>;
  saveRank(row: RankRow): Promise<void>;
  board(sport: RankedSport, season: string, from: number, n: number, minGames?: number): Promise<RankRow[]>;
  above(sport: RankedSport, season: string, rating: number): Promise<number>;
  count(sport: RankedSport, season: string): Promise<number>;

  season(sport: RankedSport, season: string): Promise<SeasonRow | null>;
  /** False when another request already claimed it. */
  claimSeason(row: SeasonRow): Promise<boolean>;
  saveSeason(row: SeasonRow): Promise<void>;
  addResults(rows: ResultRow[]): Promise<void>;
  unpaid(sport: RankedSport, season: string, n: number): Promise<ResultRow[]>;
  setPaid(row: ResultRow): Promise<void>;
  results(user: string): Promise<ResultRow[]>;

  names(ids: string[]): Promise<Map<string, string>>;
  /** Pays once per ref. */
  pay(user: string, amount: number, reason: string, ref: "gameday_match" | "gameday_season", id: string): Promise<number>;
  paidToday(user: string): Promise<number>;
  give(user: string, item: string): Promise<void>;
  tell(user: string, note: { title: string; body: string; path: string }): Promise<void>;
  /** The month Rebuild first opened to everyone ("2027-01"), or null while it's hidden. */
  launchMonth(): Promise<string | null>;
}

// ---------------------------------------------------------------- what the phone gets

export interface RankView {
  sport: RankedSport;
  rating: number;
  /** Null until placement games are done. */
  rank: Rank | null;
  left: number;
  need: number;
  games: number;
  wins: number;
  losses: number;
  draws: number;
  streak: number;
}
export interface Settings {
  rules: MatchRules;
  /** Basketball: minutes a quarter. */
  quarter: number;
  /** Basketball: this match is the arcade game (written on the match when it is made, so both phones always agree). */
  arcade?: true;
  /** Basketball: PASS goes where the stick points. Written when the second phone sits down, only if both said they play by it. */
  pass?: true;
}
/** What a phone's app can do, as it says when it asks for a game. An older app says nothing. */
export type Can = readonly string[];
const withCan = (settings: Record<string, unknown>, can: Can): Record<string, unknown> => {
  const { can: _was, pass: _pass, ...rest } = settings;
  return can.includes("pass") ? { ...rest, can: ["pass"] } : rest;
};
const maySwing = (settings: Record<string, unknown>) => Array.isArray(settings["can"]) && settings["can"].includes("pass");
export interface RoomView extends Settings {
  id: string;
  sport: RankedSport;
  code: string;
  mode: Mode;
  status: MatchRow["status"];
  /** 0 = host. The host's phone runs the game. */
  seat: Seat;
  seed: number;
  teams: [number, number | null];
  names: [string, string | null];
  ranks: [RankView, RankView | null];
  score: [number, number] | null;
  result: { winner: Seat | null; why: string | null; rated: boolean; me: { from: number; to: number; left: number; just: boolean; up: boolean; down: boolean } | null; paid: number } | null;
}
export interface HomeView {
  /** False until the database has the Gameday tables. */
  ready: boolean;
  /** May make rooms and queue. Anyone can join a friend's room with its code. */
  canMake: boolean;
  season: { key: string; label: string; daysLeft: number; preseason: boolean };
  ranks: Record<RankedSport, RankView>;
  room: RoomView | null;
  recent: { id: string; sport: RankedSport; mode: Mode; at: string; foe: string; teams: [number, number]; score: [number, number] | null; won: boolean | null; why: string | null; move: number | null }[];
  past: { sport: RankedSport; season: string; label: string; place: number; rank: Rank; wins: number; losses: number; champion: boolean; points: number }[];
}
export interface BoardView {
  rows: { place: number; name: string; rank: Rank; wins: number; losses: number; you: boolean }[];
  you: { place: number; rank: Rank } | null;
  total: number;
  season: { key: string; label: string; daysLeft: number; preseason: boolean };
}

/** A waiting phone checks in every few seconds; silent this long, it isn't there. */
const LISTENING = 15_000;
const HOUR = 3_600_000;
const CODE = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const newCode = () => Array.from(crypto.getRandomValues(new Uint8Array(5)), (b) => CODE[b % CODE.length]).join("");
export const cleanCode = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8);

/** New online basketball matches are the arcade game. Off until Cory says so: ranked is what it changes. */
export const ARCADE_HOOPS_ONLINE = false;

const settingsOf = (row: Pick<MatchRow, "mode" | "settings">): Settings => {
  const q = Number(row.settings["quarter"]);
  const arcade = row.settings["arcade"] === true ? { arcade: true as const } : {};
  const pass = row.settings["pass"] === true ? { pass: true as const } : {};
  return row.mode === "friend" ? { rules: cleanRules(row.settings["rules"]), quarter: q === 3 || q === 5 ? q : 4, ...arcade, ...pass } : { rules: DEFAULT_RULES, quarter: 4, ...arcade, ...pass };
};

export function gamedayCore(db: GamedayStore, clock: () => number = Date.now) {
  const iso = (t = clock()) => new Date(t).toISOString();
  const age = (t: string | null) => (t ? clock() - Date.parse(t) : 0);
  const seat = (row: MatchRow, me: string): Seat => (row.host === me ? 0 : 1);
  const isMine = (row: MatchRow | null, me: string): row is MatchRow => !!row && (row.host === me || row.guest === me);

  async function seasonNow() {
    const key = seasonKey(clock());
    return { key, label: seasonLabel(key), daysLeft: seasonDaysLeft(clock()), preseason: isPreseason(key, await db.launchMonth()) };
  }
  /** This season's row, or what it would start as. Nothing is written until a ranked game is played. */
  async function rankRow(user: string, sport: RankedSport, season: string): Promise<RankRow> {
    const have = await db.rank(user, sport, season);
    if (have) return have;
    const last = await db.lastRank(user, sport, season);
    const rating = last && last.games > 0 ? softReset(last.rating) : START;
    return { user_id: user, sport, season, rating, peak: rating, games: 0, need: last && last.placed ? PLACE_BACK : PLACE_NEW, placed: false, wins: 0, losses: 0, draws: 0, streak: 0 };
  }
  const rankView = (r: RankRow): RankView => ({ sport: r.sport, rating: r.rating, rank: r.placed ? rankOf(r.rating) : null, left: Math.max(0, r.need - r.games), need: r.need, games: r.games, wins: r.wins, losses: r.losses, draws: r.draws, streak: r.streak });

  async function view(row: MatchRow, me: string): Promise<RoomView> {
    const ids = [row.host, ...(row.guest ? [row.guest] : [])];
    const [names, ranks] = await Promise.all([db.names(ids), Promise.all(ids.map((id) => rankRow(id, row.sport, row.season)))]);
    const mv = row.moves?.[me];
    const [was, is] = mv ? [rankOf(mv.from), rankOf(mv.to)] : [null, null];
    return {
      id: row.id, sport: row.sport, code: row.code, mode: row.mode, status: row.status, seat: seat(row, me), seed: row.seed,
      teams: [row.host_team, row.guest_team],
      names: [names.get(row.host) ?? "Player", row.guest ? (names.get(row.guest) ?? "Player") : null],
      ranks: [rankView(ranks[0]!), ranks[1] ? rankView(ranks[1]) : null],
      score: row.score,
      ...settingsOf(row),
      result: row.status !== "done" ? null : {
        winner: row.winner === null ? null : row.winner === row.host ? 0 : 1, why: row.why, rated: row.rated, paid: row.paid?.[me] ?? 0,
        me: mv && was && is ? { from: mv.from, to: mv.to, left: mv.left, just: !!mv.just, up: !mv.left && !mv.just && rankStep(is) > rankStep(was), down: !mv.left && !mv.just && rankStep(is) < rankStep(was) } : null,
      },
    };
  }

  /** Is the game over? If so, record it once and move both players. */
  async function settle(row: MatchRow): Promise<MatchRow> {
    if (row.status !== "active" || !row.guest) return row;
    const v = decide({ started: Date.parse(row.started_at ?? row.created_at), beats: [row.host_beat, row.guest_beat], reports: [row.host_report, row.guest_report] }, clock());
    if (!v.done) return row;
    const players = [row.host, row.guest] as const;
    const winner = v.winner === null ? null : players[v.winner];
    let moves: Record<string, Move> | null = null;
    let next: RankRow[] = [];
    if (row.mode === "ranked" && v.why !== "void") {
      const rows = await Promise.all(players.map((p) => rankRow(p, row.sport, row.season)));
      const power = [powerOf(row.sport, row.host_team), powerOf(row.sport, row.guest_team ?? 0)];
      next = rows.map((r, i) => {
        const o = rows[1 - i]!;
        const out = v.winner === null ? 0.5 : v.winner === i ? 1 : 0;
        const rating = r.rating + ratingMove({ rating: r.rating, power: power[i]! }, { rating: o.rating, power: power[1 - i]! }, out, !r.placed);
        const games = r.games + 1;
        return { ...r, rating, games, placed: r.placed || games >= r.need, peak: Math.max(r.peak, rating), wins: r.wins + (out === 1 ? 1 : 0), losses: r.losses + (out === 0 ? 1 : 0), draws: r.draws + (out === 0.5 ? 1 : 0), streak: out === 1 ? Math.max(1, r.streak + 1) : out === 0 ? Math.min(-1, r.streak - 1) : 0 };
      });
      moves = Object.fromEntries(next.map((r, i) => [r.user_id, { from: rows[i]!.rating, to: r.rating, left: Math.max(0, r.need - r.games), ...(r.placed && !rows[i]!.placed ? { just: true } : {}) }]));
    }
    const done = await db.change(row.id, "active", { status: "done", score: v.score, winner, why: v.why, rated: !!moves, moves });
    // Another request got here first: it has already moved everyone.
    if (!done) return (await db.match(row.id)) ?? row;
    for (const r of next) await db.saveRank(r);
    const paid: Record<string, number> = {};
    if (v.why !== "void")
      for (const p of players) {
        const won = winner === p;
        // Walking out pays nothing.
        if (v.why === "forfeit" && !won) continue;
        if ((await db.paidToday(p)) >= MATCH_PAY.perDay) continue;
        const got = await db.pay(p, MATCH_PAY.play + (won ? MATCH_PAY.win : 0), won ? "Won a Gameday match" : "Played a Gameday match", "gameday_match", row.id);
        if (got) paid[p] = got;
      }
    return Object.keys(paid).length ? ((await db.change(row.id, "done", { paid })) ?? done) : done;
  }

  /** Whenever a room is read: close it if nobody's there, finish it if it's over. */
  async function tidy(row: MatchRow): Promise<MatchRow> {
    if (row.status === "active") return settle(row);
    if (row.status === "lobby" && (row.mode === "friend" ? age(row.created_at) > HOUR / 2 : age(row.updated_at) > 60_000)) {
      return (await db.change(row.id, "lobby", { status: "expired" }, true)) ?? (await db.match(row.id)) ?? row;
    }
    return row;
  }

  const mustTeam = (sport: RankedSport, team: number) => {
    if (TEAM_POWER[sport][team] === undefined) throw new Error("Pick a team first.");
  };
  async function open(me: string, sport: RankedSport, mode: Mode, team: number, settings: Record<string, unknown>, seek: number): Promise<MatchRow> {
    for (let i = 0; i < 4; i++) {
      const row = await db.add({ sport, mode, code: newCode(), status: "lobby", host: me, guest: null, host_team: team, guest_team: null, seed: crypto.getRandomValues(new Uint32Array(1))[0]!, seek, season: seasonKey(clock()), settings: ARCADE_HOOPS_ONLINE && sport === "nba" ? { ...settings, arcade: true } : settings, host_beat: null, guest_beat: null, host_report: null, guest_report: null, score: null, winner: null, why: null, rated: false, moves: null, paid: null, started_at: null });
      if (row) return row;
    }
    throw new Error("Couldn't make the game. Try again.");
  }
  const sit = (row: MatchRow, me: string, team: number, can: Can) =>
    db.change(row.id, "lobby", { guest: me, guest_team: team, status: "active", started_at: iso(), season: seasonKey(clock()), ...(row.sport === "nba" && maySwing(row.settings) && can.includes("pass") ? { settings: { ...row.settings, pass: true } } : {}) }, true);
  /** The game you're in the middle of, if there is one: nothing else can start until it's over. */
  async function busy(me: string): Promise<MatchRow | null> {
    const cur = await db.mine(me);
    if (!cur) return null;
    const row = await tidy(cur);
    return row.status === "active" || row.status === "lobby" ? row : null;
  }

  return {
    async home(me: string, canMake: boolean): Promise<HomeView> {
      const season = await seasonNow();
      const [rows, cur, recent, results] = await Promise.all([Promise.all(RANKED_SPORTS.map((s) => rankRow(me, s, season.key))), busy(me), db.recent(me, 12), db.results(me)]);
      const names = await db.names(recent.flatMap((r) => [r.host, r.guest].filter((x): x is string => !!x && x !== me)));
      return {
        ready: true, canMake, season,
        ranks: Object.fromEntries(rows.map((r) => [r.sport, rankView(r)])) as Record<RankedSport, RankView>,
        room: cur ? await view(cur, me) : null,
        recent: recent.map((r) => {
          const i = seat(r, me);
          const mv = r.moves?.[me];
          return { id: r.id, sport: r.sport, mode: r.mode, at: r.updated_at, foe: names.get((i ? r.host : r.guest) ?? "") ?? "Player", teams: i ? [r.guest_team ?? 0, r.host_team] : [r.host_team, r.guest_team ?? 0], score: r.score ? (i ? [r.score[1], r.score[0]] : r.score) : null, won: r.winner ? r.winner === me : null, why: r.why, move: mv && !mv.left && !mv.just ? mv.to - mv.from : null };
        }),
        past: results.map((r) => ({ sport: r.sport, season: r.season, label: seasonLabel(r.season), place: r.place, rank: rankOf(r.rating), wins: r.wins, losses: r.losses, champion: r.champion, points: r.points })),
      };
    },

    async board(me: string, sport: RankedSport): Promise<BoardView> {
      const season = await seasonNow();
      const [rows, mine, total] = await Promise.all([db.board(sport, season.key, 0, 50), db.rank(me, sport, season.key), db.count(sport, season.key)]);
      const names = await db.names(rows.map((r) => r.user_id));
      return {
        season, total,
        rows: rows.map((r, i) => ({ place: i + 1, name: names.get(r.user_id) ?? "Player", rank: rankOf(r.rating), wins: r.wins, losses: r.losses, you: r.user_id === me })),
        you: mine?.placed ? { place: (await db.above(sport, season.key, mine.rating)) + 1, rank: rankOf(mine.rating) } : null,
      };
    },

    /**
     * Look for a game. The phone calls this every couple of seconds while it waits, and gets its room
     * back: still waiting, or on. A new room is made on the first call; after that you only ever join
     * rooms older than your own, so two people waiting can't each join the other.
     */
    async find(me: string, sport: RankedSport, mode: "ranked" | "casual", team: number, can: Can = []): Promise<RoomView> {
      mustTeam(sport, team);
      let mine = await busy(me);
      if (mine?.status === "active") return view(mine, me);
      if (mine && (mine.sport !== sport || mine.mode !== mode)) {
        await db.closeLobbies(me);
        mine = null;
      }
      if (mine) {
        // Still here. If this fails, someone just joined.
        const beat = await db.change(mine.id, "lobby", { host_team: team, settings: withCan(mine.settings, can) }, true);
        if (!beat) return view((await db.match(mine.id))!, me);
        mine = beat;
      }
      const seek = mine?.seek ?? (await rankRow(me, sport, seasonKey(clock()))).rating;
      const us = { rating: seek, waited: mine ? age(mine.created_at) / 1000 : 0 };
      for (const r of await db.waiting(sport, mode, iso(clock() - LISTENING))) {
        if (r.host === me || (mine && r.created_at >= mine.created_at)) continue;
        if (mode === "ranked") {
          if (!canMeet(us, { rating: r.seek, waited: age(r.created_at) / 1000 })) continue;
          if ((await db.metSince(me, r.host, iso(clock() - 24 * HOUR))) >= SAME_FOE_A_DAY) continue;
        }
        if (mine) {
          const shut = await db.change(mine.id, "lobby", { status: "expired" }, true);
          if (!shut) return view((await db.match(mine.id))!, me);
        }
        const got = await sit(r, me, team, can);
        if (got) return view(got, me);
        // Someone beat us to them: back in line with the same wait.
        if (mine) mine = (await db.change(mine.id, "expired", { status: "lobby" }, true)) ?? null;
      }
      return view(mine ?? (await open(me, sport, mode, team, withCan({}, can), seek)), me);
    },

    /** A room for someone you know. Asking again gives the same room back, so a code you sent still works. */
    async make(me: string, sport: RankedSport, team: number, can: Can = []): Promise<RoomView> {
      mustTeam(sport, team);
      const cur = await busy(me);
      if (cur?.status === "active") return view(cur, me);
      if (cur && cur.mode === "friend" && cur.sport === sport && age(cur.created_at) < 25 * 60_000) return view((await db.change(cur.id, "lobby", { host_team: team, settings: withCan(cur.settings, can) }, true)) ?? (await db.match(cur.id))!, me);
      await db.closeLobbies(me);
      return view(await open(me, sport, "friend", team, withCan({}, can), START), me);
    },

    /** What sport is this code for (so you can pick a team)? */
    async peek(me: string, code: string): Promise<{ sport: RankedSport; host: string; yours: boolean }> {
      const row = await db.byCode(cleanCode(code));
      if (!row || row.mode !== "friend") throw new Error("No game with that code.");
      return { sport: row.sport, host: (await db.names([row.host])).get(row.host) ?? "Player", yours: isMine(row, me) };
    },
    async join(me: string, code: string, team: number, can: Can = []): Promise<RoomView> {
      let row = await db.byCode(cleanCode(code));
      if (!row || row.mode !== "friend") throw new Error("No game with that code.");
      if (isMine(row, me)) return view(await tidy(row), me);
      row = await tidy(row);
      if (row.status === "expired") {
        // They tapped Invite again: the newer room is the one they meant, so an old invite still gets you in.
        const newer = await db.mine(row.host);
        if (!newer || newer.mode !== "friend" || newer.status !== "lobby") throw new Error("That game was closed. Ask them to invite you again.");
        row = newer;
      }
      if (row.status !== "lobby") throw new Error(row.status === "done" ? "That game is already over." : "Someone else already joined that game.");
      mustTeam(row.sport, team);
      const cur = await busy(me);
      if (cur?.status === "active") throw new Error("Finish the game you're in first.");
      await db.closeLobbies(me);
      const got = await sit(row, me, team, can);
      if (!got) throw new Error("Someone else just joined that game.");
      return view(got, me);
    },
    async settings(me: string, id: string, next: { rules?: unknown; quarter?: number | undefined }): Promise<RoomView> {
      const row = await db.match(id);
      if (!row || row.host !== me || row.mode !== "friend") throw new Error("That game isn't yours to change.");
      const was = settingsOf(row);
      const got = await db.change(id, "lobby", { settings: { rules: next.rules === undefined ? was.rules : cleanRules(next.rules), quarter: next.quarter ?? was.quarter, ...(was.arcade ? { arcade: true } : {}), ...(maySwing(row.settings) ? { can: ["pass"] } : {}) } }, true);
      if (!got) throw new Error("The game already started.");
      return view(got, me);
    },

    async get(me: string, id: string): Promise<RoomView> {
      const row = await db.match(id);
      if (!isMine(row, me)) throw new Error("That game isn't yours.");
      return view(await tidy(row), me);
    },
    /** "Still here", with the score on this phone. Also how a phone learns the other one quit. */
    async beat(me: string, id: string, s: [number, number]): Promise<{ status: MatchRow["status"] }> {
      const row = await db.match(id);
      if (!isMine(row, me)) throw new Error("That game isn't yours.");
      const now = await db.change(id, "active", { [seat(row, me) ? "guest_beat" : "host_beat"]: { at: clock(), s } });
      if (!now) return { status: (await db.match(id))?.status ?? "expired" };
      return { status: (await settle(now)).status };
    },
    async report(me: string, id: string, r: Omit<Report, "at">): Promise<RoomView> {
      const row = await db.match(id);
      if (!isMine(row, me)) throw new Error("That game isn't yours.");
      const i = seat(row, me);
      const old = i ? row.guest_report : row.host_report;
      if (row.status !== "active") return view(row, me);
      // A final score can't be taken back. "They left" can still turn into one if they came back.
      const next: Report = old && !old.left ? old : { ...r, at: clock() };
      const now = await db.change(id, "active", { [i ? "guest_report" : "host_report"]: next });
      return view(await settle(now ?? (await db.match(id))!), me);
    },
    /** Stop waiting, or walk out of a game (a loss, if it's ranked). */
    async leave(me: string, id: string, s: [number, number]): Promise<RoomView | null> {
      const row = await db.match(id);
      if (!isMine(row, me)) return null;
      if (row.status === "lobby") {
        const shut = await db.change(id, "lobby", { status: "expired" }, true);
        if (shut) return null;
        // Someone joined as you tapped Cancel. It has only just begun, so it's called off rather than lost.
        const now = await db.match(id);
        if (now?.status === "active") await db.change(id, "active", { status: "expired" });
        return null;
      }
      if (row.status !== "active") return view(row, me);
      const i = seat(row, me);
      if (!(i ? row.guest_report : row.host_report)) await db.change(id, "active", { [i ? "guest_report" : "host_report"]: { at: clock(), s, quit: true } satisfies Report });
      return view(await settle((await db.match(id))!), me);
    },
    async invite(me: string, id: string, to: string, allowed: (to: string) => Promise<boolean>): Promise<void> {
      const row = await db.match(id);
      if (!row || row.host !== me || row.mode !== "friend") throw new Error("That game isn't yours.");
      if (row.status !== "lobby") throw new Error("That game already started.");
      if (to === me) throw new Error("That's you.");
      if (!(await allowed(to))) throw new Error("You can invite friends and league mates.");
      const name = (await db.names([me])).get(me) ?? "A friend";
      await db.tell(to, { title: row.sport === "nba" ? "Basketball challenge" : "Football challenge", body: `${name} wants to play you head to head. Tap to join.`, path: `/rebuild/online?code=${row.code}` });
    },

    /**
     * Close finished seasons and pay them, a few people at a time so no single request does it all.
     * Runs from the nightly job and when someone opens Gameday; safe to run twice.
     */
    async closeSeasons(batch = 25): Promise<number> {
      const now = clock();
      const cur = seasonKey(now);
      const launch = await db.launchMonth();
      let paid = 0;
      for (const sport of RANKED_SPORTS)
        for (const back of [3, 2, 1]) {
          const season = monthBefore(cur, back);
          // Games that started just before midnight get time to finish.
          if (back === 1 && seasonKey(now - 4 * HOUR) !== cur) continue;
          let row = await db.season(sport, season);
          if (row?.done) continue;
          if (!row) {
            if (!(await db.count(sport, season))) continue;
            row = { sport, season, preseason: isPreseason(season, launch), champion: null, players: 0, done: false, started_at: iso(now) };
            if (!(await db.claimSeason(row))) continue;
          } else if (!row.players && now - Date.parse(row.started_at) < 120_000) continue;
          if (!row.players) {
            const all: RankRow[] = [];
            for (let from = 0; ; from += 500) {
              const page = await db.board(sport, season, from, 500, SEASON_MIN);
              all.push(...page);
              if (page.length < 500) break;
            }
            const pre = row.preseason;
            for (let i = 0; i < all.length; i += 200)
              await db.addResults(all.slice(i, i + 200).map((r, k) => ({ user_id: r.user_id, sport, season, place: i + k + 1, rating: r.rating, wins: r.wins, losses: r.losses, champion: !pre && i + k === 0, points: pre ? 0 : seasonPay(r.rating, i + k === 0), paid: false })));
            row = { ...row, players: all.length, champion: pre ? null : (all[0]?.user_id ?? null), done: all.length === 0 };
            await db.saveSeason(row);
            if (row.done) continue;
          }
          const due = await db.unpaid(sport, season, batch - paid);
          for (const r of due) {
            const game = sport === "nfl" ? "football" : "basketball";
            if (r.points) await db.pay(r.user_id, r.points, r.champion ? "Won a Gameday season" : "Gameday season", "gameday_season", `${season}:${sport}`);
            if (r.champion) await db.give(r.user_id, CHAMPION_ITEM[sport]);
            await db.setPaid(r);
            await db.tell(r.user_id, r.champion
              ? { title: `${seasonLabel(season)} champion`, body: `You finished first in ranked ${game}. The champion title and ${r.points.toLocaleString("en-US")} BB Points are yours.`, path: "/rebuild?at=gameday&g=you" }
              : { title: `${row.preseason ? "Preseason" : seasonLabel(season)} is over`, body: `You finished #${r.place} in ranked ${game}, in ${rankOf(r.rating).name}.${r.points ? ` +${r.points} BB Points.` : ""}`, path: "/rebuild?at=gameday&g=you" });
            paid++;
          }
          if (due.length === 0) await db.saveSeason({ ...row, done: true });
          if (paid >= batch) return paid;
        }
      return paid;
    },

    /** The badges on someone's profile: this season's rank in each sport they've placed in, and titles they've won. */
    async badges(user: string): Promise<{ sport: RankedSport; rank: Rank; wins: number; losses: number; season: string }[]> {
      const key = seasonKey(clock());
      const out: { sport: RankedSport; rank: Rank; wins: number; losses: number; season: string }[] = [];
      for (const sport of RANKED_SPORTS) {
        const r = (await db.rank(user, sport, key)) ?? null;
        const use = r?.placed ? r : await db.lastRank(user, sport, key);
        if (use?.placed) out.push({ sport, rank: rankOf(use.rating), wins: use.wins, losses: use.losses, season: seasonLabel(use.season) });
      }
      return out;
    },
    async titles(user: string): Promise<{ sport: RankedSport; season: string }[]> {
      return (await db.results(user)).filter((r) => r.champion).map((r) => ({ sport: r.sport, season: seasonLabel(r.season) }));
    },
  };
}
export type GamedayCore = ReturnType<typeof gamedayCore>;
