/**
 * City · what the team that holds a court says as he walks in at the gate: the Cage and the Lot.
 * Words only, as data. It goes by his row there (wins in a row at that place): a stranger is ignored, a man on a run is
 * watched, and a man who lost last time hears about it. Four lines for each of five standings at each place, forty in all.
 * Nobody is named, so any team can say them. Nothing about betting or cash.
 */

export type WinnersPlace = "cage" | "lot";
/** Where he stands with them. */
export type WinnersStanding = "new" | "lost" | "won" | "run" | "owns";
export interface WinnersNow {
  /** Wins in a row at this place, 0 with none. */
  row: number;
  /** Has he ever played here? */
  played: boolean;
  /** Did he lose here last time? */
  lostLast?: boolean;
}

/** The longest a line may be: it is called across a court, in one bubble. */
export const WINNERS_MAX = 64;
export const WINNERS_STANDINGS: readonly WinnersStanding[] = ["new", "lost", "won", "run", "owns"];

export function winnersStanding(now: WinnersNow): WinnersStanding {
  if (!now.played) return "new";
  if (now.row >= 6) return "owns";
  if (now.row >= 3) return "run";
  if (now.row >= 1) return "won";
  return now.lostLast === false ? "new" : "lost";
}

export const WINNERS: Readonly<Record<WinnersPlace, Readonly<Record<WinnersStanding, readonly [string, string, string, string]>>>> = {
  cage: {
    new: [
      "Gate's that way. So is the way out.",
      "You lost? Courts for kids are by the beach.",
      "We've got next. And the one after. And yours.",
      "Tell him it's first to twenty-one, not first to try.",
    ],
    lost: [
      "Back already? We hadn't finished laughing.",
      "Same result, shorter this time.",
      "He's back. Get the same ball. It likes us.",
      "You remember the score? We do.",
    ],
    won: [
      "Once. You did it once.",
      "That was the warm-up team you beat. This is us.",
      "All right. We saw. Do it with us looking.",
      "Don't get comfortable. That's our fence you're leaning on.",
    ],
    run: [
      "Here he comes. Everybody tie your shoes.",
      "No talking today. He likes it when we talk.",
      "Who's got him? No. Who really has him?",
      "We watched your last three. We have notes.",
    ],
    owns: [
      "Evening. Court's yours. We're only borrowing it.",
      "Don't look at him. He can smell it.",
      "We drew straws for who guards you. I lost.",
      "They painted you on the wall. We look at it all day.",
    ],
  },
  lot: {
    new: [
      "You lost? The car park's full.",
      "Hands like that, you'd better be fast.",
      "Put him on the wide side. Let him look at the grass.",
      "New man buys nothing and says nothing. Line up.",
    ],
    lost: [
      "He's back. Run the same play. It still works.",
      "We kept your spot. It's the one behind us.",
      "Last time took ten minutes. We're in a hurry today.",
      "Stand in the end zone if you like. You won't need it.",
    ],
    won: [
      "One win. The tarmac was wet. We all know it.",
      "You got lucky on a short field. This one's long.",
      "Fine. You can play. Now do it twice.",
      "We were a man short last time. We counted. Twice.",
    ],
    run: [
      "Two men on him. No, three. Who's left? Then two.",
      "Nobody bite on the first move. Or the second.",
      "He's been here every night. Doesn't he have a home?",
      "Chain man's already holding the marker up. Tell him to stop that.",
    ],
    owns: [
      "Here's the landlord.",
      "We practised for you. Don't tell anyone we practise.",
      "Could you lose one? For the grill man. He's taking it hard.",
      "They moved the cars for you. You don't have a car.",
    ],
  },
};

/** The line called out as he walks in. `turn` (any whole number that changes from visit to visit) picks one of the four. */
export function winnersSay(place: WinnersPlace, now: WinnersNow, turn: number): string {
  const four = WINNERS[place][winnersStanding(now)];
  return four[((turn % 4) + 4) % 4]!;
}
