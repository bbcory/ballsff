/**
 * City · what the people of Coral Street say. Words only: nothing here draws, loads or knows about the game.
 *
 * Everybody has eight lines: two for each of four times (by day, by night, after a win, after a loss). Of each two, the first is
 * short enough to be called out as the player walks past (`pass`), and the second is what they say when tapped (`tap`).
 * The tone is the story's: dry and real, funny at times, never cheesy. Nobody mentions betting, odds or cash. Every name is made up.
 * Cass and Dot are working names, suggested to the owner and not yet picked.
 * The ids are the street's own (scripts/city/people.ts) where somebody stands there already.
 */

export type SaysWhen = "day" | "night" | "win" | "loss";
export type SaysHow = "pass" | "tap";
/** [called out in passing, said when tapped] */
export type SaysPair = readonly [pass: string, tap: string];

export interface StreetVoice {
  id: string;
  name: string;
  /** Where on the street, in a few words, for whoever places them. */
  at: string;
  lines: Readonly<Record<SaysWhen, SaysPair>>;
}

export const SAYS_WHEN: readonly SaysWhen[] = ["day", "night", "win", "loss"];
/** The longest a line may be, so it fits a phone in two rows (pass) or three (tap). */
export const SAYS_MAX = { pass: 48, tap: 120 } as const;

