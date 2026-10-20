/**
 * Buy-low / sell-high write-ups built from each player's own evidence.
 * Every sentence is chosen by the facts present, so two players only read
 * alike when their situations really are alike. Missing data is skipped,
 * never guessed.
 */
export interface TargetFacts {
  marketGap?: number;
  pointsLast5?: number;
  expectedLast5?: number;
  tdRate?: number | null;
  positionTdRate?: number | null;
  returningTeammate?: string | null;
  name: string;
  pos: string;
  side: "buy" | "sell";
  shareBefore: number;
  shareNow: number;
  pts: number;
  xp: number;
  perWeek: number;
  tdsLast3: number | null;
  snapBefore: number | null;
  snapNow: number | null;
  rzPerGame: number | null;
  adot: number | null;
  wopr: number | null;
  implied: number | null;
  schedRank: number | null;
  teams: number;
  rostered: number | null;
  started: number | null;
  age: number | null;
  projTrend: number;
  leadOnIrNote: string | null;
  games: number;
  /** Current injury tag when he's still playing (Questionable/Probable). */
  injuryTag?: string | null;
  /** Weeks he missed inside the recent sample (he's back from injury). */
  missedRecently?: number;
  /** A same-room teammate playing hurt whose role is visibly shrinking. */
  hurtTeammate?: { name: string; tag: string; shareBefore: number; shareNow: number } | null;
}

/**
 * Reads an injury from what his usage actually did, never from the tag alone:
 * a banged-up player who kept his snaps and share is fine (think a QB back
 * from injury playing like himself); one whose role shrank is genuinely limited.
 */
export function injuryRead(f: TargetFacts): { note: string | null; adj: number } {
  const who = last(f.name);
  const snapDelta = f.snapBefore !== null && f.snapNow !== null ? f.snapNow - f.snapBefore : null;
  const shareDelta = f.shareNow - f.shareBefore;
  const shrinking = (snapDelta !== null && snapDelta <= -8) || shareDelta <= -4;
  const steady = (snapDelta === null || snapDelta >= -3) && shareDelta >= -2;
  const buy = f.side === "buy";
  if (f.missedRecently && f.missedRecently > 0) {
    if (steady) return { note: `Since returning from a ${f.missedRecently}-game absence, ${who}'s role is right where it was — no sign the injury is limiting him.`, adj: buy ? 1 : -1 };
    if (shrinking) return { note: `He's back from missing ${f.missedRecently} game${f.missedRecently > 1 ? "s" : ""}, but ${snapDelta !== null && snapDelta <= -8 ? `snaps are down ${Math.abs(Math.round(snapDelta))} pts` : "his share is down"} — he may be eased in or still not 100%.`, adj: buy ? -1 : 1 };
  }
  if (f.injuryTag) {
    if (steady) return { note: `Listed ${f.injuryTag}, but he's kept his snaps and share — playing through it without a dip.`, adj: 0 };
    if (shrinking) return { note: `Listed ${f.injuryTag}, and it shows: ${snapDelta !== null && snapDelta <= -8 ? `snaps ${f.snapBefore}% → ${f.snapNow}%` : `share ${f.shareBefore}% → ${f.shareNow}%`}. He looks less than 100%.`, adj: buy ? -2 : 1 };
  }
  return { note: null, adj: 0 };
}

export interface TargetStory {
  why: string;
  reasons: string[];
  action: string;
  confidence: "High" | "Medium" | "Low";
  /** False when the evidence on balance argues against the call. */
  keep: boolean;
}

const r1 = (n: number) => Math.round(n * 10) / 10;
const last = (name: string) => name.split(" ").slice(-1)[0] || name;
function ord(n: number) {
  const s = ["th", "st", "nd", "rd"], v = n % 100;
  return n + (s[(v - 20) % 10] ?? s[v] ?? s[0] ?? "th");
}

