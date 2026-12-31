/**
 * Career · Football world — scenes from the run-up to the draft, draft night and the pro years
 * (docs/career/STORY.md). Retirement and the Hall of Fame are the main chat's shared scenes.
 */
import type { Scene } from "../../story/types";

export const PRO_SCENES: Scene[] = [
  // ------------------------------------------------------------ before the draft
  {
    id: "nfl.predraft.showcase", kind: "scene", stage: ["predraft"], sport: "nfl", from: "agent", place: "field", rank: 2,
    if: [{ fact: "game.big", is: "showcase", within: 1 }, { last: "grade", gte: 70 }],
    beats: [
      { who: "narrator", t: "All-star week. The stands are full of scouts in quarter-zips, and every one of them is writing something down." },
      { who: "narrator", t: "After the game a scout in a gray quarter-zip stops you and asks how you spell your last name. It's already written on the sheet, spelled right." },
    ],
    choices: [
      { id: "spell", t: "Spell it out, slowly", then: [{ who: "narrator", t: "The scout follows along with the pencil and puts a small check mark next to it. \"Thanks. You'd be surprised how many guys just walk off.\"" }], do: [{ persona: "loud", by: -3 }] },
      { id: "right", t: "\"You had it right.\"", then: [{ who: "narrator", t: "\"I know. I wanted to see if you'd look.\" It's the first time that scout has smiled all week." }], do: [{ badge: "ice", xp: 6 }] },
    ],
  },
  {
    id: "nfl.predraft.showcase-quiet", kind: "text", stage: ["predraft"], sport: "nfl", from: "posCoach", rank: 1,
    if: [{ fact: "game.big", is: "showcase", within: 1 }, { last: "grade", lte: 50 }],
    beats: [
      { who: "posCoach", t: "I watched it. That wasn't your best one, and yes, the scouts saw it too." },
      { who: "posCoach", t: "They've got plenty of film of you playing well, though. Now they'll want to know how you act the week after a bad one, so let's give them a good week." },
    ],
    choices: [
      { id: "week", t: "What does a good week look like?", then: [{ who: "posCoach", t: "Get in at the same time as always and don't mope. If somebody has to ask how Saturday went, you're doing it right." }], do: [{ rel: "posCoach", by: 7 }, { badge: "ice", xp: 6 }] },
      { id: "fine", t: "It was one bad day. I'm not a bad player.", then: [{ who: "posCoach", t: "No, you're not. Say it just like that when they ask you in the interviews, because they will ask." }], do: [{ persona: "loud", by: 3 }] },
    ],
  },
  {
    id: "nfl.predraft.combine-good", kind: "headline", stage: ["predraft"], sport: "nfl", from: "writer", rank: 2,
    title: "The number that moved {last} up the boards",
    if: [{ any: [{ fact: "combine", is: "A" }, { fact: "combine", is: "B" }] }, { fact: "combine", within: 2 }],
    beats: [
      { who: "writer", t: "Scouts like to say the combine doesn't change their minds. Then a player runs like {last} did, and three of them leave the stands to make phone calls in the hallway." },
      { who: "writer", t: "His grade for the week: {v:combine}. The tape still matters. The tape just got watched again." },
    ],
    do: [{ followers: 12 }],
  },
  {
    id: "nfl.predraft.combine-bad", kind: "scene", stage: ["predraft"], sport: "nfl", from: "agent", place: "training", rank: 2,
    if: [{ any: [{ fact: "combine", is: "D" }, { fact: "combine", is: "F" }] }, { fact: "combine", within: 2 }],
    beats: [
      { who: "narrator", t: "The hotel gym, 6 a.m. Your agent is on the treadmill next to yours, walking, in dress shoes." },
      { who: "agent", t: "I couldn't sleep either. Okay, so it wasn't great. But you get to do it again at pro day, and teams will act like that doesn't count, and then they'll all show up anyway." },
    ],
    choices: [
      { id: "again", t: "I want to run again at pro day.", then: [{ who: "agent", t: "Good, I was hoping you'd say that. I'll make the calls. And get off that thing, you'll want your legs." }], do: [{ rel: "agent", by: 6 }, { points: 1 }] },
      { id: "tape", t: "Tell them to watch the tape.", then: [{ who: "agent", t: "Oh, I will. I'm going to start them on the third game, the one in the rain. I love that one." }], do: [{ rel: "agent", by: 4 }, { badge: "film", xp: 4 }] },
    ],
  },
  {
    id: "nfl.predraft.interview-room", kind: "interview", stage: ["predraft"], sport: "nfl", from: "gm", place: "office", rank: 1,
    if: [{ fact: "interview", within: 1 }, { count: "interview", lte: 1 }],
    beats: [
      { who: "narrator", t: "A hotel suite with the bed taken out. There are nine people around a table, one empty chair, and a whiteboard." },
      { who: "gm", t: "Thanks for coming up. We've all seen your good plays, so grab a marker and draw us the last one you got wrong." },
    ],
    choices: [
      { id: "draw", t: "Draw it, every player, every route", then: [{ who: "gm", t: "You even put the backside safety in. We've had guys in here all day and nobody's done that. Sit down, have some water." }], do: [{ badge: "film", xp: 10 }, { persona: "me", by: -3 }] },
      { id: "talk", t: "Talk them through it without the marker", then: [{ who: "narrator", t: "Two of them stop writing so they can listen. {gm} keeps writing." }], do: [{ persona: "loud", by: 4 }] },
      { id: "right", t: "\"I'd draw it, but I didn't get it wrong.\"", then: [{ who: "gm", t: "Not one? All season? ...Okay. Well, thanks for coming in." }], do: [{ persona: "me", by: 8 }, { persona: "loud", by: 5 }] },
    ],
  },
  {
    id: "nfl.predraft.interview-odd", kind: "interview", stage: ["predraft"], sport: "nfl", from: "gm", place: "office", rank: 1,
    if: [{ fact: "interview", within: 1 }, { count: "interview", gte: 2 }],
    beats: [
      { who: "narrator", t: "You've done a few of these by now. This team doesn't even turn the projector on." },
      { who: "gm", t: "We're not going to talk about football, if that's all right. It's a Tuesday during the season and you're off. What do you do with it?" },
    ],
    choices: [
      { id: "film", t: "\"Watch film until I'm bored, then watch more.\"", then: [{ who: "gm", t: "You know everybody tells us that, right? I might actually believe you, though." }], do: [{ badge: "film", xp: 5 }] },
      { id: "home", t: "\"Drive home and eat {parent}'s cooking.\"", then: [{ who: "gm", t: "Ha! You're the second one today. What are we talking about, though? What do you ask for?" }], do: [{ rel: "parent", by: 5 }, { persona: "me", by: -3 }] },
      { id: "nothing", t: "\"Absolutely nothing. I sleep.\"", then: [{ who: "narrator", t: "One of the coaches laughs out loud. \"Finally,\" somebody says. {gm} writes it down and underlines it twice." }], do: [{ wear: -1 }, { persona: "loud", by: 3 }] },
    ],
  },
  {
    id: "nfl.predraft.agent-pick", kind: "scene", stage: ["predraft"], sport: "nfl", from: "agent", place: "home", rank: 2,
    if: [{ fact: "agent", within: 1 }],
    beats: [
      { who: "narrator", t: "{agent} is at your kitchen table with a very thick folder. {parent} has offered coffee four times." },
      { who: "agent", t: "Can I ask you both to turn to page six? Everybody skips it. That's the one that says what I get paid if you get hurt." },
    ],
    choices: [
      { id: "six", t: "Read page six out loud", then: [{ who: "parent", t: "Hold on, go back. Read that part again, slower." }, { who: "agent", t: "Please do. I wish everybody's family stopped me on page six." }], do: [{ rel: "parent", by: 6 }, { rel: "agent", by: 5 }] },
      { id: "sign", t: "Sign without reading", then: [{ who: "agent", t: "Whoa, whoa. You didn't read any of it! Look, I'm glad, but don't ever do that again. Not even with me." }], do: [{ rel: "agent", by: 3 }, { persona: "loud", by: 3 }] },
      { id: "why", t: "Why are you telling me to read it?", then: [{ who: "agent", t: "Because you're going to find out what's in it sooner or later, and I'd like you to hear it from me. Did the other two show you theirs?" }], do: [{ rel: "agent", by: 8 }] },
    ],
  },
  {
    id: "nfl.predraft.mock-up", kind: "feed", stage: ["predraft"], sport: "nfl", from: "anon", rank: 1,
    if: [{ fact: "combine", within: 3 }, { me: "ovr", gte: 72 }],
    beats: [
      { who: "anon", t: "the mock drafts have {last} going anywhere from 8 to 40. so nobody knows anything. love it" },
      { who: "anon", t: "we need a guy at his spot so bad. please. i'll be good all year" },
      { who: "anon", t: "i've watched one game of his and i'm already way too attached" },
    ],
    do: [{ followers: 6 }],
  },
  {
    id: "nfl.predraft.workout", kind: "scene", stage: ["predraft"], sport: "nfl", from: "posCoach", place: "field", rank: 1,
    if: [{ fact: "agent", within: 3 }, { count: "interview", gte: 2 }],
    beats: [
      { who: "narrator", t: "A private workout on your old practice field. It's one coach from one team, with a stopwatch." },
      { who: "narrator", t: "{posCoach} isn't allowed to help, so {posCoach} is standing behind the fence, mouthing every step of the drill along with you." },
    ],
    choices: [
      { id: "wave", t: "Wave at the fence when it's done", then: [{ who: "posCoach", t: "Don't wave at me, they'll think I'm family! You did great, though. I only had to close my eyes once." }], do: [{ rel: "posCoach", by: 9 }] },
      { id: "extra", t: "Ask the coach for one more rep", then: [{ who: "narrator", t: "\"You want another one?\" The coach looks at the stopwatch, then back at you. \"Sure. Go ahead.\" This one gets written down." }], do: [{ persona: "loud", by: 3 }, { badge: "ice", xp: 4 }] },
    ],
  },

  // ------------------------------------------------------------ draft night
  {
    id: "nfl.pro.the-call", kind: "call", stage: ["pro"], sport: "nfl", from: "gm", rank: 3, title: "Unknown number",
    if: [{ fact: "draft.pick", within: 1 }, { fact: "draft.round", lte: 2 }],
    beats: [
      { who: "narrator", t: "Your phone rings on the table, and everybody in the room stops talking at once." },
      { who: "gm", t: "Hi, {first}, it's {gm}. We're up in a minute and we'd like to turn your name in. Is that okay with you?" },
    ],
    choices: [
      { id: "yes", t: "\"Yes, sir. Yes.\"", then: [{ who: "narrator", t: "It comes out much too loud. Behind you {parent} screams, and {gm} has to ask if everything's all right over there." }], do: [{ rel: "gm", by: 10 }, { rel: "parent", by: 8 }] },
      { id: "breathe", t: "Say nothing for a second, then yes", then: [{ who: "gm", t: "You still there? ...Oh, good. I've got about forty seconds here, you scared me a little." }], do: [{ rel: "gm", by: 6 }, { badge: "ice", xp: 6 }] },
    ],
  },
  {
    id: "nfl.pro.draft-day-three", kind: "scene", stage: ["pro"], sport: "nfl", from: "parent", place: "home", rank: 3,
    if: [{ fact: "draft.pick", within: 1 }, { fact: "draft.round", gte: 4 }],
    beats: [
      { who: "narrator", t: "Day three. The party was two days ago. The cousins have gone home, and the chips are stale." },
      { who: "narrator", t: "It's only you and {parent} now, with the TV on mute, when your name goes by at the bottom of the screen. They spelled it wrong." },
    ],
    choices: [
      { id: "laugh", t: "Laugh at the spelling", then: [{ who: "parent", t: "Look at that! That's not even close! Oh, I don't care. I don't care, come here." }], do: [{ rel: "parent", by: 10 }] },
      { id: "call", t: "Call the friends who left", then: [{ who: "friend", t: "ARE YOU KIDDING ME?! I leave for one day! I'm turning the car around, don't touch the good chips!" }], do: [{ rel: "friend", by: 10 }] },
      { id: "quiet", t: "Sit with it a minute", then: [{ who: "narrator", t: "{parent} turns the TV off and sits back down next to you. Neither of you says anything for a while." }], do: [{ rel: "parent", by: 7 }, { persona: "loud", by: -3 }] },
    ],
  },
  {
    id: "nfl.pro.draft-slide", kind: "scene", stage: ["pro"], sport: "nfl", from: "agent", place: "home", rank: 3,
    if: [{ fact: "draft.slide", within: 1 }],
    beats: [
      { who: "narrator", t: "{agent} has been out on the porch for an hour, on the phone, with a finger in the other ear." },
      { who: "agent", t: "Okay, so that's {v:draft.slide} picks later than we thought. I'm not going to tell you it doesn't matter. It costs you money on this first deal. It won't on the next one." },
    ],
    choices: [
      { id: "list", t: "Write down every team that passed", then: [{ who: "agent", t: "You want a pen? No, go ahead, get it out. Just put it in a drawer after, okay? Not on the bathroom mirror." }], do: [{ persona: "me", by: 6 }, { flag: "draft.list", is: true }] },
      { id: "ok", t: "I'm on a team now. That's what I wanted.", then: [{ who: "agent", t: "Really? Okay. I spent an hour out there working on a speech for you, and I guess I don't need it." }], do: [{ rel: "agent", by: 8 }, { badge: "ice", xp: 6 }] },
    ],
  },
  {
    id: "nfl.pro.draft-list-season", kind: "text", stage: ["pro"], sport: "nfl", from: "agent", rank: 1,
    if: [{ flag: "draft.list" }, { last: "grade", gte: 80 }, { last: "won", gte: 1 }],
    beats: [
      { who: "agent", t: "guess who called me today. one of the teams on that list of yours" },
      { who: "agent", t: "they wanted to know how long your contract runs. I said a while, and I may have enjoyed it a little" },
    ],
    choices: [
      { id: "cross", t: "Cross one team off the list", then: [{ who: "agent", t: "wow, okay. that's very grown up. which one was it?" }], do: [{ persona: "me", by: -3 }] },
      { id: "keep", t: "They stay on the list", then: [{ who: "agent", t: "ha. I figured. I didn't tell them there's a list" }], do: [{ persona: "me", by: 4 }] },
    ],
  },
  {
    id: "nfl.pro.draft-rise", kind: "show", stage: ["pro"], sport: "nfl", from: "voice", rank: 2,
    title: "Who got the steal of the first night",
    if: [{ fact: "draft.rise", within: 1 }],
    beats: [
      { who: "voice", t: "I've been saying this kid's name for three weeks, and people laughed at me! Are you laughing now? Because some teams sat there and let him go by!" },
      { who: "voice", t: "Now, I said top half of the draft, and he went even earlier than that. So yes, I got it wrong too. But come on, I was closer than anybody!" },
    ],
    do: [{ followers: 14 }],
  },
  {
    id: "nfl.pro.trade-up", kind: "headline", stage: ["pro"], sport: "nfl", from: "writer", rank: 2,
    title: "They moved up to get him",
    if: [{ fact: "trade", within: 1 }, { fact: "draft.pick", within: 1 }],
    beats: [
      { who: "writer", t: "{t:trade}. Teams trade up for players they think won't last, which means somebody in a building you've never been to has been thinking about you for months." },
      { who: "writer", t: "He'll wear the hat in a photo tonight. In the photo he looks like a man trying not to look surprised." },
    ],
    do: [{ followers: 10 }],
  },
  {
    id: "nfl.pro.undrafted", kind: "scene", stage: ["pro"], sport: "nfl", from: "agent", place: "home", rank: 3,
    if: [{ fact: "draft.undrafted", within: 1 }],
    beats: [
      { who: "narrator", t: "That was the last pick. On TV they've already moved on to the grades, and your phone starts ringing." },
      { who: "agent", t: "Hey. I know, I'm sorry. But listen, three teams have called me in the last four minutes, and now you get to choose. Don't go by the uniforms, please." },
    ],
    choices: [
      { id: "depth", t: "Who's got the fewest guys at my spot?", then: [{ who: "agent", t: "See, that's what I was hoping you'd ask. Give me ninety seconds, I'll call you right back." }], do: [{ rel: "agent", by: 10 }] },
      { id: "sad", t: "Give me a minute.", then: [{ who: "agent", t: "Of course. Take three. I'd give you the whole night, but they've got other guys to call." }], do: [{ rel: "agent", by: 4 }, { persona: "loud", by: -3 }] },
    ],
  },
  {
    id: "nfl.pro.undrafted-camp", kind: "scene", stage: ["pro"], sport: "nfl", from: "teammate", place: "locker", rank: 2,
    if: [{ fact: "draft.undrafted" }, { fact: "team", within: 3 }, { noFact: "roster.made" }],
    beats: [
      { who: "narrator", t: "There's no room for you in the locker room, so they've put you in the hallway. You get a folding chair and a hook with your number on it in marker." },
      { who: "teammate", t: "Hey, hallway guy! I sat right there nine years ago. Then one Thursday my stuff was inside, and nobody ever told me why." },
    ],
    choices: [
      { id: "how", t: "What did you do that Wednesday?", then: [{ who: "teammate", t: "You know, I ran down on a punt like a crazy person. It was preseason, I figured nobody was even watching. I guess somebody was." }], do: [{ rel: "teammate", by: 9 }, { flag: "punt.lesson", is: true }] },
      { id: "chair", t: "Sit in the folding chair", then: [{ who: "teammate", t: "Careful, it leans to the left. Yeah, like that. You'll get used to it, but I hope you don't have to." }], do: [{ rel: "teammate", by: 4 }] },
    ],
  },

  // ------------------------------------------------------------ rookie year, money, trades, free agency, cuts
  {
    id: "nfl.pro.rookie-deal", kind: "scene", stage: ["pro"], sport: "nfl", from: "parent", place: "home", rank: 2,
    if: [{ fact: "contract", within: 3 }, { fact: "draft.pick", within: 3 }],
    beats: [
      { who: "narrator", t: "Your first check goes into the account {parent} opened when you were eight. The bank still has the card you signed back then, in big crooked pencil letters." },
      { who: "parent", t: "Don't you dare buy me anything. Buy yourself a mattress, a real one. You can't play football on what you're sleeping on now." },
    ],
    choices: [
      { id: "mattress", t: "Buy the mattress", then: [{ who: "parent", t: "Good! Send me a picture. No, not of you lying on it, I want to see the mattress." }], do: [{ rel: "parent", by: 7 }, { wear: -2 }] },
      { id: "folder", t: "Pay off the folder in the closet", if: [{ flag: "folder" }], then: [{ who: "parent", t: "You... how long have you known about that folder?" }, { who: "narrator", t: "A week later you find it in the recycling, empty." }], do: [{ rel: "parent", by: 15 }, { flag: "folder.paid", is: true }] },
      { id: "car", t: "Buy something with an engine", then: [{ who: "parent", t: "Your grandfather drove the same car for twenty-two years. No, no, it's very nice. Is it always that loud?" }], do: [{ persona: "brand", by: 5 }, { followers: 5 }] },
    ],
  },
  {
    id: "nfl.pro.rookie-room", kind: "scene", stage: ["pro"], sport: "nfl", from: "mentor", place: "locker", rank: 2,
    if: [{ fact: "stage", is: "pro", within: 6 }, { count: "game.win", lte: 1, season: true }, { count: "game.loss", lte: 1, season: true }],
    beats: [
      { who: "narrator", t: "{mentor} has the locker next to yours, and there's a small cactus on the shelf." },
      { who: "mentor", t: "You're the rookie, right? Then you water that. Not too much, though. Last year's kid drowned the old one, and I'd had it a long time." },
    ],
    choices: [
      { id: "water", t: "How much is too much?", then: [{ who: "mentor", t: "One bottle cap, every Monday. That's really all it is. You'd be amazed how many guys mess it up." }], do: [{ rel: "mentor", by: 9 }, { flag: "cactus", is: true }] },
      { id: "name", t: "Does the cactus have a name?", then: [{ who: "mentor", t: "Pension. Because it's small and I keep checking if it's still there. The other guys call it something else." }], do: [{ rel: "mentor", by: 7 }] },
    ],
  },
  {
    id: "nfl.pro.cactus-late", kind: "scene", stage: ["pro"], sport: "nfl", from: "mentor", place: "locker", rank: 1,
    if: [{ flag: "cactus" }, { after: "nfl.pro.rookie-room", gap: 30 }, { count: "game.win", gte: 6 }],
    beats: [
      { who: "narrator", t: "The cactus is still alive, and now it has a little pink flower on top." },
      { who: "mentor", t: "Come here, look at this. Seven years I've had cactuses in here and not one of them ever did that. What are you doing to it?" },
    ],
    choices: [
      { id: "secret", t: "\"I'm not telling you.\"", then: [{ who: "mentor", t: "Oh, come on! ...Fine. No, that's fine. Just keep doing it." }], do: [{ rel: "mentor", by: 8 }] },
      { id: "tell", t: "\"One cap, Mondays. Like you said.\"", then: [{ who: "mentor", t: "That's it? That's what I did! Then it just likes you better. Don't tell the other guys, I've got a reputation." }], do: [{ rel: "mentor", by: 6 }, { persona: "me", by: -3 }] },
    ],
  },
  {
    id: "nfl.pro.made-roster", kind: "text", stage: ["pro"], sport: "nfl", from: "parent", rank: 2,
    if: [{ fact: "roster.made", within: 1 }],
    beats: [
      { who: "parent", t: "53!!!" },
      { who: "parent", t: "I looked it up. They start with about 90 and keep 53. I've been telling people that number all day and they don't know what I'm talking about" },
    ],
    choices: [
      { id: "proud", t: "I'm one of the 53", then: [{ who: "parent", t: "You are. I printed the whole list. I want to frame it, is that weird? I'm doing it anyway" }], do: [{ rel: "parent", by: 9 }] },
      { id: "call", t: "Call them instead of texting", then: [{ who: "narrator", t: "{parent} picks up on the first ring and can't get a word out. Then you hear your whole name, slowly, the way they say it when you're in trouble." }], do: [{ rel: "parent", by: 11 }] },
    ],
  },
  {
    id: "nfl.pro.practice-squad", kind: "scene", stage: ["pro"], sport: "nfl", from: "teammate", place: "training", rank: 2,
    if: [{ fact: "practice.squad", within: 1 }],
    beats: [
      { who: "narrator", t: "The practice squad wears its own color, so the starters know who they're allowed to run over. The equipment guy calls it \"sad lime.\"" },
      { who: "teammate", t: "Hey, it looks good on you! No, it doesn't, it doesn't look good on anybody. I wore it too, and so did half the guys in here." },
    ],
    choices: [
      { id: "wear", t: "Wear it like it's the real one", then: [{ who: "teammate", t: "Look at you, all tucked in! Okay. Come on, I'll introduce you to the guys who are about to run you over." }], do: [{ rel: "teammate", by: 6 }, { points: 1 }] },
      { id: "count", t: "How long did you wear it?", then: [{ who: "teammate", t: "Eleven weeks. Then somebody got hurt on a Sunday, and on Monday I was on a plane with the team. I felt bad for him, and I was so happy." }], do: [{ rel: "teammate", by: 8 }] },
    ],
  },
  {
    id: "nfl.pro.called-up", kind: "call", stage: ["pro"], sport: "nfl", from: "coach", rank: 2, title: "Head coach",
    if: [{ fact: "roster.made", within: 1 }, { count: "practice.squad", gte: 1 }],
    beats: [
      { who: "coach", t: "Morning. You're on the active roster as of today, so go trade in that lime jersey before it scares somebody." },
      { who: "coach", t: "One of our guys pulled a hamstring, that's why there's a spot. It might be nice if you went by and said hi. He's having a rough morning." },
    ],
    choices: [
      { id: "coffee", t: "Bring him a coffee", then: [{ who: "narrator", t: "He's on crutches, so you have to hold the cup for him. \"Go get my job,\" he says. You can't tell if he's joking." }], do: [{ rel: "teammate", by: 8 }, { rel: "coach", by: 3 }] },
      { id: "ready", t: "I'm ready, coach.", then: [{ who: "coach", t: "I know you are. I had two other names on my desk, and I called you." }], do: [{ rel: "coach", by: 6 }] },
    ],
  },
  {
    id: "nfl.pro.cut", kind: "scene", stage: ["pro"], sport: "nfl", from: "gm", place: "office", rank: 3,
    if: [{ fact: "cut", within: 1 }],
    beats: [
      { who: "narrator", t: "A man named Gary finds you at breakfast. He has a clipboard, and he says it very softly: the general manager wants to see you, and could you bring your playbook." },
      { who: "gm", t: "Sit down, please. We're letting you go. I'm sorry. I'll call around for you this afternoon, and I'm not just saying that." },
    ],
    choices: [
      { id: "thank", t: "\"Thanks for giving me a shot.\"", then: [{ who: "gm", t: "You're thanking me? Most guys don't, and I don't blame them. I'll tell people that when I call." }], do: [{ rel: "gm", by: 8 }, { badge: "leader", xp: 4 }] },
      { id: "why", t: "\"Can I ask why?\"", then: [{ who: "gm", t: "Special teams. You were fifth at your spot, and the fifth guy has to cover kicks for us. That's really all it was." }], do: [{ badge: "film", xp: 6 }] },
      { id: "leave", t: "Put down the playbook and walk out", then: [{ who: "narrator", t: "You sit in your car in the parking lot for a long time before you start it." }], do: [{ persona: "loud", by: -3 }, { persona: "me", by: 4 }] },
    ],
  },
  {
    id: "nfl.pro.free-agent-wait", kind: "text", stage: ["pro"], sport: "nfl", from: "agent", rank: 1,
    if: [{ fact: "cut", within: 4 }, { noFact: "team", within: 4 }],
    beats: [
      { who: "agent", t: "got you two workouts next week. one of them just lost a guy at your spot" },
      { who: "agent", t: "so please tell me you've been running. they could want you to play that same Sunday" },
    ],
    choices: [
      { id: "shape", t: "I'm at the park every morning", then: [{ who: "agent", t: "perfect, get somebody to film it and I'll send it around. and wear a plain shirt, not your old team's" }], do: [{ rel: "agent", by: 6 }, { points: 1 }] },
      { id: "worry", t: "What if nobody calls?", then: [{ who: "agent", t: "then I call them. I've been doing it all week, I'm very annoying. just keep your phone on" }], do: [{ rel: "agent", by: 4 }] },
    ],
  },
  {
    id: "nfl.pro.signed-after-cut", kind: "scene", stage: ["pro"], sport: "nfl", from: "teammate", place: "locker", rank: 2,
    if: [{ fact: "team", within: 1 }, { count: "cut", gte: 1 }],
    beats: [
      { who: "narrator", t: "New building, new colors. Your locker still has a strip of tape on it with the last guy's name, written by hand." },
      { who: "teammate", t: "Oh, that was Dre's. He plays in Canada now. We all miss Dre, he was a lot of fun. So, are you fun?" },
    ],
    choices: [
      { id: "fun", t: "\"I'm pretty fun.\"", then: [{ who: "teammate", t: "Okay, but Dre brought cinnamon rolls every Friday. I'm just telling you what people are used to around here." }], do: [{ rel: "teammate", by: 6 }, { flag: "fridays", is: true }] },
      { id: "work", t: "\"I'm mostly here to play.\"", then: [{ who: "teammate", t: "Oh, a serious one! No, that's good. We had one of those too, but he got traded." }], do: [{ rel: "teammate", by: 3 }, { persona: "loud", by: -3 }] },
    ],
  },
  {
    id: "nfl.pro.traded", kind: "call", stage: ["pro"], sport: "nfl", from: "gm", rank: 3, title: "General manager",
    if: [{ fact: "trade", within: 1 }, { noFact: "draft.pick", within: 2 }],
    beats: [
      { who: "narrator", t: "It's 6:40 in the morning and your phone is ringing. Nobody calls that early with good news." },
      { who: "gm", t: "I'm sorry to wake you. {t:trade}. You didn't do anything wrong, I want you to know that. They asked for you, and they had something we needed." },
    ],
    choices: [
      { id: "thank", t: "\"Thank you for telling me yourself.\"", then: [{ who: "gm", t: "Of course. I'd never let you find out from your phone. I hate this part, I've been sitting here since five." }], do: [{ rel: "gm", by: 6 }] },
      { id: "flight", t: "\"When's my flight?\"", then: [{ who: "gm", t: "Noon. There's a car coming for you at eleven. I know that's fast, and I'm sorry." }], do: [{ persona: "loud", by: -3 }] },
      { id: "angry", t: "\"I bought a house here.\"", then: [{ who: "gm", t: "Oh no. I know, you told me about it. I'll send you somebody who sells houses for our players. It's the least I can do." }], do: [{ persona: "me", by: 5 }, { rel: "gm", by: -4 }] },
    ],
  },
  {
    id: "nfl.pro.traded-locker", kind: "scene", stage: ["pro"], sport: "nfl", from: "mentor", place: "locker", rank: 2,
    if: [{ fact: "trade", within: 2 }, { after: "nfl.pro.traded", gap: 1 }],
    beats: [
      { who: "narrator", t: "Your new locker is ready when you walk in, with your name, your number, and a helmet in colors you've never worn." },
      { who: "mentor", t: "Today everybody's going to be real nice to you. Tomorrow they'll want to see if you can play. So go eat lunch with somebody while they're still being nice." },
    ],
    choices: [
      { id: "lunch", t: "Eat lunch with the long snapper", then: [{ who: "narrator", t: "The long snapper turns out to know everything about everybody. By dessert you know who snores on the plane." }], do: [{ rel: "teammate", by: 8 }] },
      { id: "helmet", t: "Put the helmet on in front of the mirror", then: [{ who: "narrator", t: "It looks wrong. You leave it on and turn your head a few times, and after a minute it looks a little less wrong." }], do: [{ persona: "loud", by: -2 }] },
    ],
  },
  {
    id: "nfl.pro.trade-ask", kind: "scene", stage: ["pro"], sport: "nfl", from: "agent", place: "office", rank: 2,
    if: [{ fact: "trade.ask", within: 1 }],
    beats: [
      { who: "narrator", t: "The meeting is in a conference room that looks out on the practice field. You try not to look out the window." },
      { who: "agent", t: "Okay, so I asked them, nicely, with the door closed. Now if this gets out, they're going to think it was us. So it can't get out. Right?" },
    ],
    choices: [
      { id: "polite", t: "I won't say a word.", then: [{ who: "agent", t: "Great. Then be the most boring guy at practice tomorrow. Do you own a gray shirt?" }], do: [{ rel: "agent", by: 5 }, { persona: "loud", by: -4 }] },
      { id: "public", t: "Post about it", then: [{ who: "agent", t: "Did you just... is that your phone? Oh no. Oh, you really posted it. Okay, let me sit down for a second." }], do: [{ persona: "loud", by: 10 }, { persona: "me", by: 8 }, { followers: 15 }, { rel: "coach", by: -12 }] },
    ],
  },
  {
    id: "nfl.pro.trade-ask-denied", kind: "headline", stage: ["pro"], sport: "nfl", from: "writer", rank: 1,
    title: "No deal, and an awkward week at practice",
    if: [{ fact: "trade.ask", within: 2 }, { noFact: "trade", within: 2 }],
    beats: [
      { who: "writer", t: "The team says it isn't trading {last}. He was at practice Wednesday, early, in a plain gray shirt, which people around the building noticed." },
      { who: "writer", t: "Asked how things stood, the head coach said, \"He's our player.\" He said it twice." },
    ],
  },
  {
    id: "nfl.pro.free-agency", kind: "scene", stage: ["pro"], sport: "nfl", from: "agent", place: "office", rank: 2,
    if: [{ fact: "freeagent", within: 1 }],
    beats: [
      { who: "narrator", t: "{agent} has four phones on the table, each with a piece of masking tape on it. One of them just says \"wildcard.\"" },
      { who: "agent", t: "Honestly, the money's going to be about the same everywhere. So who do you want throwing you the ball, or yelling at you, for the next few years? That's what I'd think about." },
    ],
    choices: [
      { id: "coach", t: "Which coach will still be there in two years?", then: [{ who: "agent", t: "Nobody can promise you that. But one of these just gave the coach a long contract, and the owner hardly ever yells. I'd start there." }], do: [{ rel: "agent", by: 6 }] },
      { id: "wild", t: "Who's the wildcard?", then: [{ who: "agent", t: "A team everybody thinks is bad. They are bad! But they'd build the whole thing around you, and they called me three times today." }], do: [{ persona: "me", by: 4 }] },
    ],
  },
  {
    id: "nfl.pro.signed-fa", kind: "feed", stage: ["pro"], sport: "nfl", from: "anon", rank: 1,
    if: [{ fact: "team", within: 1 }, { count: "freeagent", gte: 1 }],
    beats: [
      { who: "anon", t: "{team} just signed {name} and i already bought the jersey. and the slippers" },
      { who: "anon", t: "there are slippers?" },
      { who: "anon", t: "there are slippers. they were right there on the page and i was very emotional" },
    ],
    do: [{ followers: 10 }],
  },
  {
    id: "nfl.pro.resigned", kind: "scene", stage: ["pro"], sport: "nfl", from: "owner", place: "office", rank: 2,
    if: [{ fact: "contract", within: 1 }, { noFact: "freeagent", within: 2 }, { count: "contract", gte: 2 }],
    beats: [
      { who: "narrator", t: "You sign in the owner's office. There's a whole wall of footballs, and in the middle of it a framed photo of a fish." },
      { who: "owner", t: "You're looking at my bass! Everybody does. I caught that in 1994. I probably shouldn't say this, but I like it better than most of those footballs." },
    ],
    choices: [
      { id: "fish", t: "\"How big was it?\"", then: [{ who: "owner", t: "Four pounds, eleven ounces! It took me forty minutes to get it in the boat. I've gone back to that lake every summer since, and nothing." }], do: [{ rel: "owner", by: 10 }] },
      { id: "sign", t: "\"Thank you for this.\"", then: [{ who: "owner", t: "No, thank you. I mean it, I'm glad you're staying. Now go win me something so I can take one of these footballs down." }], do: [{ rel: "owner", by: 5 }] },
    ],
  },
  {
    id: "nfl.pro.contract-agent-call", kind: "call", stage: ["pro"], sport: "nfl", from: "agent", rank: 1, title: "Agent",
    if: [{ fact: "contract", within: 1 }, { count: "contract", gte: 2 }, { persona: "me", gte: 20 }],
    beats: [
      { who: "agent", t: "Hey, before you post anything about the deal: please don't post the number. Post something you love. A dog, a sandwich, your family, I don't care." },
    ],
    choices: [
      { id: "sandwich", t: "Post a sandwich", then: [{ who: "narrator", t: "It's a very good sandwich. It gets more likes than the signing did." }], do: [{ followers: 8 }, { persona: "brand", by: 3 }] },
      { id: "parent", t: "Post a photo of {parent}", then: [{ who: "parent", t: "Take that down, I look tired! ...How many people liked it? Well, okay. Leave it up, then." }], do: [{ rel: "parent", by: 8 }, { followers: 6 }] },
      { id: "number", t: "Post the number", then: [{ who: "agent", t: "You posted the number. Okay. Your cousins are all going to call you now, you know that, right?" }], do: [{ persona: "me", by: 8 }, { persona: "loud", by: 6 }, { followers: 12 }] },
    ],
  },
  {
    id: "nfl.pro.starter-named", kind: "text", stage: ["pro"], sport: "nfl", from: "coach", rank: 2,
    if: [{ fact: "starter", within: 1 }],
    beats: [
      { who: "coach", t: "The depth chart goes up at 4 and you're starting. I wanted you to know before the other guys see it, so you've got time to calm down." },
    ],
    choices: [
      { id: "face", t: "I'm calm, coach.", then: [{ who: "coach", t: "Good. I wasn't, my first time. I dropped my phone in a sink." }], do: [{ rel: "coach", by: 6 }, { badge: "ice", xp: 4 }] },
      { id: "vet", t: "How's the guy I passed taking it?", then: [{ who: "coach", t: "I told him first. He was quiet for a bit, then he asked if you knew yet. Go talk to him, he's all right." }], do: [{ rel: "coach", by: 7 }, { badge: "leader", xp: 5 }] },
    ],
  },
  {
    id: "nfl.pro.benched", kind: "scene", stage: ["pro"], sport: "nfl", from: "mentor", place: "locker", rank: 2,
    if: [{ fact: "benched", within: 1 }],
    beats: [
      { who: "narrator", t: "{mentor} has moved a chair over to your locker and is eating sunflower seeds out of a coffee cup." },
      { who: "mentor", t: "It happened to me three times, you know. I got it back twice. The third time I was mad about it and started coming in late, and that was that. So don't do that one." },
    ],
    choices: [
      { id: "first", t: "What time do you get here?", then: [{ who: "mentor", t: "Ten to six. It's just me and the security guard, and I hear a lot about tomatoes. You should come, it's nice." }], do: [{ rel: "mentor", by: 9 }, { points: 1 }] },
      { id: "mad", t: "I didn't play bad enough to lose it.", then: [{ who: "mentor", t: "Maybe not. But he's been playing good too, I've been watching. It's not always about you. You want some seeds?" }], do: [{ rel: "mentor", by: 4 }, { persona: "me", by: 4 }] },
    ],
  },
  {
    id: "nfl.pro.backup-again", kind: "text", stage: ["pro"], sport: "nfl", from: "friend", rank: 1,
    if: [{ fact: "benched", within: 3 }, { flag: "said.no-backup" }],
    beats: [
      { who: "friend", t: "remember signing day, when you said you'd never be a backup again" },
      { who: "friend", t: "i'm not trying to be mean!! i just found the video and you look so young" },
    ],
    choices: [
      { id: "send", t: "Send me the video", then: [{ who: "friend", t: "sending it. you're wearing that awful chain. hey, are you okay though? you want me to come over?" }], do: [{ rel: "friend", by: 9 }] },
      { id: "delete", t: "Delete that video", then: [{ who: "friend", t: "no way. i'm showing it at your wedding" }], do: [{ rel: "friend", by: 5 }, { persona: "loud", by: 3 }] },
    ],
  },

  // ------------------------------------------------------------ pro games
  {
    id: "nfl.pro.first-game", kind: "scene", stage: ["pro"], sport: "nfl", from: "parent", place: "tunnel", rank: 3,
    if: [{ count: "game.win", lte: 1, season: true }, { count: "game.loss", lte: 1, season: true }, { fact: "stage", is: "pro", within: 6 }, { last: "won", gte: 0 }],
    beats: [
      { who: "narrator", t: "After the game the families wait in a hallway that smells like popcorn. {parent} is holding a homemade sign, folded up small." },
      { who: "parent", t: "I made a sign, but I didn't hold it up. The people next to me had such a nice one, with glitter, and I got shy." },
    ],
    choices: [
      { id: "unfold", t: "Unfold the sign", then: [{ who: "narrator", t: "It's your name and a heart, in marker. The last letters are tiny, because they ran out of room." }], do: [{ rel: "parent", by: 12 }, { flag: "sign.kept", is: true }] },
      { id: "next", t: "\"Hold it up next week.\"", then: [{ who: "parent", t: "Next week? Okay. Then I'm making a better one, though. Do you know where people buy glitter?" }], do: [{ rel: "parent", by: 8 }] },
    ],
  },
  {
    id: "nfl.pro.qb-300", kind: "headline", stage: ["pro"], sport: "nfl", from: "writer", rank: 1,
    title: "{s:pyd} yards and a quarterback who looked older than he is",
    if: [{ pos: ["QB"] }, { last: "pyd", gte: 320 }, { last: "won", gte: 1 }],
    beats: [
      { who: "writer", t: "The third-down throw everybody will talk about came late in the game against {theopp}. The one the coaches will talk about came earlier, a throwaway on second down that didn't look like anything at all." },
      { who: "writer", t: "\"That's the one,\" an assistant said afterward, and wouldn't explain." },
    ],
    do: [{ followers: 10 }], again: 70,
  },
  {
    id: "nfl.pro.qb-picks", kind: "show", stage: ["pro"], sport: "nfl", from: "voice", rank: 2,
    title: "Is the young quarterback broken?",
    if: [{ pos: ["QB"] }, { last: "int", gte: 2 }, { last: "won", lte: 0 }],
    beats: [
      { who: "voice", t: "{s:int} interceptions against {theopp}! I'm not saying he's finished. I'm saying he got in a hole today, and then he asked for a shovel!" },
      { who: "voice", t: "Is he the guy for that team? I don't know! I thought I knew last week, and then I watched this game!" },
    ],
    choices: [
      { id: "ignore", t: "Turn it off", then: [{ who: "narrator", t: "You turn it off. Then you turn it back on, just to hear if they're still talking about you. They are." }], do: [{ persona: "loud", by: -3 }] },
      { id: "reply", t: "Post: \"Shovel's in the garage. See you Sunday.\"", then: [{ who: "voice", t: "Did you see this? He answered me! He says the shovel's in the garage! Okay, now I like him. I'm still worried, but I like him!" }], do: [{ persona: "loud", by: 8 }, { followers: 14 }, { flag: "voice.shovel", is: true }] },
    ],
  },
  {
    id: "nfl.pro.rb-workhorse", kind: "scene", stage: ["pro"], sport: "nfl", from: "teammate", place: "training", rank: 1,
    if: [{ pos: ["RB"] }, { last: "car", gte: 24 }],
    beats: [
      { who: "narrator", t: "Monday morning in the cold tub. The right guard has brought a waterproof speaker, and he's playing smooth jazz." },
      { who: "teammate", t: "{s:car} carries, man. I only had to block for them, and I can't bend over. How are you even walking?" },
    ],
    choices: [
      { id: "fine", t: "I feel great.", then: [{ who: "teammate", t: "You do not! I saw you come down those stairs. Sit back down, I'll turn the music up." }], do: [{ wear: -2 }, { rel: "teammate", by: 5 }] },
      { id: "truth", t: "Everything hurts.", then: [{ who: "teammate", t: "Thank you! Everybody in here keeps saying they're fine. Here, take the big towel, I warmed it up." }], do: [{ rel: "teammate", by: 8 }] },
    ],
  },
  {
    id: "nfl.pro.wr-big-day", kind: "group", stage: ["pro"], sport: "nfl", from: "teammate", rank: 1, title: "receivers",
    if: [{ pos: ["WR", "TE"] }, { last: "recyd", gte: 130 }],
    beats: [
      { who: "teammate", t: "{s:rec} catches for {s:recyd} yards!! were you just open all day or what" },
      { who: "teammate", t: "also you buy breakfast now. 100 yards means you feed the whole room, it's the rule" },
    ],
    choices: [
      { id: "buy", t: "Fine, breakfast is on me. The good place", then: [{ who: "teammate", t: "the one with the omelet guy?? ok everybody be nice to him all week" }], do: [{ rel: "teammate", by: 9 }, { badge: "leader", xp: 5 }] },
      { id: "rule", t: "Who made up that rule?", then: [{ who: "teammate", t: "some guy years ago who never got to 100 himself. we never changed it because it's free breakfast" }], do: [{ rel: "teammate", by: 5 }] },
    ],
  },
  {
    id: "nfl.pro.wr-drop-key", kind: "scene", stage: ["pro"], sport: "nfl", from: "coach", place: "locker", rank: 2,
    if: [{ pos: ["WR", "TE", "RB"] }, { last: "drop", gte: 1 }, { last: "won", lte: 0 }, { last: "margin", gte: -7 }],
    beats: [
      { who: "narrator", t: "Nobody in the locker room mentions the drop. They're all being very nice to you, which is worse." },
      { who: "coach", t: "The reporters are coming in, and they're going to ask you about it. You don't have to talk today. If you'd rather not, I'll handle it." },
    ],
    choices: [
      { id: "talk", t: "\"It's okay, I'll talk to them.\"", then: [{ who: "writer", t: "He stayed at his locker until nobody had any more questions. Asked about the drop, he said, \"I have to catch that. Everybody in here knows it, and so do I.\"" }], do: [{ rel: "writer", by: 8 }, { badge: "leader", xp: 6 }] },
      { id: "skip", t: "Go straight to the shower", then: [{ who: "narrator", t: "The next morning the story says you weren't available. {parent} calls and asks if you're eating." }], do: [{ rel: "writer", by: -4 }, { persona: "loud", by: -4 }] },
    ],
  },
  {
    id: "nfl.pro.edge-sack-day", kind: "feed", stage: ["pro"], sport: "nfl", from: "anon", rank: 1,
    if: [{ pos: ["EDGE", "LB"] }, { last: "sack", gte: 2 }],
    beats: [
      { who: "anon", t: "that {oppnick} left tackle is going to be seeing #{num} in his sleep" },
      { who: "anon", t: "somebody check on that tackle. somebody call his mom" },
      { who: "anon", t: "i called her. she said he's not taking calls" },
      { who: "anon", t: "that quarterback spent so much time on the ground he should be paying rent" },
      { who: "anon", t: "{last} has this move where he just walks around the guy. like he's a couch. i've watched it ten times" },
      { who: "anon", t: "my fantasy opponent started the {oppnick} quarterback today. thank you #{num}, thank you so much" },
      { who: "anon", t: "every time he gets a sack he does this tiny nod and i love it" },
      { who: "anon", t: "they showed the {oppnick} line coach on the sideline and he just had his whole face in his hands" },
      { who: "anon", t: "when he lines up out wide everybody in our section stands up. it's awful if you're holding nachos" },
      { who: "anon", t: "can {theopp} just put seven guys on the line next time. is that allowed" },
    ],
    do: [{ followers: 8 }], again: 24,
  },
  {
    id: "nfl.pro.def-pick-six", kind: "scene", stage: ["pro"], sport: "nfl", from: "mentor", place: "locker", rank: 2,
    if: [{ pos: ["CB", "S", "LB"] }, { last: "dtd", gte: 1 }],
    beats: [
      { who: "narrator", t: "{mentor} is holding up a phone to show you a photo. It's a boy of about seven in a jersey with your number on it." },
      { who: "mentor", t: "That's my nephew. His own uncle plays in this league, and he asks for YOUR jersey. Anyway, he saw the touchdown, and I had to promise I'd tell you." },
    ],
    choices: [
      { id: "sign", t: "Sign something for the nephew", then: [{ who: "mentor", t: "Oh, man, he's going to sleep with this. Thank you. He's still my nephew, though, tell him that." }], do: [{ rel: "mentor", by: 10 }] },
      { id: "video", t: "Record a video for him", then: [{ who: "mentor", t: "He's watched it nineteen times. My sister wants to know if you do bedtimes, too." }], do: [{ rel: "mentor", by: 10 }, { followers: 4 }] },
    ],
  },
  {
    id: "nfl.pro.db-torched", kind: "show", stage: ["pro"], sport: "nfl", from: "voice", rank: 1,
    title: "Somebody check on the cornerback",
    if: [{ pos: ["CB", "S"] }, { last: "allow", gte: 8 }],
    beats: [
      { who: "voice", t: "{s:allow} catches! On one guy! I counted them twice, because I thought I'd made a mistake! He wasn't covering people today, he was walking them to their seats!" },
      { who: "voice", t: "Now listen, I've seen corners have a day like this and be great the next week. I've also seen the other thing. So I'll be watching on Sunday, and so will every receiver in this league." },
    ],
    do: [{ followers: 3 }],
  },
  {
    id: "nfl.pro.close-win", kind: "scene", stage: ["pro"], sport: "nfl", from: "coach", place: "locker", rank: 1,
    if: [{ last: "won", gte: 1 }, { last: "margin", lte: 3 }, { last: "grade", gte: 72 }],
    beats: [
      { who: "narrator", t: "{coach} has the game ball. There's always a speech with it, and it's always a little too long. Tonight there isn't one." },
      { who: "coach", t: "I had a whole thing ready about him, but he turns red when I do that, and I'm tired. So, here. Catch." },
    ],
    choices: [
      { id: "line", t: "Hand it to the long snapper", then: [{ who: "narrator", t: "The long snapper holds it like somebody handed him a baby. \"Me?\" he says. The whole room goes crazy." }], do: [{ rel: "teammate", by: 12 }, { badge: "leader", xp: 8 }] },
      { id: "keep", t: "Keep it", then: [{ who: "narrator", t: "At home you put it on the shelf next to the one from high school. They're not even the same color anymore." }], do: [{ persona: "me", by: 3 }] },
    ],
  },
  {
    id: "nfl.pro.blowout-loss", kind: "scene", stage: ["pro"], sport: "nfl", from: "mentor", place: "bus", rank: 1,
    if: [{ last: "margin", lte: -21 }],
    beats: [
      { who: "narrator", t: "Nobody's talking on the flight home. A flight attendant is trying to give pretzels to a plane full of men who don't want pretzels." },
      { who: "mentor", t: "Take the pretzels. I'm serious, take two. You're not hungry now, but you will be at two in the morning, and everything's closed." },
    ],
    choices: [
      { id: "eat", t: "Eat the pretzels", then: [{ who: "mentor", t: "There you go. See, one thing went right today. Are you going to eat the other bag?" }], do: [{ rel: "mentor", by: 7 }, { wear: -1 }] },
      { id: "film", t: "Watch the game on the plane", then: [{ who: "mentor", t: "Oh, don't do that now. You'll just sit there and get mad, and I'm the one sitting next to you. Look at it tomorrow, I'll look at it with you." }], do: [{ badge: "film", xp: 4 }] },
    ],
  },
  {
    id: "nfl.pro.rival-team", kind: "headline", stage: ["pro"], sport: "nfl", from: "writer", rank: 1,
    title: "Division week, and a player who looks at home in it",
    if: [{ last: "grade", gte: 82 }, { last: "won", gte: 1 }, { count: "game.win", gte: 4, season: true }],
    beats: [
      { who: "writer", t: "There were moments against {theopp} when he seemed to know where the play was going before the people running it did." },
      { who: "writer", t: "\"He's annoying,\" said an opposing linebacker afterward, meaning it as high praise. Then he said it again, meaning it less as praise." },
    ],
    do: [{ followers: 9 }], again: 70,
  },
  {
    id: "nfl.pro.record", kind: "scene", stage: ["pro"], sport: "nfl", from: "writer", place: "press", rank: 2,
    if: [{ fact: "record", within: 1 }],
    beats: [
      { who: "narrator", t: "{t:record}. A man from the league comes over in white gloves to take the ball. He's very polite, but he's taking it." },
      { who: "writer", t: "I called the player who had the record before you. All I got back was one word: \"Finally.\"" },
    ],
    choices: [
      { id: "glove", t: "Shake the glove man's hand", then: [{ who: "narrator", t: "\"Oh!\" he says. He has to take the glove off first. \"Nineteen years I've been doing this. Nobody ever does that.\"" }], do: [{ followers: 10 }, { persona: "me", by: -3 }] },
      { id: "finally", t: "\"Finally? What does he mean?\"", then: [{ who: "writer", t: "I asked him that too. He's had people calling him about it for eleven years, every time somebody gets close. He said now they can call you." }], do: [{ rel: "writer", by: 6 }] },
    ],
  },
  {
    id: "nfl.pro.allpro", kind: "text", stage: ["pro"], sport: "nfl", from: "posCoach", rank: 2,
    if: [{ fact: "allpro", within: 2 }],
    beats: [
      { who: "posCoach", t: "ALL-PRO! I just saw the list. I'm so proud of you. I also still have the video of you getting hit in the face with a tennis ball on day one" },
    ],
    choices: [
      { id: "send", t: "Send me that video", then: [{ who: "posCoach", t: "Not a chance. I'm saving it for when you get full of yourself" }], do: [{ rel: "posCoach", by: 10 }] },
      { id: "thanks", t: "I still do that tennis ball drill, you know", then: [{ who: "posCoach", t: "You do?? Okay, now I have to go sit in my car for a minute. Don't tell anybody I said that" }], do: [{ rel: "posCoach", by: 12 }] },
    ],
  },
  {
    id: "nfl.pro.mvp", kind: "scene", stage: ["pro"], sport: "nfl", from: "parent", place: "stage", rank: 3,
    if: [{ fact: "mvp", within: 2 }],
    beats: [
      { who: "narrator", t: "Backstage at the awards there's a table full of snacks. {parent} has already put four granola bars away for later." },
      { who: "parent", t: "I'm not going to cry. I did it in the car already, so that's over with. Is my face okay?" },
    ],
    choices: [
      { id: "granola", t: "Take a granola bar too", then: [{ who: "parent", t: "Put that back! ...No, wait, take the one with chocolate. They said it's all free." }], do: [{ rel: "parent", by: 10 }] },
      { id: "speech", t: "\"What should I say up there?\"", then: [{ who: "parent", t: "Just say thank you and don't forget anybody. You don't have to say anything about me. I mean, you could say one thing." }], do: [{ rel: "parent", by: 12 }, { followers: 10 }] },
    ],
  },
  {
    id: "nfl.pro.pro-bowl", kind: "group", stage: ["pro"], sport: "nfl", from: "teammate", rank: 1, title: "team",
    if: [{ fact: "allstar", within: 2 }, { count: "allstar", lte: 1 }],
    beats: [
      { who: "teammate", t: "PRO BOWL!!!" },
      { who: "teammate", t: "they give you a robe. it's in the gift bag, my old roommate went once. i need to see you in that robe" },
    ],
    choices: [
      { id: "robe", t: "Send a picture in the robe", then: [{ who: "teammate", t: "you look like somebody's rich uncle. this is the best day of my career and i'm not even there" }], do: [{ rel: "teammate", by: 8 }, { followers: 6 }] },
      { id: "line", t: "I'm asking if I can bring the whole line", then: [{ who: "teammate", t: "they're never going to say yes to that. the guys are packing anyway" }], do: [{ rel: "teammate", by: 10 }, { badge: "leader", xp: 6 }] },
    ],
  },
  {
    id: "nfl.pro.title", kind: "scene", stage: ["pro"], sport: "nfl", from: "mentor", place: "field", rank: 3,
    if: [{ fact: "title", is: "pro", within: 1 }],
    beats: [
      { who: "narrator", t: "The confetti is coming down so thick that you can't see the other end of the field. It sticks to everything." },
      { who: "mentor", t: "Fourteen years. You know I'd kind of stopped thinking about it? I had a whole answer ready, for when people asked if it bothered me. I don't need it now!" },
    ],
    choices: [
      { id: "hug", t: "Hug him and don't let go first", then: [{ who: "narrator", t: "He doesn't let go first either. Somebody takes a picture, and that's the one they put in the paper." }], do: [{ rel: "mentor", by: 15 }] },
      { id: "trophy", t: "Hand him the trophy before anyone else", then: [{ who: "mentor", t: "What are you doing? You're supposed to give it to... no, no, I've got it. I've got it. It's heavy!" }], do: [{ rel: "mentor", by: 12 }, { badge: "leader", xp: 10 }] },
    ],
  },
  {
    id: "nfl.pro.playoff-exit", kind: "scene", stage: ["pro"], sport: "nfl", from: "coach", place: "locker", rank: 2,
    if: [{ last: "won", lte: 0 }, { count: "game.win", gte: 10, season: true }, { fact: "game.loss", within: 1 }],
    beats: [
      { who: "narrator", t: "The next morning everybody's packing. There's a trash bag for each locker, with a name on it." },
      { who: "coach", t: "Come on in, sit. I've got ten minutes with everybody today. I'm sick about it too. Is there anything you want to ask me?" },
    ],
    choices: [
      { id: "better", t: "What do I need to get better at?", then: [{ who: "coach", t: "The fourth quarter. When it's close, you try to do something special, and I just need the normal thing. We'll work on that. Go get some rest first." }], do: [{ rel: "coach", by: 8 }, { points: 1 }] },
      { id: "role", t: "Am I going to be here next year?", then: [{ who: "coach", t: "That's not only up to me, I wish it was. But they asked me what I want, and I said I want you here." }], do: [{ rel: "coach", by: 5 }] },
    ],
  },
  {
    id: "nfl.pro.losing-season", kind: "headline", stage: ["pro"], sport: "nfl", from: "writer", rank: 1,
    title: "A season going nowhere, and the one player still playing like it matters",
    if: [{ count: "game.loss", gte: 9, season: true }, { last: "grade", gte: 70 }],
    beats: [
      { who: "writer", t: "Late in the fourth quarter, with the stadium mostly empty and the result settled, {last} sprinted forty yards downfield to make a tackle on a play that didn't count because of a penalty." },
      { who: "writer", t: "It is a small thing to write about. It's the only thing from this season anyone in that building wants to talk about." },
    ],
    do: [{ badge: "leader", xp: 5 }],
  },
  {
    id: "nfl.pro.clinch", kind: "group", stage: ["pro"], sport: "nfl", from: "teammate", rank: 1, title: "team",
    if: [{ count: "game.win", gte: 11, season: true }, { last: "won", gte: 1 }],
    beats: [
      { who: "teammate", t: "PLAYOFFS!!!!" },
      { who: "teammate", t: "the equipment guys already made t-shirts. they spelled it \"playofs\". we're all wearing them" },
    ],
    choices: [
      { id: "wear", t: "I'm wearing mine to the press conference", then: [{ who: "teammate", t: "PLEASE do. ask if they have any questions about the playofs" }], do: [{ rel: "teammate", by: 7 }, { persona: "loud", by: 3 }] },
      { id: "calm", t: "Tonight we celebrate, tomorrow we work", then: [{ who: "teammate", t: "yes coach. sorry coach. (ok but he's right, i have to be up at 6)" }], do: [{ badge: "leader", xp: 6 }] },
    ],
  },
  {
    id: "nfl.pro.injury", kind: "scene", stage: ["pro"], sport: "nfl", from: "mentor", place: "training", rank: 2,
    if: [{ fact: "injury", within: 1 }],
    beats: [
      { who: "narrator", t: "There's a whiteboard in the training room with everybody who's hurt, and next to each name the day they're supposed to be back. Yours is new." },
      { who: "mentor", t: "{v:injury}, huh? I had that. The first week you're just bored. The second week it stops hurting, and that's when guys do something dumb." },
    ],
    choices: [
      { id: "listen", t: "What's the dumb thing?", then: [{ who: "mentor", t: "I ran sprints in the parking lot at night so nobody'd see me. A trainer was sitting in her car, eating a burrito. She saw me." }], do: [{ rel: "mentor", by: 7 }, { wear: -2 }] },
      { id: "film", t: "I'll be in the film room, then.", then: [{ who: "mentor", t: "Good. Sit in the back, the chairs are better. You do learn a lot in there when you can't do anything else." }], do: [{ badge: "film", xp: 8 }] },
    ],
  },
  {
    id: "nfl.pro.injury-return", kind: "feed", stage: ["pro"], sport: "nfl", from: "anon", rank: 1,
    if: [{ fact: "return", within: 1 }],
    beats: [
      { who: "anon", t: "{last} was back at practice today and moving fine. everybody can breathe now" },
      { who: "anon", t: "i'm a {team} fan. i don't know how to do that" },
    ],
    do: [{ followers: 4 }],
  },
  {
    id: "nfl.pro.wear-body", kind: "scene", stage: ["pro"], sport: "nfl", from: "mentor", place: "locker", rank: 1,
    if: [{ me: "wear", gte: 60 }, { me: "age", gte: 27 }],
    beats: [
      { who: "narrator", t: "Getting ready for practice used to take you twenty minutes. Now it takes forty, and your knees make a noise on the stairs." },
      { who: "mentor", t: "Was that you? That noise? Oh, welcome to the club! Mine's been doing that since I was your age. You should hear me get out of a car." },
    ],
    choices: [
      { id: "rest", t: "Take the Wednesday off", then: [{ who: "mentor", t: "Smart. I used to feel guilty about that. Then I noticed I could walk on Sundays." }], do: [{ wear: -4 }, { rel: "mentor", by: 4 }] },
      { id: "push", t: "Push through it", then: [{ who: "mentor", t: "Yeah, that's what I always did, too. I also can't tie my own shoes before nine in the morning. Think about it, okay?" }], do: [{ badge: "iron", xp: 6 }, { wear: 2 }] },
    ],
  },

  // ------------------------------------------------------------ late career
  {
    id: "nfl.pro.rookie-asks", kind: "scene", stage: ["pro"], sport: "nfl", from: "rookie", place: "locker", rank: 2,
    if: [{ me: "age", gte: 29 }, { count: "allstar", gte: 1 }],
    beats: [
      { who: "narrator", t: "The rookie at the next locker is trying to hide a rolled-up poster behind his bag. You can see half of your own face on it." },
      { who: "rookie", t: "Hi. Sorry. Can I ask you something? It's not about football. How do you get your cleats not to smell? Because mine are really bad." },
    ],
    choices: [
      { id: "tip", t: "\"Put a dryer sheet in them.\"", then: [{ who: "rookie", t: "That's it? A dryer sheet? Oh man. I have to call my mom, she's been making me keep them outside." }], do: [{ rel: "rookie", by: 10 }, { badge: "mentor", xp: 8 }] },
      { id: "poster", t: "\"What's the poster?\"", then: [{ who: "rookie", t: "It's, um. It was in my room. In middle school. I don't know why I brought it. I'm going to go stand over there now." }], do: [{ rel: "rookie", by: 6 }, { badge: "mentor", xp: 5 }, { flag: "poster", is: true }] },
    ],
  },
  {
    id: "nfl.pro.poster-signed", kind: "scene", stage: ["pro"], sport: "nfl", from: "rookie", place: "locker", rank: 1,
    if: [{ flag: "poster" }, { after: "nfl.pro.rookie-asks", gap: 6 }],
    beats: [
      { who: "narrator", t: "The rookie's locker is open. He's taped the poster up on the inside of the door, where he thinks you won't see it." },
    ],
    choices: [
      { id: "sign", t: "Sign it while he's in the shower", then: [{ who: "narrator", t: "You hear him find it from across the room. \"No way,\" he says, to nobody. The next morning he's in before you are." }], do: [{ rel: "rookie", by: 12 }, { badge: "mentor", xp: 10 }] },
      { id: "leave", t: "Leave it alone", then: [{ who: "narrator", t: "He catches you looking at it. You both start talking about the weather at the same time." }], do: [{ rel: "rookie", by: 3 }] },
    ],
  },
  {
    id: "nfl.pro.mentor-retires", kind: "scene", stage: ["pro"], sport: "nfl", from: "mentor", place: "locker", rank: 2,
    if: [{ me: "age", gte: 25 }, { count: "game.win", gte: 20 }, { rel: "mentor", gte: 15 }],
    beats: [
      { who: "narrator", t: "{mentor} is putting everything from the locker into a box. It's the middle of the week, and nobody does that unless they're done." },
      { who: "mentor", t: "Yeah. It's time, I couldn't get out of bed on Monday. I'm leaving you the cactus. And you get my chair, it's the only good one in here." },
    ],
    choices: [
      { id: "chair", t: "Sit in the chair", then: [{ who: "mentor", t: "Right? Isn't that a good chair? I stole it from the coaches' office my second year. Don't tell them." }], do: [{ rel: "mentor", by: 10 }, { flag: "good.chair", is: true }] },
      { id: "stay", t: "\"One more year. Come on.\"", then: [{ who: "mentor", t: "You know I said that to myself three years in a row? I'd love to. I just can't, my knees won't do it. Take the chair, okay?" }], do: [{ rel: "mentor", by: 8 }] },
    ],
  },
  {
    id: "nfl.pro.speed-gone", kind: "scene", stage: ["pro"], sport: "nfl", from: "posCoach", place: "field", rank: 2,
    if: [{ me: "age", gte: 31 }, { last: "grade", lte: 55 }],
    beats: [
      { who: "narrator", t: "You all wear a tracker under your pads. This week your top speed is the slowest it has ever been." },
      { who: "posCoach", t: "You saw the number, huh? It happens to everybody around your age. The good ones just start a step sooner, so nobody notices they're a step slower." },
    ],
    choices: [
      { id: "early", t: "Show me how to start sooner.", then: [{ who: "posCoach", t: "Yeah? Great. Come by my office, I've already pulled some plays. I think we can get you a couple more years out of this." }], do: [{ badge: "film", xp: 10 }, { rel: "posCoach", by: 8 }] },
      { id: "vest", t: "That tracker's wrong.", then: [{ who: "posCoach", t: "I hoped so too, so I had them check it twice. I'm sorry. I didn't like it any more than you do." }], do: [{ persona: "me", by: 4 }] },
    ],
  },
  {
    id: "nfl.pro.last-contract", kind: "call", stage: ["pro"], sport: "nfl", from: "agent", rank: 2, title: "Agent",
    if: [{ me: "age", gte: 32 }, { fact: "contract", within: 2 }],
    beats: [
      { who: "agent", t: "Okay, I got it. It's one year. They want a one-year deal, and I could've fought for two, but I don't think you'd have enjoyed the second one." },
      { who: "agent", t: "I know how that sounds. But you still get a whole season, and you know it might be the last one. Most of my guys never got to know that." },
    ],
    choices: [
      { id: "write", t: "Then let's make it a good one.", then: [{ who: "agent", t: "Oh, I like that. Yeah. Okay, I was scared to make this call, and now I'm in a great mood." }], do: [{ rel: "agent", by: 10 }] },
      { id: "two", t: "I wanted two.", then: [{ who: "agent", t: "I know you did. But you'd be playing that second one at thirty-five, and I'd be the one who has to call and tell you to stop. I don't want to make that call." }], do: [{ rel: "agent", by: 4 }] },
    ],
  },
  {
    id: "nfl.pro.kid-jersey", kind: "feed", stage: ["pro"], sport: "nfl", from: "anon", rank: 1,
    if: [{ me: "age", gte: 30 }, { count: "game.win", gte: 30 }],
    beats: [
      { who: "anon", t: "took my kid to the game in my old #{num} jersey, i bought it the year he was born. it goes down to his ankles" },
      { who: "anon", t: "{last} POINTED at him in warmups. he hasn't stopped talking since. it's 11 pm" },
    ],
    do: [{ followers: 6 }],
  },
  {
    id: "nfl.pro.retire-question", kind: "press", stage: ["pro"], sport: "nfl", from: "writer", place: "press", rank: 1,
    if: [{ me: "age", gte: 33 }, { last: "won", gte: 0 }],
    beats: [
      { who: "writer", t: "I'm sorry, but I have to ask, and nobody else wants to. Have you thought about when you'll stop?" },
    ],
    choices: [
      { id: "honest", t: "\"Every day. I just don't know yet.\"", then: [{ who: "writer", t: "Thank you. I thought you'd walk out on me. I've been nervous about that one since breakfast." }], do: [{ rel: "writer", by: 10 }] },
      { id: "no", t: "\"Ask me in ten years.\"", then: [{ who: "writer", t: "In ten years I'll be the one who's retired! Okay, okay. I'll put you down for not yet." }], do: [{ persona: "loud", by: 5 }] },
      { id: "laugh", t: "\"Somebody had to ask.\"", then: [{ who: "writer", t: "We drew straws in the parking lot, and I lost. I really am sorry." }], do: [{ rel: "writer", by: 5 }] },
    ],
  },
  {
    id: "nfl.pro.last-home-game", kind: "scene", stage: ["pro"], sport: "nfl", from: "parent", place: "tunnel", rank: 2,
    if: [{ me: "age", gte: 34 }, { count: "game.win", gte: 40 }],
    beats: [
      { who: "narrator", t: "Nobody has announced anything, but the crowd seems to know. It's quieter than usual during warmups, and they're all watching you." },
      { who: "parent", t: "I brought the old sign, from your very first game. I was too shy to hold it up back then. Today I'm holding it up, I don't care who's next to me." },
    ],
    choices: [
      { id: "hold", t: "\"Hold it up high.\"", then: [{ who: "narrator", t: "During the anthem you find it in the stands. The marker has faded, but you can still read your name, and the heart." }], do: [{ rel: "parent", by: 15 }] },
      { id: "keep", t: "\"Keep it for the next one.\"", then: [{ who: "parent", t: "Honey, I've been keeping it since you were a rookie. I'm not waiting for the next one, I'm holding it up." }], do: [{ rel: "parent", by: 10 }] },
    ],
  },
];
