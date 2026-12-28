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
      { who: "narrator", t: "Nobody turns the music on. {hsCoach} is picking up towels off the floor, and there are a lot of them." },
      { who: "hsCoach", t: "Well. {score}. I had a whole speech ready, and then I looked at all of you and forgot it." },
      { who: "hsCoach", t: "Film's at seven tomorrow. I know, I don't want to see it either. But we'll watch it together, all of it, and then we get to be done with it." },
    ],
    choices: [
      { id: "six", t: "I'll be there at six.", then: [{ who: "hsCoach", t: "At six? The door's locked at six. ...Okay, fine, I'll come in early and let you in." }], do: [{ rel: "hsCoach", by: 8 }, { badge: "film", xp: 4 }] },
      { id: "all", t: "Do we have to watch all of it?", then: [{ who: "hsCoach", t: "Yes. If you find a good part, tell me and I'll stop there. I'd love to see one myself." }], do: [{ rel: "hsCoach", by: 3 }] },
      { id: "quiet", t: "Say nothing", then: [{ who: "narrator", t: "Your coach looks at you for a second, then hands you half the towels. You finish the floor together." }], do: [{ rel: "hsCoach", by: 6 }] },
    ],
  },
  {
    id: "nfl.hs.blowout-home", kind: "scene", stage: ["hs"], sport: "nfl", from: "parent", place: "home", rank: 3,
    if: [{ last: "margin", lte: -30 }, { after: "nfl.hs.blowout" }],
    beats: [
      { who: "narrator", t: "{parent} has kept your dinner warm for so long that the edges have gone hard." },
      { who: "parent", t: "You know the people in front of us left early? So I moved down. I've never sat that close before. You can hear everything!" },
    ],
    choices: [
      { id: "too", t: "You could have left too.", then: [{ who: "parent", t: "And miss the end? I don't leave. I didn't even think about it until you said it." }], do: [{ rel: "parent", by: 8 }] },
      { id: "save", t: "Save me one of those seats next week.", then: [{ who: "parent", t: "No, you'll be busy. I want to see you out there on Friday. Come on, eat, I'll warm it up again." }], do: [{ rel: "parent", by: 6 }] },
    ],
  },
  {
    id: "nfl.hs.stars-up", kind: "feed", stage: ["hs"], sport: "nfl", from: "anon", rank: 1,
    if: [{ fact: "stars", within: 1 }, { fact: "stars", gte: 4 }],
    beats: [
      { who: "anon", t: "the recruiting site has {name} at {v:stars} stars now and my cousin says he \"always knew\"" },
      { who: "anon", t: "your cousin said he was too slow. in august. i was there" },
      { who: "anon", t: "yeah he says a lot of stuff" },
    ],
    do: [{ followers: 10 }],
  },
  {
    id: "nfl.hs.stars-down", kind: "text", stage: ["hs"], sport: "nfl", from: "hsCoach", rank: 1,
    if: [{ fact: "stars", within: 1 }, { fact: "stars", lte: 3 }, { last: "grade", lte: 50 }],
    beats: [
      { who: "hsCoach", t: "that website took a star off you. I only know because I got a call from your house about it, and it was a long one" },
      { who: "hsCoach", t: "I don't care what they say, they've never been to one of our practices. come out Thursday, 3:30, we'll work on it" },
    ],
    choices: [
      { id: "thursday", t: "Thursday at 3:30, I'll be there.", then: [{ who: "hsCoach", t: "good. bring a towel, it's supposed to rain and I'm not moving it inside" }], do: [{ rel: "hsCoach", by: 7 }] },
      { id: "mom", t: "Sorry about the call, coach.", then: [{ who: "hsCoach", t: "don't be, I like those calls. I get better questions from your house than from most of the recruiters" }], do: [{ rel: "hsCoach", by: 4 }, { rel: "parent", by: 2 }] },
    ],
  },
  {
    id: "nfl.hs.big-offer", kind: "scene", stage: ["hs"], sport: "nfl", from: "parent", place: "home", rank: 2,
    if: [{ fact: "offer", within: 1 }, { fact: "stars", gte: 4 }, { count: "offer", gte: 6 }],
    beats: [
      { who: "narrator", t: "The offers are up on the fridge, held by magnets from a pizza place and a dentist. {parent} keeps moving them around." },
      { who: "parent", t: "I'm not putting the best schools on top, that would be rude. I'm doing it by color. See? The reds go here." },
    ],
    choices: [
      { id: "color", t: "Help sort them by color", then: [{ who: "parent", t: "Wow, that's a lot of red. No, it doesn't mean anything! Do you like red, though?" }], do: [{ rel: "parent", by: 8 }] },
      { id: "down", t: "Can we take them down? It's a lot.", then: [{ who: "parent", t: "Oh. Sure, of course. I'm keeping them in a shoebox, though. I'm not throwing out a single one." }], do: [{ rel: "parent", by: 4 }, { persona: "loud", by: -4 }] },
    ],
  },
  {
    id: "nfl.hs.visit-promise", kind: "scene", stage: ["hs"], sport: "nfl", from: "coach", place: "campus", rank: 2,
    if: [{ fact: "visit", within: 1 }, { noFact: "commit" }],
    beats: [
      { who: "narrator", t: "They've put your name up on the stadium screen, in letters as tall as a house. They even spelled it right." },
      { who: "coach", t: "It's nice, isn't it? I'll be honest with you, everybody who visits gets the screen. Come inside after, and I'll show you who you'd be playing behind." },
    ],
    choices: [
      { id: "chart", t: "Show me the depth chart.", then: [{ who: "narrator", t: "There's a senior ahead of you, and {coach} points right at the name. \"He's good. You'd have to beat him.\" You like that a lot better than the screen." }], do: [{ rel: "coach", by: 8 }, { badge: "film", xp: 4 }] },
      { id: "photo", t: "Take a photo with the screen", then: [{ who: "narrator", t: "{parent} takes eleven of them. By the time you get back to the car, one is the background on the phone." }], do: [{ rel: "parent", by: 6 }, { persona: "brand", by: 3 }] },
    ],
  },
  {
    id: "nfl.hs.visit-host", kind: "group", stage: ["hs"], sport: "nfl", from: "friend", rank: 1, title: "home",
    if: [{ fact: "visit", within: 1 }, { count: "visit", gte: 2 }],
    beats: [
      { who: "friend", t: "how was visit number two?? did they do the smoke machine again" },
      { who: "friend", t: "every school has one now. my cousin's middle school has one" },
    ],
    choices: [
      { id: "smoke", t: "Bigger smoke machine. Worse food", then: [{ who: "friend", t: "no no no. the smoke is ten seconds, you have to eat there for four years" }], do: [{ rel: "friend", by: 6 }] },
      { id: "liked", t: "I actually really liked the people", then: [{ who: "friend", t: "oh. so you might go there. okay, now i have to be serious about this" }], do: [{ rel: "friend", by: 5 }] },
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
      { who: "narrator", t: "{hsCoach} has a handwritten list on the desk of every walk-on this school has sent to a college team. There are eleven names, and four have a check mark." },
      { who: "hsCoach", t: "The check means they got a scholarship by their second year. I'm writing you down as number twelve. No check yet, I can't cheat." },
    ],
    choices: [
      { id: "mark", t: "Leave some room for the check mark.", then: [{ who: "hsCoach", t: "Look, I left you a whole inch. You call me the day it happens, I don't care what time it is." }], do: [{ rel: "hsCoach", by: 9 }, { flag: "walkon.list", is: true }] },
      { id: "others", t: "What happened to the other seven?", then: [{ who: "hsCoach", t: "Two of them coach now, and one's a dentist. I hear from the rest at Christmas. I always ask if they'd do it again, and they all say yes." }], do: [{ rel: "hsCoach", by: 7 }] },
    ],
  },
  {
    id: "nfl.hs.rival-night", kind: "text", stage: ["hs"], sport: "nfl", from: "hsCoach", rank: 2,
    if: [{ last: "won", gte: 1 }, { count: "game.win", gte: 4 }, { noFact: "commit" }],
    beats: [
      { who: "hsCoach", t: "I can still hear how quiet their side got tonight. what a way to end your last season here" },
      { who: "hsCoach", t: "clean out your locker Monday, but leave the lock on. somebody gets it next year, and I'd like to tell them it was yours" },
    ],
    choices: [
      { id: "lock", t: "Can I leave a note in there for them?", then: [{ who: "hsCoach", t: "sure you can. I won't read it. okay, I'll probably read it" }], do: [{ rel: "hsCoach", by: 9 }, { badge: "mentor", xp: 4 }] },
      { id: "keep", t: "Can I keep the lock?", then: [{ who: "hsCoach", t: "no, sorry, I've only got forty of them. you can keep the combination, though" }], do: [{ rel: "hsCoach", by: 6 }] },
    ],
  },
  {
    id: "nfl.college.walkon-scholarship", kind: "scene", stage: ["college"], sport: "nfl", from: "coach", place: "locker", rank: 3,
    if: [{ fact: "walkon" }, { fact: "starter", within: 3 }],
    beats: [
      { who: "narrator", t: "{coach} walks into the team meeting with an envelope in one hand and a phone in the other. The phone is already filming." },
      { who: "coach", t: "Sorry, I'll be quick. This guy came here as a walk-on with somebody else's duffel bag. As of today he's on scholarship. So can somebody please get him his own bag?" },
    ],
    choices: [
      { id: "call", t: "Call your old coach first", then: [{ who: "hsCoach", t: "You're kidding. No, hold on, don't hang up! I've got the list right here, I just need to find a pen." }], do: [{ rel: "hsCoach", by: 12 }, { flag: "walkon.check", is: true }] },
      { id: "room", t: "Thank the room", then: [{ who: "narrator", t: "You get about two words out before they all jump on you. The video is on the school's page by dinner." }], do: [{ rel: "teammate", by: 10 }, { followers: 20 }] },
    ],
  },
  {
    id: "nfl.college.ranked-first-time", kind: "group", stage: ["college"], sport: "nfl", from: "teammate", rank: 1, title: "team",
    if: [{ count: "game.win", gte: 5, season: true }, { count: "game.loss", lte: 1, season: true }, { last: "won", gte: 1 }],
    beats: [
      { who: "teammate", t: "WE'RE RANKED. the dining hall put up a banner and it has the wrong mascot on it" },
      { who: "teammate", t: "it's our rival's mascot. it's been up since breakfast and nobody who works there has noticed" },
    ],
    choices: [
      { id: "fix", t: "We should tell somebody", then: [{ who: "teammate", t: "don't you dare. the linemen are eating under it and saluting it" }], do: [{ rel: "teammate", by: 6 }] },
      { id: "ignore", t: "Leave it up, it's good for us", then: [{ who: "teammate", t: "right?? i get mad every time i go for cereal" }], do: [{ rel: "teammate", by: 5 }, { badge: "leader", xp: 3 }] },
    ],
  },
  {
    id: "nfl.college.captain", kind: "scene", stage: ["college"], sport: "nfl", from: "coach", place: "locker", rank: 2,
    if: [{ count: "stay", gte: 2 }, { fact: "starter", within: 20 }, { rel: "teammate", gte: 20 }],
    beats: [
      { who: "narrator", t: "The team votes for its captains on index cards, in an old printer paper box. {coach} counts them in the office with the door shut." },
      { who: "coach", t: "It wasn't even close, they want you. Two guys wrote your name down twice on the same card, so I had to call that one vote. Sorry." },
    ],
    choices: [
      { id: "speak", t: "Say a few words to the team", then: [{ who: "narrator", t: "You keep it short. You mostly talk about the backup kicker, who has had a hard month. The kicker doesn't miss for the next four weeks." }], do: [{ badge: "leader", xp: 12 }, { rel: "teammate", by: 8 }] },
      { id: "quiet", t: "Just nod", then: [{ who: "coach", t: "That's it? Okay. They didn't vote for you because you talk a lot, I guess. Congratulations." }], do: [{ badge: "leader", xp: 8 }, { persona: "loud", by: -4 }] },
    ],
  },
  {
    id: "nfl.college.class-grades", kind: "text", stage: ["college"], sport: "nfl", from: "parent", rank: 1,
    if: [{ count: "game.win", gte: 4, season: true }, { me: "age", gte: 19 }, { noFact: "declare" }],
    beats: [
      { who: "parent", t: "Your grades came to the house. I did NOT open them" },
      { who: "parent", t: "I held the envelope up to the lamp though. Is that a B or an 8" },
    ],
    choices: [
      { id: "b", t: "It's a B. In statistics", then: [{ who: "parent", t: "A B in STATISTICS?? I couldn't even spell it. I'm telling everybody at work" }], do: [{ rel: "parent", by: 7 }] },
      { id: "open", t: "You can just open it", then: [{ who: "parent", t: "No, it has your name on it. I'm going to try a brighter lamp" }], do: [{ rel: "parent", by: 5 }] },
    ],
  },
  {
    id: "nfl.college.night-game", kind: "scene", stage: ["college"], sport: "nfl", from: "teammate", place: "tunnel", rank: 1,
    if: [{ last: "won", gte: 1 }, { last: "grade", gte: 75 }, { count: "game.win", gte: 2, season: true }],
    beats: [
      { who: "narrator", t: "After the night game the students climb over the barrier and fill up the tunnel. Security has stopped trying." },
      { who: "teammate", t: "Look at this! I think that girl's crying because she touched our left guard. He doesn't even know what to do! I love this part." },
    ],
    choices: [
      { id: "look", t: "Stop and look at it", then: [{ who: "narrator", t: "You stand there so long that a security guard has to walk you to the locker room. \"I'd stay, too,\" the guard says." }], do: [{ rel: "teammate", by: 6 }, { followers: 6 }] },
      { id: "high", t: "High-five the whole tunnel", then: [{ who: "narrator", t: "It takes you ten minutes to get through. The next morning your hand hurts more than your shoulders do." }], do: [{ persona: "loud", by: 5 }, { followers: 9 }] },
    ],
  },
  {
    id: "nfl.college.fourth-down-call", kind: "text", stage: ["college"], sport: "nfl", from: "coach", rank: 1,
    if: [{ last: "won", lte: 0 }, { last: "margin", gte: -6 }, { rel: "coach", gte: 0 }],
    beats: [
      { who: "coach", t: "that fourth-down call was mine, and it was a bad one. I'm going to tell the press that. I wanted you to hear it from me first" },
      { who: "coach", t: "you did what I asked you to do. so please don't lie awake over it, I'll do that part" },
    ],
    choices: [
      { id: "own", t: "I could have made it work.", then: [{ who: "coach", t: "maybe so. next time I'll give you something that has a chance" }], do: [{ rel: "coach", by: 6 }, { badge: "ice", xp: 4 }] },
      { id: "agree", t: "I'd have called the same thing, coach.", then: [{ who: "coach", t: "you would? huh. well, that makes me feel a little better. it was still bad" }], do: [{ rel: "coach", by: 8 }] },
    ],
  },
  {
    id: "nfl.college.rival-starts", kind: "text", stage: ["college"], sport: "nfl", from: "rival", rank: 1,
    if: [{ fact: "depth", gte: 2, within: 1 }, { noFact: "starter", within: 1 }, { rel: "rival", gte: -30 }],
    beats: [
      { who: "rival", t: "so the chart's up and it's me. i'm sorry. i mean i'm not sorry, i'm really happy. but i'm a little sorry" },
      { who: "rival", t: "if you want to throw something at me in the film room i won't even duck" },
    ],
    choices: [
      { id: "fine", t: "You earned it. Go be great", then: [{ who: "rival", t: "ugh, why are you so nice about it. now i feel worse. thank you" }], do: [{ rel: "rival", by: 10 }, { badge: "leader", xp: 5 }] },
      { id: "back", t: "Enjoy it while it lasts", then: [{ who: "rival", t: "ok good, there you are. i got worried when you were quiet all morning" }], do: [{ rel: "rival", by: 4 }, { persona: "me", by: 4 }] },
    ],
  },
  {
    id: "nfl.college.awful-weather", kind: "scene", stage: ["college"], sport: "nfl", from: "posCoach", place: "field", rank: 1,
    if: [{ last: "won", gte: 1 }, { any: [{ last: "fum", gte: 1 }, { last: "drop", gte: 1 }, { last: "int", gte: 1 }] }, { last: "margin", lte: 7 }],
    beats: [
      { who: "narrator", t: "It rained so hard that they stopped the game for the lightning. You sat in the locker room for twenty minutes in wet socks." },
      { who: "posCoach", t: "Well, that was ugly! We kept giving them the ball, and I lost a shoe. And we won! Go change your socks, it's a long ride home." },
    ],
    choices: [
      { id: "socks", t: "Change your socks", then: [{ who: "posCoach", t: "There, isn't that better? I brought six pairs. I've been on this bus before." }], do: [{ rel: "posCoach", by: 5 }, { wear: -1 }] },
      { id: "keep", t: "Keep the wet socks on. For luck.", then: [{ who: "posCoach", t: "That's disgusting. You're not sitting next to me. ...But if we win next week, you're doing it again." }], do: [{ rel: "posCoach", by: 4 }, { flag: "wet.socks", is: true }] },
    ],
  },
];