export function tradeTargetStory(f: TargetFacts): TargetStory {
  const who = last(f.name);
  const kind = f.pos === "RB" ? "backfield work" : "targets";
  const shareDelta = r1(f.shareNow - f.shareBefore);
  const gap = r1(f.pts - f.xp);
  const snapDelta = f.snapBefore !== null && f.snapNow !== null ? f.snapNow - f.snapBefore : null;
  const reasons: string[] = [];
  let score = f.games >= 5 ? 2 : f.games >= 4 ? 1 : 0;
  const inj = injuryRead(f);
  score += inj.adj;
  const pushInjury = () => { if (inj.note) reasons.push(inj.note); };

  if (f.side === "buy") {
    const shareUp = shareDelta >= 4, unlucky = gap <= -3;
    let why: string;
    if (shareUp && unlucky) why = `${who}'s role and results are pointing opposite ways: ${f.shareNow}% of the ${kind} lately (up from ${f.shareBefore}%), yet only ${r1(f.pts)} pts on volume that usually scores ${r1(f.xp)}.`;
    else if (shareUp) why = `${who} has quietly moved from ${f.shareBefore}% to ${f.shareNow}% of the ${kind}, and the box scores haven't caught up yet (${r1(f.pts)} pts vs a ${f.perWeek} outlook).`;
    else why = `${who} is ${Math.abs(gap)} pts a game short of what his ${kind} normally produce — that gap tends to close.`;
    reasons.push(why);
    pushInjury();

    if (snapDelta !== null && snapDelta >= 6) { reasons.push(`He's on the field more too: snaps ${f.snapBefore}% → ${f.snapNow}%.`); score++; }
    else if (snapDelta !== null && snapDelta <= -8) { reasons.push(`Caution: snaps dropped ${f.snapBefore}% → ${f.snapNow}%, so some of the extra work may be game-script noise.`); score -= 2; }
    if (unlucky && f.rzPerGame !== null) {
      if (f.rzPerGame >= 2) { reasons.push(`${r1(f.rzPerGame)} red-zone touches a game — the touchdowns are a matter of when, not if.`); score++; }
      else if (f.rzPerGame < 0.7) { reasons.push(`Few red-zone looks (${r1(f.rzPerGame)} a game), so expect yardage more than touchdowns.`); score--; }
    }
    if (f.tdsLast3 === 0 && unlucky) reasons.push("No touchdowns in his last 3 games is dragging the line down.");
    if (f.pos !== "RB" && f.adot !== null && f.adot >= 12) reasons.push(`A ${r1(f.adot)}-yard average depth of target means one long catch can flip a week.`);
    if (f.wopr !== null && f.wopr >= 0.55) { reasons.push(`Opportunity score (WOPR) of ${r1(f.wopr)} is lead-receiver territory.`); score++; }
    if (f.leadOnIrNote) reasons.push(f.leadOnIrNote);
    if (f.hurtTeammate) { reasons.push(`${last(f.hurtTeammate.name)} (${f.hurtTeammate.tag}) is playing but his share fell ${f.hurtTeammate.shareBefore}% → ${f.hurtTeammate.shareNow}% — ${who} is absorbing that work.`); score++; }
    if (f.implied !== null) reasons.push(f.implied >= 25 ? `His team is projected for ${f.implied} pts next game — a good offense to buy into.` : f.implied <= 18 ? `His team is projected for only ${f.implied} next game, which caps the short-term bounce.` : `Team projected for ${f.implied} pts next game.`);
    if (f.schedRank !== null && f.schedRank <= 8) { reasons.push(`Next 4 weeks are the ${ord(f.schedRank)} easiest for ${f.pos}s.`); score++; }
    else if (f.schedRank !== null && f.schedRank > f.teams - 8) { reasons.push(`Next 4 weeks are rough (${ord(f.schedRank)} of ${f.teams}) — the payoff may wait until after.`); score--; }
    if (f.pos === "RB" && f.age !== null && f.age >= 28) { reasons.push(`At ${f.age}, a heavy workload also brings more injury risk.`); score--; }
    if (f.projTrend >= 1) reasons.push(`Our projection already rose ${r1(f.projTrend)} this week — the window is closing.`);

    const conf = score >= 3 ? "High" : score >= 1 ? "Medium" : "Low";
    let action: string;
    if (f.rostered !== null && f.rostered < 35) action = `Only ${Math.round(f.rostered)}% rostered elsewhere — check your waiver wire before giving anything up.`;
    else if (f.started !== null && f.started < 40) action = `Most managers are benching him (${Math.round(f.started)}% started), so his owner may sell cheap. Offer a bench piece first.`;
    else if (conf === "High") action = `Pay up now: his volume is worth ${r1(f.xp)} pts/g and he's showing ${r1(f.pts)}. One spike game closes that discount.`;
    else if (conf === "Medium") action = `Offer something priced at his current ${r1(f.pts)} pts/g, not his ${f.perWeek} outlook — ${f.games} games isn't enough to pay full price.`;
    else action = `Low-confidence read on ${f.games} games — only spend bench depth on him.`;
    return { why, reasons, action, confidence: conf, keep: score > -2 };
  }

  // Sell high
  const ratio = f.xp > 0 ? f.pts / f.xp : 0;
  let why = `${who} is scoring ${r1(f.pts)} a game on volume that usually produces ${r1(f.xp)} — ${Math.round((ratio - 1) * 100)}% above what the usage supports.`;
  if (f.tdsLast3 !== null && f.tdsLast3 >= 3) why = `${f.tdsLast3} touchdowns in 3 games are doing the heavy lifting for ${who}: ${r1(f.pts)} pts on ${r1(f.xp)}-point volume.`;
  else if (shareDelta <= -3) why = `${who}'s points are up while his share is falling (${f.shareBefore}% → ${f.shareNow}%) — that combination rarely lasts.`;
  if ((f.marketGap ?? 0) >= 12) {
    why = `Sell — the market overrates him: ${who} was ranked ${f.marketGap} places above our current model on last week's ROS board.`;
    score += 3;
  }
  reasons.push(why);
  if (f.pointsLast5 !== undefined && f.expectedLast5 !== undefined) reasons.push(`Last 5 games: ${r1(f.pointsLast5)} pts/g vs ${r1(f.expectedLast5)} supported by volume.`);
  if (f.tdRate != null && f.positionTdRate != null && f.tdRate > f.positionTdRate * 1.4) {
    reasons.push(`TDs on ${r1(f.tdRate * 100)}% of opportunities vs ${r1(f.positionTdRate * 100)}% for his position this season.`); score++;
  }
  if (f.returningTeammate) { reasons.push(f.returningTeammate); score++; }
  pushInjury();

  if (f.rzPerGame !== null) {
    if (f.rzPerGame >= 2.5) { reasons.push(`He does get ${r1(f.rzPerGame)} red-zone touches a game, so some of the scoring is real.`); score -= 2; }
    else if (f.rzPerGame < 1) { reasons.push(`Only ${r1(f.rzPerGame)} red-zone touches a game — the touchdowns came from far out and are hard to repeat.`); score++; }
  }
  if (snapDelta !== null && snapDelta <= -6) { reasons.push(`Snaps are slipping (${f.snapBefore}% → ${f.snapNow}%).`); score++; }
  else if (snapDelta !== null && snapDelta >= 8) { reasons.push(`Snaps are up (${f.snapBefore}% → ${f.snapNow}%), which softens the case to sell.`); score--; }
  if (f.pos === "RB" && f.age !== null && f.age >= 28) { reasons.push(`He's ${f.age} — peak value for an older back rarely comes back.`); score++; }
  if (f.implied !== null && f.implied <= 19) reasons.push(`His offense is projected for just ${f.implied} pts next game.`);
  if (f.schedRank !== null && f.schedRank > f.teams - 8) { reasons.push(`The next 4 weeks get tougher (${ord(f.schedRank)} of ${f.teams}) — sell before that shows up.`); score++; }
  else if (f.schedRank !== null && f.schedRank <= 10) { reasons.push(`But the next 4 weeks are soft (${ord(f.schedRank)} easiest), so he may stay hot a bit longer.`); score--; }

  const conf = score >= 3 ? "High" : score >= 1 ? "Medium" : "Low";
  const action = f.schedRank !== null && f.schedRank <= 10
    ? `No rush — the next 4 weeks are the ${ord(f.schedRank)} easiest for ${f.pos}s; shop him after that run.`
    : f.started !== null && f.started >= 80
      ? `${Math.round(f.started)}% of managers are starting him — the market sees a stud. Ask for a player whose volume backs up his points.`
      : conf === "High"
        ? `Sell now while he's at ${r1(f.pts)} pts/g; his ${f.perWeek} outlook is what the next owner actually gets. Target a ${f.pos}-needy team.`
        : `Shop him, but only take a return projected above ${f.perWeek} pts/wk — his usage doesn't justify less.`;
  return { why, reasons, action, confidence: conf, keep: score > -2 };
}

