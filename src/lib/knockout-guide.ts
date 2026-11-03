/**
 * Plain-language knockout rulebook built from the league's own settings so the
 * numbers always match how the league runs. Pure — tested.
 */
import { chopPlan, type KnockoutRules } from "./knockout";
import type { GuidePage } from "./dynasty-guide";

export function knockoutGuide(r: KnockoutRules, opts: { teamCount: number; faab: number; bench: number }): GuidePage[] {
  const plan = chopPlan(opts.teamCount, r);
  const cutWeeks = [...plan].filter(([, n]) => n > 0).map(([w]) => w);
  const firstCut = cutWeeks[0];
  const doubles = [...plan].some(([, n]) => n > 1);
  const graceLine = firstCut && firstCut > 1
    ? `No one is cut in Week${firstCut > 2 ? "s" : ""} 1${firstCut > 2 ? `–${firstCut - 1}` : ""}. The axe starts in Week ${firstCut}.`
    : "The axe starts in Week 1 — there's no warm-up.";
  return [
    {
      title: "Survive the chop",
      lead: "There are no head-to-head matchups. Every week, you play the whole league.",
      points: [
        `The lowest score of the week is knocked out for good${doubles ? " (some weeks cut two teams)" : ""}.`,
        graceLine,
        "Finishing 2nd and finishing 10th count the same. All that matters is not being last.",
        "If two teams tie for last, the team whose best starter scored more stays alive. Then bench points, then season points.",
      ],
    },
    {
      title: "The loot drops",
      lead: "When a team is knocked out, its whole roster goes to waivers.",
      points: [
        "Cuts happen Tuesday morning, once the week's stats are final.",
        "Every player from the knocked-out team goes on waivers, so stars hit the market every week.",
        "The Loot Drop on the Waivers page lists who just became available.",
      ],
    },
    {
      title: "Your budget has to last",
      lead: `Everyone gets $${opts.faab} in waiver budget for the whole season. It doesn't refill.`,
      points: [
        "Spend big early and you may survive September, but have nothing left for the stacked rosters dropped late.",
        "Save too much and one bad week can knock you out with money still unspent.",
        r.zeroBids ? "$0 bids are allowed, so you can still grab fill-ins after your budget runs out." : "$0 bids are not allowed. Once your budget is gone, your roster is set.",
      ],
    },
    {
      title: "Short benches, hard cuts",
      lead: `Benches are short${opts.bench ? ` (${opts.bench} spots)` : ""}, so every big pickup forces a real cut.`,
      points: [
        "Winning a star on waivers means letting a good player go, and that keeps the waiver pool full.",
        r.tradesAllowed ? "Trades are on in this league, but they're still a gamble — a desperate team can't save you on Sunday." : "Trades are turned off. Every new player comes from waivers.",
        "Teams that get knocked out can no longer set lineups, make claims or trade.",
      ],
    },
    {
      title: "The finale",
      lead: `The last ${r.finalists} team${r.finalists === 1 ? "" : "s"} standing play Week ${r.finalWeek} for the title.`,
      points: [
        "By then, the survivors' rosters are packed with stars from every team that was knocked out.",
        "The highest score in the final week wins the championship.",
        "The Graveyard keeps a record of who fell, when, and by how much.",
      ],
    },
  ];
}
