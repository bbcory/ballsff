import type { LineupImpact, TradePlayerValue, Verdict } from "./trade-value";

type NarrativePick = {
  name: string;
  position: string;
  round: number;
  role: "starter" | "flex" | "insurance";
  steal: number;
};

type NarrativeConfidence = "low" | "medium" | "high";

const oneDecimal = (value: number) => Math.round(value * 10) / 10;

const joinNames = (players: Array<{ name: string }>) => {
  if (players.length === 0) return "no players";
  if (players.length === 1) return players[0]?.name ?? "the player";
  return `${players.slice(0, -1).map((player) => player.name).join(", ")} and ${players.at(-1)?.name ?? "the final player"}`;
};

function strongestGroup(players: TradePlayerValue[]) {
  const totals = new Map<string, number>();
  for (const player of players) totals.set(player.position, (totals.get(player.position) ?? 0) + player.vor);
  return [...totals].sort((left, right) => right[1] - left[1])[0]?.[0] ?? null;
}

function topPlayer(players: TradePlayerValue[]) {
  return [...players].sort((left, right) => right.vor - left.vor)[0] ?? null;
}

function injuredNames(players: TradePlayerValue[]) {
  return players.filter((player) => player.injury && !["healthy", "active"].includes(player.injury.toLowerCase()));
}

export function tradeOverallAnalysis(input: {
  teamA: string;
  teamB: string;
  sentByA: TradePlayerValue[];
  sentByB: TradePlayerValue[];
  impactA: LineupImpact;
  impactB: LineupImpact;
  verdict: Verdict;
  favors: "a" | "b" | null;
  valueShare: { a: number; b: number };
}) {
  const receivesA = input.sentByB;
  const receivesB = input.sentByA;
  const headA = topPlayer(receivesA);
  const headB = topPlayer(receivesB);
  const edgeTeam = input.favors === "a" ? input.teamA : input.favors === "b" ? input.teamB : null;
  const edgeShare = input.favors === "a" ? input.valueShare.a : input.valueShare.b;
  const largerLineupGain = input.impactA.deltaPerWeek >= input.impactB.deltaPerWeek
    ? { team: input.teamA, impact: input.impactA, head: headA }
    : { team: input.teamB, impact: input.impactB, head: headB };

  if (!edgeTeam) {
    if (Math.max(input.impactA.deltaPerWeek, input.impactB.deltaPerWeek) >= 1 && largerLineupGain.head) {
      return `The value lands almost even, but ${largerLineupGain.team} gets the clearer immediate lift: ${largerLineupGain.head.name} helps raise its projected starters by ${oneDecimal(largerLineupGain.impact.deltaPerWeek)} points per week.`;
    }
    if (receivesA.length !== receivesB.length) {
      const consolidator = receivesA.length < receivesB.length ? input.teamA : input.teamB;
      const depthTeam = consolidator === input.teamA ? input.teamB : input.teamA;
      return `This is an even-value swap with two different aims: ${consolidator} consolidates around the stronger individual piece, while ${depthTeam} spreads the return across more roster options.`;
    }
    return `${input.teamA} and ${input.teamB} are separated by almost no trade value, so the better result comes down to which incoming players earn the more useful weekly roles.`;
  }

  const favoredHead = input.favors === "a" ? headA : headB;
  const otherTeam = input.favors === "a" ? input.teamB : input.teamA;
  const favoredImpact = input.favors === "a" ? input.impactA : input.impactB;
  if (favoredHead && favoredImpact.deltaPerWeek >= 1) {
    return `${edgeTeam} owns ${edgeShare}% of the incoming value and lands ${favoredHead.name}, with the deal adding ${oneDecimal(favoredImpact.deltaPerWeek)} projected starter points per week. ${otherTeam} needs the rest of its return to outperform its current roles to close the gap.`;
  }
  if (favoredHead) {
    return `${edgeTeam} takes the value edge at ${edgeShare}%, led by ${favoredHead.name}, even though the trade does not create a major immediate lineup swing. The case for ${otherTeam} rests more on roster fit and how the secondary pieces develop.`;
  }
  return `${edgeTeam} receives ${edgeShare}% of the deal's value. ${otherTeam} needs more from the incoming package than the current projections and roles support.`;
}

