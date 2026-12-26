/**
 * Draft Night (pure): the real NFL / NBA / NHL / MLB / WNBA draft as it happens.
 *
 * - parseDraftFeed reads the public draft feed into one shape for every sport.
 * - projectPicks estimates who goes next (chance per player) from the board
 *   order, the team's listed needs and the feed's best fit. It is a model, not
 *   a market, and the numbers only move when a pick is made.
 * - landingRead explains what a pick means for fantasy: his path on the new
 *   team and which players already there are affected. Built only from the
 *   roster the app already has (dynasty value ranks), never invented stats.
 * - rookieScore ranks the class for dynasty rookie drafts.
 */

export type ProDraftSport = "nfl" | "nba" | "nhl" | "mlb" | "wnba";
export const PRO_DRAFT_SPORTS: ProDraftSport[] = ["nfl", "nba", "nhl", "mlb", "wnba"];
export const PRO_DRAFT_LABEL: Record<ProDraftSport, string> = { nfl: "NFL", nba: "NBA", nhl: "NHL", mlb: "MLB", wnba: "WNBA" };
export const PRO_DRAFT_PATH: Record<ProDraftSport, string> = {
  nfl: "football/nfl",
  nba: "basketball/nba",
  nhl: "hockey/nhl",
  mlb: "baseball/mlb",
  wnba: "basketball/wnba",
};
export const isProDraftSport = (s: unknown): s is ProDraftSport => typeof s === "string" && (PRO_DRAFT_SPORTS as string[]).includes(s);

export type DraftState = "pre" | "live" | "done";

export interface DraftTeam {
  id: string;
  abbr: string;
  name: string;
  short: string;
  logo: string | null;
  logoDark: string | null;
  record: string;
  standing: string;
  needs: { pos: string; met: boolean }[];
}

export interface DraftPlayer {
  id: string;
  /** The league's own athlete id when the feed has one (rosters use this id). */
  altId: string | null;
  name: string;
  pos: string;
  school: string;
  headshot: string | null;
  size: string;
  rank: number | null;
  posRank: number | null;
  /** The feed's scouting grade, when it has one. */
  grade: number | null;
}

export interface DraftPick {
  overall: number;
  round: number;
  pick: number;
  teamId: string;
  traded: boolean;
  tradeNote: string;
  player: DraftPlayer | null;
}

export interface ProDraft {
  sport: ProDraftSport;
  year: number;
  title: string;
  state: DraftState;
  stateLabel: string;
  round: number;
  rounds: number;
  picks: DraftPick[];
  teams: DraftTeam[];
  /** Overall number of the next pick to be made, null when the draft is over. */
  currentOverall: number | null;
  /** The feed's own "best available" list for the pick on the clock, best first. */
  bestAvailable: DraftPlayer[];
  bestFitId: string | null;
}

type Json = Record<string, unknown>;
const obj = (v: unknown): Json => (v && typeof v === "object" && !Array.isArray(v) ? (v as Json) : {});
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const str = (v: unknown) => (typeof v === "string" ? v : typeof v === "number" ? String(v) : "");
const num = (v: unknown) => {
  const n = typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" ? Number(v) : NaN;
  return Number.isFinite(n) ? n : null;
};

function parsePlayer(raw: unknown, positions: Map<string, string>): DraftPlayer | null {
  const a = obj(raw);
  const name = str(a["displayName"]).trim();
  const id = str(a["id"]);
  if (!name || !id) return null;
  const team = obj(a["team"]);
  const attrs = arr(a["attributes"]).map(obj);
  const attr = (n: string) => num(attrs.find((x) => str(x["name"]) === n)?.["displayValue"]);
  const size = [str(a["displayHeight"]), str(a["displayWeight"])].filter(Boolean).join(" · ");
  return {
    id,
    altId: str(a["alternativeId"]) || null,
    name,
    pos: positions.get(str(obj(a["position"])["id"])) ?? "",
    school: str(team["shortDisplayName"]) || str(team["location"]) || str(a["leagueAffiliation"]),
    headshot: str(obj(a["headshot"])["href"]) || null,
    size,
    rank: attr("overall"),
    posRank: attr("rank"),
    grade: attr("grade"),
  };
}

