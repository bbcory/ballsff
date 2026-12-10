/**
 * Plain-language dynasty rulebook, built from the league's own settings so the
 * numbers shown always match how the league actually runs. Pure — tested.
 */
import type { DynastyRules } from "./dynasty";

export type GuidePage = { title: string; lead: string; points: string[] };

function clock(seconds: number) {
  if (seconds < 3600) return `${Math.round(seconds / 60)} min`;
  return `${Math.round(seconds / 3600)} hours`;
}

const ORDER: Record<string, string> = {
  max_pf: "Teams that miss the playoffs pick by max potential points (the best lineup they could have set each week), lowest first. Benching players can't tank it.",
  points: "Teams that miss the playoffs pick by total points, lowest first. A week with an empty or benched-out starter counts as your best possible score, so tanking doesn't work.",
  toilet_bowl: "Teams that miss the playoffs play their own bracket during the playoffs, and the winner gets the 1.01.",
  reverse: "Teams that miss the playoffs pick by record, worst first.",
  lottery: "Teams that miss the playoffs draw for the top picks; the worst team has the best odds.",
  manual: "The commissioner sets the order.",
};

export function dynastyGuide(r: Pick<DynastyRules, "rookieRounds" | "rookieSecondsPerPick" | "orderRule" | "pickYears" | "taxiEnabled" | "taxiSize" | "taxiMaxYears" | "taxiLocksInSeason"> & { taxiDeadlineWeek?: number; taxiMovesPerSeason?: number; taxiNoReturn?: boolean }): GuidePage[] {
  const yearsWord = r.taxiMaxYears <= 1 ? "rookies" : `players in their first ${r.taxiMaxYears} seasons`;
  return [
    {
      title: "You keep your team",
      lead: "In dynasty, your roster carries over every season. Nobody starts from scratch.",
      points: [
        "Every player you own stays yours until you trade or drop him.",
        "Young players gain value as they grow; older players lose it. Plan for more than this year.",
        "Rebuilding teams trade stars for young players and picks. Contenders do the opposite.",
      ],
    },
    {
      title: "The startup draft",
      lead: "Year one opens with a full draft of every player — veterans and rookies.",
      points: [
        "The draft board ranks players by long-term value, not just this season.",
        "Startup picks can be traded before and during the draft, but every team has to get back as many players and startup picks as it sends.",
        "It's a normal snake draft with your league's full roster size. Slow clocks (an hour or more) pause overnight.",
        "After it's done, every new season starts with a rookie draft instead.",
      ],
    },
    {
      title: "Rookie drafts",
      lead: `Each offseason you draft the new rookie class — ${r.rookieRounds} rounds.`,
      points: [
        ORDER[r.orderRule] ?? ORDER["reverse"]!,
        ...(r.orderRule === "manual" ? [] : ["Playoff teams always pick after everyone who missed, by how far they went. The champion picks last.", "If your startup draft was mid-season, only weeks from the startup on count toward the order."]),
        "The order is the same every round (not snake), so early picks stay valuable.",
        `Each pick has a ${clock(r.rookieSecondsPerPick)} clock.`,
      ],
    },
    {
      title: "Trading future picks",
      lead: `Your rookie picks for the next ${r.pickYears} season${r.pickYears === 1 ? "" : "s"} are tradable right now.`,
      points: [
        "A pick belongs to the team it came from: owning a last-place team's 1st means the top pick.",
        "Picks count in the trade grader, so a star for picks is graded fairly.",
        "Every pick you own is listed in Dynasty HQ.",
      ],
    },
    r.taxiEnabled
      ? {
          title: "Taxi squad",
          lead: `Stash up to ${r.taxiSize} young players without using a bench spot.`,
          points: [
            `Only ${yearsWord} can go on the taxi squad.`,
            "Taxi players don't score and can't be in your lineup. Promote one to use him — you need an open roster spot.",
            r.taxiLocksInSeason
              ? "Taxi squads lock once the season starts — set yours before Week 1."
              : r.taxiDeadlineWeek
                ? `You can stash players through Week ${r.taxiDeadlineWeek}; promoting is allowed anytime.`
                : "You can stash or promote anytime.",
            ...(!r.taxiLocksInSeason && (r.taxiMovesPerSeason ?? 0) > 0 ? [`Each team gets ${r.taxiMovesPerSeason} taxi move${r.taxiMovesPerSeason === 1 ? "" : "s"} during the season. One player going on or coming off is a move, and a swap counts as one. The offseason is free.`] : []),
            ...(r.taxiNoReturn ? ["A player you move up from taxi can't go back on your taxi squad."] : []),
          ],
        }
      : {
          title: "Taxi squad",
          lead: "This league has the taxi squad turned off.",
          points: ["Every player counts against your normal roster.", "The commissioner can turn it on in league settings."],
        },
    {
      title: "The offseason",
      lead: "When the season ends, the league moves through a few steps before next year.",
      points: [
        "Season ends: the champion is crowned and the season is saved to History.",
        "Offseason opens: rosters carry over, scores and schedule clear, and a new year of picks appears.",
        "Trades stay open, then the rookie draft, then cut down to roster size before the commissioner starts the season.",
      ],
    },
  ];
}
