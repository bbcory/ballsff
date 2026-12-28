/** Career — chapter one, basketball. The standard every basketball scene is held to (docs/career/STORY.md). */
import type { Scene } from "./types";

export const NBA_CHAPTER: Scene[] = [
  // ---- lost by twenty-five or more: somebody says something before anything else happens (his first offer waits: chapter-shared.ts)
  {
    id: "nba.hs.blowout", kind: "scene", stage: ["hs"], sport: "nba", from: "hsCoach", place: "gym", rank: 3,
    if: [{ last: "margin", lte: -25 }],
    beats: [
      { who: "narrator", t: "{hsCoach} is folding up the chairs himself. He sent the guy who usually does it home." },
      { who: "hsCoach", t: "{score}. Look, I don't have a speech for you. Anything I say tonight is just me being mad out loud." },
      { who: "hsCoach", t: "So go home, get some sleep. Four o'clock tomorrow we go back to the easy stuff, and we stay on it till it's easy again." },
    ],
    choices: [
      { id: "fold", t: "Help him fold the chairs", then: [{ who: "hsCoach", t: "Stacks of ten. And watch your fingers, please, I kind of need those." }], do: [{ rel: "hsCoach", by: 8 }] },
      { id: "shoot", t: "Can I stay and shoot for a while?", then: [{ who: "hsCoach", t: "You've got till I'm done with these chairs. Lucky for you I'm slow at it." }], do: [{ rel: "hsCoach", by: 6 }, { badge: "film", xp: 4 }] },
      { id: "easy", t: "What's the easy stuff?", then: [{ who: "hsCoach", t: "Getting back on defense. You don't need any talent for that, you just have to run." }], do: [{ rel: "hsCoach", by: 4 }] },
    ],
  },
  {
    id: "nba.hs.blowout-home", kind: "scene", stage: ["hs"], sport: "nba", from: "parent", place: "home", rank: 3,
    if: [{ last: "margin", lte: -25 }, { after: "nba.hs.blowout" }],
    beats: [
      { who: "narrator", t: "The scorebook is on the kitchen table. {parent} keeps one of every game, in pencil." },
      { who: "parent", t: "So I quit writing in the third quarter. My pencil broke. That's what I'm telling people, anyway." },
    ],
    choices: [
      { id: "broke", t: "That pencil looks fine to me.", then: [{ who: "parent", t: "Well, it got better. Do you want something to eat? There's leftovers." }], do: [{ rel: "parent", by: 8 }] },
      { id: "page", t: "Just tear that page out.", then: [{ who: "parent", t: "No, no, that one stays in. You're going to want to show somebody that page someday, trust me." }], do: [{ rel: "parent", by: 6 }] },
    ],
  },
  {
    id: "nba.hs.guard-turnovers", kind: "text", stage: ["hs"], sport: "nba", from: "hsCoach", rank: 2,
    if: [{ pos: ["PG", "SG"] }, { last: "tov", gte: 5 }],
    beats: [
      { who: "hsCoach", t: "{s:tov} turnovers. I made my wife sit down and watch them with me, and she doesn't even like basketball." },
      { who: "hsCoach", t: "She goes, \"He keeps passing to where they were.\" I've been trying to explain that to you for a month!" },
    ],
    choices: [
      { id: "wife", t: "You should hire her", then: [{ who: "hsCoach", t: "Can't afford her. So it's you and me at 6 a.m., passing at a trash can. I'm putting it on wheels." }], do: [{ rel: "hsCoach", by: 7 }, { badge: "film", xp: 6 }] },
      { id: "them", t: "They've gotta be there when I throw it", then: [{ who: "hsCoach", t: "In college they will be. Right now you've got these guys, so throw it where they really are." }], do: [{ persona: "me", by: 6 }, { rel: "hsCoach", by: -3 }] },
    ],
  },
  {
    id: "nba.hs.scored-thirty", kind: "group", stage: ["hs"], sport: "nba", from: "friend", rank: 2, title: "bench mob",
    if: [{ last: "pts", gte: 30 }],
    beats: [
      { who: "friend", t: "{s:pts}" },
      { who: "teammate", t: "{s:pts}!!!!" },
      { who: "friend", t: "bro i had the best seat in the building and i was ON THE COURT" },
      { who: "teammate", t: "their coach called a timeout just to stare at him" },
    ],
    choices: [
      { id: "screens", t: "{friend.first} set like forty screens tonight", then: [{ who: "friend", t: "FINALLY somebody noticed. i'm so sore" }], do: [{ rel: "friend", by: 9 }, { persona: "me", by: -6 }, { badge: "leader", xp: 7 }] },
      { id: "left", t: "I left ten points out there", then: [{ who: "teammate", t: "he had {s:pts} and he's MAD about it. something's wrong with him" }], do: [{ persona: "loud", by: 6 }, { persona: "me", by: 4 }] },
      { id: "ball", t: "So who's got the game ball", then: [{ who: "teammate", t: "you do. it was in your bag before the buzzer, we all saw you" }], do: [{ rel: "teammate", by: 5 }, { persona: "me", by: 4 }] },
    ],
  },
  {
    id: "nba.hs.big-grown", kind: "scene", stage: ["hs"], sport: "nba", from: "parent", place: "home", rank: 1,
    if: [{ pos: ["PF", "C"] }, { any: [{ count: "game.win", gte: 1 }, { count: "game.loss", gte: 1 }] }],
    beats: [
      { who: "narrator", t: "There are pencil marks up the door frame. They stop at age fourteen, because {parent} ran out of door." },
      { who: "parent", t: "So a man at the grocery store looks at my cart and asks what I'm feeding you. I said everything! He thought I was joking." },
    ],
    choices: [
      { id: "mark", t: "Mark me on the ceiling", then: [{ who: "narrator", t: "{parent} goes and gets the step stool. It takes both of you, and the line comes out crooked." }], do: [{ rel: "parent", by: 10 }] },
      { id: "sorry", t: "Sorry about the groceries.", then: [{ who: "parent", t: "Oh, stop it. You get me ten rebounds and I'll even buy the good cereal." }], do: [{ rel: "parent", by: 6 }] },
    ],
  },
  {
    id: "nba.hs.block-party", kind: "headline", stage: ["hs"], sport: "nba", from: "writer", rank: 2,
    title: "{opp} stopped driving. {last} was the reason",
    if: [{ last: "blk", gte: 5 }, { last: "won", gte: 1 }],
    beats: [
      { who: "writer", t: "The box score gives him {s:blk} blocks. It leaves out the shots {opp} never took, the drives that turned around at the free-throw line, and the point guard who got all the way to the rim and passed it to nobody." },
      { who: "writer", t: "\"I heard him coming,\" the point guard said afterward. \"He wasn't even that close to me. I just heard him and I panicked.\"" },
    ],
    do: [{ followers: 30 }],
  },
  {
    id: "nba.hs.headline-big", kind: "headline", stage: ["hs"], sport: "nba", from: "writer", rank: 2,
    title: "In a gym built for 900, {last} plays to the back row",
    if: [{ last: "grade", gte: 88 }, { last: "won", gte: 1 }],
    beats: [
      { who: "writer", t: "They ran out of bleachers before warm-ups were over. People ended up standing on the stage behind the basket, between a piano and the set for the spring musical." },
      { who: "writer", t: "They got {s:pts} points and a {score} final. A man with a college logo on his shirt tried to leave early to beat the traffic. He made it as far as the door and came back in." },
    ],
    do: [{ followers: 35 }],
  },
  {
    id: "nba.hs.cold", kind: "scene", stage: ["hs"], sport: "nba", from: "hsCoach", place: "gym", rank: 2,
    if: [{ last: "fga", gte: 14 }, { last: "grade", lte: 50 }],
    beats: [
      { who: "narrator", t: "The janitor has turned the big lights off. You're shooting by the light of the exit sign." },
      { who: "hsCoach", t: "How many is that now?" },
      { who: "me", t: "Like, two hundred." },
      { who: "hsCoach", t: "Okay. And is any one of those gonna change tonight's score?" },
    ],
    choices: [
      { id: "no", t: "No, Coach.", then: [{ who: "hsCoach", t: "Then go home, please. You're so tired you're practicing it wrong. Come back tomorrow and miss a few with fresh legs." }], do: [{ rel: "hsCoach", by: 8 }, { wear: -2 }] },
      { id: "more", t: "Just ten more.", then: [{ who: "narrator", t: "He rebounds for you. Ten turns into fifty." }], do: [{ rel: "hsCoach", by: 6 }, { wear: 2 }, { points: 1 }, { persona: "brand", by: -4 }] },
      { id: "off", t: "They felt good leaving my hand, though.", then: [{ who: "hsCoach", t: "I know they did, I was watching! That's the part that'll drive you nuts. Go home." }], do: [{ rel: "hsCoach", by: 4 }] },
    ],
  },
  {
    id: "nba.hs.unselfish", kind: "text", stage: ["hs"], sport: "nba", from: "teammate", rank: 2,
    if: [{ last: "ast", gte: 9 }],
    beats: [
      { who: "teammate", t: "hey so this is kinda random" },
      { who: "teammate", t: "tonight was my career high and like six of those were just you finding me" },
      { who: "teammate", t: "my little sister's making a sign for next game and it has MY name on it. i've never had a sign before" },
    ],
    choices: [
      { id: "sign", t: "Then I'm getting you ten more. Tell her", then: [{ who: "teammate", t: "ok i'm telling her right now. she's gonna lose it" }], do: [{ rel: "teammate", by: 14 }, { persona: "me", by: -8 }, { badge: "leader", xp: 10 }] },
      { id: "open", t: "You keep getting open, I'll keep looking for you", then: [{ who: "teammate", t: "lol that's the most you've ever said to me" }], do: [{ rel: "teammate", by: 10 }, { persona: "loud", by: -3 }] },
    ],
  },
  {
    id: "nba.hs.summer-voice", kind: "show", stage: ["hs"], sport: "nba", from: "voice", rank: 2, title: "Is the {rival.last} class deeper than people think?",
    if: [{ fact: "stars", gte: 5 }, { flag: "rival.met" }],
    beats: [
      { who: "voice", t: "It's the same thing every year, folks. There's a kid out of {town}, or someplace like it, and by December you've all fallen in love with him." },
      { who: "voice", t: "{name} is a nice player. Nice! But {rival} is a pro. And I'll be sitting right here in four years when you want to call in and tell me you're sorry." },
    ],
    do: [{ rel: "voice", by: -6 }, { followers: 40 }, { flag: "voice.doubt", is: true }],
  },
  {
    id: "nba.hs.feed", kind: "feed", stage: ["hs"], sport: "nba", from: "anon", rank: 1,
    if: [{ last: "grade", gte: 80 }],
    beats: [
      { who: "anon", t: "drove 90 minutes on a tuesday to a high school gym just to watch number {num}. already looking up when the next one is" },
      { who: "anon", t: "Whoever taught this kid to use the glass like that, I'd like to shake your hand" },
      { who: "anon", t: "Really good player. The popcorn was awful though and somebody has to say it" },
    ],
    do: [{ followers: 18 }], again: 6,
  },
  {
    id: "nba.hs.last-game", kind: "scene", stage: ["hs"], sport: "nba", from: "friend", place: "gym", rank: 3,
    if: [{ any: [{ count: "game.win", gte: 5 }, { count: "game.loss", gte: 5 }] }],
    beats: [
      { who: "narrator", t: "The nets are coming down for the volleyball season. {friend.first} has talked the janitor out of one of them." },
      { who: "friend", t: "He gave me scissors and two minutes. I know we didn't win anything, okay? I just really want it." },
    ],
    choices: [
      { id: "half", t: "Let's cut it in half.", then: [{ who: "friend", t: "You know yours is gonna be worth something someday, and mine's just gonna be a net, right?" }, { who: "me", t: "So then we'll trade." }], do: [{ rel: "friend", by: 14 }, { flag: "half.net", is: true }] },
      { id: "yours", t: "It's yours, man. I've got the ladder.", then: [{ who: "narrator", t: "He goes up and you hold it. It takes him a lot longer than two minutes." }], do: [{ rel: "friend", by: 11 }, { persona: "me", by: -5 }] },
      { id: "real", t: "I'm gonna cut down a real one someday.", then: [{ who: "friend", t: "Oh, I know you will. I'm still taking this one." }], do: [{ persona: "loud", by: 6 }, { rel: "friend", by: 2 }] },
    ],
  },
  {
    id: "nba.college.arrive", kind: "scene", stage: ["college"], sport: "nba", from: "posCoach", place: "gym", rank: 3,
    if: [{ fact: "commit" }, { count: "game.win", lte: 6 }, { noFlag: "arrived" }],
    beats: [
      { who: "narrator", t: "It's 5:40 in the morning and you're still not the first one here. A walk-on is already sweating through his second shirt." },
      { who: "posCoach", t: "That's Benny. He'll play maybe eleven minutes for us, all year, and he's been the first one in here three seasons running." },
      { who: "posCoach", t: "You don't have to beat him in. I just want you to go find out who he is, because he already knows who you are." },
    ],
    choices: [
      { id: "benny", t: "Go rebound for Benny", then: [{ who: "narrator", t: "\"Oh, you're the one from {town}!\" he says. \"We all had to watch your tape. Coach made us.\" Then he doesn't miss for a while." }], do: [{ rel: "posCoach", by: 10 }, { persona: "me", by: -8 }, { badge: "leader", xp: 8 }, { flag: "arrived", is: true }, { flag: "knows.benny", is: true }] },
      { id: "tomorrow", t: "I'll be here at 5:30 tomorrow.", then: [{ who: "posCoach", t: "Then he'll show up at 5:20. You two go right ahead, I'm not going to stop you." }], do: [{ rel: "posCoach", by: 6 }, { persona: "brand", by: -5 }, { flag: "arrived", is: true }] },
      { id: "minutes", t: "How many minutes do I get?", then: [{ who: "posCoach", t: "More than eleven. Learn the plays first, and then come ask me again." }], do: [{ rel: "posCoach", by: -2 }, { persona: "me", by: 7 }, { flag: "arrived", is: true }] },
    ],
  },
  {
    id: "nba.college.benny", kind: "scene", stage: ["college"], sport: "nba", from: "posCoach", place: "gym", rank: 2,
    if: [{ flag: "knows.benny" }, { last: "margin", gte: 22 }],
    beats: [
      { who: "narrator", t: "You're up big with ninety seconds left, and the whole student section is yelling for Benny." },
      { who: "narrator", t: "He catches it in the corner, so wide open that he looks around to check." },
      { who: "narrator", t: "It goes in. You've never heard a gym get that loud." },
    ],
    choices: [
      { id: "bench", t: "Be the first one off the bench", then: [{ who: "posCoach", t: "You knocked over all the water, you know that? Every last cup. I'd have been mad if you hadn't." }], do: [{ rel: "posCoach", by: 8 }, { rel: "teammate", by: 6 }, { badge: "leader", xp: 10 }] },
      { id: "ball", t: "Get him the ball afterward", then: [{ who: "narrator", t: "Everybody signs it. He makes you write the date on there too." }], do: [{ rel: "teammate", by: 10 }, { persona: "me", by: -5 }, { badge: "leader", xp: 8 }] },
    ],
  },
];