/** Context-aware Fantasy HQ buy/sell/hold reason. */
export function tradeCallWhy(a: {
  name: string; signal: "sell-high" | "buy-low" | null; trend: "up" | "down" | "flat" | string; injuryRisk: string;
  modelRank: number | null; marketRank: number | null; schedule: number; weekly: number; ppg: number | null; position: string;
}, call: string): string {
  const who = last(a.name);
  const ranks = a.modelRank !== null && a.marketRank !== null ? ` (we have him ${a.position}${a.modelRank}, the market ${a.position}${a.marketRank})` : "";
  const form = a.ppg !== null ? (a.ppg - a.weekly >= 3 ? `He's been scoring ${r1(a.ppg)} but projects ${r1(a.weekly)} from here` : a.weekly - a.ppg >= 3 ? `He projects ${r1(a.weekly)} from here after averaging only ${r1(a.ppg)}` : null) : null;
  const sched = a.schedule >= 65 ? "an easy schedule ahead" : a.schedule <= 35 ? "a tough schedule ahead" : null;
  const usage = a.trend === "up" ? "usage is rising" : a.trend === "down" ? "usage is falling" : null;
  const bits = [form, usage, sched].filter(Boolean) as string[];
  const tail = bits.length ? ` ${bits.join("; ")}.` : "";
  if (call === "Sell high") return `The market values ${who} more than we do${ranks}.${tail}`;
  if (call === "Buy low") return `We value ${who} more than the market${ranks}.${tail}`;
  if (call === "Sell") return `${who}'s ${usage ?? "role is shrinking"} and he carries ${a.injuryRisk} injury risk.${sched ? ` Plus ${sched}.` : ""}`;
  if (bits.length) return `Hold — ${bits.join(", ")}${ranks ? `; priced fairly${ranks}` : ""}.`;
  return ranks ? `Hold — priced fairly${ranks}; ${r1(a.weekly)} pts/wk projected.` : `Hold — ${r1(a.weekly)} pts/wk projected; no market rank to compare.`;
}
