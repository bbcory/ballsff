import type { SportKey } from "./sports-config";

/**
 * Objective tags and short player context for live plays, derived only from
 * the plays we already store (scores, clock, period, text, shot data). Nothing
 * is guessed: a tag appears only when the feed's own data proves it.
 */
export interface TaggablePlay {
  sequence: number;
  period: number;
  periodLabel: string;
  clock: string;
  team: string;
  playType: string;
  text: string;
  isScoring: boolean;
  isTurnover: boolean;
  homeScore: number;
  awayScore: number;
  athleteId?: string;
  athleteName?: string;
  shootingPlay?: boolean;
  shotMade?: boolean | null;
  shotDistance?: number | null;
  scoreValue?: number | null;
  yardLine?: string;
  downDistance?: string;
}

export type TagTone = "situation" | "style";
export interface PlayTag { label: string; tone: TagTone }
export interface PlayContext { tags: PlayTag[]; context: string; shot?: string; blockedBy?: string }

const SHOT_TYPES: Array<[RegExp, string]> = [
  [/alley[- ]?oop/i, "Alley-oop"],
  [/tip[- ]?(?:in|shot|dunk)|putback/i, "Tip-in"],
  [/dunk/i, "Dunk"],
  [/finger ?roll/i, "Finger roll"],
  [/floating|floater/i, "Floater"],
  [/hook/i, "Hook"],
  [/layup|lay up/i, "Layup"],
  [/step[- ]?back/i, "Step-back"],
  [/fade ?away|fadeaway/i, "Fadeaway"],
  [/pull[- ]?up/i, "Pull-up"],
  [/turnaround/i, "Turnaround"],
  [/bank/i, "Bank shot"],
  [/jump ?shot|jumper/i, "Jumper"],
];

/**
 * Basketball shot detail from the feed's own text and distance, e.g.
 * "Floater · 8 ft" or "Step-back 3 · 26 ft", plus the blocker named by the
 * feed ("X blocks Y's ..."). Nothing is shown when the feed doesn't say it.
 */
export function shotDetail(p: Pick<TaggablePlay, "text" | "playType" | "shotDistance" | "scoreValue" | "shootingPlay">): {
  shot?: string;
  blockedBy?: string;
} {
  const w = `${p.playType} ${p.text}`;
  if (/free throw/i.test(w)) return {};
  const blockedBy = p.text.match(/^(.+?)\s+blocks\s+/i)?.[1]?.trim() || undefined;
  const isShot = p.shootingPlay || /shot|layup|dunk|jumper|floater|hook|tip/i.test(w);
  if (!isShot) return blockedBy ? { blockedBy } : {};
  const ftText = p.text.match(/(\d{1,2})-(?:foot|ft)/i)?.[1];
  const dist = p.shotDistance != null && p.shotDistance > 0 ? Math.round(p.shotDistance) : ftText ? Number(ftText) : null;
  const three = p.scoreValue === 3 || /three point|3-pt|3pt/i.test(w);
  const type = SHOT_TYPES.find(([re]) => re.test(w))?.[1];
  let label = type ?? (three ? "Three" : "");
  if (three && type && type !== "Three") label = `${type} 3`;
  const shot = [label, dist != null ? `${dist} ft` : ""].filter(Boolean).join(" · ") || undefined;
  return { ...(shot ? { shot } : {}), ...(blockedBy ? { blockedBy } : {}) };
}

const HOOPS = new Set<SportKey>(["nba", "ncaam", "ncaaw"]);
const FOOTBALL = new Set<SportKey>(["nfl", "ncaaf"]);
const REGULATION: Partial<Record<SportKey, number>> = { nba: 4, ncaaw: 4, ncaam: 2, nfl: 4, ncaaf: 4, nhl: 3, mlb: 9, soccer: 2 };

