/** Career — chapter one, football. The standard every football scene is held to (docs/career/STORY.md). */
import type { Scene } from "./types";

export const NFL_CHAPTER: Scene[] = [
  // (Nobody picked where he comes from: his play says what he is, later.)
  {
    id: "nfl.hs.open-paper", kind: "scene", stage: ["hs"], sport: "nfl", from: "hsCoach", place: "field", rank: 3,
    if: [{ origin: ["open"] }, { count: "game.win", lte: 0 }, { count: "game.loss", lte: 0 }],
    beats: [
      { who: "narrator", t: "The paper printed the whole roster this morning. You're in it, between the punter and an ad for tires. They spelled your name right." },
      { who: "hsCoach", t: "Two colleges called about you this summer. They both asked how tall you are. That's all they asked." },
    ],
    choices: [
      { id: "said", t: "What did you tell them?", then: [{ who: "hsCoach", t: "To come and measure. One of them laughed. The other one wrote down the date." }], do: [{ rel: "hsCoach", by: 7 }] },
      { id: "two", t: "Two's a start.", then: [{ who: "hsCoach", t: "It is. Last year the phone rang once, and it was the tire place." }], do: [{ rel: "hsCoach", by: 6 }] },
      { id: "again", t: "They'll have better questions soon.", then: [{ who: "hsCoach", t: "Good. Get me some answers." }], do: [{ persona: "loud", by: 6 }, { rel: "hsCoach", by: 3 }] },
    ],
  },
  {
    id: "nfl.hs.qb-huddle", kind: "scene", stage: ["hs"], sport: "nfl", from: "teammate", place: "field", rank: 2,
    if: [{ pos: ["QB"] }, { last: "won", gte: 1 }, { last: "margin", lte: 8 }],
    beats: [
      { who: "narrator", t: "The left tackle's lip is bleeding. He got it on the last drive and hasn't mentioned it." },
      { who: "teammate", t: "You were real calm out there. It was weird. I looked at you and I thought, he knows something." },
    ],
    choices: [
      { id: "truth", t: "I was terrified.", then: [{ who: "teammate", t: "Don't ever tell me that again." }, { who: "narrator", t: "He's grinning, though. It makes the lip worse." }], do: [{ rel: "teammate", by: 10 }, { badge: "ice", xp: 6 }] },
      { id: "line", t: "You gave me five seconds. I had time to be calm.", then: [{ who: "teammate", t: "Say that louder, coach is right there." }], do: [{ rel: "teammate", by: 12 }, { persona: "me", by: -6 }, { badge: "leader", xp: 8 }] },
      { id: "knew", t: "I did know something.", then: [{ who: "teammate", t: "What?" }, { who: "me", t: "Their corner was cheating inside." }, { who: "teammate", t: "Man. I thought it was gonna be deep." }], do: [{ badge: "film", xp: 8 }, { rel: "teammate", by: 4 }] },
    ],
  },
  {
    id: "nfl.hs.qb-pick", kind: "text", stage: ["hs"], sport: "nfl", from: "hsCoach", rank: 2,
    if: [{ pos: ["QB"] }, { last: "int", gte: 2 }],
    beats: [
      { who: "hsCoach", t: "Watched it back. The first one was a great play by their safety. That's just football." },
      { who: "hsCoach", t: "The second one you threw because of the first one." },
    ],
    choices: [
      { id: "yes", t: "I know. I wanted it back.", then: [{ who: "hsCoach", t: "You can't get it back. You can only throw another one. Pick which kind." }], do: [{ rel: "hsCoach", by: 7 }, { badge: "ice", xp: 6 }] },
      { id: "open", t: "He was open.", then: [{ who: "hsCoach", t: "He was. You were late. Both things." }], do: [{ rel: "hsCoach", by: -2 }] },
    ],
  },
  {
    id: "nfl.hs.rb-carries", kind: "scene", stage: ["hs"], sport: "nfl", from: "parent", place: "home", rank: 2,
    if: [{ pos: ["RB"] }, { last: "car", gte: 18 }],
    beats: [
      { who: "narrator", t: "You're on the kitchen floor because the kitchen floor is cold. {parent} steps over you to get to the fridge." },
      { who: "parent", t: "{s:car} carries. I counted. I count every one of them, did you know that?" },
      { who: "parent", t: "Every time you get up I start breathing again." },
    ],
    choices: [
      { id: "fine", t: "I always get up.", then: [{ who: "parent", t: "You do. Here's a bag of peas for the shoulder. Don't let them thaw, those are for Sunday." }], do: [{ rel: "parent", by: 6 }] },
      { id: "less", t: "I'll tell coach to spread it around.", then: [{ who: "parent", t: "No you won't. But it was sweet of you to say." }], do: [{ rel: "parent", by: 8 }, { wear: -1 }] },
      { id: "stop", t: "Stop counting.", then: [{ who: "parent", t: "You stop first." }], do: [{ rel: "parent", by: 2 }, { persona: "loud", by: 3 }] },
    ],
  },
  {
    id: "nfl.hs.wr-quiet", kind: "group", stage: ["hs"], sport: "nfl", from: "friend", rank: 2, title: "seniors only",
    if: [{ pos: ["WR", "TE"] }, { last: "tgt", lte: 3 }, { last: "won", gte: 1 }],
    beats: [
      { who: "friend", t: "W is a W" },
      { who: "teammate", t: "{first} did more cardio than anybody in the state tonight" },
      { who: "friend", t: "they had two guys on him the whole game that's why the run was open" },
    ],
    choices: [
      { id: "won", t: "Two guys on me, zero guys on you. Do the math", then: [{ who: "friend", t: "i WAS pretty open now that you say it" }], do: [{ rel: "friend", by: 8 }, { persona: "me", by: -7 }, { badge: "leader", xp: 6 }] },
      { id: "ball", t: "I'd like to touch the ball next week", then: [{ who: "teammate", t: "he typed that with his whole chest" }], do: [{ persona: "me", by: 8 }, { flag: "wants.ball", is: true }] },
      { id: "quiet", t: "Mute the chat", then: [{ who: "friend", t: "he's reading these i can see it" }], do: [{ persona: "loud", by: -4 }, { rel: "friend", by: -2 }] },
    ],
  },
  {
    id: "nfl.hs.def-hit", kind: "scene", stage: ["hs"], sport: "nfl", from: "hsCoach", place: "locker", rank: 2,
    if: [{ pos: ["EDGE", "LB", "CB", "S"] }, { any: [{ last: "sack", gte: 2 }, { last: "tfl", gte: 3 }, { last: "dint", gte: 1 }, { last: "ff", gte: 1 }] }],
    beats: [
      { who: "narrator", t: "{hsCoach} holds up a laptop with the sound off. He has the play paused half a second before it happens." },
      { who: "hsCoach", t: "Look at your feet. You're already going. Their guy hasn't moved and you're already going. What did you see?" },
    ],
    choices: [
      { id: "stance", t: "The tackle was sitting back in his stance.", then: [{ who: "hsCoach", t: "I've coached grown men who never saw that. I'm showing this to everybody who calls." }], do: [{ badge: "film", xp: 12 }, { rel: "hsCoach", by: 7 }] },
      { id: "guess", t: "I guessed.", then: [{ who: "hsCoach", t: "I'm going to pretend you said something else, and next week you're going to learn why you were right." }], do: [{ rel: "hsCoach", by: 5 }, { badge: "film", xp: 4 }] },
      { id: "wanted", t: "I just wanted it more.", then: [{ who: "hsCoach", t: "Kid, everybody wants it. You knew it. That's better." }], do: [{ persona: "loud", by: 4 }] },
    ],
  },
  {
    id: "nfl.hs.scouts", kind: "text", stage: ["hs"], sport: "nfl", from: "hsCoach", rank: 1,
    if: [{ fact: "stars", gte: 3 }, { any: [{ count: "game.win", gte: 2 }, { count: "game.loss", gte: 2 }] }, { noFact: "commit" }],
    beats: [
      { who: "hsCoach", t: "Five polo shirts on the fence Friday. I don't know if you noticed." },
      { who: "hsCoach", t: "What they wrote down: you picked the other kid up after the whistle. One of them asked me if you always do that." },
    ],
    choices: [
      { id: "always", t: "What did you tell him?", then: [{ who: "hsCoach", t: "I told him to come back next week and see." }], do: [{ rel: "hsCoach", by: 5 }] },
      { id: "habit", t: "It's just habit.", then: [{ who: "hsCoach", t: "That's what I hoped you'd say. That's what I told him." }], do: [{ rel: "hsCoach", by: 8 }, { persona: "me", by: -4 }] },
    ],
  },
  {
    id: "nfl.hs.headline-big", kind: "headline", stage: ["hs"], sport: "nfl", from: "writer", rank: 2,
    title: "{last} takes over, and {opp} never finds an answer",
    if: [{ last: "grade", gte: 88 }, { last: "won", gte: 1 }],
    beats: [
      { who: "writer", t: "There is a sound a high school crowd makes when it stops watching the game and starts watching one person. {town} made it on Friday, somewhere in the third quarter." },
      { who: "writer", t: "The final was {score}. By then the college coaches along the fence had stopped taking notes. They were on the phone." },
    ],
    do: [{ followers: 35 }],
  },
  {
    id: "nfl.hs.feed-big", kind: "feed", stage: ["hs"], sport: "nfl", from: "anon", rank: 1,
    if: [{ last: "grade", gte: 80 }],
    beats: [
      { who: "anon", t: "Whoever is guarding, blocking or standing near number {num} next week: I'm praying for you" },
      { who: "anon", t: "my son plays for {opp}. he came home and asked if he could do band" },
      { who: "anon", t: "Let me see it against somebody good first." },
    ],
    do: [{ followers: 18 }], again: 6,
  },
  {
    id: "nfl.hs.last-game", kind: "scene", stage: ["hs"], sport: "nfl", from: "friend", place: "field", rank: 3,
    if: [{ any: [{ count: "game.win", gte: 5 }, { count: "game.loss", gte: 5 }] }],
    beats: [
      { who: "narrator", t: "They've turned half the lights off to save money. {friend.first} is lying on the fifty with his helmet for a pillow." },
      { who: "friend", t: "My dad proposed to my mom right here. Did you know that? They'd lost by thirty." },
      { who: "friend", t: "I'm never playing on this field again. That's so stupid. It's not even a good field." },
    ],
    choices: [
      { id: "lie", t: "Lie down next to him", then: [{ who: "narrator", t: "You stay until the other half of the lights go off." }], do: [{ rel: "friend", by: 12 }] },
      { id: "grass", t: "Take some of the grass", then: [{ who: "friend", t: "Wait, that's actually smart. Give me your sock." }], do: [{ rel: "friend", by: 9 }, { flag: "grass", is: true }] },
      { id: "go", t: "There's a better field coming.", then: [{ who: "friend", t: "For you, yeah." }], do: [{ persona: "me", by: 5 }, { rel: "friend", by: -4 }] },
    ],
  },
  {
    id: "nfl.college.arrive", kind: "scene", stage: ["college"], sport: "nfl", from: "posCoach", place: "locker", rank: 3,
    if: [{ fact: "commit" }, { count: "game.win", lte: 6 }, { noFlag: "arrived" }],
    beats: [
      { who: "narrator", t: "Your name is on tape above the locker. Everybody else's is on a metal plate." },
      { who: "posCoach", t: "Tape comes off easy. That's on purpose." },
      { who: "posCoach", t: "I've got four guys at your spot, and three of them were the best player their town ever had too. I like you. I liked them. Get dressed." },
    ],
    choices: [
      { id: "plate", t: "How do I get a plate?", then: [{ who: "posCoach", t: "Start a game. The equipment guy does them himself, he's got a little machine." }], do: [{ rel: "posCoach", by: 7 }, { flag: "arrived", is: true }, { flag: "wants.plate", is: true }] },
      { id: "four", t: "Which of the four should I watch?", then: [{ who: "posCoach", t: "The senior. He's the slowest one and he's never out of place. Good question." }], do: [{ rel: "posCoach", by: 10 }, { badge: "film", xp: 8 }, { flag: "arrived", is: true }] },
      { id: "five", t: "You've got five guys now.", then: [{ who: "posCoach", t: "I can count. Get dressed." }], do: [{ persona: "loud", by: 7 }, { rel: "posCoach", by: 2 }, { flag: "arrived", is: true }] },
    ],
  },
  {
    id: "nfl.college.plate", kind: "scene", stage: ["college"], sport: "nfl", from: "posCoach", place: "locker", rank: 3,
    if: [{ flag: "wants.plate" }, { fact: "starter", within: 3 }],
    beats: [
      { who: "narrator", t: "The tape is gone. There's a metal plate with your name on it, and it's a little crooked." },
      { who: "posCoach", t: "He offered to redo it. I told him to leave it. You'll look at it more that way." },
    ],
    choices: [
      { id: "photo", t: "Send {parent} a photo", then: [{ who: "parent", t: "It's crooked" }, { who: "parent", t: "I love it. Don't let them fix it" }], do: [{ rel: "parent", by: 8 }, { rel: "posCoach", by: 4 }] },
      { id: "tape", t: "Keep the tape", then: [{ who: "posCoach", t: "Everyone who's any good keeps the tape." }], do: [{ rel: "posCoach", by: 9 }, { flag: "kept.tape", is: true }] },
    ],
  },
];
