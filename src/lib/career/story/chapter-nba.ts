/** Career — chapter one, basketball. The standard every basketball scene is held to (docs/career/STORY.md). */
import type { Scene } from "./types";

export const NBA_CHAPTER: Scene[] = [
  // ---- lost by twenty-five or more: somebody says something before anything else happens (his first offer waits: chapter-shared.ts)
  {
    id: "nba.hs.blowout", kind: "scene", stage: ["hs"], sport: "nba", from: "hsCoach", place: "gym", rank: 3,
    if: [{ last: "margin", lte: -25 }],
    beats: [
      { who: "narrator", t: "{hsCoach} is folding up chairs. There's somebody whose job that is. He told him to go home." },
      { who: "hsCoach", t: "{score}. I've got nothing for you tonight. Anything I said now, I'd only be saying it to hear myself." },
      { who: "hsCoach", t: "Four o'clock tomorrow. We'll start with the easy part, and we'll stay there until it is one." },
    ],
    choices: [
      { id: "fold", t: "Fold chairs with him", then: [{ who: "hsCoach", t: "Stacks of ten. Watch your fingers. I need those." }], do: [{ rel: "hsCoach", by: 8 }] },
      { id: "shoot", t: "Can I stay and shoot?", then: [{ who: "hsCoach", t: "Until I'm done with the chairs. I'm not a fast folder." }], do: [{ rel: "hsCoach", by: 6 }, { badge: "film", xp: 4 }] },
      { id: "easy", t: "Which part is the easy part?", then: [{ who: "hsCoach", t: "Running back. Nobody has to be good at it. You only have to do it." }], do: [{ rel: "hsCoach", by: 4 }] },
    ],
  },
  {
    id: "nba.hs.blowout-home", kind: "scene", stage: ["hs"], sport: "nba", from: "parent", place: "home", rank: 3,
    if: [{ last: "margin", lte: -25 }, { after: "nba.hs.blowout" }],
    beats: [
      { who: "narrator", t: "The scorebook is on the kitchen table. {parent} keeps one of every game, in pencil." },
      { who: "parent", t: "I stopped writing somewhere in the third quarter. The pencil broke. That's what I'm telling people." },
    ],
    choices: [
      { id: "broke", t: "The pencil looks fine.", then: [{ who: "parent", t: "It got better. They do that by the weekend." }], do: [{ rel: "parent", by: 8 }] },
      { id: "page", t: "Tear that page out.", then: [{ who: "parent", t: "No. That one stays in. One day you'll be the one who wants to show it to somebody." }], do: [{ rel: "parent", by: 6 }] },
    ],
  },
  {
    id: "nba.hs.guard-turnovers", kind: "text", stage: ["hs"], sport: "nba", from: "hsCoach", rank: 2,
    if: [{ pos: ["PG", "SG"] }, { last: "tov", gte: 5 }],
    beats: [
      { who: "hsCoach", t: "{s:tov} turnovers. I made my wife watch them with me. She doesn't even like basketball." },
      { who: "hsCoach", t: "She said \"he's passing to where they were.\" I've been trying to put that into words for a month." },
    ],
    choices: [
      { id: "wife", t: "Hire her", then: [{ who: "hsCoach", t: "Can't afford her. Six a.m., we're going to throw passes at a trash can that moves." }], do: [{ rel: "hsCoach", by: 7 }, { badge: "film", xp: 6 }] },
      { id: "them", t: "They have to be there when I throw it", then: [{ who: "hsCoach", t: "In college they will be. These are the ones you've got. Play with these." }], do: [{ persona: "me", by: 6 }, { rel: "hsCoach", by: -3 }] },
    ],
  },
  {
    id: "nba.hs.scored-thirty", kind: "group", stage: ["hs"], sport: "nba", from: "friend", rank: 2, title: "bench mob",
    if: [{ last: "pts", gte: 30 }],
    beats: [
      { who: "friend", t: "{s:pts}" },
      { who: "teammate", t: "{s:pts}" },
      { who: "friend", t: "i had the best seat in the building and i was ON THE COURT" },
      { who: "teammate", t: "their coach called timeout just to look at him" },
    ],
    choices: [
      { id: "screens", t: "{friend.first} set about forty screens tonight", then: [{ who: "friend", t: "FINALLY. somebody print this" }], do: [{ rel: "friend", by: 9 }, { persona: "me", by: -6 }, { badge: "leader", xp: 7 }] },
      { id: "left", t: "I left ten out there", then: [{ who: "teammate", t: "he's sick. he's a sick person" }], do: [{ persona: "loud", by: 6 }, { persona: "me", by: 4 }] },
      { id: "ball", t: "Who's got the game ball", then: [{ who: "teammate", t: "it's in your bag. it was in your bag before the buzzer" }], do: [{ rel: "teammate", by: 5 }, { persona: "me", by: 4 }] },
    ],
  },
  {
    id: "nba.hs.big-grown", kind: "scene", stage: ["hs"], sport: "nba", from: "parent", place: "home", rank: 1,
    if: [{ pos: ["PF", "C"] }, { any: [{ count: "game.win", gte: 1 }, { count: "game.loss", gte: 1 }] }],
    beats: [
      { who: "narrator", t: "There are pencil marks on the door frame. They stop at fourteen, because {parent} ran out of door." },
      { who: "parent", t: "A man at the grocery store asked me what I feed you. I said \"everything.\" He thought I was kidding." },
    ],
    choices: [
      { id: "mark", t: "Mark me on the ceiling", then: [{ who: "narrator", t: "{parent} gets the step stool. It takes both of you, and the line comes out crooked." }], do: [{ rel: "parent", by: 10 }] },
      { id: "sorry", t: "Sorry about the groceries", then: [{ who: "parent", t: "Get me a rebound and we're even. Get me ten and I'll buy the good cereal." }], do: [{ rel: "parent", by: 6 }] },
    ],
  },
  {
    id: "nba.hs.block-party", kind: "headline", stage: ["hs"], sport: "nba", from: "writer", rank: 2,
    title: "{opp} stopped driving. {last} was the reason",
    if: [{ last: "blk", gte: 5 }, { last: "won", gte: 1 }],
    beats: [
      { who: "writer", t: "The box score says {s:blk} blocks. It doesn't count the shots that never went up, the drives that turned around at the free-throw line, or the point guard who got all the way to the rim and passed it to nobody." },
      { who: "writer", t: "\"I heard him,\" the point guard said afterward. \"He wasn't even close to me. I just heard him.\"" },
    ],
    do: [{ followers: 30 }],
  },
  {
    id: "nba.hs.headline-big", kind: "headline", stage: ["hs"], sport: "nba", from: "writer", rank: 2,
    title: "In a gym built for 900, {last} plays to the back row",
    if: [{ last: "grade", gte: 88 }, { last: "won", gte: 1 }],
    beats: [
      { who: "writer", t: "They ran out of bleacher by the end of warm-ups. People stood on the stage behind the basket, between a piano and the set of the spring musical." },
      { who: "writer", t: "They saw {s:pts} points and a {score} final. A man with a college logo on his shirt tried to leave early to beat the traffic. He got as far as the door, and turned around." },
    ],
    do: [{ followers: 35 }],
  },
  {
    id: "nba.hs.cold", kind: "scene", stage: ["hs"], sport: "nba", from: "hsCoach", place: "gym", rank: 2,
    if: [{ last: "fga", gte: 14 }, { last: "grade", lte: 50 }],
    beats: [
      { who: "narrator", t: "The janitor has turned the big lights off. You're shooting by the light of the exit sign." },
      { who: "hsCoach", t: "How many is that?" },
      { who: "me", t: "Two hundred." },
      { who: "hsCoach", t: "Any of them going to change tonight's score?" },
    ],
    choices: [
      { id: "no", t: "No.", then: [{ who: "hsCoach", t: "Then go home. Tired reps teach you tired. Come back tomorrow and miss some fresh ones." }], do: [{ rel: "hsCoach", by: 8 }, { wear: -2 }] },
      { id: "more", t: "Ten more.", then: [{ who: "narrator", t: "He rebounds for you. It ends up being fifty." }], do: [{ rel: "hsCoach", by: 6 }, { wear: 2 }, { points: 1 }, { persona: "brand", by: -4 }] },
      { id: "off", t: "It felt good leaving my hand.", then: [{ who: "hsCoach", t: "I know. That's the worst kind. Go home." }], do: [{ rel: "hsCoach", by: 4 }] },
    ],
  },
  {
    id: "nba.hs.unselfish", kind: "text", stage: ["hs"], sport: "nba", from: "teammate", rank: 2,
    if: [{ last: "ast", gte: 9 }],
    beats: [
      { who: "teammate", t: "hey. random but" },
      { who: "teammate", t: "that was my career high tonight and like six of them were just you finding me" },
      { who: "teammate", t: "my little sister made a sign for next game. it has MY name on it. never had one" },
    ],
    choices: [
      { id: "sign", t: "I'm getting you ten more. Protect that sign", then: [{ who: "teammate", t: "bet. BET" }], do: [{ rel: "teammate", by: 14 }, { persona: "me", by: -8 }, { badge: "leader", xp: 10 }] },
      { id: "open", t: "You keep getting open, I'll keep looking", then: [{ who: "teammate", t: "that's the most you've ever said to me lol" }], do: [{ rel: "teammate", by: 10 }, { persona: "loud", by: -3 }] },
    ],
  },
  {
    id: "nba.hs.summer-voice", kind: "show", stage: ["hs"], sport: "nba", from: "voice", rank: 2, title: "Is the {rival.last} class deeper than people think?",
    if: [{ fact: "stars", gte: 5 }, { flag: "rival.met" }],
    beats: [
      { who: "voice", t: "I've seen this movie. Every year there's a kid out of {town} or somewhere like it, and every year you people fall in love in December." },
      { who: "voice", t: "{name} is a nice player. {rival} is a pro. I said what I said, and I'll be here in four years when you owe me an apology." },
    ],
    do: [{ rel: "voice", by: -6 }, { followers: 40 }, { flag: "voice.doubt", is: true }],
  },
  {
    id: "nba.hs.feed", kind: "feed", stage: ["hs"], sport: "nba", from: "anon", rank: 1,
    if: [{ last: "grade", gte: 80 }],
    beats: [
      { who: "anon", t: "drove 90 minutes to a high school gym on a tuesday to watch number {num}. would do it again tomorrow" },
      { who: "anon", t: "Who taught this kid to use the glass like that. Thank you, whoever you are" },
      { who: "anon", t: "Good player. Bad gym. Worse popcorn." },
    ],
    do: [{ followers: 18 }], again: 6,
  },
  {
    id: "nba.hs.last-game", kind: "scene", stage: ["hs"], sport: "nba", from: "friend", place: "gym", rank: 3,
    if: [{ any: [{ count: "game.win", gte: 5 }, { count: "game.loss", gte: 5 }] }],
    beats: [
      { who: "narrator", t: "The nets are coming down for the volleyball season. {friend.first} has talked the janitor out of one of them." },
      { who: "friend", t: "He gave me scissors and said two minutes. We didn't win anything. I just want it." },
    ],
    choices: [
      { id: "half", t: "Cut it in half", then: [{ who: "friend", t: "One day yours is going to be worth something and mine's going to be a net." }, { who: "me", t: "Then we'll trade." }], do: [{ rel: "friend", by: 14 }, { flag: "half.net", is: true }] },
      { id: "yours", t: "It's yours. You hold the ladder?", then: [{ who: "narrator", t: "He goes up. You hold it. He takes a lot longer than two minutes." }], do: [{ rel: "friend", by: 11 }, { persona: "me", by: -5 }] },
      { id: "real", t: "I'll cut a real one down.", then: [{ who: "friend", t: "I know you will. I'm still taking this one." }], do: [{ persona: "loud", by: 6 }, { rel: "friend", by: 2 }] },
    ],
  },
  {
    id: "nba.college.arrive", kind: "scene", stage: ["college"], sport: "nba", from: "posCoach", place: "gym", rank: 3,
    if: [{ fact: "commit" }, { count: "game.win", lte: 6 }, { noFlag: "arrived" }],
    beats: [
      { who: "narrator", t: "It's 5:40 in the morning and you're not the first one here. A walk-on is already sweating through his second shirt." },
      { who: "posCoach", t: "That's Benny. He'll play eleven minutes this year. Total. He's been first in this gym for three seasons." },
      { who: "posCoach", t: "I don't need you to beat him in. I need you to know his name." },
    ],
    choices: [
      { id: "benny", t: "Go rebound for Benny", then: [{ who: "narrator", t: "He doesn't miss for a while. \"You're the one from {town},\" he says. \"We all watched your tape. Coach made us.\"" }], do: [{ rel: "posCoach", by: 10 }, { persona: "me", by: -8 }, { badge: "leader", xp: 8 }, { flag: "arrived", is: true }, { flag: "knows.benny", is: true }] },
      { id: "tomorrow", t: "I'll be here at 5:30 tomorrow.", then: [{ who: "posCoach", t: "He'll be here at 5:20. It's a whole thing. It's great for us." }], do: [{ rel: "posCoach", by: 6 }, { persona: "brand", by: -5 }, { flag: "arrived", is: true }] },
      { id: "minutes", t: "How many minutes will I play?", then: [{ who: "posCoach", t: "More than eleven. Ask me again when you know the plays." }], do: [{ rel: "posCoach", by: -2 }, { persona: "me", by: 7 }, { flag: "arrived", is: true }] },
    ],
  },
  {
    id: "nba.college.benny", kind: "scene", stage: ["college"], sport: "nba", from: "posCoach", place: "gym", rank: 2,
    if: [{ flag: "knows.benny" }, { last: "margin", gte: 22 }],
    beats: [
      { who: "narrator", t: "Up big, ninety seconds left. The student section starts it: Benny. Benny. Benny." },
      { who: "narrator", t: "He catches it in the corner, and he's so open that he looks around to check." },
      { who: "narrator", t: "It goes in. You've been in louder gyms since. You have not heard a louder one." },
    ],
    choices: [
      { id: "bench", t: "Be the first one off the bench", then: [{ who: "posCoach", t: "You knocked over the water. All of it. I'd have been disappointed if you hadn't." }], do: [{ rel: "posCoach", by: 8 }, { rel: "teammate", by: 6 }, { badge: "leader", xp: 10 }] },
      { id: "ball", t: "Get him the ball after", then: [{ who: "narrator", t: "You all sign it. He makes you write the date." }], do: [{ rel: "teammate", by: 10 }, { persona: "me", by: -5 }, { badge: "leader", xp: 8 }] },
    ],
  },
];
