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
      { who: "narrator", t: "All-star week. Every scout in the stands wears the same quarter-zip in a different color, and every one of them writes with the same tiny pencil." },
      { who: "narrator", t: "After the game, a man in a gray quarter-zip asks you to spell your last name. He has it right already. He wants to see if you'll correct him." },
    ],
    choices: [
      { id: "spell", t: "Spell it out, slowly", then: [{ who: "narrator", t: "He writes a small check mark next to it. You'll never know what the check mark was for." }], do: [{ persona: "loud", by: -3 }] },
      { id: "right", t: "\"You had it right.\"", then: [{ who: "narrator", t: "He smiles for the first time all week and puts the pencil behind his ear." }], do: [{ badge: "ice", xp: 6 }] },
    ],
  },
  {
    id: "nfl.predraft.showcase-quiet", kind: "text", stage: ["predraft"], sport: "nfl", from: "posCoach", rank: 1,
    if: [{ fact: "game.big", is: "showcase", within: 1 }, { last: "grade", lte: 50 }],
    beats: [
      { who: "posCoach", t: "All-star games are practices with a scoreboard. The scouts know that." },
      { who: "posCoach", t: "What they don't know yet is what you're like the week after a bad one. So show them that." },
    ],
    choices: [
      { id: "week", t: "What does a good week after look like?", then: [{ who: "posCoach", t: "Same time in the building. Same face. Nobody should be able to tell what happened Saturday." }], do: [{ rel: "posCoach", by: 7 }, { badge: "ice", xp: 6 }] },
      { id: "fine", t: "It was a bad day, not a bad player.", then: [{ who: "posCoach", t: "Say that in the interviews. Word for word. They'll write it down." }], do: [{ persona: "loud", by: 3 }] },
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
      { who: "narrator", t: "The hotel gym at 6 a.m. Your agent is on the treadmill next to you in dress shoes, because he walked down to talk and forgot he'd changed." },
      { who: "agent", t: "Here's the thing nobody says out loud. Pro day is a second chance, and teams pretend it isn't. We'll pretend with them." },
    ],
    choices: [
      { id: "again", t: "I want to run again at pro day.", then: [{ who: "agent", t: "Great. I'll make the calls. Get off the treadmill, you'll want your legs." }], do: [{ rel: "agent", by: 6 }, { points: 1 }] },
      { id: "tape", t: "Tell them to watch the tape.", then: [{ who: "agent", t: "They will. I'll make sure it's the good tape. Let's think about the third game, the one with the rain." }], do: [{ rel: "agent", by: 4 }, { badge: "film", xp: 4 }] },
    ],
  },
  {
    id: "nfl.predraft.interview-room", kind: "interview", stage: ["predraft"], sport: "nfl", from: "gm", place: "office", rank: 1,
    if: [{ fact: "interview", within: 1 }, { count: "interview", lte: 1 }],
    beats: [
      { who: "narrator", t: "A hotel suite with the bed taken out. Nine men around a table, one empty chair, a whiteboard with a single question already written on it." },
      { who: "gm", t: "Draw us the last play you got wrong. Not the one you're most proud of. The one you got wrong." },
    ],
    choices: [
      { id: "draw", t: "Draw it, every player, every route", then: [{ who: "gm", t: "You put the backside safety in. Nobody puts the backside safety in. Sit down, take a water." }], do: [{ badge: "film", xp: 10 }, { persona: "me", by: -3 }] },
      { id: "talk", t: "Talk them through it without the marker", then: [{ who: "narrator", t: "Two of them stop writing to listen. The general manager keeps writing." }], do: [{ persona: "loud", by: 4 }] },
      { id: "right", t: "\"I'd draw it, but I didn't get it wrong.\"", then: [{ who: "gm", t: "Okay. That's an answer. Thank you for coming in." }], do: [{ persona: "me", by: 8 }, { persona: "loud", by: 5 }] },
    ],
  },
  {
    id: "nfl.predraft.interview-odd", kind: "interview", stage: ["predraft"], sport: "nfl", from: "gm", place: "office", rank: 1,
    if: [{ fact: "interview", within: 1 }, { count: "interview", gte: 2 }],
    beats: [
      { who: "narrator", t: "This team only asks one question, and it isn't about football." },
      { who: "gm", t: "You've got a free Tuesday in the season. No practice, no meetings. What do you do?" },
    ],
    choices: [
      { id: "film", t: "\"Watch film until I'm bored, then watch more.\"", then: [{ who: "gm", t: "Everybody says that. You might mean it." }], do: [{ badge: "film", xp: 5 }] },
      { id: "home", t: "\"Drive home and eat my parent's food.\"", then: [{ who: "gm", t: "Huh. Second time I've heard that today. The other guy's in the league ten years now." }], do: [{ rel: "parent", by: 5 }, { persona: "me", by: -3 }] },
      { id: "nothing", t: "\"Absolutely nothing. I sleep.\"", then: [{ who: "narrator", t: "One of the coaches laughs out loud. The general manager writes something and underlines it twice." }], do: [{ wear: -1 }, { persona: "loud", by: 3 }] },
    ],
  },
  {
    id: "nfl.predraft.agent-pick", kind: "scene", stage: ["predraft"], sport: "nfl", from: "agent", place: "home", rank: 2,
    if: [{ fact: "agent", within: 1 }],
    beats: [
      { who: "narrator", t: "{agent} is at your kitchen table with a folder thicker than your playbook. {parent} has offered coffee four times." },
      { who: "agent", t: "Page six is the one everybody skips. Read page six. It's the part where I explain what I get if you get hurt." },
    ],
    choices: [
      { id: "six", t: "Read page six out loud", then: [{ who: "parent", t: "Read it again. Slower." }, { who: "agent", t: "Good. I like a parent who reads page six." }], do: [{ rel: "parent", by: 6 }, { rel: "agent", by: 5 }] },
      { id: "sign", t: "Sign without reading", then: [{ who: "agent", t: "Don't ever do that again. With anybody. Including me. Especially me." }], do: [{ rel: "agent", by: 3 }, { persona: "loud", by: 3 }] },
      { id: "why", t: "Why are you telling me to read it?", then: [{ who: "agent", t: "Because the other two agents you met won't. Let's think about what that tells you." }], do: [{ rel: "agent", by: 8 }] },
    ],
  },
  {
    id: "nfl.predraft.mock-up", kind: "feed", stage: ["predraft"], sport: "nfl", from: "anon", rank: 1,
    if: [{ fact: "combine", within: 3 }, { me: "ovr", gte: 72 }],
    beats: [
      { who: "anon", t: "the mock drafts have {last} going everywhere from 8 to 40 which means nobody knows anything and I love it" },
      { who: "anon", t: "my team needs a guy at his spot like I need a raise. which is a lot" },
      { who: "anon", t: "watched one game of his and I'm already emotionally attached" },
    ],
    do: [{ followers: 6 }],
  },
  {
    id: "nfl.predraft.workout", kind: "scene", stage: ["predraft"], sport: "nfl", from: "posCoach", place: "field", rank: 1,
    if: [{ fact: "agent", within: 3 }, { count: "interview", gte: 2 }],
    beats: [
      { who: "narrator", t: "A private workout on your old practice field. One coach from one team, in a windbreaker, holding a stopwatch he never looks at." },
      { who: "narrator", t: "{posCoach} watches from the fence. He's not allowed to help. He's mouthing the drill to himself anyway." },
    ],
    choices: [
      { id: "wave", t: "Wave him over when it's done", then: [{ who: "posCoach", t: "Don't wave at me, they'll think I'm your dad. You did fine. You did better than fine." }], do: [{ rel: "posCoach", by: 9 }] },
      { id: "extra", t: "Ask the coach for one more rep", then: [{ who: "narrator", t: "He looks at the stopwatch for the first time. \"One more,\" he says. He writes something down after." }], do: [{ persona: "loud", by: 3 }, { badge: "ice", xp: 4 }] },
    ],
  },

  // ------------------------------------------------------------ draft night
  {
    id: "nfl.pro.the-call", kind: "call", stage: ["pro"], sport: "nfl", from: "gm", rank: 3, title: "Unknown number",
    if: [{ fact: "draft.pick", within: 1 }, { fact: "draft.round", lte: 2 }],
    beats: [
      { who: "narrator", t: "The phone rings face down on the table and everyone in the room stops talking at once, like a power cut." },
      { who: "gm", t: "{first}, it's {gm}. We're about to do something. I want to make sure you want it as much as we do." },
    ],
    choices: [
      { id: "yes", t: "\"Yes, sir. Yes.\"", then: [{ who: "narrator", t: "Behind you, {parent} has both hands over their mouth. Nobody remembers the next thirty seconds." }], do: [{ rel: "gm", by: 10 }, { rel: "parent", by: 8 }] },
      { id: "breathe", t: "Say nothing for a second, then yes", then: [{ who: "gm", t: "Take your time. You've got about forty seconds. We're on the clock." }], do: [{ rel: "gm", by: 6 }, { badge: "ice", xp: 6 }] },
    ],
  },
  {
    id: "nfl.pro.draft-day-three", kind: "scene", stage: ["pro"], sport: "nfl", from: "parent", place: "home", rank: 3,
    if: [{ fact: "draft.pick", within: 1 }, { fact: "draft.round", gte: 4 }],
    beats: [
      { who: "narrator", t: "Day three. The party was two days ago. The chips are stale and the cousins have gone home." },
      { who: "narrator", t: "It's just you, {parent} and a television on mute when your name scrolls across the bottom of the screen, misspelled." },
    ],
    choices: [
      { id: "laugh", t: "Laugh at the spelling", then: [{ who: "parent", t: "They'll learn it. Everybody's going to learn it." }], do: [{ rel: "parent", by: 10 }] },
      { id: "call", t: "Call the friends who left", then: [{ who: "friend", t: "I KNEW IT. I'm driving back. Don't eat the good chips." }], do: [{ rel: "friend", by: 10 }] },
      { id: "quiet", t: "Sit with it a minute", then: [{ who: "narrator", t: "{parent} turns the TV off. Neither of you says anything for a long time. It's a good silence." }], do: [{ rel: "parent", by: 7 }, { persona: "loud", by: -3 }] },
    ],
  },
  {
    id: "nfl.pro.draft-slide", kind: "scene", stage: ["pro"], sport: "nfl", from: "agent", place: "home", rank: 3,
    if: [{ fact: "draft.slide", within: 1 }],
    beats: [
      { who: "narrator", t: "{agent} has been on the porch for an hour making calls with one hand over his other ear." },
      { who: "agent", t: "{v:draft.slide} picks. I'm not going to tell you it doesn't matter. It matters for four years, then it never matters again." },
    ],
    choices: [
      { id: "list", t: "Write down every team that passed", then: [{ who: "agent", t: "Fine. Keep it somewhere you won't find it every day. Once a season is the right amount." }], do: [{ persona: "me", by: 6 }, { flag: "draft.list", is: true }] },
      { id: "ok", t: "Where I went is where I am now.", then: [{ who: "agent", t: "I'm going to quote you to the next ten kids I sign." }], do: [{ rel: "agent", by: 8 }, { badge: "ice", xp: 6 }] },
    ],
  },
  {
    id: "nfl.pro.draft-list-season", kind: "text", stage: ["pro"], sport: "nfl", from: "agent", rank: 1,
    if: [{ flag: "draft.list" }, { last: "grade", gte: 80 }, { last: "won", gte: 1 }],
    beats: [
      { who: "agent", t: "One of the teams on your list just called to ask what your contract looks like in three years." },
      { who: "agent", t: "I told them I'd think about it. Let's think about it in three years." },
    ],
    choices: [
      { id: "cross", t: "Cross one team off the list", then: [{ who: "agent", t: "That's healthy. Keep the paper though." }], do: [{ persona: "me", by: -3 }] },
      { id: "keep", t: "They stay on the list", then: [{ who: "agent", t: "I wasn't going to say it, but good." }], do: [{ persona: "me", by: 4 }] },
    ],
  },
  {
    id: "nfl.pro.draft-rise", kind: "show", stage: ["pro"], sport: "nfl", from: "voice", rank: 2,
    title: "Who got the steal of the first night",
    if: [{ fact: "draft.rise", within: 1 }],
    beats: [
      { who: "voice", t: "I've been saying his name for three weeks and people laughed at me. Who's laughing? Not the teams that passed. They're on the phone with their owners." },
      { who: "voice", t: "I said top half of the draft, they went earlier than that. So I was wrong too. I was wrong in the right direction." },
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
      { who: "narrator", t: "The last pick is announced. The broadcast goes to a panel of men in suits arguing about grades. Your phone is already ringing." },
      { who: "agent", t: "Three teams in four minutes. This is the part nobody shows on TV. Pick the depth chart, not the colors." },
    ],
    choices: [
      { id: "depth", t: "Which one has the thinnest depth chart?", then: [{ who: "agent", t: "That's my client. Give me ninety seconds." }], do: [{ rel: "agent", by: 10 }] },
      { id: "sad", t: "Give me a minute.", then: [{ who: "agent", t: "You've got about four. Then they call the next guy. Take three." }], do: [{ rel: "agent", by: 4 }, { persona: "loud", by: -3 }] },
    ],
  },
  {
    id: "nfl.pro.undrafted-camp", kind: "scene", stage: ["pro"], sport: "nfl", from: "teammate", place: "locker", rank: 2,
    if: [{ fact: "draft.undrafted" }, { fact: "team", within: 3 }, { noFact: "roster.made" }],
    beats: [
      { who: "narrator", t: "Your locker is in the hallway outside the real locker room. It's a folding chair and a hook. The hook has a number on it in Sharpie." },
      { who: "teammate", t: "Hallway guys. I was a hallway guy. Nine years ago. They moved me inside on a Thursday and never told me why." },
    ],
    choices: [
      { id: "how", t: "What did you do on Wednesday?", then: [{ who: "teammate", t: "Covered a punt like it was the last one on earth. It was a preseason game. Nobody was watching. Somebody was watching." }], do: [{ rel: "teammate", by: 9 }, { flag: "punt.lesson", is: true }] },
      { id: "chair", t: "Sit in the folding chair", then: [{ who: "teammate", t: "Good. Get comfortable. Don't get too comfortable." }], do: [{ rel: "teammate", by: 4 }] },
    ],
  },

  // ------------------------------------------------------------ rookie year, money, trades, free agency, cuts
  {
    id: "nfl.pro.rookie-deal", kind: "scene", stage: ["pro"], sport: "nfl", from: "parent", place: "home", rank: 2,
    if: [{ fact: "contract", within: 3 }, { fact: "draft.pick", within: 3 }],
    beats: [
      { who: "narrator", t: "The first check goes to an account {parent} opened for you when you were eight. The bank still has your signature from back then: a big uneven name in pencil." },
      { who: "parent", t: "Don't buy me anything. Buy yourself a mattress. A real one. You're a professional." },
    ],
    choices: [
      { id: "mattress", t: "Buy the mattress", then: [{ who: "parent", t: "Good. Send me a picture of it. Not of you on it. Just the mattress." }], do: [{ rel: "parent", by: 7 }, { wear: -2 }] },
      { id: "folder", t: "Pay off the folder in the closet", if: [{ flag: "folder" }], then: [{ who: "parent", t: "You knew about the folder." }, { who: "narrator", t: "Later you find the empty folder in the recycling. It's been flattened very carefully." }], do: [{ rel: "parent", by: 15 }, { flag: "folder.paid", is: true }] },
      { id: "car", t: "Buy something with an engine", then: [{ who: "parent", t: "Your grandfather drove a car for twenty-two years. I'm just telling you a fact." }], do: [{ persona: "brand", by: 5 }, { followers: 5 }] },
    ],
  },
  {
    id: "nfl.pro.rookie-room", kind: "scene", stage: ["pro"], sport: "nfl", from: "mentor", place: "locker", rank: 2,
    if: [{ fact: "stage", is: "pro", within: 6 }, { count: "game.win", lte: 1, season: true }, { count: "game.loss", lte: 1, season: true }],
    beats: [
      { who: "narrator", t: "{mentor} has the locker next to yours. He keeps a small cactus on the shelf. It's the only living thing in the room besides the players." },
      { who: "mentor", t: "Rookies water it. That's the job. Not too much. Last year's kid drowned the old one and he got cut in October. Not related. Probably." },
    ],
    choices: [
      { id: "water", t: "Ask how much is too much", then: [{ who: "mentor", t: "A capful on Mondays. That's it. You'd be amazed how many guys can't do that." }], do: [{ rel: "mentor", by: 9 }, { flag: "cactus", is: true }] },
      { id: "name", t: "Does the cactus have a name?", then: [{ who: "mentor", t: "Everybody calls it something different. I call it Pension." }], do: [{ rel: "mentor", by: 7 }] },
    ],
  },
  {
    id: "nfl.pro.cactus-late", kind: "scene", stage: ["pro"], sport: "nfl", from: "mentor", place: "locker", rank: 1,
    if: [{ flag: "cactus" }, { after: "nfl.pro.rookie-room", gap: 30 }, { count: "game.win", gte: 6 }],
    beats: [
      { who: "narrator", t: "The cactus is still alive. It has a flower on it, a little pink one, which nobody knew cacti could do." },
      { who: "mentor", t: "Seven years I've had that thing and it never did that. You water it different than me. Don't tell me how. I don't want to know." },
    ],
    choices: [
      { id: "secret", t: "Keep the secret", then: [{ who: "mentor", t: "Good man." }], do: [{ rel: "mentor", by: 8 }] },
      { id: "tell", t: "\"A capful. Mondays. Like you said.\"", then: [{ who: "mentor", t: "Then it's the flower that changed. Not you. Stay humble, the cactus is watching." }], do: [{ rel: "mentor", by: 6 }, { persona: "me", by: -3 }] },
    ],
  },
  {
    id: "nfl.pro.made-roster", kind: "text", stage: ["pro"], sport: "nfl", from: "parent", rank: 2,
    if: [{ fact: "roster.made", within: 1 }],
    beats: [
      { who: "parent", t: "53" },
      { who: "parent", t: "I looked it up. 53 out of about 90. I've been doing math all day. I'm not good at math. I'm good at this math" },
    ],
    choices: [
      { id: "proud", t: "I'm one of the 53", then: [{ who: "parent", t: "You were always one of the 53 to me. I'm going to frame the roster. Is that allowed" }], do: [{ rel: "parent", by: 9 }] },
      { id: "call", t: "Call instead of texting", then: [{ who: "narrator", t: "{parent} answers on the first ring and doesn't say anything for a while, and then says your full name, slowly." }], do: [{ rel: "parent", by: 11 }] },
    ],
  },
  {
    id: "nfl.pro.practice-squad", kind: "scene", stage: ["pro"], sport: "nfl", from: "teammate", place: "training", rank: 2,
    if: [{ fact: "practice.squad", within: 1 }],
    beats: [
      { who: "narrator", t: "Practice squad jerseys are a different color so the starters can find you to beat on. Yours is a color the equipment guy calls \"sad lime.\"" },
      { who: "teammate", t: "Sad lime is a club. Half the starters in this league wore it. The other half are lying." },
    ],
    choices: [
      { id: "wear", t: "Wear it like it's the real one", then: [{ who: "teammate", t: "That's the right energy. Too much of it, but the right kind." }], do: [{ rel: "teammate", by: 6 }, { points: 1 }] },
      { id: "count", t: "Ask how long he wore it", then: [{ who: "teammate", t: "Eleven weeks. I counted every one. Then a guy got hurt on a Sunday and I flew out Monday. It's always a Sunday." }], do: [{ rel: "teammate", by: 8 }] },
    ],
  },
  {
    id: "nfl.pro.called-up", kind: "call", stage: ["pro"], sport: "nfl", from: "coach", rank: 2, title: "Head coach",
    if: [{ fact: "roster.made", within: 1 }, { count: "practice.squad", gte: 1 }],
    beats: [
      { who: "coach", t: "You're up. Active roster. The lime jersey's going back in the bin." },
      { who: "coach", t: "Don't thank me. Thank the guy who pulled his hamstring. Actually, don't thank him either. Bring him a coffee." },
    ],
    choices: [
      { id: "coffee", t: "Bring him a coffee", then: [{ who: "narrator", t: "He's on crutches. He takes the coffee and says \"go get my job\" and you can't tell if he's joking." }], do: [{ rel: "teammate", by: 8 }, { rel: "coach", by: 3 }] },
      { id: "ready", t: "I'm ready, coach.", then: [{ who: "coach", t: "I know. I wouldn't have called." }], do: [{ rel: "coach", by: 6 }] },
    ],
  },
  {
    id: "nfl.pro.cut", kind: "scene", stage: ["pro"], sport: "nfl", from: "gm", place: "office", rank: 3,
    if: [{ fact: "cut", within: 1 }],
    beats: [
      { who: "narrator", t: "They call it \"the Turk.\" He's a nice man named Gary with a clipboard, and he says \"bring your playbook\" so softly you almost don't hear it." },
      { who: "gm", t: "This isn't the end of anything except this. We'll make some calls for you. I mean that. I've made those calls before." },
    ],
    choices: [
      { id: "thank", t: "Thank him for the chance", then: [{ who: "gm", t: "Most guys don't. I'll remember that when the phone rings." }], do: [{ rel: "gm", by: 8 }, { badge: "leader", xp: 4 }] },
      { id: "why", t: "Ask exactly why", then: [{ who: "gm", t: "Special teams. You were the fifth guy at your spot and we needed a fifth guy who covers kicks." }], do: [{ badge: "film", xp: 6 }] },
      { id: "leave", t: "Put down the playbook and walk out", then: [{ who: "narrator", t: "In the parking lot you sit in your car for a long time before you start it." }], do: [{ persona: "loud", by: -3 }, { persona: "me", by: 4 }] },
    ],
  },
  {
    id: "nfl.pro.free-agent-wait", kind: "text", stage: ["pro"], sport: "nfl", from: "agent", rank: 1,
    if: [{ fact: "cut", within: 4 }, { noFact: "team", within: 4 }],
    beats: [
      { who: "agent", t: "Two workouts next week. One of them is a team that just lost a guy at your spot. Don't wish anything on anybody." },
      { who: "agent", t: "Stay in shape like you're starting Sunday. You might be." },
    ],
    choices: [
      { id: "shape", t: "Already at the park every morning", then: [{ who: "agent", t: "Good. Send me a video so I can send it to them. Wear a plain shirt." }], do: [{ rel: "agent", by: 6 }, { points: 1 }] },
      { id: "worry", t: "What if nobody calls?", then: [{ who: "agent", t: "Then we think about it. But somebody calls. Somebody always calls for someone who answers." }], do: [{ rel: "agent", by: 4 }] },
    ],
  },
  {
    id: "nfl.pro.signed-after-cut", kind: "scene", stage: ["pro"], sport: "nfl", from: "teammate", place: "locker", rank: 2,
    if: [{ fact: "team", within: 1 }, { count: "cut", gte: 1 }],
    beats: [
      { who: "narrator", t: "New building, new colors, a locker that still has the last guy's name tape on it. Somebody's handwriting, not a machine's." },
      { who: "teammate", t: "That was Dre's. He's in Canada now. He was fun. You fun?" },
    ],
    choices: [
      { id: "fun", t: "\"I'm pretty fun.\"", then: [{ who: "teammate", t: "We'll see. Dre brought cinnamon rolls on Fridays. That's the bar." }], do: [{ rel: "teammate", by: 6 }, { flag: "fridays", is: true }] },
      { id: "work", t: "\"I'm here to play, mostly.\"", then: [{ who: "teammate", t: "Okay, serious guy. Fine. We need one of those too." }], do: [{ rel: "teammate", by: 3 }, { persona: "loud", by: -3 }] },
    ],
  },
  {
    id: "nfl.pro.traded", kind: "call", stage: ["pro"], sport: "nfl", from: "gm", rank: 3, title: "General manager",
    if: [{ fact: "trade", within: 1 }, { noFact: "draft.pick", within: 2 }],
    beats: [
      { who: "narrator", t: "It's 6:40 in the morning. You know before you answer. Nobody calls at 6:40 to tell you something good." },
      { who: "gm", t: "{t:trade}. I want you to know it wasn't about anything you did. It's about a thing we needed and a thing they had. You were the thing they wanted." },
    ],
    choices: [
      { id: "thank", t: "\"Thank you for telling me yourself.\"", then: [{ who: "gm", t: "I always do it myself. It's the worst part of the job and it should be." }], do: [{ rel: "gm", by: 6 }] },
      { id: "flight", t: "\"When's my flight?\"", then: [{ who: "gm", t: "Noon. There's a car at eleven. I'm sorry it's that fast." }], do: [{ persona: "loud", by: -3 }] },
      { id: "angry", t: "\"I bought a house here.\"", then: [{ who: "gm", t: "I know. I'm sorry. I'll give you the name of a realtor who's done this a lot. She's very good." }], do: [{ persona: "me", by: 5 }, { rel: "gm", by: -4 }] },
    ],
  },
  {
    id: "nfl.pro.traded-locker", kind: "scene", stage: ["pro"], sport: "nfl", from: "mentor", place: "locker", rank: 2,
    if: [{ fact: "trade", within: 2 }, { after: "nfl.pro.traded", gap: 1 }],
    beats: [
      { who: "narrator", t: "Your new locker has been set up before you got there. Your name, your number, a helmet in colors you've never worn, sitting on the shelf like a stranger's." },
      { who: "mentor", t: "First day after a trade, everybody's nice to you. Second day, they find out if you can play. You can play. Just eat lunch with somebody on day one." },
    ],
    choices: [
      { id: "lunch", t: "Eat lunch with the long snapper", then: [{ who: "narrator", t: "The long snapper knows everything about everybody. By dessert you know who to trust." }], do: [{ rel: "teammate", by: 8 }] },
      { id: "helmet", t: "Put the helmet on in front of the mirror", then: [{ who: "narrator", t: "It looks wrong. Then it looks like a helmet. Then it looks like yours." }], do: [{ persona: "loud", by: -2 }] },
    ],
  },
  {
    id: "nfl.pro.trade-ask", kind: "scene", stage: ["pro"], sport: "nfl", from: "agent", place: "office", rank: 2,
    if: [{ fact: "trade.ask", within: 1 }],
    beats: [
      { who: "narrator", t: "The meeting is in a conference room with a view of the practice field. Nobody looks out the window, including you." },
      { who: "agent", t: "The way this goes: we say it once, politely, in private. If it leaks, it didn't come from us. If it leaks, they'll think it came from us." },
    ],
    choices: [
      { id: "polite", t: "Keep it private", then: [{ who: "agent", t: "Good. Wear something boring to practice tomorrow. Be very boring." }], do: [{ rel: "agent", by: 5 }, { persona: "loud", by: -4 }] },
      { id: "public", t: "Post about it", then: [{ who: "agent", t: "Okay. Okay. Let's think about what you just did." }], do: [{ persona: "loud", by: 10 }, { persona: "me", by: 8 }, { followers: 15 }, { rel: "coach", by: -12 }] },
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
      { who: "narrator", t: "{agent} has four phones on the table, labeled with masking tape. One of the labels just says \"wildcard.\"" },
      { who: "agent", t: "The money will be close. It's always close. Pick the building. Pick the quarterback. Pick the coach who'll still be there in two years." },
    ],
    choices: [
      { id: "coach", t: "Which coach will still be there?", then: [{ who: "agent", t: "Nobody knows. But one of them has a long contract and a nice owner. Let's think about that one." }], do: [{ rel: "agent", by: 6 }] },
      { id: "wild", t: "Who's the wildcard?", then: [{ who: "agent", t: "A team nobody thinks is good. Yet. They'd build around you. That's either brave or a mistake." }], do: [{ persona: "me", by: 4 }] },
    ],
  },
  {
    id: "nfl.pro.signed-fa", kind: "feed", stage: ["pro"], sport: "nfl", from: "anon", rank: 1,
    if: [{ fact: "team", within: 1 }, { count: "freeagent", gte: 1 }],
    beats: [
      { who: "anon", t: "{team} just signed {name} and I've already bought the jersey and the slippers" },
      { who: "anon", t: "the slippers?" },
      { who: "anon", t: "they come with the jersey if you're emotional enough" },
    ],
    do: [{ followers: 10 }],
  },
  {
    id: "nfl.pro.resigned", kind: "scene", stage: ["pro"], sport: "nfl", from: "owner", place: "office", rank: 2,
    if: [{ fact: "contract", within: 1 }, { noFact: "freeagent", within: 2 }, { count: "contract", gte: 2 }],
    beats: [
      { who: "narrator", t: "The signing is in the owner's office, which has a wall of signed footballs and, oddly, a single framed photo of a bass he caught in 1994." },
      { who: "owner", t: "Everybody looks at the fish. I'm prouder of the fish than of some of these footballs. Don't tell the footballs." },
    ],
    choices: [
      { id: "fish", t: "Ask about the fish", then: [{ who: "owner", t: "Four pounds, eleven ounces. Took forty minutes. I've been chasing that feeling for thirty years. You understand." }], do: [{ rel: "owner", by: 10 }] },
      { id: "sign", t: "Sign and thank him", then: [{ who: "owner", t: "Thank me in January. Preferably with a ring." }], do: [{ rel: "owner", by: 5 }] },
    ],
  },
  {
    id: "nfl.pro.contract-agent-call", kind: "call", stage: ["pro"], sport: "nfl", from: "agent", rank: 1, title: "Agent",
    if: [{ fact: "contract", within: 1 }, { count: "contract", gte: 2 }, { persona: "me", gte: 20 }],
    beats: [
      { who: "agent", t: "Before you post anything about the deal: don't post the number. Post a photo of something you love that isn't money. A dog. A sandwich. Your parent." },
    ],
    choices: [
      { id: "sandwich", t: "Post a sandwich", then: [{ who: "narrator", t: "It's a very good sandwich. It gets more attention than the signing." }], do: [{ followers: 8 }, { persona: "brand", by: 3 }] },
      { id: "parent", t: "Post your parent", then: [{ who: "parent", t: "Take that down. Leave it up. I look tired. Leave it up." }], do: [{ rel: "parent", by: 8 }, { followers: 6 }] },
      { id: "number", t: "Post the number", then: [{ who: "agent", t: "Okay. Let's think about this next year." }], do: [{ persona: "me", by: 8 }, { persona: "loud", by: 6 }, { followers: 12 }] },
    ],
  },
  {
    id: "nfl.pro.starter-named", kind: "text", stage: ["pro"], sport: "nfl", from: "coach", rank: 2,
    if: [{ fact: "starter", within: 1 }],
    beats: [
      { who: "coach", t: "Depth chart goes out at 4. You're on top. I'm telling you now so you can decide what face you make when the guys see it." },
    ],
    choices: [
      { id: "face", t: "Same face as always", then: [{ who: "coach", t: "That's the one I was hoping for." }], do: [{ rel: "coach", by: 6 }, { badge: "ice", xp: 4 }] },
      { id: "vet", t: "How's the guy I passed taking it?", then: [{ who: "coach", t: "He asked me who. Then he said good. That's a pro. Be that when it's you." }], do: [{ rel: "coach", by: 7 }, { badge: "leader", xp: 5 }] },
    ],
  },
  {
    id: "nfl.pro.benched", kind: "scene", stage: ["pro"], sport: "nfl", from: "mentor", place: "locker", rank: 2,
    if: [{ fact: "benched", within: 1 }],
    beats: [
      { who: "narrator", t: "{mentor} has moved his chair over to your locker. He's eating sunflower seeds out of a coffee cup and spitting the shells into a second cup." },
      { who: "mentor", t: "I lost my job three times in this league. Got it back twice. The time I didn't, I'd stopped being the first one here. Be the first one here." },
    ],
    choices: [
      { id: "first", t: "What time do you get here?", then: [{ who: "mentor", t: "5:50. The security guy and I talk about his tomatoes. Bring him nothing. He likes that you show up." }], do: [{ rel: "mentor", by: 9 }, { points: 1 }] },
      { id: "mad", t: "I didn't play bad enough to lose it.", then: [{ who: "mentor", t: "Maybe. The other guy played good enough to take it. That's a different thing. Seeds?" }], do: [{ rel: "mentor", by: 4 }, { persona: "me", by: 4 }] },
    ],
  },
  {
    id: "nfl.pro.backup-again", kind: "text", stage: ["pro"], sport: "nfl", from: "friend", rank: 1,
    if: [{ fact: "benched", within: 3 }, { flag: "said.no-backup" }],
    beats: [
      { who: "friend", t: "remember when you said at signing day you'd never be a backup again" },
      { who: "friend", t: "i'm not saying it to be mean. i'm saying it because i saved the video and you look so young in it" },
    ],
    choices: [
      { id: "send", t: "Send me the video", then: [{ who: "friend", t: "sending. you were wearing that terrible chain. you'll be fine. you were always going to be fine" }], do: [{ rel: "friend", by: 9 }] },
      { id: "delete", t: "Delete that video", then: [{ who: "friend", t: "absolutely not. it's for your wedding" }], do: [{ rel: "friend", by: 5 }, { persona: "loud", by: 3 }] },
    ],
  },

  // ------------------------------------------------------------ pro games
  {
    id: "nfl.pro.first-game", kind: "scene", stage: ["pro"], sport: "nfl", from: "parent", place: "tunnel", rank: 3,
    if: [{ count: "game.win", lte: 1, season: true }, { count: "game.loss", lte: 1, season: true }, { fact: "stage", is: "pro", within: 6 }, { last: "won", gte: 0 }],
    beats: [
      { who: "narrator", t: "After the game, the families wait in a cinder-block hallway that smells like popcorn and floor cleaner. {parent} is holding a homemade sign folded in quarters." },
      { who: "parent", t: "I didn't hold it up. I was going to hold it up. The man next to me was holding up a better one." },
    ],
    choices: [
      { id: "unfold", t: "Unfold the sign", then: [{ who: "narrator", t: "It's your name and a heart, in marker, the letters getting smaller toward the end because they ran out of room." }], do: [{ rel: "parent", by: 12 }, { flag: "sign.kept", is: true }] },
      { id: "next", t: "Hold it up next week", then: [{ who: "parent", t: "Next week. Fine. I'm making a new one. A better one." }], do: [{ rel: "parent", by: 8 }] },
    ],
  },
  {
    id: "nfl.pro.qb-300", kind: "headline", stage: ["pro"], sport: "nfl", from: "writer", rank: 1,
    title: "{s:pyd} yards and a quarterback who looked older than he is",
    if: [{ pos: ["QB"] }, { last: "pyd", gte: 320 }, { last: "won", gte: 1 }],
    beats: [
      { who: "writer", t: "The third-down throw everybody will talk about came late in the game against {opp}. The one the coaches will talk about came earlier, a throwaway on second down that didn't look like anything at all." },
      { who: "writer", t: "\"That's the one,\" an assistant said afterward, and wouldn't explain." },
    ],
    do: [{ followers: 10 }], again: 70,
  },
  {
    id: "nfl.pro.qb-picks", kind: "show", stage: ["pro"], sport: "nfl", from: "voice", rank: 2,
    title: "Is the young quarterback broken?",
    if: [{ pos: ["QB"] }, { last: "int", gte: 2 }, { last: "won", lte: 0 }],
    beats: [
      { who: "voice", t: "{s:int} interceptions against {opp}. I'm not saying he's done. I'm saying I've watched a lot of quarterbacks try to throw their way out of a hole and they all bring a shovel." },
      { who: "voice", t: "Is he the answer? Maybe. Today he was the question." },
    ],
    choices: [
      { id: "ignore", t: "Turn it off", then: [{ who: "narrator", t: "You turn it off. You turn it back on for the last thirty seconds to hear if he says your name again. He does." }], do: [{ persona: "loud", by: -3 }] },
      { id: "reply", t: "Post: \"Shovel's in the garage. See you Sunday.\"", then: [{ who: "voice", t: "He's talking back! I love it. I love a quarterback with a shovel." }], do: [{ persona: "loud", by: 8 }, { followers: 14 }, { flag: "voice.shovel", is: true }] },
    ],
  },
  {
    id: "nfl.pro.rb-workhorse", kind: "scene", stage: ["pro"], sport: "nfl", from: "teammate", place: "training", rank: 1,
    if: [{ pos: ["RB"] }, { last: "car", gte: 24 }],
    beats: [
      { who: "narrator", t: "Monday morning in the cold tub. The water is fifty-two degrees. The right guard has a waterproof speaker playing smooth jazz, very quietly." },
      { who: "teammate", t: "{s:car} carries. My back hurts and I didn't carry it once. How's yours?" },
    ],
    choices: [
      { id: "fine", t: "Feels great.", then: [{ who: "teammate", t: "Liar. Stay in the tub. I'll turn the jazz up." }], do: [{ wear: -2 }, { rel: "teammate", by: 5 }] },
      { id: "truth", t: "Everything hurts.", then: [{ who: "teammate", t: "Good. Now we're friends. You get the good towel." }], do: [{ rel: "teammate", by: 8 }] },
    ],
  },
  {
    id: "nfl.pro.wr-big-day", kind: "group", stage: ["pro"], sport: "nfl", from: "teammate", rank: 1, title: "receivers",
    if: [{ pos: ["WR", "TE"] }, { last: "recyd", gte: 130 }],
    beats: [
      { who: "teammate", t: "{s:rec} for {s:recyd}. the quarterback is going to ask for a raise for you" },
      { who: "teammate", t: "also you owe the room. receivers' rule. 100 yards buys the room breakfast" },
    ],
    choices: [
      { id: "buy", t: "Breakfast is on me. Real breakfast", then: [{ who: "teammate", t: "the omelet guy. you're getting the omelet guy" }], do: [{ rel: "teammate", by: 9 }, { badge: "leader", xp: 5 }] },
      { id: "rule", t: "Who made this rule", then: [{ who: "teammate", t: "a guy in 2019 who never got 100 yards. it's the law now" }], do: [{ rel: "teammate", by: 5 }] },
    ],
  },
  {
    id: "nfl.pro.wr-drop-key", kind: "scene", stage: ["pro"], sport: "nfl", from: "coach", place: "locker", rank: 2,
    if: [{ pos: ["WR", "TE", "RB"] }, { last: "drop", gte: 1 }, { last: "won", lte: 0 }, { last: "margin", gte: -7 }],
    beats: [
      { who: "narrator", t: "Nobody says anything about the drop. That's how you know everybody saw it." },
      { who: "coach", t: "Press is coming in. You don't have to talk. If you talk, say the true thing once and stop." },
    ],
    choices: [
      { id: "talk", t: "Talk to them", then: [{ who: "writer", t: "He stood at his locker and answered every question until there were no more. One answer was four words: \"I have to catch it.\"" }], do: [{ rel: "writer", by: 8 }, { badge: "leader", xp: 6 }] },
      { id: "skip", t: "Go straight to the shower", then: [{ who: "narrator", t: "The next morning the story says he wasn't available. Your parent reads it twice." }], do: [{ rel: "writer", by: -4 }, { persona: "loud", by: -4 }] },
    ],
  },
  {
    id: "nfl.pro.edge-sack-day", kind: "feed", stage: ["pro"], sport: "nfl", from: "anon", rank: 1,
    if: [{ pos: ["EDGE", "LB"] }, { last: "sack", gte: 2 }],
    beats: [
      { who: "anon", t: "{opp}'s left tackle is going to see #{num} in his sleep tonight" },
      { who: "anon", t: "the tackle's mom just posted a long statement" },
      { who: "anon", t: "she did not. but she should" },
      { who: "anon", t: "the quarterback hit the turf so many times he's going to start paying rent on it" },
      { who: "anon", t: "{last} has a move where he just walks around the tackle like the tackle is furniture" },
      { who: "anon", t: "my fantasy opponent started the {opp} quarterback. I'd like to formally thank #{num}" },
      { who: "anon", t: "Every sack he does the same little nod. Like he's agreeing with himself" },
      { who: "anon", t: "the offensive line coach for {opp} was seen eating sunflower seeds very aggressively on the sideline" },
      { who: "anon", t: "When he lines up wide the whole stadium leans forward. You can feel it from the upper deck" },
      { who: "anon", t: "somebody get {opp} a sixth offensive lineman. or a seventh. or a wall" },
    ],
    do: [{ followers: 8 }], again: 24,
  },
  {
    id: "nfl.pro.def-pick-six", kind: "scene", stage: ["pro"], sport: "nfl", from: "mentor", place: "locker", rank: 2,
    if: [{ pos: ["CB", "S", "LB"] }, { last: "dtd", gte: 1 }],
    beats: [
      { who: "narrator", t: "{mentor} has taken his phone out, which he never does in the locker room. He's showing you a photo of a seven-year-old in a jersey with your number on it." },
      { who: "mentor", t: "My nephew. He asked me to tell you he saw it. I said I'd tell you. Now I've told you. That's done." },
    ],
    choices: [
      { id: "sign", t: "Sign something for the nephew", then: [{ who: "mentor", t: "He's going to sleep with this. Thank you. Don't make it a thing." }], do: [{ rel: "mentor", by: 10 }] },
      { id: "video", t: "Record a video for him", then: [{ who: "mentor", t: "He's watched it nineteen times. My sister is texting me in all capitals." }], do: [{ rel: "mentor", by: 10 }, { followers: 4 }] },
    ],
  },
  {
    id: "nfl.pro.db-torched", kind: "show", stage: ["pro"], sport: "nfl", from: "voice", rank: 1,
    title: "Somebody check on the cornerback",
    if: [{ pos: ["CB", "S"] }, { last: "allow", gte: 8 }],
    beats: [
      { who: "voice", t: "I counted. {s:allow} catches on him. At some point you're not covering a receiver, you're giving him directions." },
      { who: "voice", t: "But here's what I'll say, and you can play this back later: corners who get beat like that and come back next week mean it. The ones who don't come back, you never hear about again." },
    ],
    do: [{ followers: 3 }],
  },
  {
    id: "nfl.pro.close-win", kind: "scene", stage: ["pro"], sport: "nfl", from: "coach", place: "locker", rank: 1,
    if: [{ last: "won", gte: 1 }, { last: "margin", lte: 3 }, { last: "grade", gte: 72 }],
    beats: [
      { who: "narrator", t: "The game ball in the pros is handed out by the head coach with a short speech that is always slightly too long. Tonight it's shorter." },
      { who: "coach", t: "I'm not going to say anything about him. He doesn't like when I say things about him. Here." },
    ],
    choices: [
      { id: "line", t: "Hand it to the long snapper", then: [{ who: "narrator", t: "The long snapper looks at it like he's been given a baby. The room loses its mind." }], do: [{ rel: "teammate", by: 12 }, { badge: "leader", xp: 8 }] },
      { id: "keep", t: "Keep it", then: [{ who: "narrator", t: "Back at the house, you put it on the shelf next to the high school one. They don't match. You like that." }], do: [{ persona: "me", by: 3 }] },
    ],
  },
  {
    id: "nfl.pro.blowout-loss", kind: "scene", stage: ["pro"], sport: "nfl", from: "mentor", place: "bus", rank: 1,
    if: [{ last: "margin", lte: -21 }],
    beats: [
      { who: "narrator", t: "The flight home is silent except for the flight attendant offering pretzels to forty men who don't want pretzels." },
      { who: "mentor", t: "Eat the pretzels. You'll be hungry at two in the morning and the hotel restaurant is closed. I've done this a hundred times. Eat the pretzels." },
    ],
    choices: [
      { id: "eat", t: "Eat the pretzels", then: [{ who: "mentor", t: "Good. That's the most useful thing you'll do today. And it's not nothing." }], do: [{ rel: "mentor", by: 7 }, { wear: -1 }] },
      { id: "film", t: "Watch the game on the plane", then: [{ who: "mentor", t: "Not tonight. Tonight it's just going to make you angry in the wrong places." }], do: [{ badge: "film", xp: 4 }] },
    ],
  },
  {
    id: "nfl.pro.rival-team", kind: "headline", stage: ["pro"], sport: "nfl", from: "writer", rank: 1,
    title: "Division week, and a player who looks at home in it",
    if: [{ last: "grade", gte: 82 }, { last: "won", gte: 1 }, { count: "game.win", gte: 4, season: true }],
    beats: [
      { who: "writer", t: "There were moments against {opp} when he seemed to know where the play was going before the people running it did." },
      { who: "writer", t: "\"He's annoying,\" said an opposing linebacker afterward, meaning it as high praise. Then he said it again, meaning it less as praise." },
    ],
    do: [{ followers: 9 }], again: 70,
  },
  {
    id: "nfl.pro.record", kind: "scene", stage: ["pro"], sport: "nfl", from: "writer", place: "press", rank: 2,
    if: [{ fact: "record", within: 1 }],
    beats: [
      { who: "narrator", t: "{t:record}. The league sends a man with white gloves to take the ball. He's very polite about it and he's taking the ball." },
      { who: "writer", t: "The man you passed was asked for a comment. He sent one word through his publicist: \"Finally.\"" },
    ],
    choices: [
      { id: "glove", t: "Shake the glove man's hand", then: [{ who: "narrator", t: "He seems surprised. He says nobody has ever shaken his hand before. He's been doing this for nineteen years." }], do: [{ followers: 10 }, { persona: "me", by: -3 }] },
      { id: "finally", t: "Ask what \"finally\" means", then: [{ who: "writer", t: "I asked. He said he's been waiting eleven years for someone to take it so he could stop being asked about it." }], do: [{ rel: "writer", by: 6 }] },
    ],
  },
  {
    id: "nfl.pro.allpro", kind: "text", stage: ["pro"], sport: "nfl", from: "posCoach", rank: 2,
    if: [{ fact: "allpro", within: 2 }],
    beats: [
      { who: "posCoach", t: "Saw the All-Pro list. You're on it. I still have the clip of you messing up the tennis ball drill on day one. I'll never delete it." },
    ],
    choices: [
      { id: "send", t: "Send me the clip", then: [{ who: "posCoach", t: "Absolutely not. It's the only power I have left over you." }], do: [{ rel: "posCoach", by: 10 }] },
      { id: "thanks", t: "You taught me the tennis ball drill", then: [{ who: "posCoach", t: "I taught you how to look dumb on purpose. The rest you did. Proud of you. Delete this text." }], do: [{ rel: "posCoach", by: 12 }] },
    ],
  },
  {
    id: "nfl.pro.mvp", kind: "scene", stage: ["pro"], sport: "nfl", from: "parent", place: "stage", rank: 3,
    if: [{ fact: "mvp", within: 2 }],
    beats: [
      { who: "narrator", t: "Backstage at the awards there's a table of snacks nobody touches. {parent} has put four granola bars in a purse, for later, for no reason." },
      { who: "parent", t: "I'm not going to cry. I've already decided. I cried in the car and I'm all done." },
    ],
    choices: [
      { id: "granola", t: "Take a granola bar too", then: [{ who: "parent", t: "Put that back. No, keep it. We're stealing together. This is a family." }], do: [{ rel: "parent", by: 10 }] },
      { id: "speech", t: "Ask {parent} what to say up there", then: [{ who: "parent", t: "Say thank you, say the names, sit down. Don't say anything about me. Okay say one thing about me." }], do: [{ rel: "parent", by: 12 }, { followers: 10 }] },
    ],
  },
  {
    id: "nfl.pro.pro-bowl", kind: "group", stage: ["pro"], sport: "nfl", from: "teammate", rank: 1, title: "team",
    if: [{ fact: "allstar", within: 2 }, { count: "allstar", lte: 1 }],
    beats: [
      { who: "teammate", t: "PRO BOWL" },
      { who: "teammate", t: "they give you a gift bag with a robe in it. a ROBE. send pictures in the robe" },
    ],
    choices: [
      { id: "robe", t: "Send a picture in the robe", then: [{ who: "teammate", t: "this is the best day of my career and i'm not even going" }], do: [{ rel: "teammate", by: 8 }, { followers: 6 }] },
      { id: "line", t: "Taking the whole line with me if they'll let me", then: [{ who: "teammate", t: "they won't let you but we'll remember you asked" }], do: [{ rel: "teammate", by: 10 }, { badge: "leader", xp: 6 }] },
    ],
  },
  {
    id: "nfl.pro.title", kind: "scene", stage: ["pro"], sport: "nfl", from: "mentor", place: "field", rank: 3,
    if: [{ fact: "title", is: "pro", within: 1 }],
    beats: [
      { who: "narrator", t: "Confetti, again, but heavier. The pro kind is made of something that doesn't blow away. It sticks to you like snow that doesn't melt." },
      { who: "mentor", t: "Fourteen years. I'd stopped thinking about it. That's the secret: you stop thinking about it and then you're standing in it." },
    ],
    choices: [
      { id: "hug", t: "Hug him and don't let go first", then: [{ who: "narrator", t: "He doesn't let go first either. Somebody takes a picture. It's the one in the newspaper." }], do: [{ rel: "mentor", by: 15 }] },
      { id: "trophy", t: "Hand him the trophy before anyone else", then: [{ who: "mentor", t: "You're not supposed to do that. Give it here." }], do: [{ rel: "mentor", by: 12 }, { badge: "leader", xp: 10 }] },
    ],
  },
  {
    id: "nfl.pro.playoff-exit", kind: "scene", stage: ["pro"], sport: "nfl", from: "coach", place: "locker", rank: 2,
    if: [{ last: "won", lte: 0 }, { count: "game.win", gte: 10, season: true }, { fact: "game.loss", within: 1 }],
    beats: [
      { who: "narrator", t: "Lockers get cleaned out the next morning. Trash bags with names on them. A box for each man that holds about half of what's in his locker." },
      { who: "coach", t: "Exit meetings are ten minutes. Bring a question. Not a complaint. A question." },
    ],
    choices: [
      { id: "better", t: "What do I need to be better at?", then: [{ who: "coach", t: "Being boring in the fourth quarter. You get interesting when we need boring. Have a good summer." }], do: [{ rel: "coach", by: 8 }, { points: 1 }] },
      { id: "role", t: "Am I going to be here next year?", then: [{ who: "coach", t: "That's a general manager question. I'll tell you what I told him: I want you here." }], do: [{ rel: "coach", by: 5 }] },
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
      { who: "teammate", t: "PLAYOFFS" },
      { who: "teammate", t: "equipment guys already made t-shirts. they spelled it wrong. we're wearing them anyway" },
    ],
    choices: [
      { id: "wear", t: "Wearing mine to the press conference", then: [{ who: "teammate", t: "legend behavior" }], do: [{ rel: "teammate", by: 7 }, { persona: "loud", by: 3 }] },
      { id: "calm", t: "Celebrate tonight. Back to work tomorrow", then: [{ who: "teammate", t: "yes coach. sorry coach. (he's right)" }], do: [{ badge: "leader", xp: 6 }] },
    ],
  },
  {
    id: "nfl.pro.injury", kind: "scene", stage: ["pro"], sport: "nfl", from: "mentor", place: "training", rank: 2,
    if: [{ fact: "injury", within: 1 }],
    beats: [
      { who: "narrator", t: "The pro training room has a whiteboard too, but no smiley faces. Just names, an injury, and a date in red marker." },
      { who: "mentor", t: "{v:injury}. I've had it. The first week is boring. The second week you start to feel fine and that's when you do something stupid. Don't do the stupid thing." },
    ],
    choices: [
      { id: "listen", t: "What's the stupid thing?", then: [{ who: "mentor", t: "Running on it in the parking lot when nobody's watching. Somebody is always watching." }], do: [{ rel: "mentor", by: 7 }, { wear: -2 }] },
      { id: "film", t: "Spend the time in the film room", then: [{ who: "mentor", t: "Good. You'll come back smarter. That's the only good thing about this." }], do: [{ badge: "film", xp: 8 }] },
    ],
  },
  {
    id: "nfl.pro.injury-return", kind: "feed", stage: ["pro"], sport: "nfl", from: "anon", rank: 1,
    if: [{ fact: "return", within: 1 }],
    beats: [
      { who: "anon", t: "{last} back at practice today and moving like nothing happened. our fan base can exhale" },
      { who: "anon", t: "i have never exhaled in my life i'm a {team} fan" },
    ],
    do: [{ followers: 4 }],
  },
  {
    id: "nfl.pro.wear-body", kind: "scene", stage: ["pro"], sport: "nfl", from: "mentor", place: "locker", rank: 1,
    if: [{ me: "wear", gte: 60 }, { me: "age", gte: 27 }],
    beats: [
      { who: "narrator", t: "Your pregame routine used to be twenty minutes. Now it's forty, and half of it involves a foam roller and a sound you didn't used to make." },
      { who: "mentor", t: "Welcome. The noise is free. Everything after the noise costs money." },
    ],
    choices: [
      { id: "rest", t: "Take the Wednesday off", then: [{ who: "mentor", t: "Smart. Your Sunday self says thanks." }], do: [{ wear: -4 }, { rel: "mentor", by: 4 }] },
      { id: "push", t: "Push through it", then: [{ who: "mentor", t: "Okay. I did that too. I'm telling you that as a warning, not as a compliment." }], do: [{ badge: "iron", xp: 6 }, { wear: 2 }] },
    ],
  },

  // ------------------------------------------------------------ late career
  {
    id: "nfl.pro.rookie-asks", kind: "scene", stage: ["pro"], sport: "nfl", from: "rookie", place: "locker", rank: 2,
    if: [{ me: "age", gte: 29 }, { count: "allstar", gte: 1 }],
    beats: [
      { who: "narrator", t: "The rookie at the next locker has a poster rolled up in his bag. He's trying very hard not to let you see it. It has your face on it." },
      { who: "rookie", t: "Can I ask you something? Not about football. How do you keep your cleats from smelling? Mine smell like a wet dog. Sorry. That's my question." },
    ],
    choices: [
      { id: "tip", t: "Tell him about dryer sheets", then: [{ who: "rookie", t: "That's it? Dryer sheets? I'm going to tell everyone. I'm going to tell my mom." }], do: [{ rel: "rookie", by: 10 }, { badge: "mentor", xp: 8 }] },
      { id: "poster", t: "Ask about the poster", then: [{ who: "rookie", t: "It's... I had it in my room. In middle school. I'm going to go stand somewhere else now." }], do: [{ rel: "rookie", by: 6 }, { badge: "mentor", xp: 5 }, { flag: "poster", is: true }] },
    ],
  },
  {
    id: "nfl.pro.poster-signed", kind: "scene", stage: ["pro"], sport: "nfl", from: "rookie", place: "locker", rank: 1,
    if: [{ flag: "poster" }, { after: "nfl.pro.rookie-asks", gap: 6 }],
    beats: [
      { who: "narrator", t: "The poster is taped to the inside of his locker door now, unrolled, a little faded. He didn't say anything about putting it up." },
    ],
    choices: [
      { id: "sign", t: "Sign it while he's in the shower", then: [{ who: "narrator", t: "He finds it after practice and doesn't say anything. The next day he's the first one in the building." }], do: [{ rel: "rookie", by: 12 }, { badge: "mentor", xp: 10 }] },
      { id: "leave", t: "Leave it alone", then: [{ who: "narrator", t: "He catches you looking at it and you both pretend you weren't." }], do: [{ rel: "rookie", by: 3 }] },
    ],
  },
  {
    id: "nfl.pro.mentor-retires", kind: "scene", stage: ["pro"], sport: "nfl", from: "mentor", place: "locker", rank: 2,
    if: [{ me: "age", gte: 25 }, { count: "game.win", gte: 20 }, { rel: "mentor", gte: 15 }],
    beats: [
      { who: "narrator", t: "{mentor} is cleaning out his locker in the middle of the week, which nobody does unless they're done." },
      { who: "mentor", t: "Body said it before I did. I'm leaving the cactus. And the chair. The chair's yours. It's the good chair." },
    ],
    choices: [
      { id: "chair", t: "Sit in the chair", then: [{ who: "mentor", t: "See? Good chair. I told you." }], do: [{ rel: "mentor", by: 10 }, { flag: "good.chair", is: true }] },
      { id: "stay", t: "One more year.", then: [{ who: "mentor", t: "You sound like me three years ago. That's not a compliment, that's a warning. Take the chair." }], do: [{ rel: "mentor", by: 8 }] },
    ],
  },
  {
    id: "nfl.pro.speed-gone", kind: "scene", stage: ["pro"], sport: "nfl", from: "posCoach", place: "field", rank: 2,
    if: [{ me: "age", gte: 31 }, { last: "grade", lte: 55 }],
    beats: [
      { who: "narrator", t: "The GPS vest data comes out every Monday. Your top speed this week is the slowest it's been since you started wearing a vest." },
      { who: "posCoach", t: "Every great one hits this week. The ones who stay great play the position one step earlier to make up for the step they lost." },
    ],
    choices: [
      { id: "early", t: "Show me where to be one step earlier", then: [{ who: "posCoach", t: "That's the right question. That's an extra two years if you're honest about it." }], do: [{ badge: "film", xp: 10 }, { rel: "posCoach", by: 8 }] },
      { id: "vest", t: "The vest is wrong.", then: [{ who: "posCoach", t: "The vest is never wrong. The vest is the worst friend you'll ever have." }], do: [{ persona: "me", by: 4 }] },
    ],
  },
  {
    id: "nfl.pro.last-contract", kind: "call", stage: ["pro"], sport: "nfl", from: "agent", rank: 2, title: "Agent",
    if: [{ me: "age", gte: 32 }, { fact: "contract", within: 2 }],
    beats: [
      { who: "agent", t: "One year. They want a one-year. I could have pushed for two and you'd have hated year two." },
      { who: "agent", t: "Let's think about it as the last chapter, not the last contract. They're different. One you get to write." },
    ],
    choices: [
      { id: "write", t: "Then let's write a good one.", then: [{ who: "agent", t: "That's the best client sentence I've heard in years. I'm putting it on a mug." }], do: [{ rel: "agent", by: 10 }] },
      { id: "two", t: "I wanted two.", then: [{ who: "agent", t: "I know. I'd have done it. You'd have played year two at thirty-five and I'd have been the one telling you to sit." }], do: [{ rel: "agent", by: 4 }] },
    ],
  },
  {
    id: "nfl.pro.kid-jersey", kind: "feed", stage: ["pro"], sport: "nfl", from: "anon", rank: 1,
    if: [{ me: "age", gte: 30 }, { count: "game.win", gte: 30 }],
    beats: [
      { who: "anon", t: "took my kid to the game, he wore my old #{num} jersey from when he was born. it goes down to his ankles" },
      { who: "anon", t: "{last} pointed at him in warmups. kid's ruined for life. we're getting him a bigger one" },
    ],
    do: [{ followers: 6 }],
  },
  {
    id: "nfl.pro.retire-question", kind: "press", stage: ["pro"], sport: "nfl", from: "writer", place: "press", rank: 1,
    if: [{ me: "age", gte: 33 }, { last: "won", gte: 0 }],
    beats: [
      { who: "writer", t: "The question nobody wants to ask: have you thought about when?" },
    ],
    choices: [
      { id: "honest", t: "\"Every day. I'll know when I know.\"", then: [{ who: "writer", t: "That's the most honest thing anyone's said in this room all year." }], do: [{ rel: "writer", by: 10 }] },
      { id: "no", t: "\"Ask me in ten years.\"", then: [{ who: "writer", t: "I'll be here. Will you?" }], do: [{ persona: "loud", by: 5 }] },
      { id: "laugh", t: "\"Somebody had to ask.\"", then: [{ who: "writer", t: "I drew the short straw. They made me ask it." }], do: [{ rel: "writer", by: 5 }] },
    ],
  },
  {
    id: "nfl.pro.last-home-game", kind: "scene", stage: ["pro"], sport: "nfl", from: "parent", place: "tunnel", rank: 2,
    if: [{ me: "age", gte: 34 }, { count: "game.win", gte: 40 }],
    beats: [
      { who: "narrator", t: "Senior day doesn't exist in the pros. But the crowd knows. During warmups they're quieter than usual and they're all looking at the same end of the field." },
      { who: "parent", t: "I brought the sign. The one from your first game. I never held it up. I'm going to hold it up today." },
    ],
    choices: [
      { id: "hold", t: "\"Hold it up high.\"", then: [{ who: "narrator", t: "During the national anthem you find it in the stands. The letters are faded. The heart is still there." }], do: [{ rel: "parent", by: 15 }] },
      { id: "keep", t: "\"Keep it for the next one.\"", then: [{ who: "parent", t: "There's no next one. This is the next one. I'm holding it up." }], do: [{ rel: "parent", by: 10 }] },
    ],
  },
];
