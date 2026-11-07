/**
 * Built-in take writer for Creator Studio graphics. No model calls: every take
 * is composed from the card's own facts, so it costs nothing and can't make
 * anything up.
 *
 * How a take is built:
 *  1. Find the story. Each topic scores the angles its facts support (role
 *     change, touchdown luck, matchup, streak, usage gap, season-best…). The
 *     strongest goes first; players in one post can be steered to different
 *     angles with `avoid`.
 *  2. Say what it means. A story line interprets the number instead of only
 *     restating it.
 *  3. Take a side. A second sentence is either supporting evidence or a verdict
 *     set by the creator's rating and tone (hype, analyst, blunt, funny), plus
 *     the creator's own phrases. No stock hedges.
 *  4. Never repeat. Previously used takes (device + account history) and
 *     recently used openings are skipped; when everything is used, return "".
 *
 * Runtime imports stay inside this file (types only from graphic-model) so the
 * writer can be checked on its own.
 */
import type { GraphicRating, GraphicTemplate, SummaryFacts } from "./graphic-model";

export type WriterTone = "analyst" | "hype" | "blunt" | "funny";
export const WRITER_TONES: { key: WriterTone; label: string; example: string }[] = [
  { key: "analyst", label: "Analyst", example: "The numbers back it up." },
  { key: "hype", label: "Hype", example: "This is the guy. Ride it." },
  { key: "blunt", label: "Blunt", example: "Easy call. No debate." },
  { key: "funny", label: "Funny", example: "His managers are eating well this week." },
];
export interface WriterProfile { tone: WriterTone; phrases: string[]; banned: string[] }
export const DEFAULT_WRITER: WriterProfile = { tone: "analyst", phrases: [], banned: [] };

/** Phrases that make text read machine-written; never used, whatever the profile says. */
export const BANNED_PHRASES = ["delve", "notably", "it's worth noting", "worth noting", "testament", "landscape", "when it comes to", "in a league where", "not a guarantee", "no guarantee", "tapestry", "game-changer", "at the end of the day", "it remains to be seen", "only time will tell"];

export const MAX_TAKE_LENGTH = 240;

const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const n = (v: number) => v.toFixed(1);
const pct = (v: number) => `${Math.round(v)}%`;
/** Counts (touches) read as "22" rather than "22.0". */
const c1 = (v: number) => { const x = Math.round(v * 10) / 10; return Number.isInteger(x) ? String(x) : x.toFixed(1); };
const WORDS = ["zero", "one", "two", "three", "four", "five"];
const word = (k: number) => WORDS[k] ?? String(k);
const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
const article = (grade: string) => /^[AEF]/.test(grade) ? "an" : "a";
const ordinal = (k: number) => `${k}${k % 100 >= 11 && k % 100 <= 13 ? "th" : ["th", "st", "nd", "rd"][k % 10] ?? "th"}`;
function hash(s: string) { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; }

export type SummaryAngle = { key: string; weight: number; story: string[]; support: string[] };

type Group = "recap_up" | "recap_down" | "shock" | "waiver" | "buy" | "sell" | "start" | "fade" | "panic" | "risers" | "playoffs" | "outlook";
function groupOf(t: GraphicTemplate): Group {
  switch (t) {
    case "booms": case "top_performers": case "superlatives": return "recap_up";
    case "duds": return "recap_down";
    case "shock": return "shock";
    case "waiver": case "waiver_tiers": return "waiver";
    case "buy_low": return "buy";
    case "sell_high": return "sell";
    case "smash": case "plays": case "start_sit": case "matchup_tiers": return "start";
    case "tough": return "fade";
    case "panic": return "panic";
    case "risers": return "risers";
    case "playoffs": return "playoffs";
    default: return "outlook";
  }
}
const RECAP = new Set<Group>(["recap_up", "recap_down", "shock"]);

