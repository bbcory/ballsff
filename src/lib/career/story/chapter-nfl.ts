/** Career — chapter one, football. The standard every football scene is held to (docs/career/STORY.md). */
import type { Scene } from "./types";

export const NFL_CHAPTER: Scene[] = [
  // (Nobody picked where he comes from: his play says what he is, later.)
  {
    id: "nfl.hs.open-paper", kind: "scene", stage: ["hs"], sport: "nfl", from: "hsCoach", place: "field", rank: 3,
    if: [{ origin: ["open"] }, { count: "game.win", lte: 0 }, { count: "game.loss", lte: 0 }],
    beats: [
      { who: "narrator", t: "The paper printed the whole roster this morning. You're in there, between the punter and an ad for tires, and they even spelled your name right." },
      { who: "hsCoach", t: "So two colleges called me about you this summer. You know what they wanted to know? How tall you are. Both of them! That was the whole call." },
    ],
    choices: [
      { id: "said", t: "What'd you tell them?", then: [{ who: "hsCoach", t: "I said bring a tape measure and come see for yourself. One guy laughed. The other one asked me what day." }], do: [{ rel: "hsCoach", by: 7 }] },
      { id: "two", t: "Hey, two's a start.", then: [{ who: "hsCoach", t: "It sure is. Last year I got one call all summer, and that was the tire place." }], do: [{ rel: "hsCoach", by: 6 }] },
      { id: "again", t: "Wait till they see me play.", then: [{ who: "hsCoach", t: "I'd like that. I'm getting tired of telling people your height." }], do: [{ persona: "loud", by: 6 }, { rel: "hsCoach", by: 3 }] },
    ],
  },
  {
    id: "nfl.hs.qb-huddle", kind: "scene", stage: ["hs"], sport: "nfl", from: "teammate", place: "field", rank: 2,
    if: [{ pos: ["QB"] }, { last: "won", gte: 1 }, { last: "margin", lte: 8 }],
    beats: [
      { who: "narrator", t: "Your left tackle has a bloody lip from that last drive. He hasn't said a word about it." },
      { who: "teammate", t: "Dude, how were you so calm out there? I looked at you and I'm like, okay, he knows something we don't." },
    ],
    choices: [
      { id: "truth", t: "Man, I was terrified.", then: [{ who: "teammate", t: "What?! Don't tell me that! Don't ever tell me that again." }, { who: "narrator", t: "He's grinning, though, and it makes the lip worse." }], do: [{ rel: "teammate", by: 10 }, { badge: "ice", xp: 6 }] },
      { id: "line", t: "You guys gave me five seconds back there. Anybody's calm.", then: [{ who: "teammate", t: "Can you say that again, but louder? Coach is standing right there." }], do: [{ rel: "teammate", by: 12 }, { persona: "me", by: -6 }, { badge: "leader", xp: 8 }] },
      { id: "knew", t: "I did know something.", then: [{ who: "teammate", t: "Wait, what was it?" }, { who: "me", t: "Their corner kept cheating inside." }, { who: "teammate", t: "That's it? Man, I thought it was gonna be something deep." }], do: [{ badge: "film", xp: 8 }, { rel: "teammate", by: 4 }] },
    ],
  },
  {
    id: "nfl.hs.qb-pick", kind: "text", stage: ["hs"], sport: "nfl", from: "hsCoach", rank: 2,
    if: [{ pos: ["QB"] }, { last: "int", gte: 2 }],
    beats: [
      { who: "hsCoach", t: "Okay, I watched it back. The first pick, their safety just made a great play. That happens, I'm not worried about that one." },
      { who: "hsCoach", t: "The second one, though. I think you threw that one because you were still mad about the first one." },
    ],
    choices: [
      { id: "yes", t: "Yeah. I wanted it back", then: [{ who: "hsCoach", t: "I know you did. But it's gone, and you've still got the next throw. I'd like you to be thinking about that one." }], do: [{ rel: "hsCoach", by: 7 }, { badge: "ice", xp: 6 }] },
      { id: "open", t: "He was open though", then: [{ who: "hsCoach", t: "He was! And then you waited, and then he wasn't." }], do: [{ rel: "hsCoach", by: -2 }] },
    ],
  },
  {
    id: "nfl.hs.rb-carries", kind: "scene", stage: ["hs"], sport: "nfl", from: "parent", place: "home", rank: 2,
    if: [{ pos: ["RB"] }, { last: "car", gte: 18 }],
    beats: [
      { who: "narrator", t: "You're lying on the kitchen floor because it's cold. {parent} steps over you to get to the fridge." },
      { who: "parent", t: "{s:car} carries tonight. I count them, you know. Every single one." },
      { who: "parent", t: "And I don't breathe till you get back up. The people next to me must think I'm crazy." },
    ],
    choices: [
      { id: "fine", t: "I always get up, though.", then: [{ who: "parent", t: "I know you do. Here, put these peas on your shoulder. And don't let them thaw, those are for Sunday." }], do: [{ rel: "parent", by: 6 }] },
      { id: "less", t: "I'll tell Coach to spread it around.", then: [{ who: "parent", t: "No, you won't. But that was sweet. Are you hungry?" }], do: [{ rel: "parent", by: 8 }, { wear: -1 }] },
      { id: "stop", t: "You could stop counting.", then: [{ who: "parent", t: "You could stop getting hit." }], do: [{ rel: "parent", by: 2 }, { persona: "loud", by: 3 }] },
    ],
  },
  {
    id: "nfl.hs.wr-quiet", kind: "group", stage: ["hs"], sport: "nfl", from: "friend", rank: 2, title: "seniors only",
    if: [{ pos: ["WR", "TE"] }, { last: "tgt", lte: 3 }, { last: "won", gte: 1 }],
    beats: [
      { who: "friend", t: "hey a win is a win" },
      { who: "teammate", t: "{first} got more cardio than anybody in the state tonight" },
      { who: "friend", t: "yeah cause they had two guys on him all game. why do you think the run was open" },
    ],
    choices: [
      { id: "won", t: "Two guys on me means nobody was on you", then: [{ who: "friend", t: "ok now that you mention it i WAS pretty open" }], do: [{ rel: "friend", by: 8 }, { persona: "me", by: -7 }, { badge: "leader", xp: 6 }] },
      { id: "ball", t: "I'd like to touch the ball next week", then: [{ who: "teammate", t: "ohhh he's mad mad" }], do: [{ persona: "me", by: 8 }, { flag: "wants.ball", is: true }] },
      { id: "quiet", t: "Mute the chat", then: [{ who: "friend", t: "he's looking at this right now. it says read" }], do: [{ persona: "loud", by: -4 }, { rel: "friend", by: -2 }] },
    ],
  },
  {
    id: "nfl.hs.def-hit", kind: "scene", stage: ["hs"], sport: "nfl", from: "hsCoach", place: "locker", rank: 2,
    if: [{ pos: ["EDGE", "LB", "CB", "S"] }, { any: [{ last: "sack", gte: 2 }, { last: "tfl", gte: 3 }, { last: "dint", gte: 1 }, { last: "ff", gte: 1 }] }],
    beats: [
      { who: "narrator", t: "{hsCoach} has a laptop open, with the play paused half a second before it happens." },
      { who: "hsCoach", t: "Look at your feet right there. Their guy hasn't even moved yet and you're already going. How'd you know?" },
    ],
    choices: [
      { id: "stance", t: "The tackle was sitting back in his stance.", then: [{ who: "hsCoach", t: "You saw that? I've coached grown men who never saw that! Everybody who calls me is getting this clip." }], do: [{ badge: "film", xp: 12 }, { rel: "hsCoach", by: 7 }] },
      { id: "guess", t: "I kinda guessed.", then: [{ who: "hsCoach", t: "Okay, I'm gonna pretend I didn't hear that. You guessed right, though, so next week I'm gonna show you why." }], do: [{ rel: "hsCoach", by: 5 }, { badge: "film", xp: 4 }] },
      { id: "wanted", t: "I just wanted it more.", then: [{ who: "hsCoach", t: "Everybody out there wanted it, kid. You knew where it was going, and that's a whole lot better." }], do: [{ persona: "loud", by: 4 }] },
    ],
  },
  {
    id: "nfl.hs.scouts", kind: "text", stage: ["hs"], sport: "nfl", from: "hsCoach", rank: 1,
    if: [{ fact: "stars", gte: 3 }, { any: [{ count: "game.win", gte: 2 }, { count: "game.loss", gte: 2 }] }, { noFact: "commit" }],
    beats: [
      { who: "hsCoach", t: "I don't know if you noticed, but there were five guys in polo shirts along the fence Friday." },
      { who: "hsCoach", t: "You know what they wrote down? You picking that kid up after the whistle. One of them asked me if you always do that." },
    ],
    choices: [
      { id: "always", t: "What'd you tell him?", then: [{ who: "hsCoach", t: "I said come back next week and find out. So, you know, keep doing it." }], do: [{ rel: "hsCoach", by: 5 }] },
      { id: "habit", t: "I didn't even notice I did it", then: [{ who: "hsCoach", t: "That's pretty much what I told him. I was really hoping I was right." }], do: [{ rel: "hsCoach", by: 8 }, { persona: "me", by: -4 }] },
    ],
  },
  {
    id: "nfl.hs.headline-big", kind: "headline", stage: ["hs"], sport: "nfl", from: "writer", rank: 2,
    title: "{last} takes over, and {opp} never finds an answer",
    if: [{ last: "grade", gte: 88 }, { last: "won", gte: 1 }],
    beats: [
      { who: "writer", t: "At some point on Friday the crowd in {town} quit watching the game and just watched one kid. It was probably the third quarter." },
      { who: "writer", t: "It ended {score}. By then the college coaches along the fence had put their notebooks away and gotten out their phones." },
    ],
    do: [{ followers: 35 }],
  },
  {
    id: "nfl.hs.feed-big", kind: "feed", stage: ["hs"], sport: "nfl", from: "anon", rank: 1,
    if: [{ last: "grade", gte: 80 }],
    beats: [
      { who: "anon", t: "if you have to line up anywhere near number {num} next week i'm praying for you" },
      { who: "anon", t: "my son plays for {opp}. he got in the car and asked me if it's too late to join band" },
      { who: "anon", t: "Okay, he's good. I'd still like to see it against somebody good" },
    ],
    do: [{ followers: 18 }], again: 6,
  },
  {
    id: "nfl.hs.last-game", kind: "scene", stage: ["hs"], sport: "nfl", from: "friend", place: "field", rank: 3,
    if: [{ any: [{ count: "game.win", gte: 5 }, { count: "game.loss", gte: 5 }] }],
    beats: [
      { who: "narrator", t: "They've turned half the lights off to save money. {friend.first} is lying on the fifty with his helmet for a pillow." },
      { who: "friend", t: "Did you know my dad proposed to my mom right here? They'd just lost by thirty! Who does that?" },
      { who: "friend", t: "And I'm never gonna play on this field again. It's not even a good field! Why am I sad about it?" },
    ],
    choices: [
      { id: "lie", t: "Lie down next to him", then: [{ who: "narrator", t: "You stay until the other half of the lights go off too." }], do: [{ rel: "friend", by: 12 }] },
      { id: "grass", t: "Pull up some of the grass", then: [{ who: "friend", t: "Wait, that's actually smart. Give me your sock." }], do: [{ rel: "friend", by: 9 }, { flag: "grass", is: true }] },
      { id: "go", t: "There's way better fields out there, man.", then: [{ who: "friend", t: "For you there are, yeah." }], do: [{ persona: "me", by: 5 }, { rel: "friend", by: -4 }] },
    ],
  },
  {
    id: "nfl.college.arrive", kind: "scene", stage: ["college"], sport: "nfl", from: "posCoach", place: "locker", rank: 3,
    if: [{ fact: "commit" }, { count: "game.win", lte: 6 }, { noFlag: "arrived" }],
    beats: [
      { who: "narrator", t: "Your name's on a piece of tape above the locker. Everybody else has a metal plate." },
      { who: "posCoach", t: "Yeah, all the new guys get tape. It comes off easier, I'm not going to lie to you." },
      { who: "posCoach", t: "I've got four guys at your spot, and three of them were the best player their town ever had, same as you. I like you. I like them too. So go get dressed." },
    ],
    choices: [
      { id: "plate", t: "How do I get a metal one?", then: [{ who: "posCoach", t: "Start a game. Our equipment guy makes them himself, he's got this little machine he's very proud of." }], do: [{ rel: "posCoach", by: 7 }, { flag: "arrived", is: true }, { flag: "wants.plate", is: true }] },
      { id: "four", t: "Which one of the four should I watch?", then: [{ who: "posCoach", t: "The senior. He's the slowest guy I've got, and he's never once been in the wrong place. Good question, by the way." }], do: [{ rel: "posCoach", by: 10 }, { badge: "film", xp: 8 }, { flag: "arrived", is: true }] },
      { id: "five", t: "Well, you've got five now.", then: [{ who: "posCoach", t: "Yeah, I can count. Get dressed." }], do: [{ persona: "loud", by: 7 }, { rel: "posCoach", by: 2 }, { flag: "arrived", is: true }] },
    ],
  },
  {
    id: "nfl.college.plate", kind: "scene", stage: ["college"], sport: "nfl", from: "posCoach", place: "locker", rank: 3,
    if: [{ flag: "wants.plate" }, { fact: "starter", within: 3 }],
    beats: [
      { who: "narrator", t: "The tape's gone. There's a metal plate with your name on it, a little crooked." },
      { who: "posCoach", t: "He wanted to redo it, and I told him to leave it alone. I figure you'll look at it more that way." },
    ],
    choices: [
      { id: "photo", t: "Send {parent} a photo", then: [{ who: "parent", t: "It's crooked" }, { who: "parent", t: "I love it. Don't you let them fix it" }], do: [{ rel: "parent", by: 8 }, { rel: "posCoach", by: 4 }] },
      { id: "tape", t: "Keep the old tape", then: [{ who: "posCoach", t: "Good. I've still got mine, it's on the fridge at home." }], do: [{ rel: "posCoach", by: 9 }, { flag: "kept.tape", is: true }] },
    ],
  },
];
