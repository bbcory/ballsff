/**
 * Career · Football world — senior-year recruiting scenes and a few more college moments (docs/career/STORY.md).
 * The main chat's chapter one has the openings, the first offer, no offers and signing day; these pick up the rest.
 */
import type { Scene } from "../../story/types";

export const HS_SCENES: Scene[] = [
  // ---- lost by thirty or more: somebody says something before anything else happens (his first offer waits: chapter-shared.ts)
  {
    id: "nfl.hs.blowout", kind: "scene", stage: ["hs"], sport: "nfl", from: "hsCoach", place: "locker", rank: 3,
    if: [{ last: "margin", lte: -30 }],
    beats: [
      { who: "narrator", t: "Nobody turns the music on. {hsCoach} picks up towels until there aren't any left to pick up." },
      { who: "hsCoach", t: "{score}. I'm not going to make a speech. I had one, and I left it on the sideline." },
      { who: "hsCoach", t: "Film's at seven. All of it. We're going to sit there and look at it until it's only football again." },
    ],
    choices: [
      { id: "six", t: "I'll be there at six.", then: [{ who: "hsCoach", t: "Door's locked at six. I'll come in and unlock it." }], do: [{ rel: "hsCoach", by: 8 }, { badge: "film", xp: 4 }] },
      { id: "all", t: "Do we have to watch all of it?", then: [{ who: "hsCoach", t: "No. We could stop at the part where it gets easy. Let me know when you see it." }], do: [{ rel: "hsCoach", by: 3 }] },
      { id: "quiet", t: "Say nothing", then: [{ who: "narrator", t: "He hands you half the towels." }], do: [{ rel: "hsCoach", by: 6 }] },
    ],
  },
  {
    id: "nfl.hs.blowout-home", kind: "scene", stage: ["hs"], sport: "nfl", from: "parent", place: "home", rank: 3,
    if: [{ last: "margin", lte: -30 }, { after: "nfl.hs.blowout" }],
    beats: [
      { who: "narrator", t: "{parent} has kept dinner warm for so long that it isn't really dinner anymore." },
      { who: "parent", t: "The people in front of us left early. So I moved up. I have to say, those are much better seats." },
    ],
    choices: [
      { id: "too", t: "You could have left too.", then: [{ who: "parent", t: "I could have. I never even looked for my keys." }], do: [{ rel: "parent", by: 8 }] },
      { id: "save", t: "Save me one of those seats.", then: [{ who: "parent", t: "No. You have somewhere to be on Friday. Eat." }], do: [{ rel: "parent", by: 6 }] },
    ],
  },
  {
    id: "nfl.hs.stars-up", kind: "feed", stage: ["hs"], sport: "nfl", from: "anon", rank: 1,
    if: [{ fact: "stars", within: 1 }, { fact: "stars", gte: 4 }],
    beats: [
      { who: "anon", t: "the recruiting site bumped {name} to {v:stars} stars and now my cousin claims he \"always knew\"" },
      { who: "anon", t: "your cousin said he was too slow in august" },
      { who: "anon", t: "my cousin says a lot of things" },
    ],
    do: [{ followers: 10 }],
  },
  {
    id: "nfl.hs.stars-down", kind: "text", stage: ["hs"], sport: "nfl", from: "hsCoach", rank: 1,
    if: [{ fact: "stars", within: 1 }, { fact: "stars", lte: 3 }, { last: "grade", lte: 50 }],
    beats: [
      { who: "hsCoach", t: "Website dropped you a star. I found out because your mother called me about it." },
      { who: "hsCoach", t: "Websites don't watch practice. I do. Thursday at 3:30." },
    ],
    choices: [
      { id: "thursday", t: "Thursday at 3:30.", then: [{ who: "hsCoach", t: "Bring a towel. It's supposed to rain and we're not going inside." }], do: [{ rel: "hsCoach", by: 7 }] },
      { id: "mom", t: "Tell her to stop calling you.", then: [{ who: "hsCoach", t: "She can call. She asks better questions than the recruiters." }], do: [{ rel: "hsCoach", by: 4 }, { rel: "parent", by: 2 }] },
    ],
  },
  {
    id: "nfl.hs.big-offer", kind: "scene", stage: ["hs"], sport: "nfl", from: "parent", place: "home", rank: 2,
    if: [{ fact: "offer", within: 1 }, { fact: "stars", gte: 4 }, { count: "offer", gte: 6 }],
    beats: [
      { who: "narrator", t: "The offers are on the fridge now, held up by magnets from a pizza place and a dentist. {parent} has started arranging them by color." },
      { who: "parent", t: "I'm not organizing them by how good the school is. That would be weird. I'm organizing them by color. That's normal." },
    ],
    choices: [
      { id: "color", t: "Help sort them by color", then: [{ who: "parent", t: "Red is winning. That doesn't mean anything. Red is just a popular color." }], do: [{ rel: "parent", by: 8 }] },
      { id: "down", t: "Take them down. It's a lot.", then: [{ who: "parent", t: "Fine. I'm keeping them in a shoebox. A good shoebox." }], do: [{ rel: "parent", by: 4 }, { persona: "loud", by: -4 }] },
    ],
  },
  {
    id: "nfl.hs.visit-promise", kind: "scene", stage: ["hs"], sport: "nfl", from: "coach", place: "campus", rank: 2,
    if: [{ fact: "visit", within: 1 }, { noFact: "commit" }],
    beats: [
      { who: "narrator", t: "On the visit they put your name on the stadium screen in letters thirty feet tall. Someone has spelled it right, which you notice." },
      { who: "coach", t: "Every kid gets the screen. I want you to know that. The screen is not the reason. The reason is the depth chart, and I'll show you ours." },
    ],
    choices: [
      { id: "chart", t: "Show me the depth chart.", then: [{ who: "narrator", t: "He shows you. He doesn't hide the senior ahead of you. You respect that more than the screen." }], do: [{ rel: "coach", by: 8 }, { badge: "film", xp: 4 }] },
      { id: "photo", t: "Take a photo with the screen", then: [{ who: "narrator", t: "{parent} sets it as a phone background before you're back at the car." }], do: [{ rel: "parent", by: 6 }, { persona: "brand", by: 3 }] },
    ],
  },
  {
    id: "nfl.hs.visit-host", kind: "group", stage: ["hs"], sport: "nfl", from: "friend", rank: 1, title: "home",
    if: [{ fact: "visit", within: 1 }, { count: "visit", gte: 2 }],
    beats: [
      { who: "friend", t: "how was visit number two. did they also do the thing with the smoke machine" },
      { who: "friend", t: "every school has the smoke machine now. it's an arms race" },
    ],
    choices: [
      { id: "smoke", t: "Bigger smoke machine. Worse food", then: [{ who: "friend", t: "food matters. food is four years. smoke is ten seconds" }], do: [{ rel: "friend", by: 6 }] },
      { id: "liked", t: "I actually liked the people", then: [{ who: "friend", t: "ok that's the real answer. that's annoying. i was having fun" }], do: [{ rel: "friend", by: 5 }] },
    ],
  },
  {
    id: "nfl.hs.top-three", kind: "headline", stage: ["hs"], sport: "nfl", from: "writer", rank: 1,
    title: "{name} trims his list to three",
    if: [{ fact: "top3", within: 1 }],
    beats: [
      { who: "writer", t: "He announced his final three in a video that lasted fourteen seconds and was filmed, by the look of it, in his school's weight room between sets." },
      { who: "writer", t: "Asked which one leads, he said, \"The one that keeps calling my coach instead of me.\"" },
    ],
    do: [{ followers: 8 }],
  },
  {
    id: "nfl.hs.walkon-day", kind: "scene", stage: ["hs"], sport: "nfl", from: "hsCoach", place: "office", rank: 2,
    if: [{ fact: "walkon", within: 1 }],
    beats: [
      { who: "narrator", t: "{hsCoach} has a list on his desk, handwritten, of every walk-on he's ever sent to a college program. There are eleven names. Four have a check mark." },
      { who: "hsCoach", t: "The check marks are the ones who got a scholarship by year two. I'm adding you to the list. I'm not adding the check mark yet." },
    ],
    choices: [
      { id: "mark", t: "Leave room for the check mark", then: [{ who: "hsCoach", t: "I always leave room." }], do: [{ rel: "hsCoach", by: 9 }, { flag: "walkon.list", is: true }] },
      { id: "others", t: "What happened to the other seven?", then: [{ who: "hsCoach", t: "Two are coaching. One's a dentist. The rest I hear from at Christmas. Every one of them says it was worth it." }], do: [{ rel: "hsCoach", by: 7 }] },
    ],
  },
  {
    id: "nfl.hs.rival-night", kind: "text", stage: ["hs"], sport: "nfl", from: "hsCoach", rank: 2,
    if: [{ last: "won", gte: 1 }, { count: "game.win", gte: 4 }, { noFact: "commit" }],
    beats: [
      { who: "hsCoach", t: "Last game of the year and you made their whole sideline go quiet." },
      { who: "hsCoach", t: "Clean out your locker Monday. Leave the lock. Somebody's getting it next year and I want them to know whose it was." },
    ],
    choices: [
      { id: "lock", t: "Leave a note inside the lock box", then: [{ who: "hsCoach", t: "I'm not going to read it. I'm going to read it." }], do: [{ rel: "hsCoach", by: 9 }, { badge: "mentor", xp: 4 }] },
      { id: "keep", t: "Can I keep the lock?", then: [{ who: "hsCoach", t: "No. Locks stay. That's the deal. You can keep the combination." }], do: [{ rel: "hsCoach", by: 6 }] },
    ],
  },
  {
    id: "nfl.college.walkon-scholarship", kind: "scene", stage: ["college"], sport: "nfl", from: "coach", place: "locker", rank: 3,
    if: [{ fact: "walkon" }, { fact: "starter", within: 3 }],
    beats: [
      { who: "narrator", t: "{coach} interrupts the team meeting, which he never does, with an envelope in his hand and a phone already recording in the other." },
      { who: "coach", t: "Walk-on came in here with a duffel bag that wasn't his. He's on scholarship as of today. Somebody get the bag." },
    ],
    choices: [
      { id: "call", t: "Call your old coach first", then: [{ who: "hsCoach", t: "I'm getting out the list. I'm getting out the pen." }], do: [{ rel: "hsCoach", by: 12 }, { flag: "walkon.check", is: true }] },
      { id: "room", t: "Thank the room", then: [{ who: "narrator", t: "The room dogpiles you. The phone video ends up on the school's page by dinner." }], do: [{ rel: "teammate", by: 10 }, { followers: 20 }] },
    ],
  },
  {
    id: "nfl.college.ranked-first-time", kind: "group", stage: ["college"], sport: "nfl", from: "teammate", rank: 1, title: "team",
    if: [{ count: "game.win", gte: 5, season: true }, { count: "game.loss", lte: 1, season: true }, { last: "won", gte: 1 }],
    beats: [
      { who: "teammate", t: "we're ranked. the dining hall put up a banner. the banner has the wrong mascot on it" },
      { who: "teammate", t: "they used the other school's mascot. our rival's. it's been up since breakfast" },
    ],
    choices: [
      { id: "fix", t: "We should tell somebody", then: [{ who: "teammate", t: "the linemen are already eating under it on purpose. it's a protest now" }], do: [{ rel: "teammate", by: 6 }] },
      { id: "ignore", t: "Leave it up. It'll motivate us", then: [{ who: "teammate", t: "the banner is our captain now" }], do: [{ rel: "teammate", by: 5 }, { badge: "leader", xp: 3 }] },
    ],
  },
  {
    id: "nfl.college.captain", kind: "scene", stage: ["college"], sport: "nfl", from: "coach", place: "locker", rank: 2,
    if: [{ count: "stay", gte: 2 }, { fact: "starter", within: 20 }, { rel: "teammate", gte: 20 }],
    beats: [
      { who: "narrator", t: "The team votes for captains on index cards, in a cardboard box that used to hold printer paper. {coach} counts them in his office with the door shut." },
      { who: "coach", t: "You weren't close. I mean that in the good way. Two guys wrote your name twice on one card. I'm counting those as one." },
    ],
    choices: [
      { id: "speak", t: "Say a few words to the team", then: [{ who: "narrator", t: "You say three sentences. The third one is about the backup kicker, who has been having a hard time. The kicker doesn't miss for a month." }], do: [{ badge: "leader", xp: 12 }, { rel: "teammate", by: 8 }] },
      { id: "quiet", t: "Just nod", then: [{ who: "coach", t: "That's a captain answer too. Different kind." }], do: [{ badge: "leader", xp: 8 }, { persona: "loud", by: -4 }] },
    ],
  },
  {
    id: "nfl.college.class-grades", kind: "text", stage: ["college"], sport: "nfl", from: "parent", rank: 1,
    if: [{ count: "game.win", gte: 4, season: true }, { me: "age", gte: 19 }, { noFact: "declare" }],
    beats: [
      { who: "parent", t: "Your grades came to the house. They still send them to the house. I didn't open it" },
      { who: "parent", t: "I held it up to the light. Is that a B or an 8" },
    ],
    choices: [
      { id: "b", t: "It's a B. In statistics", then: [{ who: "parent", t: "Statistics. A B in statistics. I'm telling everyone at work" }], do: [{ rel: "parent", by: 7 }] },
      { id: "open", t: "Just open it", then: [{ who: "parent", t: "I can't. It's yours. I'll keep holding it up to the light" }], do: [{ rel: "parent", by: 5 }] },
    ],
  },
  {
    id: "nfl.college.night-game", kind: "scene", stage: ["college"], sport: "nfl", from: "teammate", place: "tunnel", rank: 1,
    if: [{ last: "won", gte: 1 }, { last: "grade", gte: 75 }, { count: "game.win", gte: 2, season: true }],
    beats: [
      { who: "narrator", t: "After night games the tunnel floods with students who climbed the barrier. Security has given up. A girl is crying because she touched the left guard." },
      { who: "teammate", t: "This is the best part. Not the game. This. Look at this." },
    ],
    choices: [
      { id: "look", t: "Stop and look at it", then: [{ who: "narrator", t: "You stand there long enough that a security guard has to walk you to the locker room. He's smiling too." }], do: [{ rel: "teammate", by: 6 }, { followers: 6 }] },
      { id: "high", t: "High-five the whole tunnel", then: [{ who: "narrator", t: "Your hand is sore the next morning in a way your shoulders aren't." }], do: [{ persona: "loud", by: 5 }, { followers: 9 }] },
    ],
  },
  {
    id: "nfl.college.fourth-down-call", kind: "text", stage: ["college"], sport: "nfl", from: "coach", rank: 1,
    if: [{ last: "won", lte: 0 }, { last: "margin", gte: -6 }, { rel: "coach", gte: 0 }],
    beats: [
      { who: "coach", t: "The fourth-down call was mine. I'm going to say that in the press conference. I'm saying it to you first." },
      { who: "coach", t: "You executed it. I called it wrong. Those are different meetings." },
    ],
    choices: [
      { id: "own", t: "I could have made it work.", then: [{ who: "coach", t: "Maybe. You'll get another one. I'll call it better." }], do: [{ rel: "coach", by: 6 }, { badge: "ice", xp: 4 }] },
      { id: "agree", t: "I'd have run the other play too.", then: [{ who: "coach", t: "Then we were both wrong together. That's a team." }], do: [{ rel: "coach", by: 8 }] },
    ],
  },
  {
    id: "nfl.college.rival-starts", kind: "text", stage: ["college"], sport: "nfl", from: "rival", rank: 1,
    if: [{ fact: "depth", gte: 2, within: 1 }, { noFact: "starter", within: 1 }, { rel: "rival", gte: -30 }],
    beats: [
      { who: "rival", t: "chart's up. i'm sorry. i'm not sorry. i'm a little sorry" },
      { who: "rival", t: "if you want to throw things at me in the film room i get it" },
    ],
    choices: [
      { id: "fine", t: "Earned it. Go be great", then: [{ who: "rival", t: "ugh. why are you like this. thank you" }], do: [{ rel: "rival", by: 10 }, { badge: "leader", xp: 5 }] },
      { id: "back", t: "Enjoy it while it lasts", then: [{ who: "rival", t: "there he is. i was worried you'd gone soft" }], do: [{ rel: "rival", by: 4 }, { persona: "me", by: 4 }] },
    ],
  },
  {
    id: "nfl.college.awful-weather", kind: "scene", stage: ["college"], sport: "nfl", from: "posCoach", place: "field", rank: 1,
    if: [{ last: "won", gte: 1 }, { any: [{ last: "fum", gte: 1 }, { last: "drop", gte: 1 }, { last: "int", gte: 1 }] }, { last: "margin", lte: 7 }],
    beats: [
      { who: "narrator", t: "It rained so hard in the third quarter that the officials stopped the game to let the lightning pass. You spent twenty minutes in the locker room in wet socks." },
      { who: "posCoach", t: "Ugly win. The ugly ones count the same and you remember them longer. Change your socks, it's a long bus ride." },
    ],
    choices: [
      { id: "socks", t: "Change your socks", then: [{ who: "posCoach", t: "Best decision you'll make today. I'm serious." }], do: [{ rel: "posCoach", by: 5 }, { wear: -1 }] },
      { id: "keep", t: "Keep the wet socks. For luck.", then: [{ who: "posCoach", t: "That's disgusting. Do it every week if it works." }], do: [{ rel: "posCoach", by: 4 }, { flag: "wet.socks", is: true }] },
    ],
  },
];
