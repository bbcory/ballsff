/** Career — chapter one, both sports: senior year. The standard every other scene is held to (docs/career/STORY.md). */
import type { Scene } from "./types";

export const SHARED_CHAPTER: Scene[] = [
  // ---- the opening, one for each background
  {
    id: "all.hs.open-bluechip", kind: "scene", stage: ["hs"], from: "hsCoach", place: "office", rank: 3,
    if: [{ origin: ["bluechip"] }, { count: "game.win", lte: 0 }, { count: "game.loss", lte: 0 }],
    beats: [
      { who: "narrator", t: "There are eleven unopened envelopes on your coach's desk, and they all have your name on them." },
      { who: "hsCoach", t: "These keep coming to the school. I was forwarding them to you till July, and then I just quit." },
      { who: "hsCoach", t: "Look, everybody who walks in here this year wants to see if you're as good as the internet says. We can't do anything about that. So let's worry about Friday." },
    ],
    choices: [
      { id: "open", t: "Can I open one?", then: [{ who: "hsCoach", t: "One. Then the rest of them stay here till the season's over, and I don't want to hear about it." }, { who: "narrator", t: "It's from a college you've watched on TV. They want to know when they can come see you play." }], do: [{ persona: "brand", by: 6 }, { flag: "letters", is: "opened" }] },
      { id: "keep", t: "Can you hang on to them for me?", then: [{ who: "hsCoach", t: "Yeah, I can do that. They'll be in the bottom drawer, it's got a lock on it." }], do: [{ rel: "hsCoach", by: 8 }, { persona: "brand", by: -6 }, { flag: "letters", is: "kept" }] },
      { id: "more", t: "Only eleven?", then: [{ who: "hsCoach", t: "Okay, get out of my office." }, { who: "narrator", t: "He waits till you're in the hallway to laugh." }], do: [{ persona: "loud", by: 8 }, { rel: "hsCoach", by: 3 }] },
    ],
  },
  {
    id: "all.hs.open-smalltown", kind: "scene", stage: ["hs"], from: "hsCoach", place: "bus", rank: 3,
    if: [{ origin: ["smalltown"] }, { count: "game.win", lte: 0 }, { count: "game.loss", lte: 0 }],
    beats: [
      { who: "narrator", t: "It's a long ride from {town} to anywhere. {hsCoach} drives the bus, because nobody else has the license." },
      { who: "hsCoach", t: "So I called fourteen schools about you this summer. Guess how many of them had ever heard of us." },
      { who: "hsCoach", t: "One! And he thought we'd closed." },
    ],
    choices: [
      { id: "film", t: "Did you send them my film?", then: [{ who: "hsCoach", t: "I sent it twice. So forget it, this year they can come here and see it." }], do: [{ persona: "brand", by: -5 }, { rel: "hsCoach", by: 6 }] },
      { id: "hear", t: "They'll hear about us this year.", then: [{ who: "hsCoach", t: "That's exactly what I told him! And then the bus wouldn't start, so it didn't sound as good." }], do: [{ persona: "loud", by: 7 }, { rel: "hsCoach", by: 4 }] },
      { id: "why", t: "So why do you keep calling?", then: [{ who: "hsCoach", t: "Well, somebody made those calls for me once, and I wasn't half as good as you are." }], do: [{ rel: "hsCoach", by: 10 }, { flag: "coach.called", is: true }] },
    ],
  },
  {
    id: "all.hs.open-latebloomer", kind: "scene", stage: ["hs"], from: "hsCoach", place: "gym", rank: 3,
    if: [{ origin: ["latebloomer"] }, { count: "game.win", lte: 0 }, { count: "game.loss", lte: 0 }],
    beats: [
      { who: "narrator", t: "Last year you ran track. The year before that, you were four inches shorter." },
      { who: "hsCoach", t: "You're the best athlete I've ever had, and you still ask me where to stand." },
      { who: "hsCoach", t: "And that's fine! I just want you to know, everybody you play this year has been doing this since they were six." },
    ],
    choices: [
      { id: "teach", t: "Then teach me faster.", then: [{ who: "hsCoach", t: "Okay. Six in the morning, then. And bring your own coffee, I'm not sharing mine." }], do: [{ rel: "hsCoach", by: 9 }, { badge: "film", xp: 10 }, { persona: "brand", by: -6 }] },
      { id: "six", t: "So they got a head start. So what?", then: [{ who: "hsCoach", t: "So nothing. I was just seeing if it bothered you." }], do: [{ persona: "loud", by: 6 }] },
      { id: "track", t: "Track was a lot easier.", then: [{ who: "hsCoach", t: "Well, sure, nobody runs into you in track. Go get changed." }], do: [{ rel: "hsCoach", by: 4 }] },
    ],
  },
  {
    id: "all.hs.open-coachkid", kind: "scene", stage: ["hs"], from: "parent", place: "home", rank: 3,
    if: [{ origin: ["coachkid"] }, { count: "game.win", lte: 0 }, { count: "game.loss", lte: 0 }],
    beats: [
      { who: "narrator", t: "There's game film on the kitchen TV. There's been game film on the kitchen TV your whole life." },
      { who: "parent", t: "Can I ask you something? And answer me as my kid, okay? Not as one of my players." },
      { who: "parent", t: "Do you actually want this? Or is it just what was always on in this house?" },
    ],
    choices: [
      { id: "want", t: "I want it. I'd want it if you sold insurance.", then: [{ who: "parent", t: "Okay. Okay, good, then I'm done asking. Come sit down, their left side is a mess." }], do: [{ rel: "parent", by: 8 }, { flag: "wants.it", is: true }] },
      { id: "both", t: "Does it matter?", then: [{ who: "parent", t: "Not today. It might in February, when you're tired of it. We can talk about it again then." }], do: [{ flag: "wants.it", is: "unsure" }, { rel: "parent", by: 3 }] },
      { id: "yours", t: "I want to be better than you were.", then: [{ who: "parent", t: "Well, that won't take you very long. But thank you, I think." }], do: [{ persona: "loud", by: 7 }, { rel: "parent", by: 5 }] },
    ],
  },

  // ---- the rival
  {
    id: "all.hs.rival-intro", kind: "text", stage: ["hs"], from: "rival", rank: 3,
    if: [{ any: [{ count: "game.win", gte: 1 }, { count: "game.loss", gte: 1 }] }, { noFlag: "rival.met" }],
    beats: [
      { who: "rival", t: "yo this is {rival}. got your number off the camp list" },
      { who: "rival", t: "they've got us right next to each other in the rankings so i figured i should say hi" },
      { who: "rival", t: "i'm the one on top btw" },
    ],
    choices: [
      { id: "for-now", t: "For now", then: [{ who: "rival", t: "lol okay. okay i like you" }], do: [{ rel: "rival", by: 6 }, { persona: "loud", by: 5 }, { flag: "rival.met", is: "respect" }] },
      { id: "congrats", t: "Congrats man, you earned it", then: [{ who: "rival", t: "wait are you serious" }, { who: "rival", t: "nobody ever just says that. thanks man fr" }], do: [{ rel: "rival", by: 14 }, { persona: "loud", by: -5 }, { flag: "rival.met", is: "friend" }] },
      { id: "read", t: "Leave him on read", then: [{ who: "rival", t: "ok cool. see you in the class photo i guess" }], do: [{ rel: "rival", by: -14 }, { flag: "rival.met", is: "cold" }] },
    ],
  },
  {
    id: "all.hs.rival-commits", kind: "text", stage: ["hs"], from: "rival", rank: 2,
    if: [{ flag: "rival.met" }, { count: "offer", gte: 2 }, { noFact: "commit" }, { rel: "rival", gte: -5 }],
    beats: [
      { who: "rival", t: "did you get a {v:offer} offer too? they called me tuesday" },
      { who: "rival", t: "i bet it was the same coach. did he do the thing about you being the first call he made" },
    ],
    choices: [
      { id: "first", t: "Yeah, he said I was the first call", then: [{ who: "rival", t: "he told BOTH of us that lmaooo" }], do: [{ rel: "rival", by: 8 }, { flag: "speech.twice", is: true }] },
      { id: "take", t: "Are you taking it?", then: [{ who: "rival", t: "nah. we can't both play there and i already told my mom i'm not sitting on a bench" }], do: [{ rel: "rival", by: 4 }] },
      { id: "quiet", t: "I'd keep that to yourself", then: [{ who: "rival", t: "yeah true. my bad. good luck fr" }], do: [{ rel: "rival", by: 2 }, { persona: "loud", by: -3 }] },
    ],
  },

  // ---- the writer
  {
    id: "all.hs.writer-intro", kind: "interview", stage: ["hs"], from: "writer", place: "tunnel", rank: 3, title: "{writer}, recruiting reporter",
    if: [{ any: [{ last: "grade", gte: 70 }, { fact: "stars", gte: 4 }] }, { any: [{ count: "game.win", gte: 1 }, { count: "game.loss", gte: 1 }] }],
    beats: [
      { who: "writer", t: "Hi, I'm {writer}. I cover recruiting, so I just drove four hours to talk to a teenager in a hallway. I've only got two questions." },
      { who: "writer", t: "Here's the first one. When you're bad at something, what does it look like?" },
    ],
    choices: [
      { id: "honest", t: "I get quiet and I try to do it all by myself.", then: [{ who: "writer", t: "Wow. Okay. Nobody ever really answers that one. You keep doing that, and I'll always be fair to you." }], do: [{ rel: "writer", by: 14 }, { flag: "writer.trust", is: true }] },
      { id: "dodge", t: "I don't really think about it like that.", then: [{ who: "writer", t: "Yeah, that's what I usually get. You know what, forget the second question. I think I'm good." }], do: [{ rel: "writer", by: -5 }, { persona: "loud", by: -3 }] },
      { id: "joke", t: "Ask me when it happens.", then: [{ who: "writer", t: "I'm going to, you know. I write everything down." }], do: [{ rel: "writer", by: 4 }, { persona: "loud", by: 6 }, { flag: "writer.ask-later", is: true }] },
    ],
  },
  {
    id: "all.hs.writer-dud", kind: "text", stage: ["hs"], from: "writer", rank: 2,
    if: [{ flag: "writer.ask-later" }, { last: "grade", lte: 48 }],
    beats: [
      { who: "writer", t: "Hi, it's {writer.first}. You told me to come ask you when you had a bad one." },
      { who: "writer", t: "Well, {theopp} had an answer for you all night. So I'm asking. What was that?" },
    ],
    choices: [
      { id: "own", t: "I was forcing it, and I knew I was forcing it", then: [{ who: "writer", t: "Thank you. That's a lot nicer to you than what I'd already written, so I'm changing it." }], do: [{ rel: "writer", by: 12 }, { flag: "writer.trust", is: true }] },
      { id: "no", t: "No comment", then: [{ who: "writer", t: "Okay. You know I get to print that too, right?" }], do: [{ rel: "writer", by: -8 }] },
    ],
  },

  // ---- home
  {
    id: "all.hs.first-offer", kind: "scene", stage: ["hs"], from: "parent", place: "home", rank: 3,
    // (Not on the night of a loss by thirty or more, twenty-five in basketball: somebody has something to say about that first.)
    if: [{ count: "offer", gte: 1 }, { noFact: "commit" }, { any: [{ last: "margin", gte: -29 }, { noFact: "game.loss", within: 0 }, { pos: ["PG", "SG", "SF", "PF", "C"] }] }, { any: [{ last: "margin", gte: -24 }, { noFact: "game.loss", within: 0 }, { pos: ["QB", "RB", "WR", "TE", "EDGE", "LB", "CB", "S"] }] }],
    beats: [
      { who: "narrator", t: "{parent} read the letter standing up, then sat down and read it again." },
      { who: "parent", t: "It says full. Full scholarship, it says it right here. Did you see this part?" },
      { who: "parent", t: "I had a folder in the closet, you know. With loan forms in it. I don't know why I'm telling you that now." },
    ],
    choices: [
      { id: "shred", t: "We can throw that folder out.", then: [{ who: "parent", t: "No, I'm keeping it. I want to be able to look at it and not need it." }], do: [{ rel: "parent", by: 10 }, { flag: "folder", is: true }] },
      { id: "first", t: "It's just the first one.", if: [{ any: [{ noFlag: "sight" }, { count: "offer", lte: 1 }] }], then: [{ who: "parent", t: "Well, there's no \"just\" about it for me. Let me enjoy this for a minute, will you?" }], do: [{ rel: "parent", by: -2 }, { persona: "loud", by: 4 }] },
      { id: "letter", t: "It's just a letter.", if: [{ flag: "sight" }, { count: "offer", gte: 2 }], then: [{ who: "parent", t: "Well, there's no \"just\" about it for me. Let me enjoy this for a minute, will you?" }], do: [{ rel: "parent", by: -2 }, { persona: "loud", by: 4 }] },
      { id: "hug", t: "Say nothing", then: [{ who: "narrator", t: "Neither of you talks for a while. Dinner burns, and nobody gets up." }], do: [{ rel: "parent", by: 8 }] },
    ],
  },
  {
    id: "all.hs.no-offers", kind: "call", stage: ["hs"], from: "hsCoach", rank: 3, title: "{hsCoach} calling",
    if: [{ any: [{ count: "game.win", gte: 3 }, { count: "game.loss", gte: 3 }] }, { noFact: "offer" }],
    beats: [
      { who: "hsCoach", t: "You're counting the days, aren't you? Don't tell me you're not, I can hear it in how you practice." },
      { who: "hsCoach", t: "Okay, so nobody's offered yet, that's true. But a man from a real school asked me for your transcript this morning, and they don't do that for fun." },
    ],
    choices: [
      { id: "who", t: "Wait, which school?", then: [{ who: "hsCoach", t: "No way. If I tell you that, you'll spend all of Friday playing for him instead of us." }], do: [{ rel: "hsCoach", by: 3 }, { persona: "me", by: 4 }] },
      { id: "grades", t: "Are my grades okay?", then: [{ who: "hsCoach", t: "They're good, yeah. You know you're the first kid who's ever asked me that before asking which school?" }], do: [{ rel: "hsCoach", by: 9 }, { persona: "me", by: -4 }] },
    ],
  },

  // ---- the team
  {
    id: "all.hs.group-win", kind: "group", stage: ["hs"], from: "friend", rank: 1, title: "seniors only",
    if: [{ last: "won", gte: 1 }, { last: "grade", gte: 74 }],
    beats: [
      { who: "friend", t: "can somebody go check on {theopp}" },
      { who: "teammate", t: "my grandma says number {num} is her favorite player now. she has never once said that about ME" },
      { who: "friend", t: "you fell asleep on the bus and drooled on her purse bro" },
      { who: "teammate", t: "ok she left that part out" },
    ],
    choices: [
      { id: "grandma", t: "Tell her I said hi", then: [{ who: "teammate", t: "absolutely not" }], do: [{ rel: "teammate", by: 6 }, { rel: "friend", by: 3 }] },
      { id: "you", t: "I don't get loose without you two", then: [{ who: "friend", t: "SCREENSHOT. i'm keeping this forever" }], do: [{ rel: "friend", by: 7 }, { rel: "teammate", by: 7 }, { persona: "me", by: -6 }, { badge: "leader", xp: 6 }] },
      { id: "best", t: "She's got good taste", then: [{ who: "friend", t: "oh here we go" }], do: [{ persona: "me", by: 6 }, { persona: "loud", by: 4 }] },
    ],
  },
  {
    id: "all.hs.friend-plan", kind: "scene", stage: ["hs"], from: "friend", place: "bus", rank: 2,
    if: [{ rel: "friend", gte: 24 }, { count: "offer", gte: 1 }, { noFact: "commit" }],
    beats: [
      { who: "narrator", t: "It's the last ride home of the regular season, back row. {friend.first} has had his headphones in for an hour with nothing playing." },
      { who: "friend", t: "So I got an offer. Just the one. It's this tiny place, like forty minutes from here." },
      { who: "friend", t: "I kinda thought we'd end up on the same team somehow. Is that dumb? That's dumb, right?" },
    ],
    choices: [
      { id: "not", t: "It's not dumb. I thought so too.", then: [{ who: "friend", t: "You did? Okay, good. I think I'm gonna take it. And it's only forty minutes, so you're coming to watch, no excuses." }], do: [{ rel: "friend", by: 14 }, { flag: "friend.path", is: "small" }] },
      { id: "ask", t: "I could ask some people about you.", then: [{ who: "friend", t: "Nah, please don't. If they say no, then you know and I know, and it's weird." }], do: [{ rel: "friend", by: 6 }, { flag: "friend.path", is: "small" }] },
      { id: "real", t: "You should take it. That's a real offer.", then: [{ who: "friend", t: "Yeah, that's what my dad said too. He was a little nicer about it." }], do: [{ rel: "friend", by: -3 }, { flag: "friend.path", is: "small" }] },
    ],
  },

  // ---- signing day
  {
    id: "all.hs.signing", kind: "scene", stage: ["hs", "college"], from: "parent", place: "stage", rank: 3, title: "Signing day",
    if: [{ fact: "commit", within: 2 }],
    beats: [
      { who: "narrator", t: "The tablecloth has the school's name on it. Somebody's little brother is asleep in the front row." },
      { who: "parent", t: "Okay, sign it slow. I'm recording this and I don't trust my phone." },
      { who: "narrator", t: "You write your name under {v:commit}. It takes about four seconds." },
    ],
    choices: [
      { id: "thank", t: "Thank {hsCoach} first", then: [{ who: "hsCoach", t: "Oh, come on. I told myself I wasn't going to do this in front of people." }, { who: "narrator", t: "He has to borrow a napkin from the cake table." }], do: [{ rel: "hsCoach", by: 12 }, { persona: "me", by: -6 }] },
      { id: "promise", t: "\"I didn't come this far to be a backup.\"", then: [{ who: "parent", t: "Well. I guess we know what they're putting on the news tonight." }], do: [{ persona: "loud", by: 10 }, { followers: 60 }, { flag: "said.no-backup", is: true }] },
      { id: "short", t: "\"Thanks for coming. There's cake.\"", then: [{ who: "narrator", t: "There is cake. People say it was the best speech of the day." }], do: [{ persona: "loud", by: -5 }, { rel: "parent", by: 5 }] },
    ],
  },
  {
    id: "all.hs.coach-goodbye", kind: "call", stage: ["hs", "college"], from: "hsCoach", rank: 2, title: "{hsCoach} calling",
    if: [{ after: "all.hs.signing", gap: 1 }, { rel: "hsCoach", gte: 20 }],
    beats: [
      { who: "hsCoach", t: "Hey, so I'm cleaning out your locker, and you left a shoe in here. Just the one. How do you lose one shoe?" },
      { who: "hsCoach", t: "Listen, they're going to have a guy for everything up there. A guy for your sleep! When it gets to be too many guys, you call me, and I'll tell you what I always told you." },
    ],
    choices: [
      { id: "what", t: "What did you always tell me?", then: [{ who: "hsCoach", t: "\"Next one.\" Come on, I've only said it to you about a thousand times." }], do: [{ rel: "hsCoach", by: 6 }, { flag: "next.one", is: true }] },
      { id: "shoe", t: "I kind of need that shoe, Coach.", then: [{ who: "hsCoach", t: "Then come and get it. Till then it's staying on my desk." }], do: [{ rel: "hsCoach", by: 8 }] },
    ],
  },
];
