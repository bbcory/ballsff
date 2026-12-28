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
      "Gate's over there, man. That's the way out too.",
      "You lost? The little kids' court is down by the beach.",
      "We got next. And the one after that. And probably yours.",
      "Somebody tell him it's first to twenty-one, not first to try.",
    ],
    lost: [
      "Back already? We weren't even done laughing.",
      "Same thing's gonna happen, just faster this time.",
      "Look who's back. Use the same ball, it likes us.",
      "You remember the score, right? 'Cause we do.",
    ],
    won: [
      "Okay, you got one. One!",
      "Nah, you beat the warm-up guys. This is us.",
      "All right, we saw it. Now do it while we're looking.",
      "Hey, don't get comfortable leaning on our fence.",
    ],
    run: [
      "Here he comes. Everybody tie your shoes, for real.",
      "Nobody talk to him today. He likes it when we talk.",
      "Who's got him? No, seriously, who's actually got him?",
      "We watched your last three. Yeah, we took notes.",
    ],
    owns: [
      "Evening, man. It's your court, we're just borrowing it.",
      "Don't look at him. I swear he can smell it.",
      "We drew straws to see who guards you, and I lost.",
      "They painted you on the wall. We gotta look at that all day.",
    ],
  },
  lot: {
    new: [
      "You lost? The car park's already full, man.",
      "With hands like that, you better be quick.",
      "Put him out wide. Let him go look at the grass.",
      "New guy buys nothing and says nothing. Just line up.",
    ],
    lost: [
      "He's back! Run the same play, it still works.",
      "We saved your spot. It's right there behind us.",
      "Last time took ten minutes, and we're kinda in a hurry.",
      "Go stand in the end zone if you want. You won't need to move.",
    ],
    won: [
      "That's one. The tarmac was wet and you know it.",
      "You got lucky on a short field. This one's long.",
      "Fine, you can play. Now do it twice.",
      "We were a man short last time. I counted. Twice!",
    ],
    run: [
      "Two men on him. No, three! Who's left? Fine, two.",
      "Nobody bite on his first move, okay? Or the second.",
      "This dude's here every night. Don't you got a home?",
      "Chain man's already got the marker up. Somebody tell him to quit that.",
    ],
    owns: [
      "Uh-oh, here's the landlord.",
      "We practised for you. Don't tell anybody we practise.",
      "Could you lose one? The grill man's taking it real hard.",
      "They moved their cars for you. You don't even have a car!",
    ],
  },
};

/** The line called out as he walks in. `turn` (any whole number that changes from visit to visit) picks one of the four. */
export function winnersSay(place: WinnersPlace, now: WinnersNow, turn: number): string {
  const four = WINNERS[place][winnersStanding(now)];
  return four[((turn % 4) + 4) % 4]!;
}