export const STREET_VOICES: readonly StreetVoice[] = [
  {
    id: "city-lou", name: "Lou", at: "behind the counter of the food stand",
    lines: {
      day: ["Fish is in. Don't start about the corn.", "You eating before or after? Eat before, you're slow. Come after, I'm closed. Fine, I'll wait."],
      night: ["Line starts back there, pal.", "Game night, I got a rush on and no hands, so hold this. No, you're doing fine."],
      win: ["Yeah, I heard. Sit.", "Two? Fine, on a win you get two. Don't look so happy, I make the rules."],
      loss: ["Extra onion, don't argue.", "You lost, the fish doesn't care. Now eat, you look awful."],
    },
  },
  {
    id: "city-pell", name: "Mrs. Pell", at: "walking her round with the dog, Biscuit",
    lines: {
      day: ["Biscuit, no, that isn't yours.", "He knew your step, you know. He's been at that window since the bus. I haven't, of course."],
      night: ["Aren't you out late?", "We go around once more at night. He sniffs at kitchens and I look in at them."],
      win: ["We heard it all the way from the porch!", "Number fourteen had the radio in the window, and Biscuit barked at all the right parts. Well, most of them."],
      loss: ["Chin up, dear. Look, he's still wagging.", "My husband lost every Sunday for thirty years and came home whistling. I never did find out why."],
    },
  },
  {
    id: "city-junie", name: "The kids", at: "on the kerb by the court: Junie and the twins, one ball",
    lines: {
      day: ["Watch this! No, wait, watch THIS.", "We've got next, okay? We've had next since lunch, so where were you?"],
      night: ["Five more minutes?", "The streetlight's the buzzer, right? 'Cause it's been on an hour and we didn't hear it."],
      win: ["I called it! Ask her, I totally called it!", "Can you do that last thing again? Like real slow, so I can steal it?"],
      loss: ["You'll get them, right?", "Do you lose a lot? 'Cause I lost today too, to a nine-year-old. Don't tell."],
    },
  },
  {
    id: "city-barber", name: "Cass", at: "the barber, in the door of Fresh Cuts, clippers off",
    lines: {
      day: ["Okay, who did that to your head?", "Sit, I'm not cutting, I'm just looking. All right, I'm cutting."],
      night: ["Chair's open, if you're brave.", "Before a game everybody wants the same cut, and after it they all want their hair back."],
      win: ["There's my star. Don't you touch that hair!", "Good game! I watched it in my mirror, so as far as I know you went left all night."],
      loss: ["New week, new cut. Come on.", "I've cut hair after every kind of night, and it grows back the same. So will you."],
    },
  },
  {
    id: "city-drip", name: "Dot", at: "the keeper, at the counter of Drip Shop, folding",
    lines: {
      day: ["New rail's out. Don't you touch the white!", "My sister did the window and I did everything else. Doesn't say that anywhere, does it?"],
      night: ["We close when the new stuff runs out.", "Try it on in here, then step outside. I swear it's two different shirts."],
      win: ["You wore one of ours, I saw!", "People keep asking for what you had on. I told 'em it's the player, and they took the shirt."],
      loss: ["Well, the fit was good at least.", "Nobody ever lost a game 'cause of a jacket. Come on in anyway."],
    },
  },
  {
    id: "city-busker", name: "The busker", at: "on a crate by the tram stop, guitar",
    lines: {
      day: ["I take requests. Just not that one.", "I know four songs, man. I switch up the order so it feels like eight."],
      night: ["This one's for your walk home.", "The night crowd claps off the beat, so I've started playing to them."],
      win: ["Hey! I wrote you a verse. It's short.", "A win's only three chords, anybody can play it. Sit down, I'll show you."],
      loss: ["All right, we'll do a slow one.", "I only know one sad song and the dog can't stand it, so here's a happy one, slow."],
    },
  },
  {
    id: "city-amos", name: "Coach Amos", at: "at the court's gate, keys on a rope",
    lines: {
      day: ["Gate's open, I swept. Go on.", "I coached your coach, you know. He didn't listen to me either."],
      night: ["Lights go off at ten. I don't.", "Next is whoever's standing there when I look up. I'm old, so I look up real slow."],
      win: ["Saw you out there.", "Now that was a game. Do it again and I might start writing it down in ink."],
      loss: ["Saw that one too. Come sit a minute.", "You lose it in the second quarter and don't find out till the fourth. Most things are like that. Go home."],
    },
  },
  {
    id: "city-renata", name: "Renata", at: "outside the shoe store, in scrubs",
    lines: {
      day: ["Morning. It's my bedtime.", "I just got off a twelve-hour shift. Please tell me something that's not about somebody's knee."],
      night: ["I'm off to work. Stay in one piece, please.", "If you're gonna get hurt, do it before seven. After that you're my problem."],
      win: ["I had it on at the desk!", "Bed nine cheered so loud I had to check his pulse. So thank you for that."],
      loss: ["I've seen worse. Tonight, even.", "You only lost by a little. Wanna trade nights? Yeah, I didn't think so."],
    },
  },
  {
    id: "city-moe", name: "Moe", at: "outside the shoe store, laughing",
    lines: {
      day: ["HA! There you are!", "Look, I was gonna be on time today, I really was, and then I saw the fish."],
      night: ["Am I late? I'm late, aren't I?", "I laughed so loud at the game they moved me twice, and I got better seats both times!"],
      win: ["I told everybody! EVERYBODY!", "I said you'd win! I mean, I say it every time, but tonight I was right!"],
      loss: ["Ha! No. Sorry. That's not funny, I know.", "I didn't laugh once all night. Renata asked if I was sick!"],
    },
  },
  {
    id: "city-dee", name: "Dee", at: "in the line at the food stand, a twin on each hand",
    lines: {
      day: ["Twins, get out of the road! Sorry, hi!", "Two fish, no onion, and one extra 'cause somebody always drops, hey, put that down!"],
      night: ["Bedtime was an hour, excuse me, an HOUR ago.", "They won't sleep on game nights, so I quit trying and I just feed them, sit DOWN."],
      win: ["They're being you in the kitchen right now.", "So one of them's you and the other one's also you, and there's been a, hang on, hey!"],
      loss: ["They still wanna be you, don't worry.", "I told them everybody loses and they said not you, so, no, don't lick that!"],
    },
  },
  {
    id: "city-dad", name: "Dad", at: "on the way home from the boatyard, toolbox in hand (\"Mom\" where the career says so)",
    lines: {
      day: ["Home by six, okay? Tell the fish.", "Hey, let me see those hands. Man, soft. What do they have you doing all day, just playing?"],
      night: ["Don't wait up for me, I mean it.", "I came straight from the yard. I'll sit down when it's over. I never have yet, but I might."],
      win: ["Hey. Good game.", "I only caught the second half. Guy said the first was better, and I don't buy it."],
      loss: ["Hey. You hungry?", "Come on, get in the truck. We'll take the long way."],
    },
  },
];

const BY_ID = new Map(STREET_VOICES.map((v) => [v.id, v]));

/** Which of the four times it is. A game finished today counts before the hour does; without one, the hour decides. */
export function saysWhen(now: { night: boolean; last?: "win" | "loss" | null }): SaysWhen {
  return now.last === "win" || now.last === "loss" ? now.last : now.night ? "night" : "day";
}

/** What somebody says. Nobody by that id says nothing. */
export function says(id: string, when: SaysWhen, how: SaysHow): string {
  const pair = BY_ID.get(id)?.lines[when];
  return pair ? pair[how === "pass" ? 0 : 1] : "";
}

/**
 * What somebody says the `turn`th time in a row the player comes by (0 first), so nobody says the same thing twice running.
 * After a game: the line about the game, then the line for the hour. With no game: the line asked for, then their other one for that hour.
 */
export function saysNext(id: string, now: { night: boolean; last?: "win" | "loss" | null }, how: SaysHow, turn: number): string {
  const first = saysWhen(now), hour: SaysWhen = now.night ? "night" : "day";
  if (turn % 2 === 0) return says(id, first, how);
  return first === hour ? says(id, hour, how === "pass" ? "tap" : "pass") : says(id, hour, how);
}