/** One shape for every sport's draft feed. Returns null when the feed has no picks. */
export function parseDraftFeed(raw: unknown, sport: ProDraftSport): ProDraft | null {
  const j = obj(raw);
  const positions = new Map(arr(j["positions"]).map(obj).map((p) => [str(p["id"]), str(p["abbreviation"]).toUpperCase()]));
  const teams: DraftTeam[] = arr(j["teams"]).map(obj).filter((t) => str(t["id"])).map((t) => {
    const rec = obj(t["record"]);
    return {
      id: str(t["id"]),
      abbr: str(t["abbreviation"]).toUpperCase(),
      name: str(t["displayName"]) || str(t["name"]),
      short: str(t["shortDisplayName"]) || str(t["name"]) || str(t["abbreviation"]),
      logo: str(t["logo"]) || null,
      logoDark: str(t["darkLogo"]) || null,
      record: str(rec["summary"]),
      standing: str(rec["standing"]),
      needs: arr(t["needs"]).map(obj).flatMap((n) => {
        const pos = positions.get(str(n["positionId"]));
        return pos ? [{ pos, met: n["met"] === true }] : [];
      }),
    };
  });
  const picks: DraftPick[] = arr(j["picks"]).map(obj).flatMap((p) => {
    const overall = num(p["overall"]);
    if (!overall) return [];
    return [{
      overall,
      round: num(p["round"]) ?? 1,
      pick: num(p["pick"]) ?? overall,
      teamId: str(p["teamId"]),
      traded: p["traded"] === true,
      tradeNote: str(p["tradeNote"]),
      player: parsePlayer(p["athlete"], positions),
    }];
  }).sort((a, b) => a.overall - b.overall);
  if (!picks.length) return null;

  const status = obj(j["status"]);
  const feedState = str(status["state"]);
  const made = picks.filter((p) => p.player).length;
  const next = picks.find((p) => !p.player) ?? null;
  const state: DraftState = feedState === "post" || (!next && made > 0) ? "done" : feedState === "in" || made > 0 ? "live" : "pre";
  const current = obj(j["current"]);
  const feedPick = num(current["pickId"]);
  const currentOverall = state === "done" ? null : feedPick && picks.some((p) => p.overall === feedPick && !p.player) ? feedPick : next?.overall ?? null;
  const seen = new Set<string>();
  const bestAvailable = [current["bestAvailable"], ...arr(current["bestAvailablePicks"])].flatMap((x) => {
    const p = parsePlayer(x, positions);
    if (!p || seen.has(p.id)) return [];
    seen.add(p.id);
    return [p];
  });
  const year = num(j["year"]) ?? new Date().getUTCFullYear();
  return {
    sport,
    year,
    title: str(j["shortDisplayName"]) || str(j["displayName"]) || `${year} ${PRO_DRAFT_LABEL[sport]} Draft`,
    state,
    stateLabel: state === "live" && feedState !== "in" ? "Between rounds" : state === "live" ? "Live" : state === "done" ? "Final" : "Upcoming",
    round: num(status["round"]) ?? next?.round ?? picks[picks.length - 1]!.round,
    rounds: num(j["rounds"]) ?? picks[picks.length - 1]!.round,
    picks,
    teams,
    currentOverall,
    bestAvailable,
    bestFitId: parsePlayer(current["bestFit"], positions)?.id ?? null,
  };
}

/* ---------------- Who goes next ---------------- */

/** What the screens get for one sport (built and cached on the server). */
export interface ProDraftPayload {
  draft: ProDraft;
  /** Who goes next, for the pick on the clock and the picks after it. */
  projections: PickProjection[];
  /** Best players still available (board order). */
  pool: PoolPlayer[];
  /** Fantasy read per made pick, keyed by overall pick number. */
  reads: Record<number, LandingRead>;
  builtAt: string;
}

/** A league's side of the draft (its rookie picks, teams, who has which player). */
export interface DraftLeagueContext {
  leagueId: string;
  leagueName: string;
  sport: string;
  dynasty: boolean;
  superflex: boolean;
  myTeamId: string | null;
  teams: { id: string; name: string; logoUrl: string | null }[];
  /** Rookie class these picks belong to. */
  nextClass: number | null;
  /** Unused rookie picks for the next class, in draft order where known. */
  picks: { id: string; round: number; slot: number | null; teamId: string; originalTeamId: string; /** The league has set its rookie order (false = projected from standings). */ final: boolean }[];
  /** App player id → fantasy team that has him. */
  owners: Record<string, string>;
  rookieDraftLive: boolean;
}

