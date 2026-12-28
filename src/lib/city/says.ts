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
      day: ["Whoa. Who did that to your head?", "Sit down, I'm only looking. Okay, I'm cutting. You weren't gonna walk around like that."],
      night: ["Chair's open! You scared?", "A man just showed me a picture of a movie star. I said sir, I've got clippers, I don't have miracles."],
      win: ["There he is! Don't you touch that hair!", "I watched you in the mirror, so I thought you went left all night. You didn't, did you? Junie's been yelling at me."],
      loss: ["Uh-uh, get that face in this chair.", "I'm not gonna talk about the game. I'm gonna talk about your neckline, which lost worse than you did."],
    },
  },
  {
    id: "city-drip", name: "Dot", at: "the keeper, at the counter of Drip Shop, folding",
    lines: {
      day: ["Ooh, wash your hands before you touch that!", "Do you like the window? My sister did it. You can say no, I've been waiting all day for somebody to say no."],
      night: ["I'm closing! Okay, what do you need?", "Try it on, then go stand under the streetlight. No, go. It's a whole different color out there, I'm not kidding."],
      win: ["You wore our shirt! I screamed!", "Three people came in asking for it. I told the first one it sold out, and it hadn't. Now it has."],
      loss: ["Hey. You still looked good out there.", "Don't you dare blame the jacket. Come in, we'll find you something for next time and you can blame that."],
    },
  },
  {
    id: "city-busker", name: "The busker", at: "on a crate by the tram stop, guitar",
    lines: {
      day: ["Hey, hold up, I need an opinion!", "I played that one three times today. Can you tell? The lady with the plant can tell."],
      night: ["Walking home? I got you, hang on.", "That guy over there's been clapping wrong for an hour. I can't stop him, so now that's how the song goes."],
      win: ["You won! I already wrote you a verse!", "I need something that rhymes with your name. You got anything? No? Okay, it's gonna be a short song."],
      loss: ["Aw, man. You want the slow one?", "I'd do the sad song, but that dog's right there and he hates it. So you're getting the happy one, real slow."],
    },
  },
  {
    id: "city-amos", name: "Coach Amos", at: "at the court's gate, keys on a rope",
    lines: {
      day: ["Hey! You shooting or just walking by?", "I coached your coach, you know that? He didn't listen either, and look, he turned out all right. Mostly."],
      night: ["Still out here? Anybody at home know?", "I gotta lock up at ten. All right, ten more shots, but I'm counting 'em."],
      win: ["Hey, I saw you! That was you, right?", "I stood up! My knees hate you right now. Do that again Friday and I'll stand up again."],
      loss: ["Tough one. Come here, sit a minute.", "We lost that one in the second quarter, you know that, right? Nobody got back on D. Get some sleep, we'll work on it."],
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
      day: ["Home by six, okay? I'm not reheating it twice.", "Hey, let me see those hands. Man, soft. What do they have you doing all day, just playing?"],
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