export function tradeSideAnalysis(input: {
  teamName: string;
  receives: TradePlayerValue[];
  gives: TradePlayerValue[];
  impact: LineupImpact;
  verdict: Verdict;
  winsValue: boolean;
  playoffWeighted: boolean;
}) {
  const { teamName, receives, gives, impact } = input;
  const headliner = [...receives].sort((left, right) => right.vor - left.vor)[0] ?? null;
  const incomingStarters = receives.filter((player) => player.role !== "insurance");
  const outgoingStarters = gives.filter((player) => player.role !== "insurance");
  const position = strongestGroup(receives);
  const injured = injuredNames(receives);
  const lines: string[] = [];

  if (impact.deltaPerWeek >= 1) {
    lines.push(`${teamName} improves its projected starting lineup by ${oneDecimal(impact.deltaPerWeek)} points per week${position ? `, with the biggest help at ${position}` : ""}.`);
  } else if (impact.deltaPerWeek <= -1) {
    lines.push(`${teamName} loses ${oneDecimal(Math.abs(impact.deltaPerWeek))} projected starter points per week, so this deal asks future upside or depth to cover a real lineup downgrade.`);
  } else if (headliner) {
    lines.push(`${teamName} lands ${headliner.name}, but the move barely changes the weekly starting projection.`);
  } else {
    lines.push(`${teamName} changes the shape of its roster without creating a clear weekly lineup gain.`);
  }

  if (incomingStarters.length && outgoingStarters.length === 0) {
    lines.push(`${joinNames(incomingStarters)} should matter immediately; the outgoing pieces were primarily depth.`);
  } else if (outgoingStarters.length > incomingStarters.length) {
    lines.push(`The cost is meaningful: ${joinNames(outgoingStarters)} currently carries a starting role.`);
  } else if (receives.length > 1 && gives.length === 1) {
    lines.push("It trades one concentrated asset for more lineup options, which helps only if those extra pieces earn usable roles.");
  } else if (receives.length === 1 && gives.length > 1) {
    lines.push("It consolidates depth into one stronger asset, a good bet only if the thinner bench can absorb an injury.");
  }


  if (injured.length === 1) {
    lines.push(`${injured[0]?.name ?? "The incoming player"} carries a ${injured[0]?.injury} tag, which adds some short-term risk to the return.`);
  } else if (injured.length > 1) {
    lines.push(`${joinNames(injured)} arrive with injury tags, so this package has more health risk than its raw value suggests.`);
  }

  if (impact.warning) lines.push(impact.warning);
  if (input.playoffWeighted && headliner?.playoffShare && Math.abs(headliner.playoffShare) >= 0.05) {
    lines.push(headliner.playoffShare > 0 ? "The incoming headliner also gets a small lift from the fantasy-playoff schedule." : "The fantasy-playoff schedule trims some of the incoming headliner's rest-of-season appeal.");
  }

  if (input.verdict === "Fair") lines.push("Bottom line: the fit matters more than the raw value gap here.");
  else if (input.winsValue) lines.push(`Bottom line: ${teamName} gets the better end of the value without needing much projection to break right.`);
  else lines.push(`Bottom line: ${teamName} needs the incoming side to outperform its current projection for this price to hold up.`);
  return lines.join(" ");
}

export function draftTeamAnalysis(input: {
  score: number;
  picks: NarrativePick[];
  bestPick: NarrativePick | null;
  reach: NarrativePick | null;
}) {
  const starters = input.picks.filter((pick) => pick.role !== "insurance");
  const bench = input.picks.filter((pick) => pick.role === "insurance");
  const counts = new Map<string, number>();
  for (const pick of input.picks) counts.set(pick.position, (counts.get(pick.position) ?? 0) + 1);
  const deepest = [...counts].sort((left, right) => right[1] - left[1])[0] ?? null;
  const lines: string[] = [];

  if (input.score >= 87) lines.push("A strong draft with both weekly scoring and usable depth.");
  else if (input.score >= 75) lines.push("A competitive draft, though the roster left itself a few pressure points.");
  else lines.push("This roster needs its early picks to carry the load; the draft did not leave much margin for error.");

  if (input.bestPick && input.bestPick.steal >= 3) {
    lines.push(`${input.bestPick.name} in round ${input.bestPick.round} was the best value, lasting ${input.bestPick.steal} picks beyond where the room's value board placed him.`);
  }
  if (input.reach && input.reach.steal <= -4) {
    lines.push(`${input.reach.name} was the clearest reach, going ${Math.abs(input.reach.steal)} picks ahead of that same board.`);
  }
  if (deepest && deepest[1] >= 4) lines.push(`${deepest[0]} is the deepest position with ${deepest[1]} selections.`);
  if (bench.length < Math.max(2, Math.floor(starters.length / 3))) lines.push("The starting group has very little insurance behind it, so injuries would hurt quickly.");
  else if (bench.length > starters.length) lines.push("There is plenty of bench coverage, but some of that capital could have been used to raise the starting lineup's ceiling.");
  return lines.join(" ");
}