export interface PoolPlayer { id: string; name: string; pos: string; school: string; rank: number | null }

/** Ids the feed uses for players already picked (both id spaces). */
export function takenIds(d: ProDraft) {
  const out = new Set<string>();
  for (const p of d.picks) if (p.player) { out.add(p.player.id); if (p.player.altId) out.add(p.player.altId); }
  return out;
}

/**
 * Players still available, best first: the feed's own best-available list leads
 * (it knows who is left), then the prospect board. Board rows without a real id
 * (a pasted board) are only used before the first pick, because there is no id
 * to tell which of them are gone.
 */
export function buildPool(d: ProDraft, board: PoolPlayer[]): PoolPlayer[] {
  const taken = takenIds(d);
  const started = d.picks.some((p) => p.player);
  const out: PoolPlayer[] = [];
  const seen = new Set<string>();
  const byId = new Map(board.map((b) => [b.id, b]));
  for (const p of d.bestAvailable) {
    if (taken.has(p.id) || seen.has(p.id)) continue;
    seen.add(p.id);
    const b = byId.get(p.id);
    out.push({ id: p.id, name: p.name, pos: p.pos || b?.pos || "", school: p.school || b?.school || "", rank: p.rank ?? b?.rank ?? null });
  }
  for (const b of [...board].sort((x, y) => (x.rank ?? 9999) - (y.rank ?? 9999))) {
    if (seen.has(b.id) || taken.has(b.id)) continue;
    if (started && /^r\d+$/.test(b.id)) continue;
    seen.add(b.id);
    out.push(b);
  }
  return out;
}

export interface PickCandidate { id: string; name: string; pos: string; school: string; pct: number }
export interface PickProjection {
  overall: number;
  teamId: string;
  /** Up to three most likely players, most likely first; pct is 0–100. */
  top: PickCandidate[];
  /** NFL only: chance this pick is a QB, RB, WR or TE (0–100). */
  fantasyPct: number | null;
}

export const FANTASY_POS: Record<ProDraftSport, string[] | null> = { nfl: ["QB", "RB", "WR", "TE"], nba: null, nhl: null, mlb: null, wnba: null };
const SPECIALISTS = new Set(["K", "PK", "P", "LS"]);

