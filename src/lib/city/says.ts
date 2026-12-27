/**
 * City · what the people of Coral Street say. Words only: nothing here draws, loads or knows about the game.
 *
 * Everybody has eight lines: two for each of four times (by day, by night, after a win, after a loss). Of each two, the first is
 * short enough to be called out as the player walks past (`pass`), and the second is what they say when tapped (`tap`).
 * The tone is the story's: dry and real, funny at times, never cheesy. Nobody mentions betting, odds or cash. Every name is made up.
 * Cass and Thea are working names, suggested to the owner and not yet picked.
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
      day: ["Fish is in. Don't ask about the corn.", "You eat before or after? Before, you play slow. After, I'm closed."],
      night: ["Line starts back there.", "Game night. Everybody's hungry and nobody has a free hand. Hold this."],
      win: ["Heard. Sit.", "Two? On a win it's two. I don't make the rules. I do, actually."],
      loss: ["Extra onion. Don't argue.", "You lost. The fish doesn't know that. Eat."],
    },
  },
  {
    id: "city-pell", name: "Mrs. Pell", at: "walking her round with the dog, Biscuit",
    lines: {
      day: ["Biscuit, that's not yours.", "He knows your step. He's been at the window since the bus. I haven't. I have things to do."],
      night: ["Late for you, isn't it?", "We do one more round at night. He does it for the kitchens. I do it for the news."],
      win: ["We heard it from the porch!", "Number fourteen had the radio in the window. Biscuit barked at the right times. Mostly."],
      loss: ["Chin up. He's still wagging.", "My husband lost every Sunday for thirty years and came home whistling. I never found out why."],
    },
  },
  {
    id: "city-junie", name: "The kids", at: "on the kerb by the court: Junie and the twins, one ball",
    lines: {
      day: ["Watch this. No, wait. Watch THIS.", "We've got next. We've had next since lunch."],
      night: ["Five more minutes!", "She says the streetlight is the buzzer. It's been on for an hour."],
      win: ["I called it! Ask her, I called it!", "Do the thing you did. The last one. Slower, so I can steal it."],
      loss: ["You'll get them. Right?", "I lost today too. To her. She's nine. Don't tell anybody."],
    },
  },
  {
    id: "city-barber", name: "Cass", at: "the barber, in the door of Fresh Cuts, clippers off",
    lines: {
      day: ["Who did that to your head?", "Sit. I'm not cutting, I'm looking. All right, I'm cutting."],
      night: ["Chair's open. For now.", "Before a game they all want the same cut. After, they want it back."],
      win: ["There you are. Don't touch the hair.", "Good game. I watched it in the mirror, so for me you went the other way."],
      loss: ["New cut, new week.", "I've cut hair after every kind of night. It grows back the same. That's the good news and the bad."],
    },
  },
  {
    id: "city-drip", name: "Thea", at: "the keeper, at the counter of Drip Shop, folding",
    lines: {
      day: ["New rail's out. Don't touch the white.", "My sister did the window. I did everything else. It says so nowhere."],
      night: ["We close when the drop goes off.", "Try it under this light, then under the street's. It's two different shirts."],
      win: ["You wore ours. I saw.", "People came in asking for what you had on. I said it's the player, not the shirt. They took the shirt."],
      loss: ["The fit was good, at least.", "Nobody ever lost because of a jacket. Come in anyway."],
    },
  },
  {
    id: "city-busker", name: "The busker", at: "on a crate by the tram stop, guitar",
    lines: {
      day: ["Any requests? Not that one.", "I know four songs. I play them in a different order so it feels like eight."],
      night: ["This one's for the walk home.", "The night crowd claps on the wrong beat. I've started playing to it."],
      win: ["I wrote you a verse! It's short.", "A win is three chords. Anybody can play a win. Sit down, I'll show you."],
      loss: ["Slow one, then.", "I only know one sad song and the dog hates it. So here's a happy one, slowly."],
    },
  },
  {
    id: "city-amos", name: "Coach Amos", at: "at the court's gate, keys on a rope",
    lines: {
      day: ["Gate's open. Floor's swept.", "I coached your coach. He didn't listen either."],
      night: ["Lights go at ten. I don't.", "Next is whoever's standing when I look up. I look up slow."],
      win: ["Saw it.", "It's in the book. In pencil. Ink is for when you do it twice."],
      loss: ["Saw that too.", "You lose it in the second quarter and find out in the fourth. Go home."],
    },
  },
  {
    id: "city-renata", name: "Renata", at: "outside the shoe store, in scrubs",
    lines: {
      day: ["Morning. It's my night.", "I just did twelve hours. Tell me something that isn't a knee."],
      night: ["Off to work. Stay in one piece.", "If you're going to get hurt, do it before seven. After that it's me."],
      win: ["I had it on at the desk!", "A man in bed nine cheered so loud I had to take his pulse. So thank you for that."],
      loss: ["I've seen worse. Tonight, even.", "You lost by a little. I'll trade you nights. No? Thought so."],
    },
  },
  {
    id: "city-moe", name: "Moe", at: "outside the shoe store, laughing",
    lines: {
      day: ["HA! There you are!", "I was going to be on time today. Then I saw the fish."],
      night: ["Am I late? I'm late.", "I laughed so loud at the game they moved me. Twice. Better seats both times."],
      win: ["I told everybody! Everybody!", "I said you'd win. I say it every time. It's still true tonight."],
      loss: ["Ha. No. Sorry. Not funny.", "I didn't laugh once. Renata asked if I was sick."],
    },
  },
  {
    id: "city-dee", name: "Dee", at: "in the line at the food stand, a twin on each hand",
    lines: {
      day: ["Twins! Out of the road!", "Two fish, no onion, and one more. Somebody always drops theirs. Usually me."],
      night: ["Bedtime was an hour ago.", "They won't sleep on a game night. I've stopped trying. I just feed them later."],
      win: ["They're being you in the kitchen.", "One of them is you and the other is also you. There's been a fight about it."],
      loss: ["They still want to be you.", "I told them everybody loses. They said not you. So that's yours to fix."],
    },
  },
  {
    id: "city-dad", name: "Dad", at: "on the way home from the boatyard, toolbox in hand (\"Mom\" where the career says so)",
    lines: {
      day: ["Home by six. Tell the fish.", "Hands. Let me see. Soft. What do they have you doing all day, playing?"],
      night: ["Don't wait up. I'm not.", "I came straight from the yard. I'll sit when it's over. I never have yet."],
      win: ["Good.", "I saw the second half. Somebody said the first was better. I don't believe him."],
      loss: ["You hungry?", "Get in the truck. We'll go the long way."],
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
