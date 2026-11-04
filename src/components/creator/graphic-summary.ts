/** Short, fact-led takes. No model calls, invented context or unsupported promises. */
import { ordinal, type GraphicRating, type GraphicTemplate, type SummaryFacts } from "./graphic-model";

const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const n = (v: number) => v.toFixed(1);
function hash(s: string) { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; }
export type SummaryAngle = { key: string; lines: string[]; takes: string[] };
const recapTemplates = new Set<GraphicTemplate>(["booms", "duds", "top_performers"]);

/** Each angle carries its own evidence and restrained interpretation; never mix causes. */
export function summaryAngles(template: GraphicTemplate, f: SummaryFacts, rating: GraphicRating): SummaryAngle[] {
  if (template === "waiver_tiers") return summaryAngles("waiver", f, rating);
  if (template === "matchup_tiers") return summaryAngles("plays", f, rating);
  if (template === "superlatives" || template === "shock") return summaryAngles("top_performers", f, rating);
  const angles: SummaryAngle[] = [];
  const add = (key: string, lines: string[], takes: string[] = []) => angles.push({ key, lines, takes });
  const L = f.last, opponent = f.opp ? ` against ${f.opp}` : "";
  if (recapTemplates.has(template)) {
    if (isNum(f.points)) add("points", [`${L} finished with ${n(f.points)} points${opponent}`, `${n(f.points)} points${opponent} for ${L}`, `The final number for ${L}: ${n(f.points)} points${opponent}`, `${L}'s game ended at ${n(f.points)} points${opponent}`]);
    if (isNum(f.delta) && isNum(f.projected) && f.basis) {
      const baseline = f.basis === "projection" ? "pre-game projection" : "earlier average";
      const direction = f.delta >= 0 ? "above" : "below";
      add("baseline", [`${L} landed ${n(Math.abs(f.delta))} points ${direction} his ${n(f.projected)}-point ${baseline}`, `Compared with his ${n(f.projected)}-point ${baseline}, ${L} finished ${n(Math.abs(f.delta))} ${direction}`, `${n(Math.abs(f.delta))} points ${direction} the ${baseline} for ${L}, which was ${n(f.projected)}`], ["That's the gap I'm looking at, not just the final score", "Useful context before judging this game on points alone"]);
    }
    if (f.line && !/unavailable|no recorded/i.test(f.line)) add("box-score", [`${L}'s line${opponent}: ${f.line}`, `Here's what ${L} actually put up${opponent}: ${f.line}`, `${f.line}${opponent} from ${L}`, `For ${L}, the box score reads ${f.line}${opponent}`]);
    if (isNum(f.snap)) add("snaps", [`${L} played ${Math.round(f.snap)}% of the snaps${opponent}`, `${Math.round(f.snap)}% of the snaps went to ${L}${opponent}`, `Snap share for ${L}${opponent}: ${Math.round(f.snap)}%`], f.snap < 50 ? ["I'd check the next workload before leaning on him again", "That limited playing time matters more than guessing why it happened"] : ["Playing time is the part I'd carry into the next decision", "I'd look for a similar workload next game"]);
    if (isNum(f.tdPoints) && isNum(f.points) && f.points > 0) {
      if (f.tdPoints > 0) add("touchdowns", [`Touchdowns supplied ${n(f.tdPoints)} of ${L}'s ${n(f.points)} points`, `${L} got ${n(f.tdPoints)} of his ${n(f.points)} points from touchdowns`, `Of ${L}'s ${n(f.points)} points, ${n(f.tdPoints)} came on scores`], f.tdPoints / f.points >= 0.45 ? ["I wouldn't count on the same touchdown help next time", "I'd check the workload before expecting a repeat"] : []);
      else add("touchdowns", [`${L} scored ${n(f.points)} points without a touchdown`, `No touchdown in ${L}'s ${n(f.points)}-point game`, `All ${n(f.points)} of ${L}'s points came without a touchdown`]);
    }
    if (f.seasonRank && f.seasonRank.of >= 3) add("season-rank", [`This was ${L}'s ${ordinal(f.seasonRank.rank)}-highest score across ${f.seasonRank.of} recorded games`, `${L}'s score ranks ${ordinal(f.seasonRank.rank)} among his ${f.seasonRank.of} recorded games`, `Of ${L}'s ${f.seasonRank.of} recorded games, this score sits ${ordinal(f.seasonRank.rank)}`]);
    return angles;
  }
  if (template === "waiver" && isNum(f.rostered)) add("availability", [`${L} is ${Math.round(f.rostered)}% rostered on other platforms`, `Outside-league roster rate for ${L}: ${Math.round(f.rostered)}%`, `The roster feed has ${L} at ${Math.round(f.rostered)}%`], ["Check your wire first; those numbers aren't your league", "I'd check whether he's actually available before making a plan"]);
  if (isNum(f.touchTrend) && f.pos !== "QB" && f.touchTrend !== 0) {
    const direction = f.touchTrend > 0 ? "up" : "down";
    add("workload-change", [`${L}'s carries plus targets are ${direction} ${n(Math.abs(f.touchTrend))} a game`, `Carries plus targets for ${L} are ${direction} ${n(Math.abs(f.touchTrend))} per game`, `The workload change for ${L}: ${n(Math.abs(f.touchTrend))} ${direction} in carries plus targets per game`], f.touchTrend > 0 ? ["That's a reason to look closer, not a guaranteed breakout", "I'd rather see more work than rely on another touchdown"] : ["Less work is harder to shrug off than one quiet score", "I'd want the workload back before getting comfortable"]);
  }
  if (isNum(f.snapJump) && f.snapJump !== 0) {
    const direction = f.snapJump > 0 ? "up" : "down";
    add("snap-change", [`${L}'s snap share moved ${direction} ${Math.round(Math.abs(f.snapJump))} percentage points`, `Snap share is ${direction} ${Math.round(Math.abs(f.snapJump))} percentage points for ${L}`, `${Math.round(Math.abs(f.snapJump))} percentage points ${direction} in snap share for ${L}`], ["That's a playing-time change worth checking against the next game", "I'd start with that role change rather than the score"]);
  }
  if (isNum(f.recentTouches) && f.pos !== "QB") add("workload", [`${L} is getting ${n(f.recentTouches)} carries plus targets per game lately`, `Recent carries plus targets for ${L}: ${n(f.recentTouches)} a game`, `${n(f.recentTouches)} carries plus targets a game lately for ${L}`], ["That's the workload I'd use for the next lineup decision", "The work matters; the touchdown count can swing"]);
  if (isNum(f.recentPpr) && isNum(f.ppg)) add("scoring-trend", [`${L} is at ${n(f.recentPpr)} points a game lately, compared with ${n(f.ppg)} on the season`, `${n(f.recentPpr)} points a game recently for ${L}; his season average is ${n(f.ppg)}`, `${L}'s recent scoring is ${n(f.recentPpr)} per game versus a ${n(f.ppg)} season average`], ["I'd check the role before treating that stretch as the new normal", "A useful comparison, but it doesn't tell us the cause"]);
  if ((template === "buy_low" || template === "sell_high") && isNum(f.xfp) && isNum(f.recentPpr)) add("usage-gap", [`${L}'s usage-based estimate is ${n(f.xfp)} points a game, compared with ${n(f.recentPpr)} scored`, `${L} is scoring ${n(f.recentPpr)} per game on usage estimated at ${n(f.xfp)}`, `For ${L}, the usage estimate is ${n(f.xfp)} per game and recent scoring is ${n(f.recentPpr)}`], f.xfp > f.recentPpr ? ["I'd ask about a trade, not assume that gap has to close", "There's a case to ask about him without promising a rebound"] : ["I'd hear out offers, but that doesn't tell us his trade price", "I'd separate that scoring run from what someone will actually offer"]);
  if (isNum(f.tdShare) && f.tdShare >= 0 && f.tdShare <= 1) add("td-share", [`Touchdowns account for ${Math.round(f.tdShare * 100)}% of ${L}'s points in this sample`, `${Math.round(f.tdShare * 100)}% of ${L}'s scoring in this sample came on touchdowns`, `For ${L}, the touchdown share of points here is ${Math.round(f.tdShare * 100)}%`], f.tdShare >= 0.35 ? ["That leaves some room for a quieter game without a score", "I'd avoid expecting touchdowns to show up every week"] : []);
  if (f.defense && f.opp && isNum(f.defense.season)) add("matchup", [`${L} gets ${f.opp}, allowing ${n(f.defense.season)} points a game to ${f.pos}s`, `${f.opp} allow ${n(f.defense.season)} points per game to ${f.pos}s; they're next for ${L}`, `${L}'s opponent, ${f.opp}, ranks ${ordinal(f.defense.rank)} for most points allowed to ${f.pos}s`], ["Useful matchup context, not a promise he'll hit that number", "I'd still weigh his own workload before setting the lineup"]);
  if (template === "risers" && isNum(f.rankFrom) && isNum(f.rankTo)) add("rank-move", [`${L} moved from ${f.pos}${f.rankFrom} to ${f.pos}${f.rankTo}`, `${f.pos}${f.rankTo} now for ${L}, up from ${f.pos}${f.rankFrom}`, `The ranking change for ${L}: ${f.pos}${f.rankFrom} to ${f.pos}${f.rankTo}`], ["I'd check what's changed in the role before chasing the move", "The move is real; I'd still look at the workload behind it"]);
  if (template === "playoffs") {
    if (isNum(f.playoffTotal)) add("playoff-projection", [`${L} is projected for ${n(f.playoffTotal)} points across the fantasy playoffs`, `The playoff projection adds up to ${n(f.playoffTotal)} points for ${L}`, `${n(f.playoffTotal)} projected playoff points for ${L}`], ["That's an estimate, not points already in the lineup", "I'd use that as planning context, not a guarantee"]);
    if (f.nextOpps?.length) add("playoff-schedule", [`${L}'s listed playoff opponents are ${f.nextOpps.map((g) => g.opp).join(", ")}`, `The playoff path for ${L}: ${f.nextOpps.map((g) => g.opp).join(", ")}`, `${f.nextOpps.map((g) => g.opp).join(", ")} are on ${L}'s playoff schedule`]);
  }
  if (template === "panic" && isNum(f.slump) && f.slump > 0) add("slump", [`${L} has finished below his season average in ${f.slump} straight games`, `${f.slump} straight games below his own season average for ${L}`, `The below-average streak for ${L} is now ${f.slump} games`], rating === "bench" ? ["I'd bench him for now, not turn that into an automatic drop", "I'd keep him on the roster while looking at other starters"] : rating === "hold" ? ["I'm holding, but I'd still check whether the work has changed", "I'd keep him and make the next decision on workload"] : ["I'd look at replacements before making the roster move", "I'd compare the alternatives before cutting anyone"]);
  if (f.injury?.trim()) add("availability-status", [`${L}'s listed status is ${f.injury}`, `The availability note on ${L} is ${f.injury}`, `${L} has a listed ${f.injury} status`], ["Check the final report before committing a lineup spot", "I wouldn't guess a workload from that status alone"]);
  if (isNum(f.projection)) add("projection", [`${L} is projected for ${n(f.projection)} points this week`, `${n(f.projection)} projected points this week for ${L}`, `This week's estimate for ${L} is ${n(f.projection)} points`], ["I'd weigh that alongside his role, not use it on its own", "An estimate to work with, not a locked-in score"]);
  if (isNum(f.ppg)) add("season-average", [`${L} averages ${n(f.ppg)} points a game this season`, `${n(f.ppg)} points per game is ${L}'s season average`, `Season scoring for ${L}: ${n(f.ppg)} a game`]);
  return angles;
}