/** The story angles a topic's facts support, strongest first. Missing facts never create an angle. */
export function summaryAngles(template: GraphicTemplate, f: SummaryFacts, _rating?: GraphicRating): SummaryAngle[] {
  const g = groupOf(template), L = f.last || f.name, out: SummaryAngle[] = [];
  const add = (key: string, weight: number, story: string[], support: string[] = []) => { if (weight > 0 && story.length) out.push({ key, weight, story, support }); };
  const vs = f.opp ? ` against ${f.opp}` : "";
  const nonQb = f.pos !== "QB";

  if (RECAP.has(g)) {
    const up = g !== "recap_down";
    const pts = f.points;
    if (isNum(pts)) {
      if (isNum(f.tdPoints) && pts > 0) {
        const td = f.tdPoints, share = td / pts;
        if (td > 0 && share >= 0.45 && up) add("touchdowns", 9, [
          `Touchdowns did the heavy lifting for ${L}: ${n(td)} of his ${n(pts)} points.`,
          `Take away the scores and ${L}'s day looks a lot smaller, since ${n(td)} of his ${n(pts)} points were touchdowns.`,
          `${L} cashed in near the goal line, and that covered ${n(td)} of his ${n(pts)} points.`,
          `Most of ${L}'s ${n(pts)} came on the scoreboard: ${n(td)} points from touchdowns alone.`,
          `${L} needed the end zone for this one, with ${n(td)} of ${n(pts)} points coming on scores.`,
        ], [`${n(td)} of the ${n(pts)} came on touchdowns.`]);
        if (td === 0 && pts >= 15 && up) add("no-touchdown", 8, [
          `${L} got to ${n(pts)} points without a touchdown, which is the kind of score that holds up.`,
          `${L} put up ${n(pts)} with zero touchdowns, so this one wasn't luck.`,
          `All ${n(pts)} of ${L}'s points came without a score, and that's what makes it real.`,
          `No touchdown needed: ${L} still got to ${n(pts)} points.`,
          `${L} reached ${n(pts)} on yards and catches alone.`,
        ], [`He didn't need a touchdown to get there.`]);
        if (td === 0 && !up) add("no-touchdown", 5, [
          `${L} never got into the end zone, and the rest of his day couldn't make up for it.`,
          `No touchdown for ${L}${vs}, and the floor wasn't there to save him.`,
          `${L} was shut out of the end zone${vs}.`,
        ]);
      }
      if (isNum(f.delta) && isNum(f.projected) && f.basis) {
        const base = f.basis === "projection" ? "projection" : "average", abs = n(Math.abs(f.delta));
        if (f.delta > 0 && up) add("beat-baseline", 7, [
          `${L} beat his ${n(f.projected)}-point ${base} by ${abs}.`,
          `${L} cleared his ${base} by ${abs} points${vs}.`,
          ...(f.basis === "projection" ? [`We had ${L} at ${n(f.projected)}, and he gave us ${n(pts)}.`, `Nobody saw ${n(pts)} coming from ${L}, not with a ${n(f.projected)}-point projection.`] : [`${L} usually averages ${n(f.projected)}, and this week he gave you ${n(pts)}.`]),
          ...(pts >= f.projected * 2 && f.projected > 0 ? [`${L} more than doubled his ${base}: ${n(pts)} against ${n(f.projected)}.`] : []),
        ], [`That's ${abs} over his ${base}.`]);
        if (f.delta < 0 && !up) add("missed-baseline", 7, [
          `${L} came in ${abs} points under his ${n(f.projected)}-point ${base}.`,
          `${L} left ${abs} points on the table against his ${base}.`,
          `${L} missed his ${base} by ${abs} points${vs}.`,
          ...(f.basis === "projection" ? [`We had ${L} at ${n(f.projected)}, and he managed ${n(pts)}.`] : [`${L} normally gives you ${n(f.projected)}, and this week it was ${n(pts)}.`]),
        ], [`That's ${abs} under his ${base}.`]);
      }
      if (f.seasonRank && f.seasonRank.of >= 3) {
        const { rank, of } = f.seasonRank;
        if (rank === 1 && up) add("season-best", 8, [
          `That's ${L}'s best game of the season.`,
          `This is the top score of ${L}'s ${of}-game season.`,
          `${L} just had his best week of the year.`,
          `Season high for ${L}, out of ${of} games played.`,
        ], [`It's his best game in ${of} tries.`]);
        if (rank === of && !up) add("season-low", 7, [
          `That's ${L}'s worst game of the season.`,
          `Season low for ${L}, out of ${of} games.`,
          `${L} hasn't had a quieter week all year.`,
        ], [`It's his lowest score in ${of} games.`]);
      }
      if (isNum(f.snap)) {
        const s = f.snap;
        if (s >= 80 && up) add("snaps", 6, [
          `${L} was on the field for ${pct(s)} of the snaps, so the role is there to repeat it.`,
          `${L} played ${pct(s)} of the snaps, which is a full-time job.`,
          `With ${pct(s)} of the snaps, ${L} had every chance to produce and did.`,
        ], [`He played ${pct(s)} of the snaps.`]);
        else if (s < 50 && !up) add("snaps", 8, [
          `${L} only played ${pct(s)} of the snaps, and you can't score from the sideline.`,
          `Just ${pct(s)} of the snaps for ${L}, which explains most of it.`,
          `${L} barely saw the field: ${pct(s)} of the snaps.`,
        ], [`He played only ${pct(s)} of the snaps.`]);
        else if (s < 50 && up) add("snaps", 6, [
          `${L} did this on just ${pct(s)} of the snaps.`,
          `Only ${pct(s)} of the snaps, and ${L} still got there.`,
          `${L} made the most of limited work, playing ${pct(s)} of the snaps.`,
        ], [`That was on ${pct(s)} of the snaps.`]);
        else add("snaps", 2, [`${L} played ${pct(s)} of the snaps${vs}.`, `${L} was out there for ${pct(s)} of the snaps.`, `A ${pct(s)} snap share for ${L} this week.`], [`He played ${pct(s)} of the snaps.`]);
      }
      if (f.line && !/unavailable|no recorded/i.test(f.line)) add("box-score", 3, [
        `${L}'s line${vs}: ${f.line}.`,
        `The box score for ${L}: ${f.line}.`,
        `${f.line} for ${L}${vs}.`,
        `Here's what ${L} put up${vs}: ${f.line}.`,
      ], [`His line: ${f.line}.`]);
      add("points", 1, [
        `${n(pts)} points for ${L}${vs}.`,
        `${L} finished with ${n(pts)} points${vs}.`,
        `${L}'s day ended at ${n(pts)} points.`,
        `Final tally for ${L}: ${n(pts)} points.`,
      ]);
    }
    return out.sort((a, b) => b.weight - a.weight);
  }

  // Forward-looking topics.
  const rt = f.recentTouches, tt = f.touchTrend, sj = f.snapJump, rp = f.recentPpr, ppg = f.ppg, xfp = f.xfp;
  if (g === "waiver") {
    if (isNum(sj) && sj >= 8) add("snap-change", 9, [
      `${L}'s snap share jumped ${Math.round(sj)} points, and playing time comes before points.`,
      `The snaps are moving for ${L}: up ${Math.round(sj)} points from earlier in the year.`,
      `${L} is suddenly on the field a lot more, up ${Math.round(sj)} points in snap share.`,
    ], [`His snap share is up ${Math.round(sj)} points.`]);
    if (isNum(tt) && tt >= 2.5 && nonQb) add("workload-change", 8, [
      `${L} is getting ${c1(tt)} more touches a game than he was earlier in the year.`,
      `The work keeps growing for ${L}, up ${c1(tt)} touches a game.`,
      `${L}'s role is expanding, with ${c1(tt)} extra touches per game.`,
    ], isNum(rt) ? [`He's at ${c1(rt)} touches a game lately.`] : []);
    if (isNum(f.rostered) && f.rostered < 30) add("availability", 5, [
      `${L} is only ${pct(f.rostered)} rostered elsewhere, so there's a good chance he's on your wire.`,
      `At ${pct(f.rostered)} rostered, ${L} is still out there in most leagues.`,
      `Most leagues are sleeping on ${L}: ${pct(f.rostered)} rostered.`,
    ], [`He's ${pct(f.rostered)} rostered on other sites.`]);
    if (isNum(f.easyAhead) && f.easyAhead >= 2) add("schedule", 5, [
      `${L} has ${word(f.easyAhead)} soft matchups in his next three.`,
      `The schedule opens up for ${L}, with ${word(f.easyAhead)} good matchups coming.`,
    ], [`${cap(word(f.easyAhead))} of his next three matchups are friendly.`]);
    if (isNum(f.projection)) add("projection", 3, f.projection >= 8 ? [
      `${L} projects for ${n(f.projection)} points this week, so he can play right away.`,
      `${L} is a plug-and-play option at ${n(f.projection)} projected points.`,
    ] : [
      `${L} is more of a stash than a this-week play at ${n(f.projection)} projected points.`,
      `At ${n(f.projection)} projected points, ${L} is a stash for now.`,
    ], [`He projects for ${n(f.projection)} this week.`]);
  }
  if (g === "buy" || g === "sell") {
    const buy = g === "buy";
    if (isNum(xfp) && isNum(rp)) {
      if (buy && xfp > rp + 1) add("usage-gap", 9, [
        `${L}'s usage is worth about ${n(xfp)} points a game, but he's only scoring ${n(rp)}.`,
        `The work says ${n(xfp)} a game for ${L}, and the results say ${n(rp)}.`,
        `${L} is underperforming his role by ${n(xfp - rp)} points a game.`,
      ], [`His usage is worth ${n(xfp)} a game.`]);
      if (!buy && rp > xfp + 1) add("usage-gap", 9, [
        `${L} is scoring ${n(rp)} a game on usage worth about ${n(xfp)}.`,
        `${L} is outrunning his role by ${n(rp - xfp)} points a game.`,
        `The results (${n(rp)} a game) are ahead of the work (${n(xfp)}) for ${L}.`,
      ], [`His usage is worth ${n(xfp)} a game.`]);
    }
    if (isNum(f.tdShare) && f.tdShare >= 0 && f.tdShare <= 1 && nonQb) {
      const share = pct(f.tdShare * 100);
      if (!buy && f.tdShare >= 0.35) add("td-share", 8, [
        `${share} of ${L}'s recent points are touchdowns, and those are the first thing to dry up.`,
        `${L} is leaning on touchdowns, which make up ${share} of his recent scoring.`,
        `A lot of ${L}'s run is touchdowns: ${share} of his points.`,
      ], [`${share} of his points came on touchdowns.`]);
      if (buy && f.tdShare <= 0.15) add("td-share", 4, [
        `Only ${share} of ${L}'s points have come from touchdowns, so there's room for them to show up.`,
        `${L} hasn't had touchdown luck yet, with just ${share} of his points from scores.`,
      ], [`Only ${share} of his points are touchdowns.`]);
    }
    if (isNum(rp) && isNum(ppg)) {
      if (buy && rp < ppg - 2) add("scoring-trend", 6, [
        `${L} is at ${n(rp)} a game lately, ${rp < ppg - 3 ? "well " : ""}under his ${n(ppg)} season average.`,
        `${L}'s last three games (${n(rp)} a game) are dragging down a ${n(ppg)} average.`,
        `The recent slump has ${L} at ${n(rp)} a game against a ${n(ppg)} average.`,
      ], [`He's averaging ${n(ppg)} on the season.`]);
      if (!buy && rp > ppg + 2) add("scoring-trend", 6, [
        `${L} is at ${n(rp)} a game lately against a ${n(ppg)} season average.`,
        `${L}'s hot stretch (${n(rp)} a game) is well above his ${n(ppg)} average.`,
        `${L} is running ${n(rp - ppg)} points a game above his season average.`,
      ], [`His season average is ${n(ppg)}.`]);
    }
    if (buy && isNum(f.easyAhead) && f.easyAhead >= 2) add("schedule", 5, [`The schedule helps ${L}, with ${word(f.easyAhead)} good matchups in his next three.`, `${L} has ${word(f.easyAhead)} soft spots coming up.`], [`${cap(word(f.easyAhead))} of his next three matchups are friendly.`]);
    if (!buy && isNum(f.hardAhead) && f.hardAhead >= 2) add("schedule", 5, [`The schedule gets harder for ${L}, with ${word(f.hardAhead)} tough matchups in his next three.`, `${L} has ${word(f.hardAhead)} tough defenses coming up.`], [`${cap(word(f.hardAhead))} of his next three are tough matchups.`]);
    if (isNum(rt) && nonQb) add("workload", 3, [`${L} is still getting ${c1(rt)} touches a game.`, `The volume is there for ${L}: ${c1(rt)} touches a game.`], [`He's at ${c1(rt)} touches a game.`]);
  }
  if (g === "start" || g === "fade") {
    const d = f.defense;
    if (d && f.opp && isNum(d.season)) {
      if (g === "start" && d.rank <= d.of / 3) add("matchup", 9, [
        `${f.opp} give up the ${ordinal(d.rank)}-most points to ${f.pos}s, and ${L} gets them this week.`,
        `${L} draws ${f.opp}, one of the softest ${f.pos} matchups in the league.`,
        `${f.opp} allow ${n(d.season)} points a game to ${f.pos}s, which sets ${L} up nicely.`,
      ], [`${f.opp} allow ${n(d.season)} a game to ${f.pos}s.`]);
      else if (g === "fade" && d.rank > (d.of * 2) / 3) add("matchup", 9, [
        `${f.opp} allow the ${ordinal(d.of - d.rank + 1)}-fewest points to ${f.pos}s, which caps ${L}'s day.`,
        `${L} runs into one of the toughest ${f.pos} matchups there is in ${f.opp}.`,
        `${f.opp} only give up ${n(d.season)} points a game to ${f.pos}s, and ${L} is next.`,
      ], [`${f.opp} allow just ${n(d.season)} a game to ${f.pos}s.`]);
      else add("matchup", 3, [`${L}'s matchup with ${f.opp} is about average for ${f.pos === "RB" ? "an" : "a"} ${f.pos}.`, `Nothing special about ${f.opp} as a matchup for ${L}.`]);
    }
    if (isNum(f.implied)) {
      if (g === "start" && f.implied >= 25) add("team-scoring", 6, [`${f.team} are expected to score ${n(f.implied)} points, and ${L} gets a piece of that.`, `${L}'s offense should move the ball, with ${n(f.implied)} expected points.`], [`${f.team} are expected to score ${n(f.implied)}.`]);
      if (g === "fade" && f.implied <= 19) add("team-scoring", 6, [`${f.team} are only expected to score ${n(f.implied)}, which doesn't leave much for ${L}.`, `There won't be many points to go around for ${L}, with ${f.team} expected at ${n(f.implied)}.`], [`${f.team} are expected to score just ${n(f.implied)}.`]);
    }
    if (isNum(f.projection) && isNum(f.ceiling)) add("range", 4, [
      `${L} projects for ${n(f.projection)} with a ceiling near ${n(f.ceiling)}.`,
      ...(g === "start" ? [`There's a ${n(f.ceiling)}-point ceiling here for ${L}.`] : []),
    ], [`He projects for ${n(f.projection)}.`]);
    if (isNum(rt) && nonQb && g === "start") add("workload", 4, [`${L} is averaging ${c1(rt)} touches a game, so the volume is steady.`, `${L} keeps getting the ball: ${c1(rt)} touches a game.`], [`He's at ${c1(rt)} touches a game.`]);
    else if (isNum(rp) && !nonQb && g === "start") add("form", 4, [`${L} is scoring ${n(rp)} a game over his last three.`, `${L} has been good for ${n(rp)} a game lately.`], [`He's at ${n(rp)} a game lately.`]);
  }
  if (g === "panic") {
    if (isNum(tt) && tt <= -1.5 && nonQb) add("role", 9, [`${L} is losing work, down ${c1(-tt)} touches a game from earlier in the year.`, `The touches are slipping away from ${L}: ${c1(-tt)} fewer a game.`], [`He's down ${c1(-tt)} touches a game.`]);
    else if (isNum(tt) && tt > -1.5 && nonQb) add("role", 6, [`${L}'s touches are holding steady, so the role hasn't gone anywhere.`, `The work is still there for ${L}, even if the points aren't.`], isNum(rt) ? [`He's still at ${c1(rt)} touches a game.`] : []);
    if (isNum(sj) && sj <= -5) add("snaps", 8, [`${L}'s snap share is down ${Math.round(-sj)} points.`, `${L} is playing less, ${Math.round(-sj)} points down in snap share.`], [`His snaps are down ${Math.round(-sj)} points.`]);
    if (isNum(f.slump) && f.slump >= 2) add("slump", 7, [`${L} has come in under his average ${f.slump} weeks in a row.`, `That's ${f.slump} straight below-average games for ${L}.`, `${L} is stuck in a ${f.slump}-game slump.`], [`That's ${f.slump} straight games under his average.`]);
    if (isNum(f.easyAhead) && f.easyAhead >= 1) add("schedule", 4, [`Help could be coming for ${L}, with a friendly matchup on deck.`], [`A good matchup is coming.`]);
    else if (isNum(f.hardAhead) && f.hardAhead >= 1) add("schedule", 4, [`It doesn't get easier for ${L}, with a tough matchup up next.`], [`A tough matchup is next.`]);
  }
  if (g === "risers") {
    if (isNum(f.rankFrom) && isNum(f.rankTo) && f.rankFrom > f.rankTo) add("rank-move", 9, [
      `${L} climbed from ${f.pos}${f.rankFrom} to ${f.pos}${f.rankTo} this week.`,
      `${f.pos}${f.rankTo} now for ${L}, up from ${f.pos}${f.rankFrom}.`,
      `${L} jumped ${f.rankFrom - f.rankTo} spots to ${f.pos}${f.rankTo}.`,
    ], [`He's up to ${f.pos}${f.rankTo}.`]);
    if (isNum(tt) && tt > 0.5 && nonQb) add("workload", 7, [`${L} is up ${c1(tt)} touches a game, and that's what's driving the climb.`, `More work for ${L}: ${c1(tt)} extra touches a game.`], [`He's up ${c1(tt)} touches a game.`]);
    if (isNum(f.ros)) add("ros", 3, [`${L} projects for ${n(f.ros)} points a week the rest of the way.`], [`He projects for ${n(f.ros)} a week from here.`]);
  }
  if (g === "playoffs") {
    if (f.playoffGrade) add("playoff-grade", 8, /^[AB]/.test(f.playoffGrade) ? [`${L} has ${article(f.playoffGrade)} ${f.playoffGrade} schedule for the fantasy playoffs.`, `Weeks 15 to 17 set up well for ${L}, with ${article(f.playoffGrade)} ${f.playoffGrade} playoff schedule.`] : [`The playoff schedule isn't kind to ${L}, grading out at ${f.playoffGrade}.`], [`His playoff schedule grades out at ${f.playoffGrade}.`]);
    if (isNum(f.playoffTotal)) add("playoff-total", 6, [`${L} projects for ${n(f.playoffTotal)} points across the fantasy playoffs.`, `${n(f.playoffTotal)} projected playoff points for ${L}.`], [`He projects for ${n(f.playoffTotal)} in the playoffs.`]);
    if (f.nextOpps?.length) add("playoff-path", 4, [`${L}'s playoff path runs through ${f.nextOpps.map((o) => o.opp).join(", ")}.`], [`His path: ${f.nextOpps.map((o) => o.opp).join(", ")}.`]);
  }
  if (g === "outlook") {
    if (isNum(rp) && isNum(ppg) && Math.abs(rp - ppg) >= 2) add("trend", 7, rp > ppg ? [`${L} is heating up, at ${n(rp)} a game lately against a ${n(ppg)} average.`, `${L}'s last three games are well ahead of his ${n(ppg)} season average.`] : [`${L} has cooled off, at ${n(rp)} a game lately against a ${n(ppg)} average.`, `${L}'s recent games are running behind his ${n(ppg)} average.`], [`He's at ${n(rp)} a game lately.`]);
    if (isNum(f.tdShare) && f.tdShare >= 0 && f.tdShare <= 1 && nonQb && (f.tdShare >= 0.35 || f.tdShare <= 0.15)) add("td-share", 5, f.tdShare >= 0.35 ? [`${pct(f.tdShare * 100)} of ${L}'s points come from touchdowns, so expect some swings.`] : [`${L} isn't relying on touchdowns, with only ${pct(f.tdShare * 100)} of his points from scores.`], [`${pct(f.tdShare * 100)} of his points are touchdowns.`]);
    if (isNum(f.ros)) add("ros", 4, [`${L} projects for ${n(f.ros)} points a week the rest of the way.`], [`He projects for ${n(f.ros)} a week from here.`]);
    if (isNum(f.easyAhead) && f.easyAhead >= 2) add("schedule", 4, [`${L} has ${word(f.easyAhead)} friendly matchups in his next three.`], [`${cap(word(f.easyAhead))} of his next three matchups are friendly.`]);
    else if (isNum(f.hardAhead) && f.hardAhead >= 2) add("schedule", 4, [`${L} has ${word(f.hardAhead)} tough matchups in his next three.`], [`${cap(word(f.hardAhead))} of his next three are tough.`]);
    if (isNum(rt) && nonQb) add("workload", 4, [`${L} is getting ${c1(rt)} touches a game.`], [`He's at ${c1(rt)} touches a game.`]);
    if (isNum(f.projection)) add("projection", 3, [`${L} projects for ${n(f.projection)} points this week.`], [`He projects for ${n(f.projection)} this week.`]);
  }
  // Last-resort angles so thin data still gets a plain, true take.
  const has = (k: string) => out.some((x) => x.key === k);
  if (isNum(f.projection) && !has("projection") && !has("range")) add("projection", 1, [`${L} projects for ${n(f.projection)} points this week.`, `This week's number for ${L}: ${n(f.projection)} projected points.`], [`He projects for ${n(f.projection)} this week.`]);
  if (isNum(ppg)) add("season-average", 1, [`${L} averages ${n(ppg)} points a game this season.`, `${L} has been a ${n(ppg)}-point player this year.`], [`He averages ${n(ppg)} on the season.`]);
  if (f.injury?.trim()) add("status", 2, [`${L} is listed ${f.injury.trim()}, so check his status before lineups lock.`]);
  return out.sort((a, b) => b.weight - a.weight);
}