function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
function mulberry(seed: number) {
  let a = seed || 1;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

const LOOK = 14;

function weights(d: ProDraft, slot: DraftPick, remaining: PoolPlayer[], isCurrent: boolean, qbTaken: boolean) {
  const team = d.teams.find((t) => t.id === slot.teamId);
  const tau = 1.4 + Math.min(6, slot.overall * 0.05);
  return remaining.slice(0, LOOK).map((p, i) => {
    let w = Math.exp(-i / tau);
    if (team?.needs.length && p.pos) {
      const need = team.needs.find((n) => n.pos === p.pos);
      w *= need ? (need.met ? 0.8 : 1.7) : 0.9;
    }
    if (d.sport === "nfl" && SPECIALISTS.has(p.pos) && slot.overall < 150) w *= 0.02;
    if (d.sport === "nfl" && p.pos === "QB" && qbTaken) w *= 0.1;
    if (isCurrent && d.bestFitId && p.id === d.bestFitId) w *= 1.8;
    return w;
  });
}

/**
 * Chance of each player going at the next `horizon` picks. The pick on the
 * clock is exact; later picks are simulated (who is left depends on the picks
 * before them). Seeded by the draft and the picks made, so the numbers hold
 * still until the board changes.
 */
export function projectPicks(d: ProDraft, pool: PoolPlayer[], opts: { horizon?: number; sims?: number } = {}): PickProjection[] {
  if (d.state === "done" || d.currentOverall == null || pool.length < 3) return [];
  const horizon = opts.horizon ?? 12;
  const sims = opts.sims ?? 500;
  const slots = d.picks.filter((p) => !p.player && p.overall >= d.currentOverall!).slice(0, horizon);
  if (!slots.length) return [];
  const qbTeams = new Set(d.picks.filter((p) => p.player?.pos === "QB").map((p) => p.teamId));
  const byId = new Map(pool.map((p) => [p.id, p]));
  const counts: Map<string, number>[] = slots.map(() => new Map());
  const made = d.picks.filter((p) => p.player).length;
  const rand = mulberry(hash(`${d.sport}:${d.year}:${made}`));
  const base = pool.slice(0, horizon + LOOK + 6);

  // Pick on the clock: exact shares.
  const w0 = weights(d, slots[0]!, base, true, qbTeams.has(slots[0]!.teamId));
  const sum0 = w0.reduce((a, b) => a + b, 0) || 1;
  w0.forEach((w, i) => counts[0]!.set(base[i]!.id, (w / sum0) * sims));

  for (let s = 0; s < sims && slots.length > 1; s++) {
    const left = [...base];
    const simQb = new Set(qbTeams);
    for (let k = 0; k < slots.length; k++) {
      const slot = slots[k]!;
      const w = weights(d, slot, left, k === 0, simQb.has(slot.teamId));
      const total = w.reduce((a, b) => a + b, 0);
      if (!total) break;
      let r = rand() * total, idx = 0;
      for (; idx < w.length - 1; idx++) { r -= w[idx]!; if (r <= 0) break; }
      const chosen = left[idx]!;
      if (k > 0) counts[k]!.set(chosen.id, (counts[k]!.get(chosen.id) ?? 0) + 1);
      if (chosen.pos === "QB") simQb.add(slot.teamId);
      left.splice(idx, 1);
    }
  }

  const fantasy = FANTASY_POS[d.sport];
  return slots.map((slot, k) => {
    const rows = [...counts[k]!.entries()].sort((a, b) => b[1] - a[1]);
    const total = rows.reduce((a, [, c]) => a + c, 0) || 1;
    const fantasyShare = fantasy ? rows.reduce((a, [id, c]) => a + (fantasy.includes(byId.get(id)?.pos ?? "") ? c : 0), 0) / total : null;
    return {
      overall: slot.overall,
      teamId: slot.teamId,
      top: rows.slice(0, 3).flatMap(([id, c]) => {
        const p = byId.get(id);
        return p ? [{ id, name: p.name, pos: p.pos, school: p.school, pct: Math.max(1, Math.round((c / total) * 100)) }] : [];
      }),
      fantasyPct: fantasyShare == null ? null : Math.round(fantasyShare * 100),
    };
  });
}

/* ---------------- Fantasy read on a landing spot ---------------- */

export interface Incumbent {
  /** The app's own player id (rosters use it). */
  id: string;
  name: string;
  /** "RB", or "PG/SG" for sports with several positions. */
  pos: string;
  /** Rank at his (first) position by dynasty value across the league, 1 = best. */
  posRank: number | null;
  /** Age in years, when the player table has it. */
  age?: number | null;
  /** Health right now (player-context availability), when known. An injured player keeps his job. */
  status?: "healthy" | "questionable" | "out" | "long";
  /** Share of his team's recent work at his position, 0 to 1 (job-holder recentShare); null or absent = no read. */
  share?: number | null;
  /** The feed's athlete id (ESPN), to match a drafted player to himself. */
  feedId?: string;
}

/**
 * The team as it stood when the pick was made. Once the draft is over the drafted players are on these rosters
 * too, so a rookie was read as sitting behind himself ("Jeremiyah Love owns this backfield"), or behind a teammate
 * taken after him. Classmates taken earlier stay: they were there.
 */
export function beforePick(picks: readonly DraftPick[], pick: Pick<DraftPick, "overall">, roster: Incumbent[]): Incumbent[] {
  const later = new Set(picks.filter((p) => p.player && p.overall >= pick.overall).map((p) => p.player!.altId).filter(Boolean) as string[]);
  return roster.filter((r) => !later.has(r.feedId ?? r.id.replace(/^\D*:/, "")));
}

export type LandingGrade = "A" | "B" | "C" | "D";
export interface LandingEffect { id: string; name: string; pos: string; dir: "up" | "down" | "new"; note: string }
export interface LandingRead {
  /** False when the pick doesn't move fantasy rosters (defense, late picks in slow-path sports). */
  relevant: boolean;
  grade: LandingGrade | null;
  label: string;
  lines: string[];
  affected: LandingEffect[];
}

const OLINE = new Set(["OT", "T", "G", "OG", "C", "OL", "IOL"]);
const first = (pos: string) => pos.split("/")[0] ?? pos;
const tag = (r: Incumbent) => `${first(r.pos)}${r.posRank}`;
const down = (g: LandingGrade): LandingGrade => (g === "A" ? "B" : g === "B" ? "C" : "D");
const up = (g: LandingGrade): LandingGrade => (g === "D" ? "C" : g === "C" ? "B" : "A");

function capitalLine(round: number) {
  if (round <= 1) return "Round 1 pick: teams give these players a role right away.";
  if (round <= 3) return "Day 2 pick: has to win the role, but the team invested in him.";
  return "Day 3 pick: a long shot to matter in year one.";
}

function nflRead(pick: { pos: string; round: number; overall?: number }, team: string, roster: Incumbent[]): LandingRead {
  const at = (pos: string) => roster.filter((r) => r.pos === pos && r.posRank != null).sort((a, b) => a.posRank! - b.posRank!);
  const qb = at("QB")[0] ?? null;
  const round = pick.round;
  const eff = (r: Incumbent, dir: LandingEffect["dir"], note: string): LandingEffect => ({ id: r.id, name: r.name, pos: r.pos, dir, note });

  if (pick.pos === "QB") {
    const wr = at("WR")[0], te = at("TE")[0];
    const catchers = [wr, te].filter((x): x is Incumbent => Boolean(x && x.posRank! <= 40)).map((r) => eff(r, "new", "New quarterback on the way"));
    if (qb && qb.posRank! <= 12) {
      return { relevant: true, grade: round <= 1 ? "C" : "D", label: "Blocked", lines: [`Sits behind ${qb.name} (${tag(qb)} in dynasty value).`, round <= 1 ? "A first-round pick behind a starter is a plan for later, not for this season." : capitalLine(round)], affected: round <= 1 ? [eff(qb, "down", "The team drafted his eventual replacement")] : [] };
    }
    if (qb && qb.posRank! <= 24) {
      return { relevant: true, grade: round <= 1 ? "B" : "C", label: "Open competition", lines: [`Competes with ${qb.name} (${tag(qb)}).`, capitalLine(round)], affected: round <= 2 ? [eff(qb, "down", "Job is in question"), ...catchers] : [] };
    }
    return { relevant: true, grade: round <= 1 ? "A" : round <= 3 ? "B" : "C", label: "Path to start", lines: [qb ? `Only ${qb.name} (${tag(qb)}) is ahead of him in ${team}.` : `${team} has no established starter ahead of him.`, capitalLine(round)], affected: round <= 2 ? [...(qb ? [eff(qb, "down", "Job is in question")] : []), ...catchers] : [] };
  }

  if (pick.pos === "RB") {
    const rbs = at("RB");
    const top = rbs[0] ?? null;
    const hit = round <= 3 ? rbs.filter((r) => r.posRank! <= 40).slice(0, 2).map((r) => eff(r, "down", "Shares the backfield now")) : [];
    if (!top || top.posRank! > 30) return { relevant: true, grade: round <= 2 ? "A" : round <= 3 ? "B" : "C", label: "Clear path", lines: [top ? `Best back there is ${top.name} (${tag(top)}). The lead role is open.` : `No established back in ${team}. The lead role is open.`, capitalLine(round)], affected: hit };
    if (top.posRank! > 12) return { relevant: true, grade: round <= 2 ? "B" : "C", label: "Competition", lines: [`Splits work with ${top.name} (${tag(top)}) to start.`, capitalLine(round)], affected: hit };
    return { relevant: true, grade: round <= 1 ? "C" : "D", label: "Behind a star", lines: [`${top.name} (${tag(top)}) owns this backfield.`, capitalLine(round)], affected: round <= 1 ? hit.slice(0, 1) : [] };
  }

  if (pick.pos === "WR") {
    const starters = at("WR").filter((r) => r.posRank! <= 36);
    const room = at("WR").filter((r) => r.posRank! <= 60);
    // A deep room buries a rookie even when nobody in it is a star: he is the fourth option.
    const deep = starters.length >= 3 || room.length >= 4;
    const named = (list: Incumbent[]) => list.map((r) => `${r.name} (${tag(r)})`).join(", ").replace(/, ([^,]*)$/, " and $1");
    let grade: LandingGrade = deep ? "D" : starters.length === 0 ? (room.length <= 2 ? "A" : "B") : starters.length === 1 ? "B" : "C";
    // A receiver taken this high is drafted to be the top target, whoever is already there:
    // never describe him as the second option or as buried.
    const elite = (pick.overall ?? 99) <= 12;
    const label = elite
      ? (deep ? "Starts in a full room" : starters.length === 0 ? "Clear path" : starters.length === 1 ? "Day-one starter" : "Drafted to start")
      : deep ? "Deep room" : starters.length === 0 ? "Clear path" : starters.length === 1 ? "Starting spot open" : "Crowded";
    const lines = [
      elite
        ? (deep ? `${named(room.slice(0, 3))} are already there, so targets get split early. A pick this high is drafted to start over them.`
          : starters.length === 0 ? `No top-36 receiver in ${team}. He is the top target from day one.`
          : starters.length === 1 ? `Starts across from ${starters[0]!.name} (${tag(starters[0]!)}) right away. A pick this high is drafted to become the top target.`
          : `${named(starters.slice(0, 2))} are there, but a pick this high starts right away.`)
        : deep ? `Joins a full room: ${named(room.slice(0, 3))} are already there. He starts behind all of them.`
        : starters.length === 0 ? `No top-36 receiver in ${team}. Targets are there to take.`
        : starters.length === 1 ? `A starting spot is open across from ${starters[0]!.name} (${tag(starters[0]!)}).`
        : `Has to pass ${named(starters.slice(0, 2))} for targets.`,
    ];
    if (elite && starters.length > 0) grade = up(grade);
    if (round >= 4) grade = down(grade);
    if (qb && qb.posRank! <= 10) { if (!deep) grade = up(grade); lines.push(`Catches passes from ${qb.name} (${tag(qb)}).`); }
    else if (!qb || qb.posRank! > 26) { grade = down(grade); lines.push(qb ? `Quarterback is a question: ${qb.name} (${tag(qb)}).` : "No settled quarterback to throw him the ball."); }
    else lines.push(`Quarterback: ${qb.name} (${tag(qb)}).`);
    lines.push(capitalLine(round));
    const affected = round <= 2
      ? [...at("WR").filter((r) => r.posRank! >= 20 && r.posRank! <= 60).slice(0, 2).map((r) => eff(r, "down", "More competition for targets")), ...(qb && round <= 1 ? [eff(qb, "up", "New weapon")] : [])]
      : [];
    return { relevant: true, grade, label, lines, affected };
  }

  if (pick.pos === "TE") {
    const top = at("TE")[0] ?? null;
    if (top && top.posRank! <= 10) return { relevant: true, grade: round <= 1 ? "C" : "D", label: "Blocked", lines: [`${top.name} (${tag(top)}) is the tight end here.`, capitalLine(round)], affected: round <= 1 ? [eff(top, "down", "The team drafted his eventual replacement")] : [] };
    return { relevant: true, grade: round <= 2 ? "B" : "C", label: "Role open", lines: [top ? `Competes with ${top.name} (${tag(top)}).` : `No established tight end in ${team}.`, capitalLine(round)], affected: round <= 2 && top && top.posRank! <= 30 ? [eff(top, "down", "Loses snaps")] : [] };
  }

  if (OLINE.has(pick.pos) && round <= 2) {
    const rb = at("RB")[0];
    const affected = [...(qb ? [eff(qb, "up", "Better protection")] : []), ...(rb ? [eff(rb, "up", "Better blocking")] : [])];
    return { relevant: affected.length > 0, grade: null, label: "Line help", lines: [`An early pick on the offensive line helps the players around him in ${team}.`], affected };
  }
  if (SPECIALISTS.has(pick.pos)) return { relevant: false, grade: null, label: "Specialist", lines: ["Kickers rarely matter in rookie drafts."], affected: [] };
  return { relevant: false, grade: null, label: OLINE.has(pick.pos) ? "Offensive line" : "Defense", lines: ["No direct change for fantasy rosters."], affected: [] };
}

function hoopsRead(pick: { pos: string; overall: number }, team: string, roster: Incumbent[], lottery: number): LandingRead {
  const mine = pick.pos.split("/").filter(Boolean);
  const overlap = roster.filter((r) => r.posRank != null && r.posRank <= 20 && (mine.length === 0 || r.pos.split("/").some((p) => mine.includes(p)))).sort((a, b) => a.posRank! - b.posRank!);
  const early = pick.overall <= lottery;
  const lines: string[] = [];
  let grade: LandingGrade;
  let label: string;
  if (overlap.length === 0) { grade = early ? "A" : pick.overall <= 30 ? "B" : "C"; label = "Room to play"; lines.push(`No established player at that spot in ${team}.`); }
  else if (overlap.length === 1) { grade = early ? "B" : "C"; label = "Shares the position"; lines.push(`Plays behind or next to ${overlap[0]!.name} (${tag(overlap[0]!)} in dynasty value).`); }
  else { grade = early ? "C" : "D"; label = "Crowded"; lines.push(`${overlap.slice(0, 2).map((r) => `${r.name} (${tag(r)})`).join(" and ")} are ahead at the position.`); }
  lines.push(early ? "Lottery pick: gets minutes from day one." : pick.overall <= 30 ? "First-round pick: has to earn a spot in the rotation." : "Second-round pick: a long shot to play much in year one.");
  return { relevant: pick.overall <= 45, grade, label, lines, affected: [] };
}

/** What a pick means for fantasy rosters. `roster` is the drafting team's current players. */
export function landingRead(sport: ProDraftSport, pick: { pos: string; overall: number; round: number }, team: string, roster: Incumbent[]): LandingRead {
  // No players read for this team means no read at all: never describe an empty depth chart.
  if (roster.length === 0 && (sport === "nfl" ? ["QB", "RB", "WR", "TE"].includes(pick.pos) : sport === "nba" || sport === "wnba")) {
    return { relevant: true, grade: null, label: "No read yet", lines: [`${team}'s current players didn't load, so there's no landing read for this pick yet.`], affected: [] };
  }
  if (sport === "nfl") return nflRead(pick, team, roster);
  if (sport === "nba") return hoopsRead(pick, team, roster, 14);
  if (sport === "wnba") return hoopsRead(pick, team, roster, 4);
  if (sport === "nhl") {
    if (pick.overall <= 3) return { relevant: true, grade: "B", label: "NHL-ready", lines: ["Top-three picks often play in the NHL right away."], affected: [] };
    return { relevant: pick.overall <= 32, grade: null, label: "Years away", lines: ["Most picks go back to junior, college or Europe for a year or more. A stash for deep dynasty leagues."], affected: [] };
  }
  return { relevant: pick.overall <= 40, grade: null, label: "Minors first", lines: ["Starts in the minors. Fantasy impact is usually two or more seasons out."], affected: [] };
}

/* ---------------- Dynasty rookie ranking ---------------- */

const CAPITAL_SCALE: Record<ProDraftSport, number> = { nfl: 48, nba: 14, wnba: 6, nhl: 20, mlb: 30 };
const GRADE_MULT: Record<LandingGrade, number> = { A: 1.12, B: 1, C: 0.88, D: 0.72 };

/**
 * How early a player should go in a dynasty rookie draft (higher = earlier):
 * draft capital, position (quarterbacks jump in superflex) and landing spot.
 * 0 means he isn't a rookie-draft player (NFL defense and linemen).
 */
export function rookieScore(sport: ProDraftSport, pos: string, overall: number, grade: LandingGrade | null, superflex: boolean, boardRank?: number | null) {
  // Before the draft, talent leads: the board rank counts for more than a mocked slot, which
  // bends to team needs. After the draft there is no board rank and the real pick stands.
  const mocked = boardRank != null && boardRank > 0;
  const slot = mocked ? 0.7 * boardRank! + 0.3 * overall : overall;
  const capital = 100 * Math.exp(-(slot - 1) / CAPITAL_SCALE[sport]);
  let mult = 1;
  if (sport === "nfl") {
    mult = pos === "RB" || pos === "WR" ? 1 : pos === "QB" ? (superflex ? 1.05 : 0.6) : pos === "TE" ? 0.72 : 0;
    // NFL boards push quarterbacks up; a back, receiver or tight end ranked in the top five of
    // the whole class is rare and goes first in rookie drafts whoever is picking.
    const top = mocked ? boardRank! : overall;
    if (pos !== "QB" && mult > 0) mult *= top <= 5 ? 1.2 : top <= 12 ? 1.08 : 1;
  }
  // A mocked landing spot is a guess, so it moves the score a little less than a real one.
  // It still has to move it: a receiver mocked into a full room should not go as if the job were open.
  const landing = grade ? (mocked ? 1 + (GRADE_MULT[grade] - 1) * 0.8 : GRADE_MULT[grade]) : 1;
  return Math.round(capital * mult * landing * 10) / 10;
}

export interface RookieRow {
  id: string;
  name: string;
  pos: string;
  school: string;
  headshot: string | null;
  /** Real draft pick, null while he is still on the board. */
  overall: number | null;
  teamId: string | null;
  score: number;
  read: LandingRead | null;
}

/**
 * The rookie class in dynasty order: drafted players by rookieScore, then
 * players still on the board as if they went where they are ranked.
 */
export function rookieBoard(d: ProDraft, reads: Record<number, LandingRead>, pool: PoolPlayer[], superflex: boolean, limit = 60): RookieRow[] {
  const rows: RookieRow[] = [];
  for (const p of d.picks) {
    if (!p.player) continue;
    const read = reads[p.overall] ?? null;
    const score = rookieScore(d.sport, p.player.pos, p.overall, read?.grade ?? null, superflex);
    if (score > 0) rows.push({ id: p.player.id, name: p.player.name, pos: p.player.pos, school: p.player.school, headshot: p.player.headshot, overall: p.overall, teamId: p.teamId, score, read });
  }
  const nextOverall = d.currentOverall ?? d.picks.length + 1;
  pool.slice(0, 80).forEach((p, i) => {
    const score = rookieScore(d.sport, p.pos, nextOverall + i, null, superflex, p.rank);
    if (score > 0) rows.push({ id: p.id, name: p.name, pos: p.pos, school: p.school, headshot: null, overall: null, teamId: null, score, read: null });
  });
  return rows.sort((a, b) => b.score - a.score).slice(0, limit);
}

/** "1.03" for the nth rookie in a league of `teams`. */
export function rookieSlotLabel(index: number, teams: number) {
  const n = Math.max(2, teams);
  return `${Math.floor(index / n) + 1}.${String((index % n) + 1).padStart(2, "0")}`;
}

/* ---------------- When to promote it ---------------- */

/** Weeks around each draft (month-day, inclusive). The feed decides "live"; this only decides when the app talks about it. */
const WINDOWS: Record<ProDraftSport, [string, string]> = {
  wnba: ["04-01", "04-22"],
  nfl: ["04-10", "05-03"],
  nba: ["06-10", "07-03"],
  nhl: ["06-14", "07-05"],
  mlb: ["07-01", "07-24"],
};

/** The year of the next draft: this year until its window has passed, then next year. */
export function upcomingDraftYear(sport: ProDraftSport, now = new Date()) {
  const y = new Date(now.getTime() - 5 * 3600_000).getUTCFullYear();
  return monthDay(now) > WINDOWS[sport][1] ? y + 1 : y;
}

/** Eastern calendar day as MM-DD. */
function monthDay(now: Date) {
  const et = new Date(now.getTime() - 5 * 3600_000);
  return `${String(et.getUTCMonth() + 1).padStart(2, "0")}-${String(et.getUTCDate()).padStart(2, "0")}`;
}
export function inDraftWindow(sport: ProDraftSport, now = new Date()) {
  const md = monthDay(now);
  const [a, b] = WINDOWS[sport];
  return md >= a && md <= b;
}
export const draftWindowSports = (now = new Date()) => PRO_DRAFT_SPORTS.filter((s) => inDraftWindow(s, now));

export type DraftPulseKind = "soon" | "live" | "recap";
export interface DraftPulse {
  sport: ProDraftSport;
  kind: DraftPulseKind;
  title: string;
  round: number;
  /** Next pick: number and team, null once the draft is over. */
  next: { overall: number; team: string; logo: string | null } | null;
  last: { overall: number; name: string; pos: string; team: string } | null;
}

export function pulseOf(d: ProDraft): DraftPulse {
  const team = (id: string) => d.teams.find((t) => t.id === id);
  const nextPick = d.currentOverall ? d.picks.find((p) => p.overall === d.currentOverall) : null;
  const lastPick = [...d.picks].reverse().find((p) => p.player) ?? null;
  return {
    sport: d.sport,
    kind: d.state === "live" ? "live" : d.state === "done" ? "recap" : "soon",
    title: d.title,
    round: d.round,
    next: nextPick ? { overall: nextPick.overall, team: team(nextPick.teamId)?.short ?? "", logo: team(nextPick.teamId)?.logo ?? null } : null,
    last: lastPick?.player ? { overall: lastPick.overall, name: lastPick.player.name, pos: lastPick.player.pos, team: team(lastPick.teamId)?.abbr ?? "" } : null,
  };
}