export function matchupAnalysis(input: {
  team: string;
  position: string;
  rank: number;
  vsAverage: number;
  recentScore: number;
  seasonScore: number;
  confidence: NarrativeConfidence;
  currentGames: number;
}) {
  const favorable = input.vsAverage >= 1;
  const difficult = input.vsAverage <= -1;
  const opening = favorable
    ? `A favorable spot, but not a free pass.`
    : difficult
      ? `This is a matchup worth taking seriously.`
      : `The matchup is close to neutral.`;
  const evidence = favorable
    ? `${input.team} has allowed ${oneDecimal(Math.abs(input.vsAverage))} more fantasy points than expectation to ${input.position}s.`
    : difficult
      ? `${input.team} has held ${input.position}s ${oneDecimal(Math.abs(input.vsAverage))} points below expectation.`
      : `${input.team} has kept ${input.position} production within ${oneDecimal(Math.abs(input.vsAverage))} points of expectation.`;
  const rank = `That ranks ${input.rank} of 32 from hardest to easiest at the position.`;
  const trend = input.recentScore > input.seasonScore + 1
    ? "Recent results have made the matchup easier."
    : input.recentScore < input.seasonScore - 1
      ? "Recent results have made the matchup tougher."
      : "The recent sample supports the season-long read.";
  const trust = input.confidence === "low"
    ? `Confidence is low with only ${input.currentGames} current-season game${input.currentGames === 1 ? "" : "s"}, so do not let this grade outweigh role or volume.`
    : input.confidence === "medium"
      ? "The sample is useful, but player role and health still deserve equal weight."
      : "The sample is mature enough to treat this as a reliable matchup signal.";
  return [opening, evidence, rank, trend, trust].join(" ");
}

export function matchupRecap(input: {
  winner: string;
  loser: string;
  margin: number;
  upset: boolean;
  winnerTop: { name: string; points: number } | null;
  winnerActual: number;
  winnerProjected: number;
}) {
  if (input.winner === "Tie") return `${input.loser} could not separate from its opponent; the matchup finished dead even.`;
  const lead = input.upset
    ? `${input.winner} flipped the projection and beat ${input.loser} by ${input.margin}.`
    : input.margin < 5
      ? `${input.winner} survived ${input.loser} by ${input.margin}; one lineup decision could have changed the result.`
      : input.margin > 40
        ? `${input.winner} overwhelmed ${input.loser} by ${input.margin}.`
        : `${input.winner} handled ${input.loser} by ${input.margin}.`;
  const support = input.winnerTop
    ? `${input.winnerTop.name} set the pace with ${input.winnerTop.points}.`
    : input.winnerActual > input.winnerProjected
      ? `${input.winner} beat its projection by ${oneDecimal(input.winnerActual - input.winnerProjected)}.`
      : "";
  return [lead, support].filter(Boolean).join(" ");
}

export function weeklyRecapSummary(input: {
  week: number;
  topTeam: string;
  topScore: number;
  topProjection: number;
  closest: string;
  leader?: { name: string; record: string };
  playoffBubble?: { name: string; seed: number };
}) {
  const performance = input.topScore >= input.topProjection
    ? `${input.topTeam} beat its projection by ${oneDecimal(input.topScore - input.topProjection)} while posting the week's best score.`
    : `${input.topTeam} still led Week ${input.week} despite finishing ${oneDecimal(input.topProjection - input.topScore)} below projection.`;
  const table = input.leader
    ? `${input.leader.name} controls the top seed at ${input.leader.record}${input.playoffBubble ? `, while ${input.playoffBubble.name} holds the final playoff place at No. ${input.playoffBubble.seed}` : ""}.`
    : "";
  return [performance, input.closest, table].filter(Boolean).join(" ");
}