/* ---------- Verdicts: the creator's call, in their tone ---------- */
type Lean = "pos" | "neu" | "neg";
type Level = "low" | "mid" | "high" | "hold" | "bench" | "move";
const levelOf = (r: GraphicRating): Level => typeof r === "string" ? r : r <= 2 ? "low" : r === 3 ? "mid" : "high";
const LEAN: Record<Group, Partial<Record<Level, Lean>>> = {
  recap_up: { low: "neu", mid: "pos", high: "pos" }, recap_down: { low: "pos", mid: "neu", high: "neg" }, shock: { low: "neg", mid: "neu", high: "pos" },
  waiver: { low: "neu", mid: "pos", high: "pos" }, buy: { low: "neu", mid: "pos", high: "pos" }, sell: { low: "neu", mid: "neu", high: "neg" },
  start: { low: "neu", mid: "pos", high: "pos" }, fade: { low: "neu", mid: "neg", high: "neg" }, panic: { hold: "pos", bench: "neu", move: "neg" },
  risers: { low: "neu", mid: "pos", high: "pos" }, playoffs: { low: "neu", mid: "pos", high: "pos" }, outlook: { low: "neg", mid: "neu", high: "pos" },
};
/** The call itself, specific to the topic. */
const CALLS: Record<Group, Partial<Record<Level, string[]>>> = {
  recap_up: { low: ["Enjoy it, but don't chase it.", "Nice week. I wouldn't expect a repeat.", "Take the points and move on."], mid: ["That's a game you can build on.", "More of this is possible.", "He's earned a longer look."], high: ["That's a league-winning week.", "This is what a ceiling game looks like.", "Weeks like this win matchups."] },
  recap_down: { low: ["One bad week. Keep him in the lineup.", "Shrug this one off.", "Don't overreact to it."], mid: ["Watch his role next week before deciding.", "Worth keeping an eye on.", "I'd want to see the next game."], high: ["This is a real problem.", "That's a red flag.", "Time to start looking at other options."] },
  shock: { low: ["That's a worrying number.", "Not the trend you want."], mid: ["Keep that number in mind.", "Worth watching."], high: ["That's a great sign.", "That number matters going forward."] },
  waiver: { low: ["Fine as a deep stash.", "Only if you have an open spot.", "A bench flier, nothing more."], mid: ["Worth a claim if you have the room.", "I'd put in a claim.", "A solid add for most rosters."], high: ["Put in a real bid.", "Make him your top claim.", "Don't let him clear waivers."] },
  buy: { low: ["Ask the price, but don't overpay.", "Kick the tires on a trade.", "Worth a cheap offer."], mid: ["Send an offer.", "This is a good time to buy.", "I'd try to trade for him."], high: ["Buy now, before the price goes back up.", "Go get him.", "This is the buy window."] },
  sell: { low: ["No rush to move him.", "Hold unless someone overpays.", "Keep him unless the offer is great."], mid: ["Listen to offers.", "See what the market gives you.", "Shop him around."], high: ["Sell while the number looks this good.", "Move him now.", "Cash in while you can."] },
  start: { low: ["He's a flex at best.", "Only if you're short on options.", "A bench-level start."], mid: ["Start him.", "He's in my lineup.", "A solid start this week."], high: ["Lock him in.", "Must start.", "He's a top play this week."] },
  fade: { low: ["Small downgrade. Still playable.", "Lower the bar a little.", "He's still startable."], mid: ["Lower your expectations.", "I'd look for a better option.", "Not a week to trust him."], high: ["Sit him if you can.", "Bench him this week.", "Find someone else."] },
  panic: { hold: ["Hold. The work is still there.", "Don't panic yet.", "Keep him and keep starting him."], bench: ["Bench him until the role comes back.", "Sit him this week, but keep him.", "He's a bench piece for now."], move: ["Time to move on.", "Cut ties if you need the spot.", "I'm done waiting on him."] },
  risers: { low: ["Keep an eye on him.", "Worth watching."], mid: ["He's earned a roster spot.", "The climb looks real."], high: ["Grab him now.", "He's a must-roster.", "Get him before everyone else does."] },
  playoffs: { low: ["Nice to have for the playoffs.", "A useful depth piece."], mid: ["He's a playoff target.", "Build around him for the stretch."], high: ["A league-winning playoff piece.", "Make him a priority before the deadline."] },
  outlook: { low: ["I'm fading him.", "Proceed with caution."], mid: ["He's a steady piece.", "Nothing to change here."], high: ["Arrow pointing up.", "He's trending toward a league winner."] },
};
/** Short tone kickers; safe in any topic because they speak to belief, not a roster move. */
const TONE: Record<WriterTone, Record<Lean, string[]>> = {
  analyst: { pos: ["The numbers back it up.", "This looks repeatable.", "The role supports it."], neu: ["One more week will tell us a lot.", "The sample is still small.", "Worth tracking."], neg: ["The numbers don't back it up.", "The trend is heading the wrong way.", "The role says otherwise."] },
  hype: { pos: ["Believe it.", "This is the guy.", "Ride it.", "Get on board."], neu: ["Keep him on your radar.", "Stay patient.", "Watch this space."], neg: ["Not buying it.", "Tough look.", "Rough one."] },
  blunt: { pos: ["Easy call.", "No debate.", "Simple."], neu: ["Wait and see.", "Too early to call."], neg: ["Not good.", "That's a problem.", "No thanks."] },
  funny: { pos: ["Frame this one.", "His managers are eating well this week.", "Somebody check on his opponent."], neu: ["Grab some popcorn.", "Stay tuned."], neg: ["Pour one out for his managers.", "Thoughts and prayers to his lineup."] },
};

