/**
 * Career · Football world — college scenes (docs/career/STORY.md). Each one is tied to something that really
 * happened in his career: a fact from the world, his last game, a flag a scene set. Main-line and shared scenes
 * (family, the rival's thread, the friend, the writer, the show) are the main chat's; these are football's own.
 */
import type { Scene } from "../../story/types";

export const COLLEGE_SCENES: Scene[] = [
  // ------------------------------------------------------------ winning and losing the job
  {
    id: "nfl.college.first-start", kind: "scene", stage: ["college"], sport: "nfl", from: "posCoach", place: "locker", rank: 2,
    if: [{ fact: "starter", within: 2 }, { count: "starter", lte: 1 }],
    beats: [
      { who: "narrator", t: "The depth chart is taped to the film room door. Somebody has already drawn a small star next to your name in blue pen." },
      { who: "posCoach", t: "Wasn't me. I don't own a blue pen." },
      { who: "posCoach", t: "You won it in the walk-throughs, by the way. Nobody watches walk-throughs. I watch walk-throughs." },
    ],
    choices: [
      { id: "who", t: "Then who drew the star?", then: [{ who: "posCoach", t: "Find out and thank him. That's your first job as a starter." }], do: [{ rel: "teammate", by: 6 }, { badge: "leader", xp: 6 }] },
      { id: "walk", t: "I'll keep doing the walk-throughs like that.", then: [{ who: "posCoach", t: "Good. Most guys stop the week they get the job." }], do: [{ rel: "posCoach", by: 8 }, { badge: "film", xp: 6 }] },
      { id: "photo", t: "Take a picture of the door", then: [{ who: "narrator", t: "You crop out the star. Then you put it back in." }], do: [{ persona: "brand", by: 3 }, { followers: 4 }] },
    ],
  },
  {
    id: "nfl.college.benched-text", kind: "text", stage: ["college"], sport: "nfl", from: "posCoach", rank: 2,
    if: [{ fact: "benched", within: 2 }],
    beats: [
      { who: "posCoach", t: "Come by at 6:15 tomorrow. Before the staff meeting, not after." },
      { who: "posCoach", t: "After is when they write things down." },
    ],
    choices: [
      { id: "early", t: "I'll be there at 6.", then: [{ who: "posCoach", t: "6:15. I need fifteen minutes with my coffee or I'm no help to anybody." }], do: [{ rel: "posCoach", by: 7 }, { badge: "film", xp: 5 }] },
      { id: "why", t: "Just tell me why.", then: [{ who: "posCoach", t: "Not over text. Over text it sounds worse than it is." }], do: [{ rel: "posCoach", by: 2 }, { persona: "loud", by: 4 }] },
      { id: "read", t: "Leave him on read", then: [{ who: "narrator", t: "At 6:14 you're sitting outside his office anyway." }], do: [{ persona: "loud", by: -3 }] },
    ],
  },
  {
    id: "nfl.college.benched-office", kind: "scene", stage: ["college"], sport: "nfl", from: "posCoach", place: "office", rank: 2,
    if: [{ after: "nfl.college.benched-text", gap: 0 }, { fact: "benched", within: 4 }],
    beats: [
      { who: "narrator", t: "There's a bowl of mints on the desk that nobody has ever taken one from. He pushes it toward you anyway." },
      { who: "posCoach", t: "Three plays from last week. I'm not going to tell you which three. Watch the whole game and tell me." },
    ],
    choices: [
      { id: "watch", t: "Watch all of it, right now", then: [{ who: "posCoach", t: "You picked two of my three. The third one you'll see in a year." }], do: [{ badge: "film", xp: 12 }, { rel: "posCoach", by: 9 }] },
      { id: "mint", t: "Take a mint.", then: [{ who: "posCoach", t: "Nobody's done that in four years. Okay. Sit down." }], do: [{ rel: "posCoach", by: 5 }, { persona: "loud", by: 3 }] },
      { id: "fair", t: "Is this about the plays or about him?", then: [{ who: "posCoach", t: "It's about the plays. It's always about the plays. That's the only fair part." }], do: [{ rel: "posCoach", by: -3 }, { persona: "me", by: 5 }] },
    ],
  },
  {
    id: "nfl.college.won-it-back", kind: "group", stage: ["college"], sport: "nfl", from: "teammate", rank: 2, title: "position room",
    if: [{ fact: "starter", within: 2 }, { count: "benched", gte: 1 }],
    beats: [
      { who: "teammate", t: "chart's up" },
      { who: "teammate", t: "{first} back on top. somebody tell the walk-on he can have his parking spot back" },
      { who: "rival", t: "congrats. genuinely. i hate it" },
    ],
    choices: [
      { id: "rival", t: "You'll be back up there. You know you will", then: [{ who: "rival", t: "obviously. but thank you lol" }], do: [{ rel: "rival", by: 8 }, { badge: "leader", xp: 5 }] },
      { id: "spot", t: "I never took the walk-on's spot", then: [{ who: "teammate", t: "he's been parking at the stadium for three weeks bro. tell him" }], do: [{ rel: "teammate", by: 4 }] },
      { id: "quiet", t: "Say nothing", then: [{ who: "narrator", t: "Someone reacts to the chart with a single trophy. You know it's from the walk-on." }], do: [{ persona: "loud", by: -3 }] },
    ],
  },
  {
    id: "nfl.college.third-string", kind: "scene", stage: ["college"], sport: "nfl", from: "parent", place: "home", rank: 1,
    if: [{ fact: "depth", gte: 3 }, { noFact: "starter" }, { count: "game.win", gte: 2, season: true }],
    beats: [
      { who: "narrator", t: "{parent} has a seat cushion with the team's colors on it. It still has the tag on." },
      { who: "parent", t: "I bought it for the home opener. I keep thinking, I'll take the tag off when he plays." },
    ],
    choices: [
      { id: "off", t: "Take the tag off. It's going to be a while.", then: [{ who: "parent", t: "No. I'm a superstitious person now. You did this to me." }], do: [{ rel: "parent", by: 6 }] },
      { id: "soon", t: "Leave it on. It won't be long.", then: [{ who: "parent", t: "I believe you. The cushion is less sure." }], do: [{ rel: "parent", by: 4 }, { persona: "me", by: 3 }] },
    ],
  },
  {
    id: "nfl.college.depth-climb", kind: "text", stage: ["college"], sport: "nfl", from: "posCoach", rank: 1,
    if: [{ fact: "depth", is: 2, within: 2 }, { noFact: "starter", within: 8 }],
    beats: [
      { who: "posCoach", t: "Second team this week. You'll get the third series if we're up and the fifth if we're not." },
      { who: "posCoach", t: "If we're down by a lot you'll get more than that. Don't root for that." },
    ],
    choices: [
      { id: "ready", t: "I'll be ready for the third series.", then: [{ who: "posCoach", t: "Be ready for the first. Everyone else gets hurt eventually." }], do: [{ rel: "posCoach", by: 5 }] },
      { id: "joke", t: "Not even a little?", then: [{ who: "posCoach", t: "Not even a little. I'll know." }], do: [{ rel: "posCoach", by: 3 }, { persona: "loud", by: 3 }] },
    ],
  },
  {
    id: "nfl.college.transfer-at-spot", kind: "scene", stage: ["college"], sport: "nfl", from: "rival", place: "training", rank: 1,
    if: [{ fact: "stay", within: 2 }, { fact: "depth", gte: 2, within: 2 }],
    beats: [
      { who: "narrator", t: "The new guy from the portal has his own foam roller. It has his initials on it in silver marker." },
      { who: "rival", t: "he asked me where the good cold tub is. there's only one cold tub" },
      { who: "rival", t: "i told him the good one's broken. so now we have that" },
    ],
    choices: [
      { id: "fix", t: "Go tell him the truth.", then: [{ who: "rival", t: "you're no fun. fine. i'll do it after he finishes rolling" }], do: [{ rel: "rival", by: 3 }, { badge: "leader", xp: 4 }] },
      { id: "keep", t: "Leave it. He'll figure it out.", then: [{ who: "rival", t: "for the first time we're on the same side of something" }], do: [{ rel: "rival", by: 9 }, { persona: "me", by: 3 }] },
    ],
  },
  {
    id: "nfl.college.redshirt-year", kind: "scene", stage: ["college"], sport: "nfl", from: "posCoach", place: "field", rank: 2,
    if: [{ fact: "redshirt", within: 3 }],
    beats: [
      { who: "narrator", t: "Scout team wears pinnies the color of a highlighter. Yours has someone else's number written inside the collar." },
      { who: "posCoach", t: "This week you're their best player. Literally. You're him. Play him like you hate us." },
    ],
    choices: [
      { id: "hate", t: "Play it like you hate them", then: [{ who: "narrator", t: "Two starters ask the coach to move you to the other end of the field." }], do: [{ rel: "posCoach", by: 8 }, { points: 1 }, { rel: "teammate", by: -3 }] },
      { id: "learn", t: "Play it like him, exactly", then: [{ who: "posCoach", t: "You copied his first step. That means you studied the tape. Nobody studies for scout team." }], do: [{ badge: "film", xp: 10 }, { rel: "posCoach", by: 6 }] },
      { id: "number", t: "Who wore this before me?", then: [{ who: "posCoach", t: "Kid who plays on Sundays now. Pinnies don't get washed enough for it to be lucky. Go." }], do: [{ rel: "posCoach", by: 3 }] },
    ],
  },
  {
    id: "nfl.college.redshirt-game", kind: "group", stage: ["college"], sport: "nfl", from: "friend", rank: 1, title: "home",
    if: [{ fact: "redshirt", within: 10 }, { count: "game.win", gte: 1, season: true }],
    beats: [
      { who: "friend", t: "watching your team on tv. camera found you on the sideline in a hoodie for one second" },
      { who: "friend", t: "you were eating sunflower seeds like a grandpa at a little league game" },
    ],
    choices: [
      { id: "seeds", t: "Ranch flavor. Don't judge me", then: [{ who: "friend", t: "i'm judging the ranch. the rest is fine" }], do: [{ rel: "friend", by: 6 }] },
      { id: "year", t: "Next year they'll find me on the field", then: [{ who: "friend", t: "say less. i'll get a better tv" }], do: [{ rel: "friend", by: 4 }, { persona: "me", by: 3 }] },
    ],
  },
  {
    id: "nfl.college.depth-qb-trust", kind: "scene", stage: ["college"], sport: "nfl", from: "coach", place: "field", rank: 1,
    if: [{ pos: ["QB"] }, { fact: "starter", within: 4 }, { rel: "coach", gte: 10 }],
    beats: [
      { who: "narrator", t: "Practice is over. {coach} hands you a laminated card with nine plays on it and one blank line at the bottom." },
      { who: "coach", t: "The blank one's yours. Third and short, you call whatever you want. Don't make me regret the lamination." },
    ],
    choices: [
      { id: "sneak", t: "Write \"sneak\" and hand it back", then: [{ who: "coach", t: "You're boring. I love boring. Keep the card." }], do: [{ rel: "coach", by: 8 }, { badge: "ice", xp: 6 }] },
      { id: "shot", t: "Write the deep shot", then: [{ who: "coach", t: "On third and one. Okay, gunslinger. It better be open." }], do: [{ persona: "loud", by: 5 }, { rel: "coach", by: 3 }] },
      { id: "think", t: "Can I think about it?", then: [{ who: "coach", t: "You've got till Saturday. Most guys write something in the parking lot." }], do: [{ badge: "film", xp: 6 }] },
    ],
  },

  // ------------------------------------------------------------ coaching storylines
  {
    id: "nfl.college.hot-seat", kind: "headline", stage: ["college"], sport: "nfl", from: "writer", rank: 1,
    title: "A long November at {team}",
    if: [{ count: "game.loss", gte: 4, season: true }, { noFact: "coach.new", within: 12 }],
    beats: [
      { who: "writer", t: "The athletic director was seen leaving the stadium through the loading dock after the last loss, which is not where the athletic director's car is parked." },
      { who: "writer", t: "Inside the building, nobody will say the head coach's name and the word \"buyout\" in the same sentence. They don't have to." },
    ],
  },
  {
    id: "nfl.college.coach-defends", kind: "scene", stage: ["college"], sport: "nfl", from: "coach", place: "locker", rank: 1,
    if: [{ count: "game.loss", gte: 4, season: true }, { last: "won", lte: 0 }],
    beats: [
      { who: "narrator", t: "{coach} is fixing a bent towel rack with his own hands. He doesn't need to. There's a guy for that." },
      { who: "coach", t: "You hear things. I hear them too. My wife reads them to me in the car, which I've asked her not to do." },
      { who: "coach", t: "None of it's on you. I want you to hear me say that while I can still say it." },
    ],
    choices: [
      { id: "with", t: "We're going to win this week.", then: [{ who: "coach", t: "I believe you. Help me with this rack, it's been loose since September." }], do: [{ rel: "coach", by: 9 }] },
      { id: "honest", t: "Some of it's on me.", then: [{ who: "coach", t: "Some of it. Not the part they're writing about." }], do: [{ rel: "coach", by: 6 }, { badge: "leader", xp: 6 }] },
      { id: "leave", t: "Walk out and let him fix it", then: [{ who: "narrator", t: "Behind you, the rack falls off the wall again." }], do: [{ rel: "coach", by: -3 }, { persona: "me", by: 4 }] },
    ],
  },
  {
    id: "nfl.college.fired-news", kind: "text", stage: ["college"], sport: "nfl", from: "posCoach", rank: 2,
    if: [{ fact: "coach.fired", within: 2 }],
    beats: [
      { who: "posCoach", t: "You'll see it on your phone before anyone tells you, so I'm telling you." },
      { who: "posCoach", t: "{v:coach.fired} is out. I don't know about me yet. Nobody's going to know about anybody for about ten days." },
    ],
    choices: [
      { id: "you", t: "Are you staying?", then: [{ who: "posCoach", t: "If they let me. I've got a kid in eighth grade and she just made the volleyball team. I'd like to stay." }], do: [{ rel: "posCoach", by: 8 }] },
      { id: "him", t: "How is he?", then: [{ who: "posCoach", t: "He's cleaning out his office and keeping all the pens. He's okay." }], do: [{ rel: "posCoach", by: 6 }, { rel: "coach", by: 4 }] },
      { id: "me", t: "What does this mean for me?", then: [{ who: "posCoach", t: "Means you get to impress a new guy. Fair question. Ask it nicer next time." }], do: [{ persona: "me", by: 5 }] },
    ],
  },
  {
    id: "nfl.college.new-coach-meet", kind: "scene", stage: ["college"], sport: "nfl", from: "coach", place: "office", rank: 2,
    if: [{ fact: "coach.new", within: 3 }, { any: [{ fact: "coach.fired", within: 4 }, { fact: "coach.left", within: 4 }] }],
    beats: [
      { who: "narrator", t: "The new head coach's office still has the old coach's calendar on the wall. It's turned to the wrong month." },
      { who: "coach", t: "I watched every snap you played last year. Twice. I've got opinions about eleven of them." },
      { who: "coach", t: "Don't worry, eight of them are good." },
    ],
    choices: [
      { id: "three", t: "Tell me the three.", then: [{ who: "coach", t: "Good answer. Everybody else asks about the eight." }], do: [{ rel: "coach", by: 10 }, { badge: "film", xp: 6 }] },
      { id: "old", t: "I liked the last coach.", then: [{ who: "coach", t: "So did I. I'd have hired him. Different job now." }], do: [{ rel: "coach", by: 3 }, { persona: "loud", by: 4 }] },
      { id: "calendar", t: "Your calendar's on the wrong month.", then: [{ who: "coach", t: "I know. I'm leaving it till we win one. Don't tell anybody I'm like that." }], do: [{ rel: "coach", by: 6 }, { flag: "calendar", is: true }] },
    ],
  },
  {
    id: "nfl.college.calendar-turns", kind: "scene", stage: ["college"], sport: "nfl", from: "coach", place: "office", rank: 1,
    if: [{ flag: "calendar" }, { last: "won", gte: 1 }],
    beats: [
      { who: "narrator", t: "The calendar on the wall is on the right month now. Somebody tore off the old pages and left them stacked neatly on the windowsill." },
      { who: "coach", t: "Don't make a big thing of it." },
    ],
    choices: [
      { id: "small", t: "Wouldn't dream of it.", then: [{ who: "coach", t: "Good. Get out of here. Good game." }], do: [{ rel: "coach", by: 7 }] },
      { id: "pages", t: "Can I have one of the old pages?", then: [{ who: "coach", t: "Take September. September was terrible." }], do: [{ rel: "coach", by: 9 }, { flag: "september", is: true }] },
    ],
  },
  {
    id: "nfl.college.coach-left", kind: "call", stage: ["college"], sport: "nfl", from: "coach", rank: 2, title: "Old coach",
    if: [{ fact: "coach.left", within: 2 }, { noFact: "coach.fired", within: 2 }],
    beats: [
      { who: "narrator", t: "He's calling from an airport. You can hear a gate change being announced behind him." },
      { who: "coach", t: "I wanted you to hear it from me. I took the job at {v:coach.left}. It happened in about four hours, which is how these things happen." },
      { who: "coach", t: "I'm not asking you to do anything. I'm just saying, the portal's a real thing and I'd be lying if I said I hadn't thought about it." },
    ],
    choices: [
      { id: "stay", t: "I'm staying. This is my team.", then: [{ who: "coach", t: "Then they're lucky. I mean that. Go beat somebody." }], do: [{ rel: "coach", by: 4 }, { flag: "stayed.loyal", is: true }, { badge: "leader", xp: 6 }] },
      { id: "think", t: "Let me think about it.", then: [{ who: "coach", t: "Think hard. Call your parent. Call me second." }], do: [{ flag: "coach.followed", is: "maybe" }] },
      { id: "hurt", t: "You told me you'd be here four years.", then: [{ who: "coach", t: "I did. I meant it when I said it. That's the worst part of this job." }], do: [{ rel: "coach", by: -10 }, { persona: "loud", by: 5 }] },
    ],
  },
  {
    id: "nfl.college.promise-broken", kind: "scene", stage: ["college"], sport: "nfl", from: "coach", place: "office", rank: 2,
    if: [{ fact: "promise.broken", within: 2 }],
    beats: [
      { who: "narrator", t: "On the shelf behind him there's a photo of you in your high school uniform. He brought it to your living room the day he recruited you." },
      { who: "coach", t: "I said you'd have a real shot. You've had one. It's just that the other guy's had a better one." },
    ],
    choices: [
      { id: "photo", t: "You still have the photo.", then: [{ who: "coach", t: "I keep all of them. Some of those kids I let down. I'm trying not to add you." }], do: [{ rel: "coach", by: 5 }] },
      { id: "said", t: "You said start. Not shot.", then: [{ who: "coach", t: "You might be right. I've said it to a lot of living rooms." }], do: [{ rel: "coach", by: -6 }, { persona: "me", by: 6 }, { flag: "promise.called", is: true }] },
      { id: "work", t: "Then I'll make it a better shot.", then: [{ who: "coach", t: "That's the kind of thing that ends up in my next living room speech. With your name in it." }], do: [{ rel: "coach", by: 8 }, { points: 1 }] },
    ],
  },
  {
    id: "nfl.college.new-pos-coach", kind: "scene", stage: ["college"], sport: "nfl", from: "posCoach", place: "training", rank: 1,
    if: [{ fact: "poscoach.new", within: 3 }],
    beats: [
      { who: "narrator", t: "The new position coach has brought his own drills. One of them involves a tennis ball and a trash can lid." },
      { who: "posCoach", t: "I know it looks dumb. I've had three guys drafted out of this one. Hands up." },
    ],
    choices: [
      { id: "try", t: "Do it without a word", then: [{ who: "posCoach", t: "You're the only one who didn't laugh. That goes in my notebook." }], do: [{ rel: "posCoach", by: 9 }] },
      { id: "laugh", t: "Laugh, then do it anyway", then: [{ who: "posCoach", t: "Laughing is allowed. Dropping it isn't. Again." }], do: [{ rel: "posCoach", by: 4 }, { persona: "loud", by: 3 }] },
      { id: "ask", t: "Ask who the three guys were", then: [{ who: "posCoach", t: "One of them still texts me before every game. Ask me again when you're the fourth." }], do: [{ rel: "posCoach", by: 6 }, { badge: "film", xp: 4 }] },
    ],
  },
  {
    id: "nfl.college.scheme-change", kind: "scene", stage: ["college"], sport: "nfl", from: "posCoach", place: "office", rank: 1,
    if: [{ fact: "coach.new", within: 4 }, { fact: "benched", within: 6 }],
    beats: [
      { who: "narrator", t: "The playbook is new and twice as thick. The old one fit in a back pocket." },
      { who: "posCoach", t: "Different system. In the old one you did three things great. In this one you do six things okay." },
      { who: "posCoach", t: "I can teach six things okay into six things great. It takes a summer you don't want to spend." },
    ],
    choices: [
      { id: "summer", t: "Take my summer.", then: [{ who: "posCoach", t: "Great. I'll see you at 7 every morning. I don't take weekends either." }], do: [{ rel: "posCoach", by: 9 }, { points: 2 }, { wear: 2 }] },
      { id: "three", t: "Why not let me do my three things?", then: [{ who: "posCoach", t: "Because the head coach didn't hire me to run his old system." }], do: [{ persona: "me", by: 5 }, { rel: "posCoach", by: -3 }] },
    ],
  },
  {
    id: "nfl.college.coach-trust-high", kind: "text", stage: ["college"], sport: "nfl", from: "coach", rank: 1,
    if: [{ rel: "coach", gte: 25 }, { last: "grade", gte: 75 }, { last: "won", gte: 1 }],
    beats: [
      { who: "coach", t: "Recruit is in my office right now. 17. Wide-eyed. I showed him your fourth quarter." },
      { who: "coach", t: "Didn't say anything. Just pressed play." },
    ],
    choices: [
      { id: "hi", t: "Tell him to pick a different number than mine", then: [{ who: "coach", t: "Already told him. He asked what number you wore in high school. I said I'd find out." }], do: [{ rel: "coach", by: 5 }, { persona: "loud", by: 3 }] },
      { id: "nice", t: "That means a lot, coach.", then: [{ who: "coach", t: "Don't get mushy. Ice your knee." }], do: [{ rel: "coach", by: 6 }] },
    ],
  },
  {
    id: "nfl.college.coach-trust-low", kind: "scene", stage: ["college"], sport: "nfl", from: "coach", place: "field", rank: 1,
    if: [{ rel: "coach", lte: -15 }, { last: "grade", lte: 50 }],
    beats: [
      { who: "narrator", t: "During the stretch lines {coach} walks the rows. He stops at everyone. He doesn't stop at you." },
      { who: "teammate", t: "That's either really good or really bad." },
    ],
    choices: [
      { id: "go", t: "Go find him after practice", then: [{ who: "coach", t: "You came to me. That's worth something. Tell me what you think happened Saturday." }], do: [{ rel: "coach", by: 10 }, { badge: "leader", xp: 4 }] },
      { id: "fine", t: "It's fine. I'll play my way back.", then: [{ who: "teammate", t: "Bro he skipped you. Everybody saw him skip you." }], do: [{ persona: "loud", by: -3 }, { points: 1 }] },
    ],
  },
  {
    id: "nfl.college.coach-leaves-portal", kind: "text", stage: ["college"], sport: "nfl", from: "rival", rank: 1,
    if: [{ fact: "coach.left", within: 3 }, { rel: "rival", gte: -40 }],
    beats: [
      { who: "rival", t: "so are you following him or what" },
      { who: "rival", t: "asking for me. if you leave i'm the guy. if you stay i'm still the guy but it's harder" },
    ],
    choices: [
      { id: "stay", t: "Staying. Sorry to make it harder", then: [{ who: "rival", t: "lmao. good. i'd have been bored" }], do: [{ rel: "rival", by: 8 }] },
      { id: "dunno", t: "Haven't decided", then: [{ who: "rival", t: "decide before tuesday, the portal closes and i'm superstitious" }], do: [{ rel: "rival", by: 3 }] },
      { id: "you", t: "Why don't YOU follow him", then: [{ who: "rival", t: "he never once called my mom back fr" }], do: [{ rel: "rival", by: 5 }, { persona: "loud", by: 3 }] },
    ],
  },

  // ------------------------------------------------------------ recruiting, the portal, stay or go
  {
    id: "nfl.college.portal-calls", kind: "call", stage: ["college"], sport: "nfl", from: "coach", rank: 2, title: "Unknown number",
    if: [{ fact: "portal.in", within: 2 }],
    beats: [
      { who: "narrator", t: "Your name went into the portal at 9:02. The first call comes at 9:06. It's a coach you've never heard of, and he knows your shoe size." },
      { who: "narrator", t: "By noon you've learned that every school in the country has the best academic support staff in the country." },
    ],
    choices: [
      { id: "list", t: "Make a spreadsheet", then: [{ who: "narrator", t: "Column one: depth chart. Column two: depth chart. Column three: how far from home." }], do: [{ badge: "film", xp: 4 }] },
      { id: "home", t: "Call {parent} first", then: [{ who: "parent", t: "Go where somebody wants you on a Tuesday. Saturdays everybody wants you." }], do: [{ rel: "parent", by: 8 }] },
      { id: "off", t: "Turn the phone off for an hour", then: [{ who: "narrator", t: "When you turn it back on there are thirty-one voicemails. One of them is from your dentist." }], do: [{ wear: -1 }, { persona: "loud", by: -3 }] },
    ],
  },
  {
    id: "nfl.college.transfer-arrive", kind: "scene", stage: ["college"], sport: "nfl", from: "teammate", place: "locker", rank: 2,
    if: [{ fact: "transfer", within: 3 }],
    beats: [
      { who: "narrator", t: "New locker, new colors. The guy next to you has been here four years and keeps a framed photo of his grandmother on the top shelf." },
      { who: "teammate", t: "Portal guy. Okay. Everybody's a portal guy now. I'm the last of the stay-at-home dads." },
    ],
    choices: [
      { id: "grandma", t: "Is that your grandmother?", then: [{ who: "teammate", t: "That's my grandmother. She doesn't like portal guys. You'll have to win her over." }], do: [{ rel: "teammate", by: 8 }] },
      { id: "why", t: "I left for a reason. I'll show you.", then: [{ who: "teammate", t: "Everybody says that. Show me in August." }], do: [{ persona: "me", by: 4 }, { rel: "teammate", by: 2 }] },
      { id: "learn", t: "Teach me the place", then: [{ who: "teammate", t: "Rule one: never eat the dining hall fish on a Thursday. Rule two is also about the fish." }], do: [{ rel: "teammate", by: 10 }, { badge: "leader", xp: 3 }] },
    ],
  },
  {
    id: "nfl.college.transfer-old-school", kind: "feed", stage: ["college"], sport: "nfl", from: "anon", rank: 1,
    if: [{ fact: "transfer", within: 8 }, { last: "grade", gte: 70 }],
    beats: [
      { who: "anon", t: "watching the guy we let walk out the door put up numbers somewhere else is my villain origin story" },
      { who: "anon", t: "he didn't leave, he was ASKED to leave. by the depth chart" },
      { who: "anon", t: "good for him honestly" },
    ],
    do: [{ followers: 6 }],
  },
  {
    id: "nfl.college.stay-decision", kind: "scene", stage: ["college"], sport: "nfl", from: "parent", place: "home", rank: 1,
    if: [{ fact: "stay", within: 2 }, { count: "stay", gte: 2 }],
    beats: [
      { who: "narrator", t: "{parent} is folding laundry that's already folded." },
      { who: "parent", t: "You're going back. Good. I'm glad. I was ready for you to leave and now I have to un-ready." },
    ],
    choices: [
      { id: "help", t: "Help fold the folded laundry", then: [{ who: "parent", t: "You fold like your grandfather. Corners first. Who taught you that?" }], do: [{ rel: "parent", by: 8 }] },
      { id: "one", t: "One more year. Then I go.", then: [{ who: "parent", t: "Say it like that to the coach. Not to me. I don't want to know the date." }], do: [{ rel: "parent", by: 3 }, { persona: "me", by: 3 }] },
    ],
  },
  {
    id: "nfl.college.declare-talk", kind: "scene", stage: ["college"], sport: "nfl", from: "posCoach", place: "office", rank: 2,
    if: [{ fact: "award", within: 3 }, { noFact: "declare" }, { count: "stay", gte: 1 }],
    beats: [
      { who: "narrator", t: "{posCoach} has a printout from a draft website on his desk. It's been folded into quarters, then unfolded." },
      { who: "posCoach", t: "I'm not supposed to have an opinion. The head coach wants you back. I want what's good for you, which is a different meeting." },
    ],
    choices: [
      { id: "say", t: "What would you do?", then: [{ who: "posCoach", t: "I'd go. I didn't, at your age, and I've coached for twenty years because of it. Don't tell him I said that." }], do: [{ rel: "posCoach", by: 10 }, { flag: "pos.said.go", is: true }] },
      { id: "fold", t: "Why's the printout folded?", then: [{ who: "posCoach", t: "Because I keep putting it in my pocket so my wife doesn't see me reading draft websites." }], do: [{ rel: "posCoach", by: 7 }] },
    ],
  },
  {
    id: "nfl.predraft.declared", kind: "headline", stage: ["predraft"], sport: "nfl", from: "writer", rank: 2,
    title: "{name} is going pro",
    if: [{ fact: "declare", within: 3 }],
    beats: [
      { who: "writer", t: "He announced it the way he did most things at {team}: in a hallway, without a podium, to the four people who happened to be there." },
      { who: "writer", t: "One of them was an equipment manager who had been told in advance to have a hat ready. He had the hat ready." },
    ],
    do: [{ followers: 12 }],
  },
  {
    id: "nfl.college.walkon", kind: "scene", stage: ["college"], sport: "nfl", from: "posCoach", place: "locker", rank: 2,
    if: [{ fact: "walkon", within: 6 }],
    beats: [
      { who: "narrator", t: "Walk-ons don't get the travel bag. You get a duffel with somebody else's initials on it and a roll of tape to cover them." },
      { who: "posCoach", t: "Half the guys in this room think you're a nice story. I don't do nice stories. Show up Tuesday." },
    ],
    choices: [
      { id: "tape", t: "Cover the initials", then: [{ who: "narrator", t: "You write your own on the tape. It looks worse than the old ones. You keep it anyway." }], do: [{ rel: "posCoach", by: 5 }, { flag: "walkon.bag", is: true }] },
      { id: "keep", t: "Leave the initials. Find out whose it was.", then: [{ who: "posCoach", t: "Guy who started for three years. Walk-on. Don't let that go to your head." }], do: [{ rel: "posCoach", by: 8 }, { badge: "leader", xp: 4 }] },
    ],
  },
  {
    id: "nfl.college.visit-recruit", kind: "scene", stage: ["college"], sport: "nfl", from: "coach", place: "campus", rank: 1,
    if: [{ fact: "starter", within: 10 }, { count: "game.win", gte: 3, season: true }, { rel: "coach", gte: 5 }],
    beats: [
      { who: "narrator", t: "You're hosting a recruit. He is seventeen, wears a borrowed blazer and has been told to ask you one question." },
      { who: "narrator", t: "He asks it in a very small voice: is it actually as good as they say?" },
    ],
    choices: [
      { id: "true", t: "Tell him the truth: mostly yes", then: [{ who: "narrator", t: "He nods like you've signed something. Later the coach says he committed on the drive home." }], do: [{ rel: "coach", by: 8 }, { badge: "leader", xp: 6 }] },
      { id: "hard", t: "Tell him about the 5 a.m. lifts", then: [{ who: "narrator", t: "He looks at his mother. His mother looks at the coach. The coach looks at you." }], do: [{ rel: "coach", by: -5 }, { persona: "loud", by: 4 }] },
      { id: "food", t: "Take him to the good taco place", then: [{ who: "narrator", t: "He eats four. He asks for your number. He's going to be a problem in two years." }], do: [{ rel: "coach", by: 4 }, { flag: "recruit.tacos", is: true }] },
    ],
  },

  // ------------------------------------------------------------ games
  {
    id: "nfl.college.qb-four-td", kind: "scene", stage: ["college"], sport: "nfl", from: "teammate", place: "locker", rank: 2,
    if: [{ pos: ["QB"] }, { last: "ptd", gte: 4 }],
    beats: [
      { who: "narrator", t: "The center has your four touchdown balls lined up on the bench. He's labeling them with tape and a dying marker." },
      { who: "teammate", t: "I'm writing who caught it, the quarter, and whether I held anybody. Two of them I held somebody." },
    ],
    choices: [
      { id: "give", t: "Give one to the center", then: [{ who: "teammate", t: "No one gives the center a ball. I'm going to cry in the shower like a man." }], do: [{ rel: "teammate", by: 12 }, { badge: "leader", xp: 8 }] },
      { id: "held", t: "Which two did you hold on?", then: [{ who: "teammate", t: "The good ones. Don't tell the film guy." }], do: [{ rel: "teammate", by: 6 }] },
      { id: "home", t: "Send all four home", then: [{ who: "parent", t: "Where do I put four footballs" }, { who: "parent", t: "Nevermind I know where" }], do: [{ rel: "parent", by: 6 }] },
    ],
  },
  {
    id: "nfl.college.qb-three-picks", kind: "text", stage: ["college"], sport: "nfl", from: "posCoach", rank: 2,
    if: [{ pos: ["QB"] }, { last: "int", gte: 3 }],
    beats: [
      { who: "posCoach", t: "{s:int} picks. I'm not going to do the speech. You know the speech." },
      { who: "posCoach", t: "I'll say one thing. The third one you threw while you were still mad about the second one. Find where that happens in your body." },
    ],
    choices: [
      { id: "where", t: "It was in my feet. They stopped.", then: [{ who: "posCoach", t: "Good. That's the answer most guys find in their third year. Monday at 7." }], do: [{ rel: "posCoach", by: 9 }, { badge: "ice", xp: 8 }] },
      { id: "mad", t: "I wasn't mad.", then: [{ who: "posCoach", t: "You threw it eleven miles an hour harder than the other two. The machine says you were mad." }], do: [{ rel: "posCoach", by: 2 }, { badge: "film", xp: 4 }] },
    ],
  },
  {
    id: "nfl.college.rb-big-day", kind: "scene", stage: ["college"], sport: "nfl", from: "teammate", place: "bus", rank: 2,
    if: [{ pos: ["RB"] }, { last: "ryd", gte: 150 }],
    beats: [
      { who: "narrator", t: "On the bus the offensive line has taken the back four rows and is singing something that might be the fight song, at a third of the speed." },
      { who: "teammate", t: "{s:ryd} yards. You know who gets credit for {s:ryd} yards?" },
      { who: "teammate", t: "Say it. Say it so the back of the bus hears it." },
    ],
    choices: [
      { id: "say", t: "\"The big boys up front!\"", then: [{ who: "narrator", t: "The singing gets louder and much worse." }], do: [{ rel: "teammate", by: 12 }, { persona: "me", by: -6 }] },
      { id: "dinner", t: "Promise to buy them dinner", then: [{ who: "teammate", t: "Wings. All of us. You're going to regret this so much." }], do: [{ rel: "teammate", by: 10 }, { badge: "leader", xp: 6 }] },
      { id: "me", t: "I broke four tackles on one of those.", then: [{ who: "teammate", t: "And we'll remember that when we're blocking for the next guy." }], do: [{ rel: "teammate", by: -6 }, { persona: "me", by: 6 }] },
    ],
  },
  {
    id: "nfl.college.rb-fumble", kind: "scene", stage: ["college"], sport: "nfl", from: "posCoach", place: "training", rank: 2,
    if: [{ pos: ["RB", "WR", "TE"] }, { last: "fum", gte: 1 }],
    beats: [
      { who: "narrator", t: "Monday. {posCoach} hands you a ball that's been wrapped in a towel and duct tape until it's twice its size." },
      { who: "posCoach", t: "You carry this to class. You carry it to lunch. Your girlfriend asks, you tell her I said it's the baby." },
    ],
    choices: [
      { id: "carry", t: "Carry it all week", then: [{ who: "narrator", t: "A professor asks you to leave it outside. You take the exam with it under your chair." }], do: [{ rel: "posCoach", by: 9 }, { points: 1 }] },
      { id: "name", t: "Name the ball", then: [{ who: "posCoach", t: "If you name it, you can't fumble it. That's actually how it works. Don't ask me why." }], do: [{ rel: "posCoach", by: 7 }, { flag: "ball.named", is: true }] },
      { id: "fair", t: "One fumble and I'm carrying a baby?", then: [{ who: "posCoach", t: "One fumble on third down at their thirty. Yes. Baby." }], do: [{ persona: "loud", by: 4 }] },
    ],
  },
  {
    id: "nfl.college.wr-two-td", kind: "feed", stage: ["college"], sport: "nfl", from: "anon", rank: 1,
    if: [{ pos: ["WR", "TE"] }, { last: "rectd", gte: 2 }],
    beats: [
      { who: "anon", t: "{opp} decided to cover him with a guy who runs like he's carrying groceries" },
      { who: "anon", t: "#{num} catching everything thrown within six feet of him. adjust your expectations accordingly" },
      { who: "anon", t: "the second touchdown he looked bored. a grown man looking bored in the end zone. respect" },
      { who: "anon", t: "every time the ball goes up to {last} my dad stands up. he has a bad knee. he stands up anyway" },
      { who: "anon", t: "Their safety took a bad angle and then took another bad angle to apologize for the first one" },
      { who: "anon", t: "the stadium announcer has stopped saying his full name. just \"{last}\" now. like a weather report" },
      { who: "anon", t: "watched from a sports bar where nobody went to this school and by the fourth quarter they all did" },
      { who: "anon", t: "{opp} fans in my section went quiet around the second one and started talking about basketball" },
      { who: "anon", t: "I'd like to see the defensive coordinator's notebook for this week. Just to see if it's blank" },
      { who: "anon", t: "my little brother made me rewind the catch nine times. i would have done ten" },
    ],
    do: [{ followers: 9 }], again: 24,
  },
  {
    id: "nfl.college.wr-drops", kind: "scene", stage: ["college"], sport: "nfl", from: "posCoach", place: "field", rank: 2,
    if: [{ pos: ["WR", "TE", "RB"] }, { last: "drop", gte: 2 }],
    beats: [
      { who: "narrator", t: "The JUGS machine is already set up when you get there. It's set to the speed of the throws you dropped." },
      { who: "posCoach", t: "Two hundred. Then we go home. Look the ball all the way into your hands, then look at me so I know you did." },
    ],
    choices: [
      { id: "two", t: "Catch two hundred", then: [{ who: "narrator", t: "You drop the hundred and ninety-eighth. He resets the counter to zero without saying anything." }], do: [{ rel: "posCoach", by: 8 }, { points: 1 }, { wear: 1 }] },
      { id: "talk", t: "It wasn't my hands. It was the sun.", then: [{ who: "posCoach", t: "It was a night game." }], do: [{ rel: "posCoach", by: -4 }, { persona: "loud", by: 4 }] },
    ],
  },
  {
    id: "nfl.college.wr-quiet-day", kind: "text", stage: ["college"], sport: "nfl", from: "rival", rank: 1,
    if: [{ pos: ["WR", "TE"] }, { last: "tgt", lte: 2 }, { fact: "starter", within: 20 }],
    beats: [
      { who: "rival", t: "{s:tgt} targets. i counted from the sideline" },
      { who: "rival", t: "not being mean. i had zero. we can be sad at the same table" },
    ],
    choices: [
      { id: "table", t: "Pick a table. I'll bring fries", then: [{ who: "rival", t: "the corner one by the window. nobody sits there because the heat doesn't work" }], do: [{ rel: "rival", by: 10 }] },
      { id: "ok", t: "We won. That's the part I care about", then: [{ who: "rival", t: "ok captain. say that again when you have one target" }], do: [{ rel: "rival", by: 2 }, { badge: "leader", xp: 4 }] },
    ],
  },
  {
    id: "nfl.college.edge-sacks", kind: "scene", stage: ["college"], sport: "nfl", from: "teammate", place: "locker", rank: 2,
    if: [{ pos: ["EDGE", "LB"] }, { last: "sack", gte: 2 }],
    beats: [
      { who: "narrator", t: "The other team's left tackle finds you after the handshake line. He's a senior. He has a kid's drawing taped inside his helmet." },
      { who: "teammate", t: "He said you're the first guy all year he couldn't get his hands on. He said it like a compliment and like a complaint." },
    ],
    choices: [
      { id: "drawing", t: "Ask him about the drawing", then: [{ who: "narrator", t: "It's from his daughter. It's a horse. He says she can't draw horses and he can't block you, so they're even." }], do: [{ rel: "teammate", by: 4 }, { flag: "tackle.horse", is: true }] },
      { id: "nod", t: "Nod and keep walking", then: [{ who: "narrator", t: "He nods back. You'll see him in a pro camp in two years. He'll remember the nod." }], do: [{ persona: "loud", by: -4 }] },
      { id: "talk", t: "Tell him how you beat him", then: [{ who: "teammate", t: "Did you just give away your move to a guy you play again next year?" }], do: [{ persona: "loud", by: 6 }, { rel: "teammate", by: -2 }] },
    ],
  },
  {
    id: "nfl.college.lb-tackles", kind: "headline", stage: ["college"], sport: "nfl", from: "writer", rank: 1,
    title: "{s:tkl} tackles and a defense that finally sounds like one",
    if: [{ pos: ["LB", "S"] }, { last: "tkl", gte: 12 }],
    beats: [
      { who: "writer", t: "From the press box you can't hear much. You could hear {last} on Saturday, calling out the formation before {opp} had finished breaking the huddle." },
      { who: "writer", t: "Afterward a defensive lineman was asked what changed. He pointed at a locker and said, \"He talks.\"" },
    ],
    do: [{ followers: 8 }, { badge: "leader", xp: 4 }],
  },
  {
    id: "nfl.college.db-pick", kind: "scene", stage: ["college"], sport: "nfl", from: "posCoach", place: "tunnel", rank: 2,
    if: [{ pos: ["CB", "S"] }, { last: "dint", gte: 1 }],
    beats: [
      { who: "narrator", t: "In the tunnel the ball boy is trying to get the interception ball back from you. He's eleven and very serious about procedure." },
      { who: "posCoach", t: "Let him have it. We have a bin of them. Ask him for something better." },
    ],
    choices: [
      { id: "give", t: "Give him the ball", then: [{ who: "narrator", t: "He looks at it like he's never been handed anything before. He runs before anyone can change their mind." }], do: [{ rel: "posCoach", by: 6 }, { followers: 4 }] },
      { id: "trade", t: "Trade it for his wristband", then: [{ who: "narrator", t: "The wristband is too small and has a cartoon shark on it. You wear it the next week." }], do: [{ flag: "shark.band", is: true }, { persona: "brand", by: 2 }] },
      { id: "keep", t: "Keep the ball. It's your first.", then: [{ who: "posCoach", t: "Fair. Write the score on it before you forget it. You'll forget it." }], do: [{ persona: "me", by: 4 }] },
    ],
  },
  {
    id: "nfl.college.db-beaten", kind: "text", stage: ["college"], sport: "nfl", from: "posCoach", rank: 2,
    if: [{ pos: ["CB", "S"] }, { last: "allow", gte: 7 }],
    beats: [
      { who: "posCoach", t: "Seven catches on you. I've got all seven cut up. Five of them were the same mistake." },
      { who: "posCoach", t: "Five of the same mistake is great news. It means there's one thing to fix." },
    ],
    choices: [
      { id: "fix", t: "Show me the one thing.", then: [{ who: "posCoach", t: "Your eyes go to the quarterback on his third step. We'll fix it with a pinnie over your face if we have to." }], do: [{ rel: "posCoach", by: 8 }, { badge: "film", xp: 8 }] },
      { id: "two", t: "What about the other two?", then: [{ who: "posCoach", t: "The other two were just a good receiver. Those happen. Forget those." }], do: [{ rel: "posCoach", by: 5 }] },
    ],
  },
  {
    id: "nfl.college.blowout-win", kind: "group", stage: ["college"], sport: "nfl", from: "teammate", rank: 1, title: "team",
    if: [{ last: "margin", gte: 28 }],
    beats: [
      { who: "teammate", t: "the backup long snapper got in. the BACKUP long snapper" },
      { who: "teammate", t: "his mom was screaming like he scored. section 112 was confused" },
      { who: "friend", t: "{score}. i'd ask what happened but i watched" },
    ],
    choices: [
      { id: "snapper", t: "Best snap of the night honestly", then: [{ who: "teammate", t: "he's printing that out. you've made a man's whole year" }], do: [{ rel: "teammate", by: 8 }] },
      { id: "next", t: "Don't get used to it. Next week's real", then: [{ who: "teammate", t: "ok dad" }], do: [{ badge: "leader", xp: 5 }, { rel: "teammate", by: -1 }] },
    ],
  },
  {
    id: "nfl.college.close-loss", kind: "scene", stage: ["college"], sport: "nfl", from: "posCoach", place: "bus", rank: 2,
    if: [{ last: "won", lte: 0 }, { last: "margin", gte: -3 }],
    beats: [
      { who: "narrator", t: "The bus is quiet except for the heater, which is broken in the on position. It's ninety degrees in the back rows." },
      { who: "posCoach", t: "One play. You're going to replay one play for three days. Pick a different one for each day so it doesn't wear a groove." },
    ],
    choices: [
      { id: "mine", t: "Tell him the play you'll replay", then: [{ who: "posCoach", t: "That wasn't the one that lost it. But that's the one you could've fixed. Good pick." }], do: [{ rel: "posCoach", by: 7 }, { badge: "ice", xp: 5 }] },
      { id: "window", t: "Open a window", then: [{ who: "narrator", t: "Everyone in the back of the bus says thank you. It's the first thing anyone has said for an hour." }], do: [{ rel: "teammate", by: 7 }] },
    ],
  },
  {
    id: "nfl.college.close-win", kind: "scene", stage: ["college"], sport: "nfl", from: "coach", place: "locker", rank: 2,
    if: [{ last: "won", gte: 1 }, { last: "margin", lte: 3 }, { last: "grade", gte: 70 }],
    beats: [
      { who: "narrator", t: "{coach} keeps a game ball for the locker room, and he always pauses too long before he says the name. Tonight he pauses longer." },
      { who: "coach", t: "This one goes to a guy who didn't blink. I watched him not blink for four quarters. It was kind of upsetting, actually." },
    ],
    choices: [
      { id: "take", t: "Take the ball and say nothing", then: [{ who: "narrator", t: "The room yells louder than if you'd said something. You'll learn that about rooms." }], do: [{ rel: "coach", by: 6 }, { badge: "ice", xp: 8 }] },
      { id: "line", t: "Hand it to the offensive line", then: [{ who: "coach", t: "Of course he did. That's why he got it." }], do: [{ rel: "teammate", by: 10 }, { badge: "leader", xp: 8 }, { persona: "me", by: -5 }] },
      { id: "blink", t: "I blinked twice. Third quarter.", then: [{ who: "coach", t: "I'll allow it. Get in the shower." }], do: [{ rel: "coach", by: 5 }, { persona: "loud", by: 3 }] },
    ],
  },
  {
    id: "nfl.college.rivalry-win", kind: "scene", stage: ["college"], sport: "nfl", from: "teammate", place: "field", rank: 2,
    if: [{ fact: "game.rival", is: "won", within: 1 }],
    beats: [
      { who: "narrator", t: "Someone has dug up a square of the other team's sideline grass. It's being passed hand to hand like it's warm." },
      { who: "teammate", t: "Seniors get it first. Then whoever coach says. Then whoever's left gets the dirt." },
    ],
    choices: [
      { id: "wait", t: "Wait your turn", then: [{ who: "narrator", t: "By the time it gets to you it's mostly roots. It's the best roots you've ever held." }], do: [{ rel: "teammate", by: 7 }, { flag: "rival.grass", is: true }] },
      { id: "coach", t: "Hand it to the coach", then: [{ who: "coach", t: "Two years I've been here and nobody's handed it to me. Okay. Okay. I'm fine." }], do: [{ rel: "coach", by: 10 }] },
    ],
  },
  {
    id: "nfl.college.rivalry-loss", kind: "text", stage: ["college"], sport: "nfl", from: "friend", rank: 2,
    if: [{ fact: "game.rival", is: "lost", within: 1 }],
    beats: [
      { who: "friend", t: "my uncle has been texting me about your game for an hour" },
      { who: "friend", t: "he went to the other school. he sent a picture of a cake. he made a cake about it" },
    ],
    choices: [
      { id: "cake", t: "What kind of cake", then: [{ who: "friend", t: "lemon. with their logo in yellow frosting. it looks terrible. i ate two pieces" }], do: [{ rel: "friend", by: 7 }] },
      { id: "year", t: "Tell him to save the recipe for next year", then: [{ who: "friend", t: "he says he's framing that text. you've started a war in my family" }], do: [{ persona: "loud", by: 5 }, { rel: "friend", by: 4 }] },
    ],
  },
  {
    id: "nfl.college.dud-game", kind: "scene", stage: ["college"], sport: "nfl", from: "parent", place: "home", rank: 1,
    if: [{ last: "grade", lte: 35 }],
    beats: [
      { who: "narrator", t: "{parent} drove four hours to the game and four hours back. There's a cooler on the counter with one sandwich still in it." },
      { who: "parent", t: "I made you a sandwich in case you wanted to eat in the car. Then you didn't come out to the car." },
    ],
    choices: [
      { id: "eat", t: "Eat the sandwich now", then: [{ who: "parent", t: "It's been in a cooler eight hours. That's exactly how long it takes to be good." }], do: [{ rel: "parent", by: 9 }] },
      { id: "sorry", t: "I didn't want you to see me.", then: [{ who: "parent", t: "I saw you. I see you every game. That's the deal." }], do: [{ rel: "parent", by: 6 }, { persona: "loud", by: -3 }] },
    ],
  },
  {
    id: "nfl.college.big-game-ranked", kind: "headline", stage: ["college"], sport: "nfl", from: "writer", rank: 1,
    title: "On a night built for somebody else, {last} took it",
    if: [{ last: "grade", gte: 85 }, { last: "won", gte: 1 }, { fact: "starter", within: 30 }],
    beats: [
      { who: "writer", t: "{opp} came in with the better roster, the better ranking and a pregame flyover. The final was {score}." },
      { who: "writer", t: "After it, {last} spent ten minutes signing for kids along the rail and then went back for a youngster he'd missed on the first pass. Nobody asked him to." },
    ],
    do: [{ followers: 20 }], again: 70,
  },
  {
    id: "nfl.college.title-game-win", kind: "scene", stage: ["college"], sport: "nfl", from: "coach", place: "field", rank: 2,
    if: [{ fact: "title", is: "conf", within: 1 }],
    beats: [
      { who: "narrator", t: "Confetti sticks to everything. It's in your eye black, it's in the coach's coffee, it's going to be in your bag until spring." },
      { who: "coach", t: "Somebody get me a towel. No, not that one. A towel that isn't a championship towel. I don't want to ruin it." },
    ],
    choices: [
      { id: "give", t: "Give him your towel", then: [{ who: "coach", t: "Now yours is ruined. I'll buy you a hundred more. Come here." }], do: [{ rel: "coach", by: 9 }] },
      { id: "photo", t: "Get one photo with {posCoach}", then: [{ who: "posCoach", t: "I'm going to look tired in this. Good. I am tired." }], do: [{ rel: "posCoach", by: 9 }] },
      { id: "confetti", t: "Fill your pocket with confetti", then: [{ who: "narrator", t: "Months later you find a piece of it in the dryer. You put it on the windowsill." }], do: [{ flag: "confetti", is: true }] },
    ],
  },
  {
    id: "nfl.college.national-title", kind: "scene", stage: ["college"], sport: "nfl", from: "parent", place: "field", rank: 3,
    if: [{ fact: "title", is: "national", within: 1 }],
    beats: [
      { who: "narrator", t: "Security lets the families onto the field for fifteen minutes. {parent} is moving through the crowd with the focus of someone looking for a lost child." },
      { who: "parent", t: "You're shorter in person. On the screen you're very tall." },
    ],
    choices: [
      { id: "hug", t: "Pick {parent} up off the ground", then: [{ who: "parent", t: "Put me down, they're filming. Don't put me down." }], do: [{ rel: "parent", by: 12 }] },
      { id: "cap", t: "Put your championship cap on {parent}", then: [{ who: "narrator", t: "It's backwards. It stays backwards for the whole drive home." }], do: [{ rel: "parent", by: 10 }, { flag: "parent.cap", is: true }] },
    ],
  },
  {
    id: "nfl.college.playoff-loss", kind: "scene", stage: ["college"], sport: "nfl", from: "posCoach", place: "locker", rank: 2,
    if: [{ last: "won", lte: 0 }, { fact: "game.loss", within: 1 }, { count: "game.win", gte: 10, season: true }],
    beats: [
      { who: "narrator", t: "The seniors are taking their name plates off the lockers. Nobody told them to. They just know that's what happens now." },
      { who: "posCoach", t: "Leave yours. You're not done here. Help the old guys with theirs, they never remember the screws are reversed." },
    ],
    choices: [
      { id: "help", t: "Help a senior with his plate", then: [{ who: "narrator", t: "He hands you the screwdriver and walks to the showers so nobody sees his face." }], do: [{ rel: "teammate", by: 10 }, { badge: "leader", xp: 8 }] },
      { id: "sit", t: "Sit at your locker a while", then: [{ who: "posCoach", t: "Take your time. The bus waits for whoever's last. It always has." }], do: [{ rel: "posCoach", by: 5 }] },
    ],
  },
  {
    id: "nfl.college.bowl-trip", kind: "group", stage: ["college"], sport: "nfl", from: "teammate", rank: 1, title: "team",
    if: [{ fact: "game.big", is: "bowl", within: 2 }],
    beats: [
      { who: "teammate", t: "bowl gift bag had a speaker, a hoodie and a single pickleball paddle. one. no ball" },
      { who: "teammate", t: "we won a trophy shaped like a surfboard. it's in the equipment room. it's taller than me" },
    ],
    choices: [
      { id: "paddle", t: "Anyone want to trade a paddle for a hoodie", then: [{ who: "teammate", t: "we all got paddles bro. there's no market" }], do: [{ rel: "teammate", by: 6 }] },
      { id: "photo", t: "Photo with the surfboard trophy, everybody", then: [{ who: "narrator", t: "Thirty-one guys try to fit behind a surfboard. It's the photo you'll keep." }], do: [{ rel: "teammate", by: 8 }, { badge: "leader", xp: 4 }] },
    ],
  },
  {
    id: "nfl.college.losing-streak", kind: "scene", stage: ["college"], sport: "nfl", from: "teammate", place: "locker", rank: 1,
    if: [{ count: "game.loss", gte: 3, season: true }, { last: "won", lte: 0 }, { count: "game.win", lte: 3, season: true }],
    beats: [
      { who: "narrator", t: "Somebody has written the number of days until the season ends on the whiteboard. The equipment manager erased it. It's back." },
      { who: "teammate", t: "I'm not giving up. I'm counting. Those are different." },
    ],
    choices: [
      { id: "erase", t: "Erase it yourself", then: [{ who: "teammate", t: "Okay. Okay. You're right. That was a bad number to look at." }], do: [{ rel: "teammate", by: 4 }, { badge: "leader", xp: 7 }] },
      { id: "count", t: "Count with him", then: [{ who: "teammate", t: "See? Twenty-six days. That's nothing. We can win one in twenty-six days." }], do: [{ rel: "teammate", by: 8 }] },
    ],
  },
  {
    id: "nfl.college.clinched", kind: "text", stage: ["college"], sport: "nfl", from: "parent", rank: 1,
    if: [{ count: "game.win", gte: 9, season: true }, { last: "won", gte: 1 }, { noFact: "title", within: 2 }],
    beats: [
      { who: "parent", t: "Nine wins" },
      { who: "parent", t: "I looked up what that means for a bowl game. I'm not telling you which ones. I've already looked at hotels" },
    ],
    choices: [
      { id: "where", t: "Which hotels", then: [{ who: "parent", t: "The one with the pool shaped like a guitar. Don't laugh. It's refundable." }], do: [{ rel: "parent", by: 7 }] },
      { id: "wait", t: "Don't book anything yet", then: [{ who: "parent", t: "Too late. It's refundable. I'm not a fool." }], do: [{ rel: "parent", by: 5 }] },
    ],
  },
  {
    id: "nfl.college.award-finalist", kind: "call", stage: ["college"], sport: "nfl", from: "coach", rank: 2, title: "Coach",
    if: [{ fact: "award.finalist", within: 2 }],
    beats: [
      { who: "coach", t: "You're a finalist. There's a dinner. You need a suit that isn't your recruiting suit. That suit was too small two years ago." },
      { who: "coach", t: "The tailor near campus does it in two days if you tell him it's for this. He'll want a photo." },
    ],
    choices: [
      { id: "suit", t: "Get the suit made", then: [{ who: "narrator", t: "The tailor pins it on you and doesn't charge for the extra fitting. He asks for the photo before you've left." }], do: [{ rel: "coach", by: 5 }, { persona: "brand", by: 3 }] },
      { id: "old", t: "Wear the recruiting suit anyway", then: [{ who: "coach", t: "You're going to look like a fifteen-year-old at a wedding. Fine. That's a choice." }], do: [{ persona: "loud", by: -3 }, { flag: "small.suit", is: true }] },
    ],
  },
  {
    id: "nfl.college.won-award", kind: "scene", stage: ["college"], sport: "nfl", from: "posCoach", place: "stage", rank: 2,
    if: [{ fact: "award", within: 2 }, { any: [{ fact: "award", is: "poy" }, { fact: "award", is: "pos:QB" }, { fact: "award", is: "pos:RB" }, { fact: "award", is: "pos:WR" }, { fact: "award", is: "pos:TE" }, { fact: "award", is: "pos:EDGE" }, { fact: "award", is: "pos:LB" }, { fact: "award", is: "pos:CB" }, { fact: "award", is: "pos:S" }] }],
    beats: [
      { who: "narrator", t: "There's a printed card in your jacket pocket with three names you have to thank. The card is soft from being folded and unfolded." },
      { who: "posCoach", t: "Don't read the card. You'll forget the card exists the second they say your name. Just look at your parent and talk." },
    ],
    choices: [
      { id: "card", t: "Read the card", then: [{ who: "narrator", t: "You read all three names. On the drive home you realize you forgot to thank him. He says that's the right order." }], do: [{ rel: "posCoach", by: 4 }] },
      { id: "parent", t: "Look at your parent and talk", then: [{ who: "narrator", t: "You don't remember a word of it. Your parent remembers all of it and will repeat it at Thanksgiving for years." }], do: [{ rel: "parent", by: 12 }, { followers: 15 }] },
      { id: "short", t: "Say thank you and sit down", then: [{ who: "posCoach", t: "Shortest speech in the history of the award. They'll put it on the website." }], do: [{ persona: "loud", by: -5 }, { followers: 6 }] },
    ],
  },
  {
    id: "nfl.college.all-america", kind: "text", stage: ["college"], sport: "nfl", from: "hsCoach", rank: 1,
    if: [{ fact: "allamerican", within: 2 }],
    beats: [
      { who: "hsCoach", t: "They called the school. Wanted a quote for the paper." },
      { who: "hsCoach", t: "I said next one. They didn't know what that meant. You know what it means." },
    ],
    choices: [
      { id: "next", t: "Next one.", then: [{ who: "hsCoach", t: "That's all I needed." }], do: [{ rel: "hsCoach", by: 10 }, { flag: "next.one", is: true }] },
      { id: "proud", t: "You can say you're proud, coach.", then: [{ who: "hsCoach", t: "I'm not saying that over text. Come by the field at Christmas." }], do: [{ rel: "hsCoach", by: 7 }, { flag: "christmas.field", is: true }] },
    ],
  },
  {
    id: "nfl.college.all-conf-snub", kind: "text", stage: ["college"], sport: "nfl", from: "posCoach", rank: 1,
    if: [{ fact: "allconf", is: 2, within: 2 }],
    beats: [
      { who: "posCoach", t: "Second team. I voted. I'm allowed to vote and I'm not allowed to tell you how." },
      { who: "posCoach", t: "I'll tell you this: next year I won't need to vote." },
    ],
    choices: [
      { id: "ok", t: "Second team is a start.", then: [{ who: "posCoach", t: "It's a start that a lot of guys finish at. Don't be one." }], do: [{ rel: "posCoach", by: 5 }, { points: 1 }] },
      { id: "who", t: "Who was first team?", then: [{ who: "posCoach", t: "A guy who's going to be very annoyed in about ten months." }], do: [{ persona: "me", by: 4 }] },
    ],
  },
  {
    id: "nfl.college.season-over-early", kind: "scene", stage: ["college"], sport: "nfl", from: "teammate", place: "campus", rank: 1,
    if: [{ count: "game.win", lte: 5, season: true }, { count: "game.loss", gte: 7, season: true }],
    beats: [
      { who: "narrator", t: "The first Saturday with no game, the campus is loud in a way you've never heard. People are tailgating for basketball." },
      { who: "teammate", t: "This is what it's like for normal people? They just walk around?" },
    ],
    choices: [
      { id: "walk", t: "Walk around like a normal person", then: [{ who: "narrator", t: "Someone recognizes you at the coffee place. They pay for your coffee and then apologize for the season." }], do: [{ rel: "teammate", by: 4 }, { wear: -2 }] },
      { id: "lift", t: "Go lift instead", then: [{ who: "teammate", t: "The building's locked. It's Saturday. Come on, man." }], do: [{ points: 1 }] },
    ],
  },
  {
    id: "nfl.college.injury-room", kind: "scene", stage: ["college"], sport: "nfl", from: "posCoach", place: "training", rank: 2,
    if: [{ fact: "injury", within: 1 }],
    beats: [
      { who: "narrator", t: "The training room smells like ice and menthol and somebody's microwaved lunch. There's a whiteboard with everybody's injury and a little smiley face drawn next to the ones that are getting better." },
      { who: "posCoach", t: "{v:injury}. You'll hear a lot of numbers this week. Only listen to the trainer's." },
    ],
    choices: [
      { id: "listen", t: "Ask the trainer for the real number", then: [{ who: "narrator", t: "She tells you. It's longer than you wanted. She draws a frowning face next to your name and says you get a smiley when you earn it." }], do: [{ wear: -2 }, { badge: "iron", xp: 4 }] },
      { id: "play", t: "I'll play through it.", then: [{ who: "posCoach", t: "You'll play through it on the bike. That's the only through you're getting." }], do: [{ persona: "loud", by: 4 }, { rel: "posCoach", by: 2 }] },
    ],
  },
  {
    id: "nfl.college.injury-watch", kind: "group", stage: ["college"], sport: "nfl", from: "rival", rank: 1, title: "position room",
    if: [{ fact: "injury", within: 3 }, { last: "won", gte: 1 }],
    beats: [
      { who: "rival", t: "won without you. don't let it go to your head that we can" },
      { who: "rival", t: "also your locker smells. i'm keeping it clean for you. i'm a good person" },
    ],
    choices: [
      { id: "thanks", t: "Thank you for your service", then: [{ who: "rival", t: "i found four left socks. explain that" }], do: [{ rel: "rival", by: 7 }] },
      { id: "back", t: "Enjoy it. I'm back soon", then: [{ who: "rival", t: "yeah yeah. heal fast or don't, i'm fine either way. heal fast" }], do: [{ rel: "rival", by: 4 }, { persona: "me", by: 3 }] },
    ],
  },
  {
    id: "nfl.college.injury-return", kind: "scene", stage: ["college"], sport: "nfl", from: "posCoach", place: "field", rank: 2,
    if: [{ fact: "return", within: 1 }],
    beats: [
      { who: "narrator", t: "On the trainer's whiteboard, there's a smiley face next to your name. It's a little lopsided. She drew it with her left hand." },
      { who: "posCoach", t: "First practice back, everybody wants to show me they're fine. Show me you're smart instead. I'll know you're fine." },
    ],
    choices: [
      { id: "smart", t: "Go at eighty percent all day", then: [{ who: "posCoach", t: "That's the best eighty I've seen in a while." }], do: [{ rel: "posCoach", by: 6 }, { wear: -2 }] },
      { id: "fine", t: "Go full speed on the first rep", then: [{ who: "narrator", t: "It holds. You both breathe. He doesn't say anything, which is how you know." }], do: [{ badge: "iron", xp: 6 }, { persona: "loud", by: 3 }] },
    ],
  },
  {
    id: "nfl.college.wear-high", kind: "scene", stage: ["college"], sport: "nfl", from: "parent", place: "home", rank: 1,
    if: [{ me: "wear", gte: 55 }, { count: "game.win", gte: 1, season: true }],
    beats: [
      { who: "narrator", t: "You come down the stairs one at a time, sideways, like it's a ship." },
      { who: "parent", t: "You walk like your grandfather. He was eighty-one." },
    ],
    choices: [
      { id: "rest", t: "Take the week light", then: [{ who: "parent", t: "Good. I'll make the soup. The real soup, not the can." }], do: [{ wear: -4 }, { rel: "parent", by: 6 }] },
      { id: "fine", t: "Everybody walks like this in November.", then: [{ who: "parent", t: "Everybody isn't my kid." }], do: [{ rel: "parent", by: 2 }, { badge: "iron", xp: 4 }] },
    ],
  },
  {
    id: "nfl.college.sponsor-shoot", kind: "scene", stage: ["college"], sport: "nfl", from: "agent", place: "campus", rank: 1,
    if: [{ fact: "sponsor", within: 2 }],
    beats: [
      { who: "narrator", t: "The shoot is in the library, because the brand thinks libraries look serious. You are holding a sports drink and a book you've never read." },
      { who: "narrator", t: "The photographer keeps saying \"less smile, more future.\" Nobody knows what it means, including him." },
    ],
    choices: [
      { id: "book", t: "Ask if you can keep the book", then: [{ who: "narrator", t: "It's a library book. They have to check it back in. You read the first chapter between takes anyway." }], do: [{ persona: "brand", by: 3 }, { followers: 5 }] },
      { id: "future", t: "Give him more future", then: [{ who: "narrator", t: "You look into the middle distance like a man who sees a better tomorrow. It's the shot they use." }], do: [{ persona: "brand", by: 6 }, { followers: 10 }] },
    ],
  },
  {
    id: "nfl.college.media-day", kind: "press", stage: ["college"], sport: "nfl", from: "writer", place: "press", rank: 1,
    if: [{ fact: "media", within: 2 }],
    beats: [
      { who: "narrator", t: "Six microphones taped together on a stand that's too short for you. You have to lean." },
      { who: "writer", t: "There's a lot of talk that this team goes as far as you take it. Is that fair to the other 84 guys?" },
    ],
    choices: [
      { id: "fair", t: "No. Ask the left tackle what he thinks.", then: [{ who: "writer", t: "I did. He said, \"Ask the quarterback.\" You two should talk." }], do: [{ rel: "writer", by: 8 }, { persona: "me", by: -5 }] },
      { id: "yes", t: "I'll take that. Put it on me.", then: [{ who: "writer", t: "That's going in the first paragraph. You know that, right?" }], do: [{ persona: "me", by: 6 }, { persona: "loud", by: 5 }, { followers: 8 }] },
      { id: "lean", t: "Can someone fix the stand?", then: [{ who: "narrator", t: "The room laughs. A man from the athletic department adjusts it. The question goes away." }], do: [{ rel: "writer", by: -2 }, { persona: "loud", by: -2 }] },
    ],
  },
  {
    id: "nfl.college.drill-best", kind: "text", stage: ["college"], sport: "nfl", from: "posCoach", rank: 1,
    if: [{ fact: "drill.best", within: 1 }],
    beats: [
      { who: "posCoach", t: "Saw that today. Didn't say anything at practice because everyone was watching." },
      { who: "posCoach", t: "That's the rep I'll show the young guys next year. Don't let me catch you doing it worse." },
    ],
    choices: [
      { id: "again", t: "I'll do it again tomorrow.", then: [{ who: "posCoach", t: "Do it again tomorrow when you're tired. That's the one I want on film." }], do: [{ rel: "posCoach", by: 6 }, { badge: "film", xp: 4 }] },
      { id: "felt", t: "It felt easy.", then: [{ who: "posCoach", t: "It looked easy. That's how you know it wasn't." }], do: [{ rel: "posCoach", by: 4 }] },
    ],
  },
];
