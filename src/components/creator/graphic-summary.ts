/**
 * First-person take drafts for social graphics. Built only from facts that
 * exist in the loaded evidence (a missing fact is simply not mentioned) and
 * phrased in rotating patterns so cards on one graphic never read alike.
 */
import { ordinal, ratingLabel, type GraphicRating, type GraphicTemplate, type SummaryFacts } from "./graphic-model";

const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const f1 = (n: number) => n.toFixed(1);
function hash(s: string) { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; }
function pick<T>(list: T[], seed: number, slot: number): T { return list[(seed + slot * 7) % list.length]!; }
const oppList = (o?: { opp: string }[] | undefined) => (o ?? []).map((g) => g.opp).join(", ");

/** Generic filler, tagged so a sentence backed by this player's numbers always wins. */
class Generic { constructor(readonly text: string) {} }
const G = (parts: TemplateStringsArray, ...vals: unknown[]) => new Generic(parts.reduce((a, p, i) => a + p + (i < vals.length ? String(vals[i]) : ""), ""));
type Opt = string | Generic | null | false | undefined | 0;

export function draftSummary(template: GraphicTemplate, f: SummaryFacts, rating: GraphicRating, variant = 0, index = 0): string {
  const seed = hash(`${f.name}|${template}`) + variant * 3 + index * 5;
  const L = f.last, out: string[] = [];
  // Prefer every sentence that cites this player's own facts; generic lines only fill gaps.
  const say = (...opts: Opt[]) => {
    const specific = opts.filter((o): o is string => typeof o === "string" && o.length > 0);
    const generic = opts.filter((o): o is Generic => o instanceof Generic).map((o) => o.text);
    const ok = specific.length ? specific : out.length < 2 ? generic : [];
    if (ok.length) out.push(pick(ok, seed, out.length));
  };
  const label = ratingLabel(template, rating);
  const r = typeof rating === "number" ? rating : 3;

  switch (template) {
    case "booms": {
      say(isNum(f.delta) && isNum(f.projected) && f.basis === "projection" && `${L} smashed his ${f1(f.projected)}-point projection by ${f1(f.delta)}.`, isNum(f.points) && `${f1(f.points)} points from ${L}. That's the kind of week that wins matchups.`, f.line && f.line !== "Detailed workload unavailable" && `${L} put up ${f.line}${f.opp ? ` against ${f.opp}` : ""}.`, G`${L} showed up when it mattered.`);
      if (isNum(f.tdPoints) && isNum(f.points) && f.tdPoints / f.points >= 0.45) say(G`I'll be honest, the touchdowns did a lot of the work (${f.tdPoints} of his points), so I wouldn't chase it blindly.`, G`Most of it came on scores, so I'm not calling it a new normal yet.`);
      else say(isNum(f.snap) && f.snap >= 75 && `He played ${Math.round(f.snap)}% of the snaps, so this was a real role, not a gadget day.`, isNum(f.tdPoints) && f.tdPoints === 0 && `No touchdown needed. That's pure volume.`, G`This wasn't touchdown luck. The yardage was there.`, G`He earned every point of it.`);
      if (f.seasonRank?.rank === 1 && f.seasonRank.of >= 3 && r >= 4) say(G`His best game of the year, and I want to see if it sticks.`, G`Easily his high-water mark this season.`, G`A season-best, and a statement.`);
      else say(r >= 4 && `I'm treating this one as a ${label.toLowerCase()} performance.`, r <= 2 && `Fun week, but I'm calling it a ${label.toLowerCase()} until he does it again.`);
      break;
    }
    case "duds": {
      say(isNum(f.delta) && isNum(f.projected) && f.basis === "projection" && `${L} came in ${f1(Math.abs(f.delta))} points under his ${f1(f.projected)} projection.`, isNum(f.points) && `Just ${f1(f.points)} points from ${L}. Rough one.`, f.line && f.line !== "Detailed workload unavailable" && `${L} finished with just ${f.line}${f.opp ? ` against ${f.opp}` : ""}.`, G`${L} let a lot of people down this week.`);
      if (isNum(f.snap) && f.snap < 50) say(G`He only played ${Math.round(f.snap)}% of the snaps, so watch the injury report and the depth chart.`);
      else say(!f.tdPoints && `No touchdown to bail him out.`, G`There just wasn't much to work with.`, G`The volume never showed up.`);
      say(rating === 1 && `I'm not worried. One bad week doesn't change his role.`, rating === 2 && `Small concern for me, nothing more yet.`, r >= 4 && `This is a ${label.toLowerCase()} for me. I'd have a backup plan ready.`, rating === 3 && `Worth watching. One more of these and I'm moving.`);
      break;
    }
    case "top_performers": {
      say(isNum(f.points) && `${f1(f.points)} points from ${L}${f.opp ? ` against ${f.opp}` : ""}. One of the week's best.`, f.line && f.line !== "Detailed workload unavailable" && `${L} went for ${f.line}${f.opp ? ` vs ${f.opp}` : ""}.`, G`${L} put on a show this week.`);
      say(isNum(f.delta) && isNum(f.projected) && f.basis === "projection" && f.delta > 0 && `That beat his ${f1(f.projected)}-point projection by ${f1(f.delta)}.`, f.seasonRank?.rank === 1 && f.seasonRank.of >= 3 && `His best game of the season so far.`, isNum(f.snap) && f.snap >= 75 && `He played ${Math.round(f.snap)}% of the snaps — a full workload, not a fluke.`, G`The volume matched the score.`);
      say(r >= 4 && `A ${label.toLowerCase()} performance. That's a weekly award winner.`, r <= 2 && `A ${label.toLowerCase()} week — good, not legendary.`, G`One of the names you needed in your lineup this week.`);
      break;
    }
    case "waiver": {
      say(isNum(f.rostered) && f.rostered < 25 && `${L} is still sitting there in most leagues (${Math.round(f.rostered)}% rostered).`, G`${L} is my add of the week.`, G`If ${L} is on your wire, go get him.`);
      say(isNum(f.snapJump) && f.snapJump >= 8 && `His snaps jumped ${Math.round(f.snapJump)} points lately; that's a role change, not noise.`, isNum(f.touchTrend) && f.touchTrend >= 2.5 && isNum(f.recentTouches) && `He's up to ${f1(f.recentTouches)} touches a game, and that's the part I care about.`, f.reasons?.[0] && `What I like: ${f.reasons[0].charAt(0).toLowerCase()}${f.reasons[0].slice(1)}.`);
      say(isNum(f.easyAhead) && f.easyAhead >= 2 && `And the next few weeks set up nicely (${oppList(f.nextOpps)}).`, typeof rating === "number" && `${label}. I'd spend around ${["0–1", "2–5", "6–12", "15–25", "25–40"][rating - 1]}% of FAAB.`);
      break;
    }
    case "buy_low": {
      say(G`I'm buying ${L} right now.`, G`${L} is a buy for me.`, G`This is the window to get ${L}.`);
      say(isNum(f.xfp) && isNum(f.recentPpr) && f.xfp > f.recentPpr && `His usage says ${f1(f.xfp)} points a game; he's scoring ${f1(f.recentPpr)}. That gap closes.`, isNum(f.recentTouches) && isNum(f.seasonTouches) && f.recentTouches >= f.seasonTouches - 1 && `The work hasn't gone anywhere: ${f1(f.recentTouches)} touches a game, right in line with his season.`, isNum(f.recentPpr) && isNum(f.ppg) && `He's at ${f1(f.recentPpr)} over his last three after averaging ${f1(f.ppg)}; the current owner is frustrated.`);
      say(isNum(f.easyAhead) && f.easyAhead >= 2 && `The schedule opens up too: ${oppList(f.nextOpps)}.`, G`Send an offer before the box score catches up.`, G`Get him before he pops again.`);
      break;
    }
    case "sell_high": {
      say(G`I'm selling ${L} while the price is this high.`, G`${L} has never had more trade value than right now.`, G`If you have ${L}, it's time to shop him.`);
      say(isNum(f.tdShare) && f.tdShare >= 0.35 && `${Math.round(f.tdShare * 100)}% of his recent points came on touchdowns, and that's hard to repeat.`, isNum(f.xfp) && isNum(f.recentPpr) && f.recentPpr > f.xfp && `He's scoring ${f1(f.recentPpr)} a game on usage worth about ${f1(f.xfp)}. That's running hot.`, isNum(f.recentPpr) && isNum(f.ppg) && `${f1(f.recentPpr)} a game lately vs ${f1(f.ppg)} on the year. Enjoy it, then cash it in.`);
      say(isNum(f.hardAhead) && f.hardAhead >= 2 && `And the schedule gets tougher (${oppList(f.nextOpps)}).`, G`Sell to the manager who only reads box scores.`, G`I'd rather sell a week early than a week late.`);
      break;
    }
    case "smash": {
      const d = f.defense;
      say(d && `${f.opp} have given up the ${ordinal(d.rank)}-most points to ${f.pos}s, and ${L} gets them this week.`, d && isNum(d.season) && `${L} draws a ${f.opp} defense allowing ${f1(d.season)} a game to ${f.pos}s.`, G`I love this spot for ${L}.`);
      say(isNum(f.implied) && f.implied >= 24 && `Vegas has ${f.team} at ${f1(f.implied)} implied points, so there's scoring to go around.`, isNum(f.total) && f.total >= 46 && `The game total is ${f1(f.total)}; this should be a shootout.`, d && isNum(d.last3) && isNum(d.season) && d.last3 > d.season && `It's gotten worse lately too: ${f1(d.last3)} allowed over their last three.`);
      say(f.weather && f.weather !== "Dome" && /wind/.test(f.weather) && `Keep an eye on the weather (${f.weather}).`, G`${label}. He's in my lineup.`, G`I'm starting him everywhere.`);
      break;
    }
    case "panic": {
      say(isNum(f.slump) && f.slump >= 2 && `${L} has been under his average ${f.slump} straight weeks.`, isNum(f.recentPpr) && isNum(f.ppg) && `${L} is at ${f1(f.recentPpr)} a game lately after averaging ${f1(f.ppg)}.`, G`Everyone's asking me about ${L}.`);
      if (rating === "hold") say(isNum(f.touchTrend) && f.touchTrend > -1.5 && `But the role is still there, so I'm holding. This is a slump, not a demotion.`, G`I'm holding. The usage hasn't changed enough to panic.`);
      else if (rating === "bench") say(G`I'm benching him until the production comes back, but I'm not dropping him.`, G`He sits for me this week. Bench, don't cut.`);
      else say(isNum(f.touchTrend) && f.touchTrend <= -2 && `The touches are drying up (${f1(f.touchTrend)} a game), and that's what scares me. I'm moving on.`, G`I'm moving on. There are better uses of that roster spot.`);
      say(isNum(f.hardAhead) && f.hardAhead >= 1 && `The next couple (${oppList(f.nextOpps)}) don't help.`, isNum(f.easyAhead) && f.easyAhead >= 1 && `The next couple (${oppList(f.nextOpps)}) at least give him a chance.`);
      break;
    }
    case "plays": {
      say(G`${L} is one of my favorite plays this week.`, G`I've got ${L} circled this week.`, G`${L} is going off this week. Calling it now.`);
      say(f.defense && f.defense.rank <= 10 && `${f.opp} give up the ${ordinal(f.defense.rank)}-most to ${f.pos}s.`, isNum(f.implied) && f.implied >= 24 && `${f.team} are implied for ${f1(f.implied)}; points are coming.`, isNum(f.ceiling) && `The ceiling is ${f1(f.ceiling)} and I think he gets close.`);
      say(isNum(f.boom) && f.boom >= 0.25 && `He's had a blow-up game in ${Math.round(f.boom * 100)}% of his starts.`, G`${label}.`, isNum(f.projection) && `Projected for ${f1(f.projection)}, but I'm taking the over.`);
      break;
    }
    case "risers": {
      say(isNum(f.rankFrom) && isNum(f.rankTo) && `${L} went from ${f.pos}${f.rankFrom} to ${f.pos}${f.rankTo} this week.`, G`${L} is climbing fast.`, G`Nobody's moving up the board like ${L}.`);
      say(f.reasons?.[0] && `The reason: ${f.reasons[0].charAt(0).toLowerCase()}${f.reasons[0].slice(1)}.`, isNum(f.touchTrend) && f.touchTrend >= 2 && `His touches are up ${f1(f.touchTrend)} a game over the last two.`, isNum(f.projMove) && f.projMove > 0.5 && `His projection jumped ${f1(f.projMove)} points.`);
      say(isNum(f.ros) && `I've got him around ${f1(f.ros)} a week the rest of the way.`, G`${label}. Get in now.`);
      break;
    }
    case "playoffs": {
      say(f.playoffGrade && `${L} has one of the best fantasy playoff schedules out there (${f.playoffGrade}).`, G`${L} is a player I want for the playoff run.`, G`If you're thinking about December, think about ${L}.`);
      say((f.nextOpps?.length ?? 0) > 0 && `Weeks 15–17: ${oppList(f.nextOpps)}.`, isNum(f.playoffTotal) && `I've got him for ${f1(f.playoffTotal)} points across the playoffs.`);
      say(isNum(f.recentPpr) && `He's already playing well at ${f1(f.recentPpr)} a game, so the price only goes up.`, G`Trade for him now while nobody is looking at the schedule.`);
      break;
    }
    case "outlook":
    case "spotlight": {
      say(isNum(f.ppg) && `${L} is averaging ${f1(f.ppg)} a game, and here's what's behind it.`, G`Let's dig into ${L}.`, G`${L} deserves a closer look.`);
      say(isNum(f.tdShare) && f.tdShare >= 0.35 && `About ${Math.round(f.tdShare * 100)}% of his points are touchdowns, so there's some volatility baked in.`, isNum(f.recentTouches) && isNum(f.seasonTouches) && f.recentTouches > f.seasonTouches + 1 && `His role is growing: ${f1(f.recentTouches)} touches a game lately vs ${f1(f.seasonTouches)} on the year.`, isNum(f.recentPpr) && isNum(f.ppg) && `He's at ${f1(f.recentPpr)} over his last three.`);
      say(isNum(f.ceiling) && isNum(f.floor) && `This week I've got his range at ${f1(f.floor)} to ${f1(f.ceiling)}.`, isNum(f.ros) && `I like him around ${f1(f.ros)} a week going forward.`);
      break;
    }
    default: {
      say(isNum(f.projection) && `${L} projects for ${f1(f.projection)} this week.`, G`${L} is my start.`);
      say(f.defense && `${f.opp} rank ${ordinal(f.defense.rank)} in points allowed to ${f.pos}s.`, isNum(f.implied) && `His team's implied for ${f1(f.implied)}.`);
    }
  }
  return out.join(" ").replace(/\s+/g, " ").slice(0, 320);
}