export function verdictLines(template: GraphicTemplate, rating: GraphicRating, profile: WriterProfile = DEFAULT_WRITER): string[] {
  const g = groupOf(template), lvl = levelOf(rating);
  const calls = CALLS[g][lvl] ?? CALLS[g]["mid"] ?? [];
  const lean = LEAN[g][lvl] ?? "neu";
  const own = profile.phrases.map((p) => p.trim()).filter((p) => p.length > 0 && p.length <= 80).map((p) => /[.!?]$/.test(p) ? p : `${p}.`);
  return [...calls, ...(TONE[profile.tone] ?? TONE.analyst)[lean], ...own];
}

/* ---------- Composition ---------- */
const numbersIn = (t: string) => t.match(/\d+(?:\.\d+)?/g) ?? [];
const sharesNumber = (a: string, b: string) => { const x = new Set(numbersIn(a)); return numbersIn(b).some((k) => x.has(k)); };
const sentenceCount = (s: string) => s.split(/(?<![\d.])[.!?](?:\s|$)/).filter((x) => x.trim()).length;
const opening = (s: string) => s.toLowerCase().replace(/\d+(?:\.\d+)?/g, "#").split(/\s+/).slice(0, 4).join(" ");
function allowed(text: string, banned: string[]) {
  const low = text.toLowerCase();
  return !BANNED_PHRASES.some((b) => low.includes(b)) && !banned.some((b) => b.trim().length > 1 && low.includes(b.trim().toLowerCase()));
}

