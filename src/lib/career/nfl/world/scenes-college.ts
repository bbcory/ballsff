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
      { who: "narrator", t: "The depth chart is taped to the film room door. You're on top, and somebody has drawn a little star next to your name in blue pen." },
      { who: "posCoach", t: "Don't look at me, I don't even own a blue pen." },
      { who: "posCoach", t: "You know when you won it? In the walk-throughs. Everybody else is half asleep, and you're out there doing every step. I noticed that." },
    ],
    choices: [
      { id: "who", t: "Then who drew the star?", then: [{ who: "posCoach", t: "No idea. Somebody in that room is happy for you, though. If I were you, I'd go find out who." }], do: [{ rel: "teammate", by: 6 }, { badge: "leader", xp: 6 }] },
      { id: "walk", t: "I'll keep doing them like that.", then: [{ who: "posCoach", t: "Please do. You know how many guys get the job and then start yawning on me the same week?" }], do: [{ rel: "posCoach", by: 8 }, { badge: "film", xp: 6 }] },
      { id: "photo", t: "Take a picture of the door", then: [{ who: "narrator", t: "You crop the star out. Then you put it back in." }], do: [{ persona: "brand", by: 3 }, { followers: 4 }] },
    ],
  },
  {
    id: "nfl.college.benched-text", kind: "text", stage: ["college"], sport: "nfl", from: "posCoach", rank: 2,
    if: [{ fact: "benched", within: 2 }],
    beats: [
      { who: "posCoach", t: "hey, can you come by at 6:15 tomorrow? before the staff meeting" },
      { who: "posCoach", t: "I'd rather talk to you before the rest of them have an opinion" },
    ],
    choices: [
      { id: "early", t: "I'll be there at 6.", then: [{ who: "posCoach", t: "6:15, please. I'm no good to anybody until I've had my coffee" }], do: [{ rel: "posCoach", by: 7 }, { badge: "film", xp: 5 }] },
      { id: "why", t: "Just tell me why.", then: [{ who: "posCoach", t: "not over text, it'll sound worse than it is. I'll tell you everything tomorrow, okay?" }], do: [{ rel: "posCoach", by: 2 }, { persona: "loud", by: 4 }] },
      { id: "read", t: "Don't answer that", then: [{ who: "narrator", t: "At 6:14 the next morning you're sitting outside the office anyway." }], do: [{ persona: "loud", by: -3 }] },
    ],
  },
  {
    id: "nfl.college.benched-office", kind: "scene", stage: ["college"], sport: "nfl", from: "posCoach", place: "office", rank: 2,
    if: [{ after: "nfl.college.benched-text", gap: 0 }, { fact: "benched", within: 4 }],
    beats: [
      { who: "narrator", t: "There's a bowl of mints on the desk that nobody ever touches. {posCoach} pushes it over to you." },
      { who: "posCoach", t: "So there were three plays last week that got you here. I don't want to just tell you which ones. Watch the game with me and see if you can find them." },
    ],
    choices: [
      { id: "watch", t: "Watch all of it, right now", then: [{ who: "posCoach", t: "You got two of them! Honestly, that's better than I thought. The third one's sneaky, it took me a while too." }], do: [{ badge: "film", xp: 12 }, { rel: "posCoach", by: 9 }] },
      { id: "mint", t: "Take a mint.", then: [{ who: "posCoach", t: "Huh. Nobody's ever taken one. Are they any good? I've had that bag for four years." }], do: [{ rel: "posCoach", by: 5 }, { persona: "loud", by: 3 }] },
      { id: "fair", t: "Is this about the plays, or do you just like him more?", then: [{ who: "posCoach", t: "It's the plays. I like you both, and it'd be a lot easier for me if I didn't. Come on, sit down." }], do: [{ rel: "posCoach", by: -3 }, { persona: "me", by: 5 }] },
    ],
  },
  {
    id: "nfl.college.won-it-back", kind: "group", stage: ["college"], sport: "nfl", from: "teammate", rank: 2, title: "position room",
    if: [{ fact: "starter", within: 2 }, { count: "benched", gte: 1 }],
    beats: [
      { who: "teammate", t: "chart's up" },
      { who: "teammate", t: "{first}'s back on top!! somebody tell the walk-on he can have his parking spot back" },
      { who: "rival", t: "congrats. i mean it. i also hate it" },
    ],
    choices: [
      { id: "rival", t: "You'll be back up there, you know you will", then: [{ who: "rival", t: "obviously. but thanks, that was nice lol" }], do: [{ rel: "rival", by: 8 }, { badge: "leader", xp: 5 }] },
      { id: "spot", t: "I never took the walk-on's spot", then: [{ who: "teammate", t: "bro he's been parking at the stadium for three weeks because of you. go tell him" }], do: [{ rel: "teammate", by: 4 }] },
      { id: "quiet", t: "Say nothing", then: [{ who: "narrator", t: "Somebody puts a single trophy under the picture of the chart. You're pretty sure it's the walk-on." }], do: [{ persona: "loud", by: -3 }] },
    ],
  },
  {
    id: "nfl.college.third-string", kind: "scene", stage: ["college"], sport: "nfl", from: "parent", place: "home", rank: 1,
    if: [{ fact: "depth", gte: 3 }, { noFact: "starter" }, { count: "game.win", gte: 2, season: true }],
    beats: [
      { who: "narrator", t: "{parent} has bought a seat cushion in the team's colors. The tag is still on it." },
      { who: "parent", t: "Oh, that's for the games. I told myself I'd take the tag off the day you play. It's silly, I know." },
    ],
    choices: [
      { id: "off", t: "Take the tag off. It could be a while.", then: [{ who: "parent", t: "No, I can't now! What if I take it off and then you never play? You see what you're doing to me?" }], do: [{ rel: "parent", by: 6 }] },
      { id: "soon", t: "Leave it on. It won't be long.", then: [{ who: "parent", t: "I know it won't. The tag scratches a little, though, so if you could hurry up." }], do: [{ rel: "parent", by: 4 }, { persona: "me", by: 3 }] },
    ],
  },
  {
    id: "nfl.college.depth-climb", kind: "text", stage: ["college"], sport: "nfl", from: "posCoach", rank: 1,
    if: [{ fact: "depth", is: 2, within: 2 }, { noFact: "starter", within: 8 }],
    beats: [
      { who: "posCoach", t: "you're second team this week. that means you go in on the third series if we're ahead, the fifth if we're not" },
      { who: "posCoach", t: "if we're way behind you'll play even more. don't you dare hope for that" },
    ],
    choices: [
      { id: "ready", t: "I'll be ready for the third series.", then: [{ who: "posCoach", t: "be ready for the first one. somebody's shoe comes off, and suddenly it's you" }], do: [{ rel: "posCoach", by: 5 }] },
      { id: "joke", t: "Not even a little?", then: [{ who: "posCoach", t: "not even a little! I'm going to be watching your face on the sideline" }], do: [{ rel: "posCoach", by: 3 }, { persona: "loud", by: 3 }] },
    ],
  },
  {
    id: "nfl.college.transfer-at-spot", kind: "scene", stage: ["college"], sport: "nfl", from: "rival", place: "training", rank: 1,
    if: [{ fact: "stay", within: 2 }, { fact: "depth", gte: 2, within: 2 }],
    beats: [
      { who: "narrator", t: "There's a new guy from the portal at your position. He has his own foam roller with his initials on it in silver marker." },
      { who: "rival", t: "so he comes up to me and asks where the good cold tub is. we have ONE cold tub" },
      { who: "rival", t: "and i don't know why, but i told him the good one's broken. so that's a thing now" },
    ],
    choices: [
      { id: "fix", t: "Go tell him the truth.", then: [{ who: "rival", t: "aw, come on. fine. let him finish rolling first, he looks so peaceful" }], do: [{ rel: "rival", by: 3 }, { badge: "leader", xp: 4 }] },
      { id: "keep", t: "Leave it. He'll figure it out.", then: [{ who: "rival", t: "wait, are we on the same side? i don't think that's ever happened before. i like it" }], do: [{ rel: "rival", by: 9 }, { persona: "me", by: 3 }] },
    ],
  },
  {
    id: "nfl.college.redshirt-year", kind: "scene", stage: ["college"], sport: "nfl", from: "posCoach", place: "field", rank: 2,
    if: [{ fact: "redshirt", within: 3 }],
    beats: [
      { who: "narrator", t: "On the scout team you wear a bright yellow pinnie over your pads and pretend to be somebody from the other team." },
      { who: "posCoach", t: "Okay, this week you're their best player. I need you to be him. Go make our starters look bad, they've been way too happy lately." },
    ],
    choices: [
      { id: "hate", t: "Go out there and give them a hard time", then: [{ who: "narrator", t: "After an hour, two of the starters ask if you could maybe practice at the other end of the field." }], do: [{ rel: "posCoach", by: 8 }, { points: 1 }, { rel: "teammate", by: -3 }] },
      { id: "learn", t: "Copy the guy exactly", then: [{ who: "posCoach", t: "Wait, that's his first step. That's exactly how he does it! Did you go watch film for this? Nobody does that for scout team!" }], do: [{ badge: "film", xp: 10 }, { rel: "posCoach", by: 6 }] },
      { id: "number", t: "Who wore this before me?", then: [{ who: "posCoach", t: "A kid who plays on Sundays now. It doesn't mean anything, they just never throw these out. Or wash them. Go on." }], do: [{ rel: "posCoach", by: 3 }] },
    ],
  },
  {
    id: "nfl.college.redshirt-game", kind: "group", stage: ["college"], sport: "nfl", from: "friend", rank: 1, title: "home",
    if: [{ fact: "redshirt", within: 10 }, { count: "game.win", gte: 1, season: true }],
    beats: [
      { who: "friend", t: "i'm watching your game and they just showed you on the sideline!! in a hoodie! for like one second" },
      { who: "friend", t: "you were eating sunflower seeds like somebody's grandpa" },
    ],
    choices: [
      { id: "seeds", t: "They're ranch. Don't judge me", then: [{ who: "friend", t: "RANCH? no, i'm judging you. i was on your side until ranch" }], do: [{ rel: "friend", by: 6 }] },
      { id: "year", t: "Next year they'll show me on the field", then: [{ who: "friend", t: "they better. i'm going to need a bigger tv" }], do: [{ rel: "friend", by: 4 }, { persona: "me", by: 3 }] },
    ],
  },
  {
    id: "nfl.college.depth-qb-trust", kind: "scene", stage: ["college"], sport: "nfl", from: "coach", place: "field", rank: 1,
    if: [{ pos: ["QB"] }, { fact: "starter", within: 4 }, { rel: "coach", gte: 10 }],
    beats: [
      { who: "narrator", t: "After practice {coach} hands you a laminated card. There are nine plays on it, and one empty line at the bottom." },
      { who: "coach", t: "That last line is yours. Third and short, you call what you like, and I won't say a word. I'll probably walk away so I don't have to look." },
    ],
    choices: [
      { id: "sneak", t: "Write \"sneak\" and hand it back", then: [{ who: "coach", t: "A sneak! Oh, thank goodness. I was up half the night worried you'd write something else." }], do: [{ rel: "coach", by: 8 }, { badge: "ice", xp: 6 }] },
      { id: "shot", t: "Write the deep shot", then: [{ who: "coach", t: "On third and one. You're really going to do that to me? Okay. I said I wouldn't say a word. Is he at least going to be open?" }], do: [{ persona: "loud", by: 5 }, { rel: "coach", by: 3 }] },
      { id: "think", t: "Can I think about it?", then: [{ who: "coach", t: "Sure, you've got until Saturday. That's more thinking than most of them do, they fill it in before they get to their car." }], do: [{ badge: "film", xp: 6 }] },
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
      { who: "narrator", t: "{coach} is alone in the locker room, trying to fix a bent towel rack with bare hands." },
      { who: "coach", t: "I know what they're saying about me. My wife reads it to me in the car. I keep asking her to put the radio on instead." },
      { who: "coach", t: "Listen, none of this is on you guys. I wanted to tell you that myself, in case I don't get to later." },
    ],
    choices: [
      { id: "with", t: "We're going to win this week.", then: [{ who: "coach", t: "You know what, I believe you. Can you hold this end? It's been loose since September." }], do: [{ rel: "coach", by: 9 }] },
      { id: "honest", t: "Some of it's on me.", then: [{ who: "coach", t: "Okay, a little bit of it, maybe. But that's my job to fix, and it's not what they're writing about. Thanks for saying it, though." }], do: [{ rel: "coach", by: 6 }, { badge: "leader", xp: 6 }] },
      { id: "leave", t: "Walk out", then: [{ who: "narrator", t: "You're at the door when you hear the rack come off the wall again." }], do: [{ rel: "coach", by: -3 }, { persona: "me", by: 4 }] },
    ],
  },
  {
    id: "nfl.college.fired-news", kind: "text", stage: ["college"], sport: "nfl", from: "posCoach", rank: 2,
    if: [{ fact: "coach.fired", within: 2 }],
    beats: [
      { who: "posCoach", t: "hey, I want you to hear this from me before it's all over your phone" },
      { who: "posCoach", t: "{v:coach.fired} is out. I don't know if I'm staying either. they said it could be ten days before anybody tells us" },
    ],
    choices: [
      { id: "you", t: "Are you staying?", then: [{ who: "posCoach", t: "I want to. my daughter's in eighth grade and she just made the volleyball team, so I'm really hoping I don't have to tell her we're moving" }], do: [{ rel: "posCoach", by: 8 }] },
      { id: "him", t: "How's Coach doing?", then: [{ who: "posCoach", t: "okay, I think. cleaning out the office and taking every single pen" }], do: [{ rel: "posCoach", by: 6 }, { rel: "coach", by: 4 }] },
      { id: "me", t: "What does this mean for me?", then: [{ who: "posCoach", t: "it means you start over with somebody new, and that's scary, I get it. ask me how I'm doing too, though, okay?" }], do: [{ persona: "me", by: 5 }] },
    ],
  },
  {
    id: "nfl.college.new-coach-meet", kind: "scene", stage: ["college"], sport: "nfl", from: "coach", place: "office", rank: 2,
    if: [{ fact: "coach.new", within: 3 }, { any: [{ fact: "coach.fired", within: 4 }, { fact: "coach.left", within: 4 }] }],
    beats: [
      { who: "narrator", t: "The new head coach's office still has the old coach's calendar on the wall. It's on the wrong month." },
      { who: "coach", t: "Come in, come in! I've watched every snap you played last year. Twice. I've got notes on eleven of them." },
      { who: "coach", t: "Don't make that face, eight of them are nice." },
    ],
    choices: [
      { id: "three", t: "What are the other three?", then: [{ who: "coach", t: "Ha! Everybody else asked me about the nice ones. Okay, pull that chair over here, let me show you." }], do: [{ rel: "coach", by: 10 }, { badge: "film", xp: 6 }] },
      { id: "old", t: "I liked the last coach.", then: [{ who: "coach", t: "Me too, I really did. I'm not going to try to be that coach. Just give me a few weeks, okay?" }], do: [{ rel: "coach", by: 3 }, { persona: "loud", by: 4 }] },
      { id: "calendar", t: "Your calendar's on the wrong month.", then: [{ who: "coach", t: "I know. I'm not touching it until we win a game. I'm a little weird about that stuff, please don't tell the team." }], do: [{ rel: "coach", by: 6 }, { flag: "calendar", is: true }] },
    ],
  },
  {
    id: "nfl.college.calendar-turns", kind: "scene", stage: ["college"], sport: "nfl", from: "coach", place: "office", rank: 1,
    if: [{ flag: "calendar" }, { last: "won", gte: 1 }],
    beats: [
      { who: "narrator", t: "The calendar in the office is on the right month. The old pages are in a neat pile on the windowsill." },
      { who: "coach", t: "Yes, I changed it. I did it the second I got in. Can we not make a big deal out of it?" },
    ],
    choices: [
      { id: "small", t: "I didn't see a thing.", then: [{ who: "coach", t: "Thank you. You played great, by the way. Now get out of here before somebody sees me smiling." }], do: [{ rel: "coach", by: 7 }] },
      { id: "pages", t: "Can I have one of the old pages?", then: [{ who: "coach", t: "You want one? Take September. Please, take it, I never want to see September again." }], do: [{ rel: "coach", by: 9 }, { flag: "september", is: true }] },
    ],
  },
  {
    id: "nfl.college.coach-left", kind: "call", stage: ["college"], sport: "nfl", from: "coach", rank: 2, title: "Old coach",
    if: [{ fact: "coach.left", within: 2 }, { noFact: "coach.fired", within: 2 }],
    beats: [
      { who: "narrator", t: "Your old coach is calling from an airport. You can hear them announcing a gate change." },
      { who: "coach", t: "Hey, I wanted to be the one who tells you. I'm taking the job at {v:coach.left}. They called this morning and I had about four hours to decide." },
      { who: "coach", t: "I'm not asking you to come with me. I'm not allowed to. But you know the portal's there, and I'd be lying if I said I hadn't thought about it." },
    ],
    choices: [
      { id: "stay", t: "I'm staying. This is my team.", then: [{ who: "coach", t: "Good. No, really, good for you. They're lucky to have you, and I'm going to hate playing against you." }], do: [{ rel: "coach", by: 4 }, { flag: "stayed.loyal", is: true }, { badge: "leader", xp: 6 }] },
      { id: "think", t: "Let me think about it.", then: [{ who: "coach", t: "Take your time. And call home first, before you call me. I mean that." }], do: [{ flag: "coach.followed", is: "maybe" }] },
      { id: "hurt", t: "You told me you'd be here four years.", then: [{ who: "coach", t: "I know I did. And I meant it when I said it. I don't have a good answer for you, I'm sorry." }], do: [{ rel: "coach", by: -10 }, { persona: "loud", by: 5 }] },
    ],
  },
  {
    id: "nfl.college.promise-broken", kind: "scene", stage: ["college"], sport: "nfl", from: "coach", place: "office", rank: 2,
    if: [{ fact: "promise.broken", within: 2 }],
    beats: [
      { who: "narrator", t: "There's a photo on the office shelf of you in your high school uniform. It's the one from the day {coach} came to your house." },
      { who: "coach", t: "I told you you'd get a real shot here, and I think you got one. He's just been better. I hate saying that to you." },
    ],
    choices: [
      { id: "photo", t: "You still have that photo.", then: [{ who: "coach", t: "I keep one of everybody I recruit. I look at them when I have to make a call like this. It doesn't help, but I do it." }], do: [{ rel: "coach", by: 5 }] },
      { id: "said", t: "You said I'd start. You didn't say \"a shot.\"", then: [{ who: "coach", t: "Did I? ...I might have. I've sat in a lot of living rooms, and I get excited. I'm sorry. You've got a right to be mad." }], do: [{ rel: "coach", by: -6 }, { persona: "me", by: 6 }, { flag: "promise.called", is: true }] },
      { id: "work", t: "Then I'll go out there and win it.", then: [{ who: "coach", t: "Yeah? Good. I was scared you'd walk out of here and call the portal. I'd love for you to make me look dumb." }], do: [{ rel: "coach", by: 8 }, { points: 1 }] },
    ],
  },
  {
    id: "nfl.college.new-pos-coach", kind: "scene", stage: ["college"], sport: "nfl", from: "posCoach", place: "training", rank: 1,
    if: [{ fact: "poscoach.new", within: 3 }],
    beats: [
      { who: "narrator", t: "The new position coach has brought new drills along. This one uses a tennis ball and the lid of a trash can." },
      { who: "posCoach", t: "Yes, I know what it looks like. Three guys got drafted after doing this with me, so just hold the lid and trust me. Hands up!" },
    ],
    choices: [
      { id: "try", t: "Do it without a word", then: [{ who: "posCoach", t: "You didn't even ask! Everybody asks. The guys before you laughed so hard I had to wait." }], do: [{ rel: "posCoach", by: 9 }] },
      { id: "laugh", t: "Laugh, then do it anyway", then: [{ who: "posCoach", t: "Go ahead, get it out. You can laugh all you want as long as you catch it. Again!" }], do: [{ rel: "posCoach", by: 4 }, { persona: "loud", by: 3 }] },
      { id: "ask", t: "Who were the three guys?", then: [{ who: "posCoach", t: "One of them still texts me before every game. He says he hates tennis now. I'll tell you the rest when you've caught twenty." }], do: [{ rel: "posCoach", by: 6 }, { badge: "film", xp: 4 }] },
    ],
  },
  {
    id: "nfl.college.scheme-change", kind: "scene", stage: ["college"], sport: "nfl", from: "posCoach", place: "office", rank: 1,
    if: [{ fact: "coach.new", within: 4 }, { fact: "benched", within: 6 }],
    beats: [
      { who: "narrator", t: "There's a new playbook on the desk. It's about twice as thick as the old one." },
      { who: "posCoach", t: "So here's my problem. In the old system you did three things, and you were great at them. In this one there are six, and right now you're just okay." },
      { who: "posCoach", t: "I can get you there, I really think so. But it'd take your whole summer, and I know you had plans." },
    ],
    choices: [
      { id: "summer", t: "You can have my summer.", then: [{ who: "posCoach", t: "Really? All right! Seven in the morning, then, every day. I'll bring breakfast, I feel bad already." }], do: [{ rel: "posCoach", by: 9 }, { points: 2 }, { wear: 2 }] },
      { id: "three", t: "Why can't I just do my three things?", then: [{ who: "posCoach", t: "I asked the same question, trust me. The head coach wants the new system. I lost that one, so now we both have to learn it." }], do: [{ persona: "me", by: 5 }, { rel: "posCoach", by: -3 }] },
    ],
  },
  {
    id: "nfl.college.coach-trust-high", kind: "text", stage: ["college"], sport: "nfl", from: "coach", rank: 1,
    if: [{ rel: "coach", gte: 25 }, { last: "grade", gte: 75 }, { last: "won", gte: 1 }],
    beats: [
      { who: "coach", t: "I've got a recruit in my office right now, 17, can't stop bouncing his leg. so I put on your fourth quarter" },
      { who: "coach", t: "I didn't say anything, I just let it play. he hasn't blinked in ten minutes" },
    ],
    choices: [
      { id: "hi", t: "Tell him my number's taken", then: [{ who: "coach", t: "too late, he already asked what number you wore in high school. I told him I'd find out" }], do: [{ rel: "coach", by: 5 }, { persona: "loud", by: 3 }] },
      { id: "nice", t: "That means a lot, coach.", then: [{ who: "coach", t: "well, it's true. okay, go put some ice on that knee before we both get weird about this" }], do: [{ rel: "coach", by: 6 }] },
    ],
  },
  {
    id: "nfl.college.coach-trust-low", kind: "scene", stage: ["college"], sport: "nfl", from: "coach", place: "field", rank: 1,
    if: [{ rel: "coach", lte: -15 }, { last: "grade", lte: 50 }],
    beats: [
      { who: "narrator", t: "During stretching {coach} walks down the rows and talks to everybody. When it's your turn, {coach} keeps walking." },
      { who: "teammate", t: "Did you see that? Coach got to you and just kept going. What did you do?" },
    ],
    choices: [
      { id: "go", t: "Find the coach after practice", then: [{ who: "coach", t: "I was hoping you'd come. I didn't know how to start this. So you tell me: what happened out there on Saturday?" }], do: [{ rel: "coach", by: 10 }, { badge: "leader", xp: 4 }] },
      { id: "fine", t: "It's fine. I'll play my way back.", then: [{ who: "teammate", t: "It's not fine, man! Everybody saw it! The kicker asked me if you're in trouble!" }], do: [{ persona: "loud", by: -3 }, { points: 1 }] },
    ],
  },
  {
    id: "nfl.college.coach-leaves-portal", kind: "text", stage: ["college"], sport: "nfl", from: "rival", rank: 1,
    if: [{ fact: "coach.left", within: 3 }, { rel: "rival", gte: -40 }],
    beats: [
      { who: "rival", t: "so are you going with coach or what" },
      { who: "rival", t: "i'm asking for me. if you leave i get your spot. if you stay i still get it, it just takes longer" },
    ],
    choices: [
      { id: "stay", t: "I'm staying. Sorry to make it harder", then: [{ who: "rival", t: "lol good. it'd be so boring here without you" }], do: [{ rel: "rival", by: 8 }] },
      { id: "dunno", t: "I haven't decided yet", then: [{ who: "rival", t: "well decide by tuesday, that's when the portal closes. i can't sleep like this" }], do: [{ rel: "rival", by: 3 }] },
      { id: "you", t: "Why don't YOU go, then", then: [{ who: "rival", t: "coach never called my mom back. not once. she still brings it up" }], do: [{ rel: "rival", by: 5 }, { persona: "loud", by: 3 }] },
    ],
  },

  // ------------------------------------------------------------ recruiting, the portal, stay or go
  {
    id: "nfl.college.portal-calls", kind: "call", stage: ["college"], sport: "nfl", from: "coach", rank: 2, title: "Unknown number",
    if: [{ fact: "portal.in", within: 2 }],
    beats: [
      { who: "narrator", t: "Your name goes into the portal at 9:02. At 9:06 your phone rings, and it's a coach you've never heard of who already knows your shoe size." },
      { who: "narrator", t: "By noon you've lost count of the schools, and every one of them has told you they feel like a family." },
    ],
    choices: [
      { id: "list", t: "Make a spreadsheet", then: [{ who: "narrator", t: "You make a column for who's ahead of you at your spot, and one for how far it is from home. After an hour you've only filled in those two." }], do: [{ badge: "film", xp: 4 }] },
      { id: "home", t: "Call {parent} first", then: [{ who: "parent", t: "They're calling already? Okay, listen. Don't pick the one that's nicest today, they're all nice today. Ask what happens when you have a bad game." }], do: [{ rel: "parent", by: 8 }] },
      { id: "off", t: "Turn the phone off for an hour", then: [{ who: "narrator", t: "When you turn it back on there are thirty-one voicemails. One of them is from your dentist." }], do: [{ wear: -1 }, { persona: "loud", by: -3 }] },
    ],
  },
  {
    id: "nfl.college.transfer-arrive", kind: "scene", stage: ["college"], sport: "nfl", from: "teammate", place: "locker", rank: 2,
    if: [{ fact: "transfer", within: 3 }],
    beats: [
      { who: "narrator", t: "New locker, new colors. The guy next to you keeps a framed photo of his grandmother on the top shelf." },
      { who: "teammate", t: "You're the portal guy, right? One of them, anyway. I've been here four years. I had to learn so many new names this summer." },
    ],
    choices: [
      { id: "grandma", t: "Is that your grandmother?", then: [{ who: "teammate", t: "Yeah, that's Grandma. She doesn't trust anybody who transfers. She's coming Saturday, so I'd wear a nice shirt." }], do: [{ rel: "teammate", by: 8 }] },
      { id: "why", t: "I left for a reason. You'll see.", then: [{ who: "teammate", t: "Okay, okay. The last one said that too. I hope you're right, though, we could really use you." }], do: [{ persona: "me", by: 4 }, { rel: "teammate", by: 2 }] },
      { id: "learn", t: "So what do I need to know around here?", then: [{ who: "teammate", t: "Don't eat the fish on Thursdays. I'm so serious. Come on, I'll show you where everything is, and then I'll show you the fish." }], do: [{ rel: "teammate", by: 10 }, { badge: "leader", xp: 3 }] },
    ],
  },
  {
    id: "nfl.college.transfer-old-school", kind: "feed", stage: ["college"], sport: "nfl", from: "anon", rank: 1,
    if: [{ fact: "transfer", within: 8 }, { last: "grade", gte: 70 }],
    beats: [
      { who: "anon", t: "we had this guy. he was RIGHT HERE. and we let him walk out the door and now i have to watch this" },
      { who: "anon", t: "he didn't leave, he was stuck on the depth chart. what was he supposed to do" },
      { who: "anon", t: "honestly good for him. i'm still mad" },
    ],
    do: [{ followers: 6 }],
  },
  {
    id: "nfl.college.stay-decision", kind: "scene", stage: ["college"], sport: "nfl", from: "parent", place: "home", rank: 1,
    if: [{ fact: "stay", within: 2 }, { count: "stay", gte: 2 }],
    beats: [
      { who: "narrator", t: "{parent} is folding laundry that has already been folded." },
      { who: "parent", t: "So you're going back! Good. No, I'm happy. I got myself all ready to be sad, and now I don't know what to do with it." },
    ],
    choices: [
      { id: "help", t: "Help fold the folded laundry", then: [{ who: "parent", t: "You do the corners first, just like your grandfather. Did I teach you that? I don't think I taught you that." }], do: [{ rel: "parent", by: 8 }] },
      { id: "one", t: "One more year, and then I'm going.", then: [{ who: "parent", t: "I know. You can tell your coach that. You don't have to tell me yet, okay? Just hand me those socks." }], do: [{ rel: "parent", by: 3 }, { persona: "me", by: 3 }] },
    ],
  },
  {
    id: "nfl.college.declare-talk", kind: "scene", stage: ["college"], sport: "nfl", from: "posCoach", place: "office", rank: 2,
    if: [{ fact: "award", within: 3 }, { noFact: "declare" }, { count: "stay", gte: 1 }],
    beats: [
      { who: "narrator", t: "{posCoach} has a page from a draft website on the desk. It's been folded up small and opened again a few times." },
      { who: "posCoach", t: "I'm supposed to talk you into staying. The head coach asked me to. But I keep reading this thing, and I don't think I can do it." },
    ],
    choices: [
      { id: "say", t: "What would you do?", then: [{ who: "posCoach", t: "I'd go. I had the chance at your age and I stayed, and I've wondered about it for twenty years. You did not hear that from me." }], do: [{ rel: "posCoach", by: 10 }, { flag: "pos.said.go", is: true }] },
      { id: "fold", t: "Why is it all folded up?", then: [{ who: "posCoach", t: "It's been in my pocket all week. My wife thinks I'm going crazy, I read it at dinner." }], do: [{ rel: "posCoach", by: 7 }] },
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
      { who: "narrator", t: "Walk-ons don't get a team bag. You get an old duffel with somebody else's initials on it, and a roll of tape." },
      { who: "posCoach", t: "I'm going to be honest, some of the guys think it's cute that you're here. I don't. I watched you run. So come Tuesday, and be early." },
    ],
    choices: [
      { id: "tape", t: "Cover the initials", then: [{ who: "narrator", t: "You write your own on the tape. It looks terrible, and you leave it like that." }], do: [{ rel: "posCoach", by: 5 }, { flag: "walkon.bag", is: true }] },
      { id: "keep", t: "Whose bag was this?", then: [{ who: "posCoach", t: "Oh, he was a walk-on, too. He ended up starting for three years. I may have picked that bag out on purpose." }], do: [{ rel: "posCoach", by: 8 }, { badge: "leader", xp: 4 }] },
    ],
  },
  {
    id: "nfl.college.visit-recruit", kind: "scene", stage: ["college"], sport: "nfl", from: "coach", place: "campus", rank: 1,
    if: [{ fact: "starter", within: 10 }, { count: "game.win", gte: 3, season: true }, { rel: "coach", gte: 5 }],
    beats: [
      { who: "narrator", t: "You're showing a recruit around. He's seventeen, in a jacket that's too big for him, and he hasn't said a word in half an hour." },
      { who: "narrator", t: "Then, very quietly, when nobody else is close: \"Is it really as good as they say?\"" },
    ],
    choices: [
      { id: "true", t: "\"Mostly, yeah.\"", then: [{ who: "narrator", t: "\"Mostly,\" he says, and he looks relieved. Later you hear that he committed on the drive home." }], do: [{ rel: "coach", by: 8 }, { badge: "leader", xp: 6 }] },
      { id: "hard", t: "Tell him about the 5 a.m. lifts", then: [{ who: "narrator", t: "\"Every day?\" he says. He looks at his mother. His mother looks at the coach, and the coach looks at you." }], do: [{ rel: "coach", by: -5 }, { persona: "loud", by: 4 }] },
      { id: "food", t: "Take him to the good taco place", then: [{ who: "narrator", t: "He eats four and tells you his whole life story. When he leaves, he asks if he can have your number." }], do: [{ rel: "coach", by: 4 }, { flag: "recruit.tacos", is: true }] },
    ],
  },

  // ------------------------------------------------------------ games
  {
    id: "nfl.college.qb-four-td", kind: "scene", stage: ["college"], sport: "nfl", from: "teammate", place: "locker", rank: 2,
    if: [{ pos: ["QB"] }, { last: "ptd", gte: 4 }],
    beats: [
      { who: "narrator", t: "The center has all of your touchdown balls lined up on the bench, and he's writing on them with a marker that's almost dry." },
      { who: "teammate", t: "I'm putting down who caught it and which quarter. And whether I was holding somebody. Which, uh, was two of them." },
    ],
    choices: [
      { id: "give", t: "Give one to him", then: [{ who: "teammate", t: "For me? Nobody gives the center a ball! I snapped it to you, that's all I... man. I have to go take a shower." }], do: [{ rel: "teammate", by: 12 }, { badge: "leader", xp: 8 }] },
      { id: "held", t: "Which two did you hold on?", then: [{ who: "teammate", t: "The two best ones. What? He was going to kill you! Don't tell the coaches." }], do: [{ rel: "teammate", by: 6 }] },
      { id: "home", t: "Send them all home", then: [{ who: "parent", t: "A box came. It's all footballs. Where am I supposed to put these" }, { who: "parent", t: "Never mind, I moved the lamp" }], do: [{ rel: "parent", by: 6 }] },
    ],
  },
  {
    id: "nfl.college.qb-three-picks", kind: "text", stage: ["college"], sport: "nfl", from: "posCoach", rank: 2,
    if: [{ pos: ["QB"] }, { last: "int", gte: 3 }],
    beats: [
      { who: "posCoach", t: "{s:int} picks. I'm not going to yell, I figure you're doing plenty of that yourself" },
      { who: "posCoach", t: "I watched the third one again. I think you were still mad about the second one when you let it go. does that sound right?" },
    ],
    choices: [
      { id: "where", t: "Yeah. My feet just stopped.", then: [{ who: "posCoach", t: "that's what I saw too! okay, good, feet we can fix. Monday at 7, bring coffee" }], do: [{ rel: "posCoach", by: 9 }, { badge: "ice", xp: 8 }] },
      { id: "mad", t: "I wasn't mad.", then: [{ who: "posCoach", t: "you threw it so hard the guy who caught it was shaking his hand. it's okay to be mad, just tell me next time" }], do: [{ rel: "posCoach", by: 2 }, { badge: "film", xp: 4 }] },
    ],
  },
  {
    id: "nfl.college.rb-big-day", kind: "scene", stage: ["college"], sport: "nfl", from: "teammate", place: "bus", rank: 2,
    if: [{ pos: ["RB"] }, { last: "ryd", gte: 150 }],
    beats: [
      { who: "narrator", t: "The offensive line has taken over the back of the bus. They're singing the fight song, very slowly and very badly." },
      { who: "teammate", t: "{s:ryd} yards! And who was in front of you for all {s:ryd} of them? I just want to hear you say it." },
      { who: "teammate", t: "Louder, though. Some of these guys can't hear so well." },
    ],
    choices: [
      { id: "say", t: "\"The big boys up front!\"", then: [{ who: "narrator", t: "The whole back of the bus roars, and the singing starts over. It's even worse now." }], do: [{ rel: "teammate", by: 12 }, { persona: "me", by: -6 }] },
      { id: "dinner", t: "\"Dinner's on me, all of you.\"", then: [{ who: "teammate", t: "Wings! He said wings! No, you said dinner, and dinner's wings. Do you know how much we eat? You have no idea." }], do: [{ rel: "teammate", by: 10 }, { badge: "leader", xp: 6 }] },
      { id: "me", t: "\"I broke four tackles on one of those.\"", then: [{ who: "teammate", t: "Oh, did you? By yourself? Okay. Guys, he says he doesn't need us next week." }], do: [{ rel: "teammate", by: -6 }, { persona: "me", by: 6 }] },
    ],
  },
  {
    id: "nfl.college.rb-fumble", kind: "scene", stage: ["college"], sport: "nfl", from: "posCoach", place: "training", rank: 2,
    if: [{ pos: ["RB", "WR", "TE"] }, { last: "fum", gte: 1 }],
    beats: [
      { who: "narrator", t: "Monday. {posCoach} gives you a football wrapped in a towel and so much duct tape that it's twice its normal size." },
      { who: "posCoach", t: "This goes everywhere with you this week. Class, lunch, the bathroom, I don't care. If anybody asks, it's your baby." },
    ],
    choices: [
      { id: "carry", t: "Carry it all week", then: [{ who: "narrator", t: "One professor makes you leave it out in the hall. You ask a stranger to watch it." }], do: [{ rel: "posCoach", by: 9 }, { points: 1 }] },
      { id: "name", t: "Name the ball", then: [{ who: "posCoach", t: "You named it? Already? Oh, that's perfect. Nobody ever drops one they've named. I don't know why, it just works." }], do: [{ rel: "posCoach", by: 7 }, { flag: "ball.named", is: true }] },
      { id: "fair", t: "I fumble one time and I get a baby?", then: [{ who: "posCoach", t: "One time, yes! I aged five years on that play. Support the head, please." }], do: [{ persona: "loud", by: 4 }] },
    ],
  },
  {
    id: "nfl.college.wr-two-td", kind: "feed", stage: ["college"], sport: "nfl", from: "anon", rank: 1,
    if: [{ pos: ["WR", "TE"] }, { last: "rectd", gte: 2 }],
    beats: [
      { who: "anon", t: "who did {opp} have on him?? that guy runs like he's carrying groceries" },
      { who: "anon", t: "just throw it near #{num}. it doesn't have to be good. he'll get it" },
      { who: "anon", t: "he looked BORED on the second touchdown. i'd be crying" },
      { who: "anon", t: "every time the ball goes up to {last} my dad stands up. he has a bad knee. he does it every time" },
      { who: "anon", t: "their safety took such a bad angle he ended up in our band" },
      { who: "anon", t: "the announcer doesn't even say his whole name anymore. just \"{last}\" and everybody screams" },
      { who: "anon", t: "i'm in a bar where nobody went to this school and now all of us are fans" },
      { who: "anon", t: "the {opp} fans behind me started talking about basketball after the second one" },
      { who: "anon", t: "does {opp} have a plan for him or are we all just watching the same thing" },
      { who: "anon", t: "my little brother made me rewind that catch nine times. i didn't mind" },
    ],
    do: [{ followers: 9 }], again: 24,
  },
  {
    id: "nfl.college.wr-drops", kind: "scene", stage: ["college"], sport: "nfl", from: "posCoach", place: "field", rank: 2,
    if: [{ pos: ["WR", "TE", "RB"] }, { last: "drop", gte: 2 }],
    beats: [
      { who: "narrator", t: "The ball machine is already running when you get to the field, set to the same speed as the throws you dropped." },
      { who: "posCoach", t: "Two hundred, and then I'll buy you dinner. I think you're looking upfield too early. So catch it, then look at me, so I know you saw it all the way in." },
    ],
    choices: [
      { id: "two", t: "Catch two hundred", then: [{ who: "narrator", t: "You drop number one ninety-eight. {posCoach} winces, says \"Sorry,\" and sets the counter back to zero." }], do: [{ rel: "posCoach", by: 8 }, { points: 1 }, { wear: 1 }] },
      { id: "talk", t: "It wasn't my hands. The sun was in my eyes.", then: [{ who: "posCoach", t: "We played at night! Oh, that's bad. That's really bad. Come on, get over there." }], do: [{ rel: "posCoach", by: -4 }, { persona: "loud", by: 4 }] },
    ],
  },
  {
    id: "nfl.college.wr-quiet-day", kind: "text", stage: ["college"], sport: "nfl", from: "rival", rank: 1,
    if: [{ pos: ["WR", "TE"] }, { last: "tgt", lte: 2 }, { fact: "starter", within: 20 }],
    beats: [
      { who: "rival", t: "{s:tgt} targets?? i counted from the sideline" },
      { who: "rival", t: "i'm not making fun of you, i had zero. we can go be sad together if you want" },
    ],
    choices: [
      { id: "table", t: "Pick a table, I'll bring fries", then: [{ who: "rival", t: "the corner one by the window. nobody sits there because the heat's broken. bring a jacket" }], do: [{ rel: "rival", by: 10 }] },
      { id: "ok", t: "I'm okay. As long as the team's doing good", then: [{ who: "rival", t: "ok captain. say that again when they throw you ONE" }], do: [{ rel: "rival", by: 2 }, { badge: "leader", xp: 4 }] },
    ],
  },
  {
    id: "nfl.college.edge-sacks", kind: "scene", stage: ["college"], sport: "nfl", from: "teammate", place: "locker", rank: 2,
    if: [{ pos: ["EDGE", "LB"] }, { last: "sack", gte: 2 }],
    beats: [
      { who: "narrator", t: "After the handshakes the other team's left tackle comes looking for you. There's a kid's drawing taped inside his helmet." },
      { who: "teammate", t: "He told me you're the first guy all year he couldn't get his hands on. I think he was being nice? He looked like he wanted to lie down." },
    ],
    choices: [
      { id: "drawing", t: "Ask him about the drawing", then: [{ who: "narrator", t: "\"My daughter did it. It's a horse.\" You both look at it. \"She can't draw horses,\" he says, \"and I can't block you.\"" }], do: [{ rel: "teammate", by: 4 }, { flag: "tackle.horse", is: true }] },
      { id: "nod", t: "Nod and keep walking", then: [{ who: "narrator", t: "He nods back. \"See you in the pros,\" he calls after you. He sounds like he's dreading it." }], do: [{ persona: "loud", by: -4 }] },
      { id: "talk", t: "Tell him how you beat him", then: [{ who: "teammate", t: "Did you just explain your best move to him? We play them again next year! Why would you do that?" }], do: [{ persona: "loud", by: 6 }, { rel: "teammate", by: -2 }] },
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
      { who: "narrator", t: "In the tunnel the ball boy wants the interception ball back. He's eleven, and he takes his job very seriously." },
      { who: "posCoach", t: "Oh, let him have it, we've got a whole bin of them. Look at him, he's going to call security on you." },
    ],
    choices: [
      { id: "give", t: "Give it back, then tell him to keep it", then: [{ who: "narrator", t: "\"Keep it, keep it?\" he asks. Then he runs, before anybody can change their mind." }], do: [{ rel: "posCoach", by: 6 }, { followers: 4 }] },
      { id: "trade", t: "Trade it for his wristband", then: [{ who: "narrator", t: "He thinks about it for a long time. The wristband has a cartoon shark on it, and it's much too small for you. You wear it the next week." }], do: [{ flag: "shark.band", is: true }, { persona: "brand", by: 2 }] },
      { id: "keep", t: "Can't I keep this one?", then: [{ who: "posCoach", t: "Sure you can. I'll talk to him. Write the score on it tonight, though, I never did, and now I've got a shelf of balls and no idea." }], do: [{ persona: "me", by: 4 }] },
    ],
  },
  {
    id: "nfl.college.db-beaten", kind: "text", stage: ["college"], sport: "nfl", from: "posCoach", rank: 2,
    if: [{ pos: ["CB", "S"] }, { last: "allow", gte: 7 }],
    beats: [
      { who: "posCoach", t: "I know, that was a lot of catches. I went through all of them, and it's not as bad as you think. most of them were the same mistake" },
      { who: "posCoach", t: "so that's one thing to fix. I'd be a lot more worried if they were all different" },
    ],
    choices: [
      { id: "fix", t: "What's the one thing?", then: [{ who: "posCoach", t: "you peek at the quarterback on his third step, and your guy's gone. I do it too when I watch you. come by tomorrow" }], do: [{ rel: "posCoach", by: 8 }, { badge: "film", xp: 8 }] },
      { id: "two", t: "And the ones that weren't?", then: [{ who: "posCoach", t: "those were just really good catches. I clapped for one of them, sorry" }], do: [{ rel: "posCoach", by: 5 }] },
    ],
  },
  {
    id: "nfl.college.blowout-win", kind: "group", stage: ["college"], sport: "nfl", from: "teammate", rank: 1, title: "team",
    if: [{ last: "margin", gte: 28 }],
    beats: [
      { who: "teammate", t: "THE BACKUP LONG SNAPPER GOT IN" },
      { who: "teammate", t: "his mom was screaming like he scored. everybody around her kept looking for the ball" },
      { who: "friend", t: "{score}!! i'd ask how it went but i saw the whole thing" },
    ],
    choices: [
      { id: "snapper", t: "Best snap of the night, honestly", then: [{ who: "teammate", t: "i showed him that and he screenshotted it. you just made his year" }], do: [{ rel: "teammate", by: 8 }] },
      { id: "next", t: "Don't get used to it. Next week's a real one", then: [{ who: "teammate", t: "ok dad" }], do: [{ badge: "leader", xp: 5 }, { rel: "teammate", by: -1 }] },
    ],
  },
  {
    id: "nfl.college.close-loss", kind: "scene", stage: ["college"], sport: "nfl", from: "posCoach", place: "bus", rank: 2,
    if: [{ last: "won", lte: 0 }, { last: "margin", gte: -3 }],
    beats: [
      { who: "narrator", t: "Nobody's talking on the bus. The heater is stuck on, and in the back rows it must be ninety degrees." },
      { who: "posCoach", t: "You're thinking about one play, aren't you? Me too. I'll be thinking about mine until about Wednesday. Which one's yours?" },
    ],
    choices: [
      { id: "mine", t: "Tell your coach which play", then: [{ who: "posCoach", t: "That one? That's not what lost it. But yeah, you could've had that one. We'll work on it Monday, okay?" }], do: [{ rel: "posCoach", by: 7 }, { badge: "ice", xp: 5 }] },
      { id: "window", t: "Open a window", then: [{ who: "narrator", t: "\"Thank you,\" somebody says. Then everybody in the back says it. It's the first thing anyone has said in an hour." }], do: [{ rel: "teammate", by: 7 }] },
    ],
  },
  {
    id: "nfl.college.close-win", kind: "scene", stage: ["college"], sport: "nfl", from: "coach", place: "locker", rank: 2,
    if: [{ last: "won", gte: 1 }, { last: "margin", lte: 3 }, { last: "grade", gte: 70 }],
    beats: [
      { who: "narrator", t: "{coach} is holding the game ball and taking forever to say who it's for. Somebody yells, \"Come on, Coach!\"" },
      { who: "coach", t: "Okay, okay! I was a wreck out there, my hands were shaking. Then I looked over at this guy, and he looked like he was waiting for a bus. It's yours." },
    ],
    choices: [
      { id: "take", t: "Take the ball and say nothing", then: [{ who: "narrator", t: "You just hold it up. The room gets so loud that somebody from the hallway looks in." }], do: [{ rel: "coach", by: 6 }, { badge: "ice", xp: 8 }] },
      { id: "line", t: "Hand it to the offensive line", then: [{ who: "coach", t: "You're giving it away? I had a whole... no, okay. That's nice. Now I have to buy five more." }], do: [{ rel: "teammate", by: 10 }, { badge: "leader", xp: 8 }, { persona: "me", by: -5 }] },
      { id: "blink", t: "I was scared, too. Third quarter.", then: [{ who: "coach", t: "You were? You could have told me! I'd have felt so much better!" }], do: [{ rel: "coach", by: 5 }, { persona: "loud", by: 3 }] },
    ],
  },
  {
    id: "nfl.college.rivalry-win", kind: "scene", stage: ["college"], sport: "nfl", from: "teammate", place: "field", rank: 2,
    if: [{ fact: "game.rival", is: "won", within: 1 }],
    beats: [
      { who: "narrator", t: "Somebody has dug up a square of grass from the other team's sideline, and it's going around the room from hand to hand." },
      { who: "teammate", t: "Careful! Seniors get it first, then whoever Coach says. And then everybody else, if there's any left. It's really coming apart." },
    ],
    choices: [
      { id: "wait", t: "Wait your turn", then: [{ who: "narrator", t: "By the time it gets to you it's mostly dirt and roots. You put some of it in your pocket anyway." }], do: [{ rel: "teammate", by: 7 }, { flag: "rival.grass", is: true }] },
      { id: "coach", t: "Hand it to the coach", then: [{ who: "coach", t: "For me? Nobody ever gives me the grass. I'm fine. I've just got some dirt in my eye." }], do: [{ rel: "coach", by: 10 }] },
    ],
  },
  {
    id: "nfl.college.rivalry-loss", kind: "text", stage: ["college"], sport: "nfl", from: "friend", rank: 2,
    if: [{ fact: "game.rival", is: "lost", within: 1 }],
    beats: [
      { who: "friend", t: "my uncle has been texting me about your game for an HOUR" },
      { who: "friend", t: "he went to the other school. he just sent me a picture of a cake. he baked a cake about it" },
    ],
    choices: [
      { id: "cake", t: "Is it at least a good cake?", then: [{ who: "friend", t: "lemon, with their logo on it. it's so ugly. i went over there to be mad and i ate two pieces" }], do: [{ rel: "friend", by: 7 }] },
      { id: "year", t: "Tell him to save the recipe for next year", then: [{ who: "friend", t: "i sent him that and now he's printing it out. thanksgiving is going to be terrible" }], do: [{ persona: "loud", by: 5 }, { rel: "friend", by: 4 }] },
    ],
  },
  {
    id: "nfl.college.dud-game", kind: "scene", stage: ["college"], sport: "nfl", from: "parent", place: "home", rank: 1,
    if: [{ last: "grade", lte: 35 }],
    beats: [
      { who: "narrator", t: "{parent} drove four hours to the game and four hours back. There's a cooler on the counter with one sandwich left in it." },
      { who: "parent", t: "That one was for you. I waited by the car for a while, but I figured you didn't feel like talking." },
    ],
    choices: [
      { id: "eat", t: "Eat the sandwich now", then: [{ who: "parent", t: "You don't have to eat that, it's been in there for eight hours! ...Is it good? It's the mustard. I changed the mustard." }], do: [{ rel: "parent", by: 9 }] },
      { id: "sorry", t: "I didn't want you to see me like that.", then: [{ who: "parent", t: "Oh, stop. I've seen you throw up on a school bus. I'm coming next week, too, so you might as well come say hi." }], do: [{ rel: "parent", by: 6 }, { persona: "loud", by: -3 }] },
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
      { who: "narrator", t: "There's confetti all over the field. It's stuck to your eye black, and there's some floating in the coach's coffee." },
      { who: "coach", t: "Has anybody got a towel? No, not that one, it says \"champions\" on it! I'm not going to wipe my face on that!" },
    ],
    choices: [
      { id: "give", t: "Give up your own towel", then: [{ who: "coach", t: "Thank you. Oh no, look what I did to it. I'll buy you a new one. I'll buy you ten! Come here!" }], do: [{ rel: "coach", by: 9 }] },
      { id: "photo", t: "Get a photo with {posCoach}", then: [{ who: "posCoach", t: "Now? I haven't slept since Tuesday, I look awful. ...No, take it, take it. Take two." }], do: [{ rel: "posCoach", by: 9 }] },
      { id: "confetti", t: "Fill your pocket with confetti", then: [{ who: "narrator", t: "Months later you find a piece of it in the dryer. You put it on the windowsill." }], do: [{ flag: "confetti", is: true }] },
    ],
  },
  {
    id: "nfl.college.national-title", kind: "scene", stage: ["college"], sport: "nfl", from: "parent", place: "field", rank: 3,
    if: [{ fact: "title", is: "national", within: 1 }],
    beats: [
      { who: "narrator", t: "They let the families onto the field. {parent} is pushing through the crowd, shouting your name at people who aren't you." },
      { who: "parent", t: "There you are! I went up to three other guys! You all look the same in those hats!" },
    ],
    choices: [
      { id: "hug", t: "Pick {parent} up off the ground", then: [{ who: "parent", t: "Put me down, everybody's looking! No, wait. Not yet." }], do: [{ rel: "parent", by: 12 }] },
      { id: "cap", t: "Put your championship cap on {parent}", then: [{ who: "narrator", t: "It's on backwards. Nobody says anything, and it stays that way for the whole drive home." }], do: [{ rel: "parent", by: 10 }, { flag: "parent.cap", is: true }] },
    ],
  },
  {
    id: "nfl.college.playoff-loss", kind: "scene", stage: ["college"], sport: "nfl", from: "posCoach", place: "locker", rank: 2,
    if: [{ last: "won", lte: 0 }, { fact: "game.loss", within: 1 }, { count: "game.win", gte: 10, season: true }],
    beats: [
      { who: "narrator", t: "The seniors are unscrewing the name plates from their lockers. Nobody told them to do it today." },
      { who: "posCoach", t: "Leave yours on, you'll be needing it. Could you go help them, though? Those screws turn the wrong way, and I can't watch them do that right now." },
    ],
    choices: [
      { id: "help", t: "Help a senior with his plate", then: [{ who: "narrator", t: "He hands you the screwdriver. \"You do it,\" he says, and he goes off to the showers for a while." }], do: [{ rel: "teammate", by: 10 }, { badge: "leader", xp: 8 }] },
      { id: "sit", t: "Sit at your locker a while", then: [{ who: "posCoach", t: "Take as long as you want. I told the bus driver we'd be late. I'm not really ready to go either." }], do: [{ rel: "posCoach", by: 5 }] },
    ],
  },
  {
    id: "nfl.college.bowl-trip", kind: "group", stage: ["college"], sport: "nfl", from: "teammate", rank: 1, title: "team",
    if: [{ fact: "game.big", is: "bowl", within: 2 }],
    beats: [
      { who: "teammate", t: "ok so the bowl gift bag had a speaker, a hoodie and ONE pickleball paddle. no ball" },
      { who: "teammate", t: "also the trophy is a surfboard?? it's in the equipment room and it's taller than me" },
    ],
    choices: [
      { id: "paddle", t: "Anybody want to trade a paddle for a hoodie", then: [{ who: "teammate", t: "bro we ALL have a paddle. what would i do with two" }], do: [{ rel: "teammate", by: 6 }] },
      { id: "photo", t: "Everybody get in a photo with the surfboard", then: [{ who: "narrator", t: "Thirty-one guys try to fit behind one surfboard. In the picture you can mostly see elbows." }], do: [{ rel: "teammate", by: 8 }, { badge: "leader", xp: 4 }] },
    ],
  },
  {
    id: "nfl.college.losing-streak", kind: "scene", stage: ["college"], sport: "nfl", from: "teammate", place: "locker", rank: 1,
    if: [{ count: "game.loss", gte: 3, season: true }, { last: "won", lte: 0 }, { count: "game.win", lte: 3, season: true }],
    beats: [
      { who: "narrator", t: "Somebody has written on the whiteboard how many days are left in the season. The equipment manager wiped it off this morning, and now it's back." },
      { who: "teammate", t: "Yeah, that was me. I'm not quitting, okay? I just like knowing how long. It helps me." },
    ],
    choices: [
      { id: "erase", t: "Wipe it off", then: [{ who: "teammate", t: "Hey! ...No, you're right. The young guys keep looking at it. I'll keep it on my phone." }], do: [{ rel: "teammate", by: 4 }, { badge: "leader", xp: 7 }] },
      { id: "count", t: "Count with him", then: [{ who: "teammate", t: "Twenty-six days, see? That's not that long. We've got to be able to win one in twenty-six days, right?" }], do: [{ rel: "teammate", by: 8 }] },
    ],
  },
  {
    id: "nfl.college.clinched", kind: "text", stage: ["college"], sport: "nfl", from: "parent", rank: 1,
    if: [{ count: "game.win", gte: 9, season: true }, { last: "won", gte: 1 }, { noFact: "title", within: 2 }],
    beats: [
      { who: "parent", t: "NINE WINS" },
      { who: "parent", t: "I looked up what bowl games that gets you. I'm not saying which, I don't want to jinx it. I may have looked at some hotels" },
    ],
    choices: [
      { id: "where", t: "Which hotels?", then: [{ who: "parent", t: "One has a pool shaped like a guitar. Don't laugh. I can still cancel it" }], do: [{ rel: "parent", by: 7 }] },
      { id: "wait", t: "Don't book anything yet", then: [{ who: "parent", t: "Too late. I can cancel until Friday though, I read all of the small print" }], do: [{ rel: "parent", by: 5 }] },
    ],
  },
  {
    id: "nfl.college.award-finalist", kind: "call", stage: ["college"], sport: "nfl", from: "coach", rank: 2, title: "Coach",
    if: [{ fact: "award.finalist", within: 2 }],
    beats: [
      { who: "coach", t: "Hey, you're a finalist! There's a dinner and everything. Now, do you own a suit? Not the one from recruiting. I saw that one, your ankles were out." },
      { who: "coach", t: "There's a tailor by campus who can do it in two days if you say what it's for. You'll have to pose for a photo, though, just so you know." },
    ],
    choices: [
      { id: "suit", t: "Get the suit made", then: [{ who: "narrator", t: "The tailor won't take anything for the extra fitting. You have to do the photo before you're allowed to change back." }], do: [{ rel: "coach", by: 5 }, { persona: "brand", by: 3 }] },
      { id: "old", t: "I'm wearing the old one. It's lucky.", then: [{ who: "coach", t: "You're going to look like you're fifteen and at a wedding. Okay. No, it's your night. I'll stand in front of your ankles." }], do: [{ persona: "loud", by: -3 }, { flag: "small.suit", is: true }] },
    ],
  },
  {
    id: "nfl.college.won-award", kind: "scene", stage: ["college"], sport: "nfl", from: "posCoach", place: "stage", rank: 2,
    if: [{ fact: "award", within: 2 }, { any: [{ fact: "award", is: "poy" }, { fact: "award", is: "pos:QB" }, { fact: "award", is: "pos:RB" }, { fact: "award", is: "pos:WR" }, { fact: "award", is: "pos:TE" }, { fact: "award", is: "pos:EDGE" }, { fact: "award", is: "pos:LB" }, { fact: "award", is: "pos:CB" }, { fact: "award", is: "pos:S" }] }],
    beats: [
      { who: "narrator", t: "You've got a card in your jacket with three names on it that you have to thank. You've read it so often that it has gone soft." },
      { who: "posCoach", t: "Is that the card? You're not going to need it. Just find {parent} out there and talk like you're at home. That's what I'd do." },
    ],
    choices: [
      { id: "card", t: "Read the card", then: [{ who: "narrator", t: "You read all three names. On the drive home you notice that {posCoach} wasn't one of them. \"I noticed, too,\" says {posCoach}. \"It's fine! It's fine.\"" }], do: [{ rel: "posCoach", by: 4 }] },
      { id: "parent", t: "Look at {parent} and talk", then: [{ who: "narrator", t: "Afterwards you can't remember a word of it. {parent} can, all of it, and will be doing it for the family at Thanksgiving." }], do: [{ rel: "parent", by: 12 }, { followers: 15 }] },
      { id: "short", t: "Say thank you and sit down", then: [{ who: "posCoach", t: "That was it? I hadn't even gotten my phone out! Go back up and do it again!" }], do: [{ persona: "loud", by: -5 }, { followers: 6 }] },
    ],
  },
  {
    id: "nfl.college.all-america", kind: "text", stage: ["college"], sport: "nfl", from: "hsCoach", rank: 1,
    if: [{ fact: "allamerican", within: 2 }],
    beats: [
      { who: "hsCoach", t: "the paper called the school today, they wanted me to say something about you being All-America" },
      { who: "hsCoach", t: "I said \"next one.\" they asked me what that means and I told them you'd know" },
    ],
    choices: [
      { id: "next", t: "Next one.", then: [{ who: "hsCoach", t: "ha! yep. I miss yelling that at you" }], do: [{ rel: "hsCoach", by: 10 }, { flag: "next.one", is: true }] },
      { id: "proud", t: "You can say you're proud of me, coach.", then: [{ who: "hsCoach", t: "I'm not doing that in a text. come by the field at Christmas and I'll say it there" }], do: [{ rel: "hsCoach", by: 7 }, { flag: "christmas.field", is: true }] },
    ],
  },
  {
    id: "nfl.college.all-conf-snub", kind: "text", stage: ["college"], sport: "nfl", from: "posCoach", rank: 1,
    if: [{ fact: "allconf", is: 2, within: 2 }],
    beats: [
      { who: "posCoach", t: "second team all-conference. I'm allowed to vote but I'm not allowed to tell you who for. I'm just going to say I'm annoyed" },
      { who: "posCoach", t: "congratulations, though. really. I should have started with that" },
    ],
    choices: [
      { id: "ok", t: "Second team's a good start.", then: [{ who: "posCoach", t: "it is! let's not stay there, though. come in Monday, I've got some ideas" }], do: [{ rel: "posCoach", by: 5 }, { points: 1 }] },
      { id: "who", t: "Who got first team?", then: [{ who: "posCoach", t: "a guy who had a really good year. I checked, I was hoping he didn't. you'll get another crack at it" }], do: [{ persona: "me", by: 4 }] },
    ],
  },
  {
    id: "nfl.college.season-over-early", kind: "scene", stage: ["college"], sport: "nfl", from: "teammate", place: "campus", rank: 1,
    if: [{ count: "game.win", lte: 5, season: true }, { count: "game.loss", gte: 7, season: true }],
    beats: [
      { who: "narrator", t: "It's the first Saturday without a game. The campus is full of people, and none of them are in a hurry." },
      { who: "teammate", t: "Is this what everybody does on Saturdays? They just walk around? What time do they have to be back?" },
    ],
    choices: [
      { id: "walk", t: "Walk around like a normal person", then: [{ who: "narrator", t: "Somebody at the coffee place knows who you are. They pay for yours, and then they tell you they're sorry about the season." }], do: [{ rel: "teammate", by: 4 }, { wear: -2 }] },
      { id: "lift", t: "I'm going to go lift.", then: [{ who: "teammate", t: "It's Saturday, the building's locked. I already tried. Come on, man, let's go get a sandwich or something." }], do: [{ points: 1 }] },
    ],
  },
  {
    id: "nfl.college.injury-room", kind: "scene", stage: ["college"], sport: "nfl", from: "posCoach", place: "training", rank: 2,
    if: [{ fact: "injury", within: 1 }],
    beats: [
      { who: "narrator", t: "On the wall of the training room there's a board with everybody who's hurt. The ones who are getting better have a smiley face next to their name." },
      { who: "posCoach", t: "{v:injury}. I'm sorry. Now everybody's going to tell you how long it takes, your roommate, your cousin, everybody. Just ask the trainer, okay?" },
    ],
    choices: [
      { id: "listen", t: "Ask the trainer how long", then: [{ who: "narrator", t: "She tells you, and it's longer than you wanted. She draws a sad face next to your name. \"You'll get the other one,\" she says. \"Do your exercises.\"" }], do: [{ wear: -2 }, { badge: "iron", xp: 4 }] },
      { id: "play", t: "I'll play through it.", then: [{ who: "posCoach", t: "No, you won't. I already hid your helmet. You can ride the bike and be mad at me from there." }], do: [{ persona: "loud", by: 4 }, { rel: "posCoach", by: 2 }] },
    ],
  },
  {
    id: "nfl.college.injury-watch", kind: "group", stage: ["college"], sport: "nfl", from: "rival", rank: 1, title: "position room",
    if: [{ fact: "injury", within: 3 }, { last: "won", gte: 1 }],
    beats: [
      { who: "rival", t: "we won without you. don't be weird about it" },
      { who: "rival", t: "also your locker smells so bad. i'm cleaning it for you because i'm a good person" },
    ],
    choices: [
      { id: "thanks", t: "Thank you for your service", then: [{ who: "rival", t: "i found four left socks in there. FOUR. where are the other ones" }], do: [{ rel: "rival", by: 7 }] },
      { id: "back", t: "Enjoy it, I'm back soon", then: [{ who: "rival", t: "yeah yeah. take your time. no but really, hurry up" }], do: [{ rel: "rival", by: 4 }, { persona: "me", by: 3 }] },
    ],
  },
  {
    id: "nfl.college.injury-return", kind: "scene", stage: ["college"], sport: "nfl", from: "posCoach", place: "field", rank: 2,
    if: [{ fact: "return", within: 1 }],
    beats: [
      { who: "narrator", t: "There's a smiley face next to your name on the trainer's board. It's a little crooked, but she's very proud of it." },
      { who: "posCoach", t: "You're going to want to go out there and show me you're fine. Please don't, I believe you. Go easy today, and let me sleep tonight." },
    ],
    choices: [
      { id: "smart", t: "Go at eighty percent all day", then: [{ who: "posCoach", t: "You actually did it! I've been doing this a long time, and nobody ever listens to me on the first day." }], do: [{ rel: "posCoach", by: 6 }, { wear: -2 }] },
      { id: "fine", t: "Go full speed on the first rep", then: [{ who: "narrator", t: "It holds. You look over at {posCoach}, who has both hands over both eyes and is looking through the fingers." }], do: [{ badge: "iron", xp: 6 }, { persona: "loud", by: 3 }] },
    ],
  },
  {
    id: "nfl.college.wear-high", kind: "scene", stage: ["college"], sport: "nfl", from: "parent", place: "home", rank: 1,
    if: [{ me: "wear", gte: 55 }, { count: "game.win", gte: 1, season: true }],
    beats: [
      { who: "narrator", t: "You come down the stairs sideways, one at a time, with both hands on the rail." },
      { who: "parent", t: "You're walking like your grandfather. You know he was eighty-one, right?" },
    ],
    choices: [
      { id: "rest", t: "I'll take it easy this week.", then: [{ who: "parent", t: "Good. Sit. I'm making the soup. No, the real one, with the bones, not out of a can." }], do: [{ wear: -4 }, { rel: "parent", by: 6 }] },
      { id: "fine", t: "Everybody walks like this in November.", then: [{ who: "parent", t: "Well, I didn't raise everybody. Sit down, I'll get you some ice." }], do: [{ rel: "parent", by: 2 }, { badge: "iron", xp: 4 }] },
    ],
  },
  {
    id: "nfl.college.sponsor-shoot", kind: "scene", stage: ["college"], sport: "nfl", from: "agent", place: "campus", rank: 1,
    if: [{ fact: "sponsor", within: 2 }],
    beats: [
      { who: "narrator", t: "The photo shoot is in the library. They've given you a sports drink to hold, and a big book you've never seen before." },
      { who: "narrator", t: "\"Less smile,\" the photographer keeps saying, \"and more future.\" Nobody knows what that means. You look at the assistant, and the assistant shrugs." },
    ],
    choices: [
      { id: "book", t: "\"Can I keep the book?\"", then: [{ who: "narrator", t: "It turns out it's a library book, so no. You read most of the first chapter while they fix the lights." }], do: [{ persona: "brand", by: 3 }, { followers: 5 }] },
      { id: "future", t: "Give them more future", then: [{ who: "narrator", t: "You stare at a shelf of dictionaries as if something great is about to come out of it. \"THAT'S it!\" somebody yells. It's the one they use." }], do: [{ persona: "brand", by: 6 }, { followers: 10 }] },
    ],
  },
  {
    id: "nfl.college.media-day", kind: "press", stage: ["college"], sport: "nfl", from: "writer", place: "press", rank: 1,
    if: [{ fact: "media", within: 2 }],
    beats: [
      { who: "narrator", t: "There are six microphones taped to a stand that's too short for you, so you have to bend over to talk." },
      { who: "writer", t: "Everybody keeps saying this team only goes as far as you do. There are 84 other guys in there. Do you think that's fair?" },
    ],
    choices: [
      { id: "fair", t: "No. Go ask our left tackle what he thinks.", then: [{ who: "writer", t: "I did! He told me to go ask you. I've been walking back and forth all morning." }], do: [{ rel: "writer", by: 8 }, { persona: "me", by: -5 }] },
      { id: "yes", t: "I'm okay with that. Put it on me.", then: [{ who: "writer", t: "Really? You know that's going to be my first sentence, right? I'm giving you a second here to take it back." }], do: [{ persona: "me", by: 6 }, { persona: "loud", by: 5 }, { followers: 8 }] },
      { id: "lean", t: "Can someone fix this stand?", then: [{ who: "narrator", t: "Everybody laughs, and somebody comes running with a screwdriver. By the time it's fixed they've moved on to another question." }], do: [{ rel: "writer", by: -2 }, { persona: "loud", by: -2 }] },
    ],
  },
  {
    id: "nfl.college.drill-best", kind: "text", stage: ["college"], sport: "nfl", from: "posCoach", rank: 1,
    if: [{ fact: "drill.best", within: 1 }],
    beats: [
      { who: "posCoach", t: "I saw that rep today. I didn't say anything because everybody was looking, and I didn't want to make it weird" },
      { who: "posCoach", t: "but I've watched it about six times since. I'm showing that one to the freshmen next year" },
    ],
    choices: [
      { id: "again", t: "I'll do it again tomorrow.", then: [{ who: "posCoach", t: "do it at the end of practice, when your legs are gone. if you can do it then, I'll buy you lunch" }], do: [{ rel: "posCoach", by: 6 }, { badge: "film", xp: 4 }] },
      { id: "felt", t: "It felt easy.", then: [{ who: "posCoach", t: "it looked easy! I tried it in my kitchen just now and it is not easy" }], do: [{ rel: "posCoach", by: 4 }] },
    ],
  },
];