const leadIns = ["", "For this one, ", "Looking at the numbers, ", "The detail I'd start with: ", "My first check here: ", "The number that caught my eye: ", "Keeping it simple, ", "Before the next decision, "];
const sentence = (s: string) => `${s.replace(/[.!?]+$/, "")}.`;
const opening = (s: string) => s.toLowerCase().replace(/\d+(?:\.\d+)?/g, "#").split(/\s+/).slice(0, 4).join(" ");

/** Stable during rendering; regeneration explicitly supplies prior drafts to exclude. */
export function draftSummary(template: GraphicTemplate, f: SummaryFacts, rating: GraphicRating, variant = 0, index = 0, previous: readonly string[] = []): string {
  const angles = summaryAngles(template, f, rating);
  if (!angles.length) return `${f.last}: not enough recorded detail for a take yet.`;
  const candidates: string[] = [];
  for (const angle of angles) for (const line of angle.lines) for (const lead of leadIns) {
    const first = sentence(lead ? lead + line : line);
    candidates.push(first);
    for (const take of angle.takes) candidates.push(`${first} ${sentence(take)}`);
    for (const other of angles) if (other.key !== angle.key) for (const detail of other.lines) candidates.push(`${first} ${sentence(detail)}`);
  }
  const seen = new Set(previous.map((s) => s.trim().toLowerCase()));
  const available = [...new Set(candidates)].filter((s) => s.length <= 260 && !seen.has(s.toLowerCase()));
  if (!available.length) return ""; // Never recycle a used take to pretend it is fresh.
  const recentOpenings = new Set(previous.slice(-12).map(opening));
  const freshStructure = available.filter((s) => !recentOpenings.has(opening(s)));
  const choices = freshStructure.length ? freshStructure : available;
  return choices[(hash(`${f.name}|${template}|${index}`) + variant * 17) % choices.length] ?? "";
}