/** Seconds left in the period from "M:SS" or "SS.s"; null when unknown. */
export function clockSeconds(clock: string): number | null {
  const c = clock.trim();
  const m = c.match(/^(\d{1,2}):(\d{2})(?:\.\d+)?$/);
  if (m) return Number(m[1]) * 60 + Number(m[2]);
  const s = c.match(/^(\d{1,2})(?:\.\d+)?$/);
  return s ? Number(s[1]) : null;
}

const words = (p: TaggablePlay) => `${p.playType} ${p.text}`;
const yardsOf = (text: string) => {
  const m = text.match(/(?:for|gain(?:ed)?(?: of)?)\s+(-?\d+)\s+(?:yards?|yds?)|\b(\d{1,2})\s*[- ]?(?:yd|yard)s?\b/i);
  return m ? Number(m[1] ?? m[2]) : null;
};

/**
 * Tags for every play in a game. `plays` may be in any order; the result is
 * keyed by sequence. `final` marks a finished game so the decisive score can
 * be named game-winning.
 */
export function tagPlays(
  sport: SportKey,
  plays: TaggablePlay[],
  opts: { home: string; away: string; final: boolean },
): Map<number, PlayContext> {
  const out = new Map<number, PlayContext>();
  if (sport === "ufc") return out;
  const list = [...plays].sort((a, b) => a.sequence - b.sequence);
  const reg = REGULATION[sport] ?? 4;

  // Decisive score: the last moment the eventual winner went ahead for good.
  let winnerSeq: number | null = null;
  const last = list.at(-1);
  if (opts.final && last && last.homeScore !== last.awayScore) {
    const homeWon = last.homeScore > last.awayScore;
    let prevMargin = 0;
    for (const p of list) {
      const margin = homeWon ? p.homeScore - p.awayScore : p.awayScore - p.homeScore;
      if (prevMargin <= 0 && margin > 0) winnerSeq = p.sequence;
      prevMargin = margin;
    }
  }

  let prevHome = 0;
  let prevAway = 0;
  let firstScoreDone = false;
  let lastTurnover: { idx: number; period: number; secs: number | null } | null = null;
  const scorers: Array<{ team: string; athlete: string; pts: number }> = [];
  const shots = new Map<string, boolean[]>();
  const tally = new Map<string, number>();
  const mlbLine = new Map<string, { h: number; ab: number }>();

  list.forEach((p, idx) => {
    const tags: PlayTag[] = [];
    const add = (label: string, tone: TagTone = "situation") => {
      if (!tags.some((t) => t.label === label)) tags.push({ label, tone });
    };
    const w = words(p);
    const homeGain = p.homeScore - prevHome;
    const awayGain = p.awayScore - prevAway;
    const scored = homeGain > 0 || awayGain > 0;
    const scorerHome = homeGain > 0 && awayGain <= 0;
    const pts = scorerHome ? homeGain : awayGain;
    const before = scorerHome ? prevHome - prevAway : prevAway - prevHome;
    const after = scorerHome ? p.homeScore - p.awayScore : p.awayScore - p.homeScore;
    const margin = Math.abs(p.homeScore - p.awayScore);
    const secs = clockSeconds(p.clock);
    const finalPeriod = p.period >= reg;
    const id = p.athleteId || p.athleteName || "";
    let context = "";

    if (scored && homeGain >= 0 && awayGain >= 0) {
      if (winnerSeq === p.sequence) add("Game-winning");
      else if (after === 0 && before < 0) add("Game-tying");
      else if (after > 0 && before <= 0) add(before < 0 ? "Lead change" : "Lead-taking");
      if (!firstScoreDone && FOOTBALL.has(sport)) add("First strike", "style");
      firstScoreDone = true;
    }

    // Late, close moments.
    if (sport === "mlb") {
      const bottom = /^bot/i.test(p.periodLabel);
      if (scored && scorerHome && bottom && p.period >= reg && before <= 0 && after > 0) add("Walk-off");
      if (p.period >= reg - 1 && margin <= 2 && (scored || p.isTurnover)) add("Clutch");
    } else if (finalPeriod && secs != null) {
      const close = HOOPS.has(sport) ? margin <= 5 : FOOTBALL.has(sport) ? margin <= 8 : sport === "nhl" ? margin <= 1 : false;
      const notable = scored || p.isTurnover || Boolean(p.shootingPlay);
      if (close && secs <= 120 && notable) add("Clutch");
      else if (close && secs <= 300 && scored) add("Crunch time");
    }
    if (FOOTBALL.has(sport) && (p.period === 2 || p.period === 4) && secs != null && secs <= 120) add("Two-minute drill");
    if (sport === "nhl" && p.period > reg && scored) add("Overtime");

    // Off a turnover: the score came straight off the other side's mistake.
    if (p.isTurnover || /\bsteal|turnover|intercept|fumble|giveaway|takeaway\b/i.test(w)) {
      if (!scored) lastTurnover = { idx, period: p.period, secs };
    } else if (scored && lastTurnover && lastTurnover.period === p.period) {
      const gap = lastTurnover.secs != null && secs != null ? lastTurnover.secs - secs : null;
      if (HOOPS.has(sport) && gap != null && gap >= 0 && gap <= 8) {
        add(/steal/i.test(words(list[lastTurnover.idx]!)) ? "Off steal" : "Off turnover");
        add("Transition");
      } else if (FOOTBALL.has(sport) && idx - lastTurnover.idx <= 12) add("Off turnover");
      else if (sport === "nhl" && gap != null && gap >= 0 && gap <= 10) add("Off turnover");
      lastTurnover = null;
    } else if (scored) lastTurnover = null;
    if (/fast ?break|transition/i.test(w)) add("Transition");

    // Style tags, sport by sport.
    if (HOOPS.has(sport) && p.shootingPlay && p.shotMade) {
      if (/dunk/i.test(w)) add("Dunk", "style");
      if (/alley/i.test(w)) add("Alley-oop", "style");
      if (/fadeaway|fade away/i.test(w)) add("Fadeaway", "style");
      if (/step ?back/i.test(w)) add("Step-back", "style");
      if (p.scoreValue === 3) add((p.shotDistance ?? 0) >= 28 ? "Snipe" : "Three", "style");
      else if (!/free throw/i.test(w) && (p.shotDistance ?? 0) >= 10 && (p.shotDistance ?? 0) <= 22) add("Midrange", "style");
      if (/buzzer|end of (?:period|quarter|half)/i.test(w) || (secs === 0 && /\./.test(p.clock))) add("Buzzer-beater", "style");
    }
    if (FOOTBALL.has(sport)) {
      const yds = yardsOf(p.text);
      const pass = /pass|reception|complete/i.test(w) && !/incomplete|intercept/i.test(w);
      const rush = /rush|run\b|left end|right end|up the middle|scramble/i.test(w) && !pass;
      const td = /touchdown|\btd\b/i.test(w);
      if (pass && yds != null && yds >= 20) add(td && yds >= 25 ? "Dot" : "Deep ball", "style");
      if (rush && yds != null && yds >= 20) add("Beastmode", "style");
      const spot = p.yardLine?.match(/^([A-Z]{2,4})\s+(\d{1,2})$/);
      if (spot && spot[1] !== p.team && Number(spot[2]) <= 20 && !/kick|punt/i.test(w)) add("Red zone", "style");
      if (/^4th/i.test(p.downDistance ?? "") && /first down|1st down|touchdown/i.test(p.text) && !/punt|field goal/i.test(w)) add("4th-down conversion", "style");
    }
    if (sport === "mlb") {
      const ev = Number(p.text.match(/Batted:\s*([\d.]+)\s*mph/)?.[1] ?? 0);
      const dist = Number(p.text.match(/Batted:[^—]*?(\d{3})\s*ft/)?.[1] ?? 0);
      const hr = /home run|homers|grand slam/i.test(w);
      if (hr && (dist >= 420 || ev >= 108)) add("No-doubter", "style");
      if (ev >= 105) add("Exit velo high", "style");
      if (/opposite field/i.test(p.text)) add("Oppo", "style");
      if (/grand slam/i.test(w)) add("Grand slam", "style");
    }
    if (sport === "nhl" && scored) {
      if (/power play|ppg/i.test(w)) add("Power play", "style");
      if (/short ?handed|shg/i.test(w)) add("Shorthanded", "style");
      if (/empty net|\ben\b/i.test(w)) add("Empty net", "style");
      if (/penalty shot/i.test(w)) add("Penalty shot", "style");
    }

    // Player context from this game only.
    if (scored && id && pts > 0 && (homeGain >= 0 && awayGain >= 0)) {
      const team = scorerHome ? opts.home : opts.away;
      scorers.push({ team, athlete: id, pts });
      // Straight points: his share of the team's consecutive scores.
      let straight = 0;
      for (let i = scorers.length - 1; i >= 0; i -= 1) {
        const s = scorers[i]!;
        if (s.team !== team) continue;
        if (s.athlete !== id) break;
        straight += s.pts;
      }
      // Unanswered run for the team.
      let run = 0;
      for (let i = scorers.length - 1; i >= 0; i -= 1) {
        if (scorers[i]!.team !== team) break;
        run += scorers[i]!.pts;
      }
      if (HOOPS.has(sport) && straight >= 6) context = `${straight} straight ${team} points`;
      else if (HOOPS.has(sport) && run >= 8) context = `${team} on a ${run}-0 run`;
      if (!HOOPS.has(sport) && sport !== "mlb") {
        const what = sport === "nhl" || sport === "soccer" ? "goal" : FOOTBALL.has(sport) && /touchdown|\btd\b/i.test(w) ? "TD" : "";
        const n = what ? (tally.get(id) ?? 0) + 1 : 0;
        if (what) tally.set(id, n);
        if (what && n >= 2) context = n === 3 && what === "goal" ? "Hat trick" : `${ordinal(n)} ${what} of the game`;
      }
    }
    if (HOOPS.has(sport) && p.shootingPlay && id && !/free throw/i.test(w)) {
      const hist = shots.get(id) ?? [];
      hist.push(Boolean(p.shotMade));
      shots.set(id, hist);
      const made = hist.filter(Boolean).length;
      let streak = 0;
      for (let i = hist.length - 1; i >= 0 && hist[i] === hist.at(-1); i -= 1) streak += 1;
      const line = `${made}-${hist.length} FG`;
      if (p.shotMade && streak >= 3) context ||= `Hot · ${streak} straight makes · ${line}`;
      else if (p.shotMade && hist.length >= 6 && made / hist.length >= 0.6) context ||= `Hot · ${line}`;
      else if (!p.shotMade && streak >= 4) context ||= `Cold · ${streak} straight misses · ${line}`;
    }
    if (sport === "mlb" && id && /^(single|double|triple|home run|.*out|strikeout|field error|fielders choice.*|grounded into dp|double play)$/i.test(p.playType)) {
      const rec = mlbLine.get(id) ?? { h: 0, ab: 0 };
      rec.ab += 1;
      if (/^(single|double|triple|home run)$/i.test(p.playType)) rec.h += 1;
      mlbLine.set(id, rec);
      if (rec.h >= 2 && /^(single|double|triple|home run)$/i.test(p.playType)) context = `${rec.h}-for-${rec.ab} today`;
    }

    const detail = HOOPS.has(sport) ? shotDetail(p) : {};
    if (detail.blockedBy) add("Block", "style");
    const priority = scored || tags.some((t) => t.tone === "situation");
    if (tags.length || context || detail.shot || detail.blockedBy)
      out.set(p.sequence, { tags: priority ? tags : tags.filter((t) => t.tone === "style"), context, ...detail });
    prevHome = p.homeScore;
    prevAway = p.awayScore;
  });
  return out;
}

function ordinal(n: number) {
  return n === 2 ? "2nd" : n === 3 ? "3rd" : `${n}th`;
}