export interface WriteOptions { profile?: WriterProfile | undefined; avoid?: readonly string[] | undefined }
export interface WrittenTake { text: string; angle: string }

/**
 * Write one take. Stable for the same inputs; `variant` steps to the next
 * option and `previous` (device + account history) is never reused.
 * Returns null when every option for these facts has been used.
 */
export function writeTake(template: GraphicTemplate, f: SummaryFacts, rating: GraphicRating, variant = 0, index = 0, previous: readonly string[] = [], options: WriteOptions = {}): WrittenTake | null {
  const profile = options.profile ?? DEFAULT_WRITER;
  const angles = summaryAngles(template, f, rating);
  if (!angles.length) return { text: `${f.last || f.name}: not enough recorded detail for a take yet.`, angle: "none" };
  const verdicts = verdictLines(template, rating, profile);
  const seen = new Set(previous.map((s) => s.trim().toLowerCase()));
  const recentOpenings = new Set(previous.slice(-12).map(opening));
  const avoid = new Set(options.avoid ?? []);
  // Angles other players in this post already use go last, so a post tells different stories.
  const ordered = [...angles.filter((a) => !avoid.has(a.key)), ...angles.filter((a) => avoid.has(a.key))];
  const seed = hash(`${f.name}|${template}|${index}`) + variant * 17;
  let fallback: WrittenTake | null = null;
  for (const angle of ordered) {
    const options: string[] = [];
    for (const story of angle.story) {
      // Story + the creator's call, story + one supporting fact from another angle, or the story alone.
      for (const v of verdicts) options.push(`${story} ${v}`);
      for (const other of ordered) if (other.key !== angle.key) for (const s of other.support) if (!sharesNumber(story, s)) options.push(`${story} ${s}`);
      options.push(story);
    }
    const fresh = [...new Set(options)].filter((t) => t.length <= MAX_TAKE_LENGTH && sentenceCount(t) <= 2 && !seen.has(t.toLowerCase()) && allowed(t, profile.banned));
    if (!fresh.length) continue;
    const varied = fresh.filter((t) => !recentOpenings.has(opening(t)));
    const pool = varied.length ? varied : fresh;
    const pick = pool[seed % pool.length];
    if (pick && varied.length) return { text: pick, angle: angle.key };
    if (pick && !fallback) fallback = { text: pick, angle: angle.key };
  }
  return fallback;
}

/** Text-only wrapper used across Creator Studio. "" = every option for these facts is used up. */
export function draftSummary(template: GraphicTemplate, f: SummaryFacts, rating: GraphicRating, variant = 0, index = 0, previous: readonly string[] = [], options: WriteOptions = {}): string {
  return writeTake(template, f, rating, variant, index, previous, options)?.text ?? "";
}
