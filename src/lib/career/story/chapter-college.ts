/** Career — both sports: college, and the weeks before the draft. The people who follow him from home, and the ones who start calling (docs/career/STORY.md). */
import type { Scene } from "./types";

export const COLLEGE_CHAPTER: Scene[] = [
  // ---- home
  {
    id: "all.college.first-sunday", kind: "text", stage: ["college"], from: "parent", rank: 2,
    if: [{ fact: "stage", is: "college", within: 6 }, { any: [{ count: "game.win", gte: 1, season: true }, { count: "game.loss", gte: 1, season: true }] }],
    beats: [
      { who: "parent", t: "I set two plates" },
      { who: "parent", t: "I didn't do it on purpose. I just want somebody to know that I did it" },
    ],
    choices: [
      { id: "eat", t: "Eat both", then: [{ who: "parent", t: "I'm going to. It's the good chicken" }], do: [{ rel: "parent", by: 5 }] },
      { id: "call", t: "Call instead of texting back", then: [{ who: "narrator", t: "{parent} puts the phone on the table, next to the second plate. You talk until the chicken's cold." }], do: [{ rel: "parent", by: 9 }, { wear: -2 }] },
      { id: "busy", t: "In film, call you tomorrow", then: [{ who: "parent", t: "Okay. Tomorrow" }], do: [{ rel: "parent", by: -3 }, { flag: "owes.call", is: true }] },
    ],
  },
  {
    id: "all.college.owed-call", kind: "text", stage: ["college"], from: "parent", rank: 2,
    if: [{ flag: "owes.call" }, { after: "all.college.first-sunday", gap: 3, choice: "busy" }],
    beats: [
      { who: "parent", t: "Tomorrow was a while ago" },
      { who: "parent", t: "I'm not mad. I'm telling you what day it is" },
    ],
    choices: [
      { id: "now", t: "Calling right now", then: [{ who: "parent", t: "I'm at work. Call me at six. I'll pretend I wasn't waiting" }], do: [{ rel: "parent", by: 6 }, { flag: "owes.call", is: false }] },
      { id: "sorry", t: "I keep thinking it's Tuesday", then: [{ who: "parent", t: "It's Friday, baby" }], do: [{ rel: "parent", by: 3 }, { flag: "owes.call", is: false }] },
    ],
  },
  {
    id: "all.college.parent-far-seat", kind: "scene", stage: ["college"], from: "parent", place: "tunnel", rank: 2,
    if: [{ fact: "starter", within: 4 }, { last: "won", gte: 1 }],
    beats: [
      { who: "narrator", t: "{parent} is by the ropes in a new {team} shirt with the size sticker still on the front." },
      { who: "parent", t: "We were so high up I watched most of it on the screen. A man next to me said, that {last} kid is something. I said, is he." },
      { who: "parent", t: "I let him talk about you for an hour. I never said a word." },
    ],
    choices: [
      { id: "sticker", t: "You've still got the sticker on.", then: [{ who: "parent", t: "I thought that was the design." }], do: [{ rel: "parent", by: 6 }] },
      { id: "tell", t: "Next time you tell him whose kid I am.", then: [{ who: "parent", t: "Then he'd have stopped talking." }], do: [{ rel: "parent", by: 5 }, { persona: "brand", by: 3 }] },
      { id: "seats", t: "I'm getting you better seats.", then: [{ who: "parent", t: "I liked those. I had company." }], do: [{ rel: "parent", by: 4 }, { flag: "better.seats", is: true }] },
    ],
  },
  {
    id: "all.college.parent-benched", kind: "call", stage: ["college"], from: "parent", rank: 2, title: "{parent} calling",
    if: [{ fact: "benched", within: 2 }],
    beats: [
      { who: "parent", t: "I'm not calling about it. I'm calling because the dryer's making a noise." },
      { who: "parent", t: "It's a kind of thumping. Goes away if you lean on it." },
    ],
    choices: [
      { id: "shoe", t: "There's a shoe in it.", then: [{ who: "parent", t: "There's no shoe in it. Hold on. There's a shoe in it. It's yours." }], do: [{ rel: "parent", by: 7 }, { wear: -2 }] },
      { id: "talk", t: "They sat me down.", then: [{ who: "parent", t: "I know. I'm leaning on the dryer. Tell me the whole thing." }], do: [{ rel: "parent", by: 10 }, { persona: "loud", by: -3 }] },
      { id: "later", t: "Can we do the dryer later?", then: [{ who: "parent", t: "Sure. It'll keep." }], do: [{ rel: "parent", by: -2 }] },
    ],
  },
  {
    id: "all.college.folder-back", kind: "scene", stage: ["college", "predraft"], from: "parent", place: "home", rank: 3,
    if: [{ flag: "folder" }, { fact: "declare", within: 6 }],
    beats: [
      { who: "narrator", t: "The folder is on the kitchen table. The loan forms are gone. Now it has every ticket stub from every game you've played." },
      { who: "parent", t: "It was a good folder. Seemed a waste." },
      { who: "parent", t: "There's one missing. The Riverside one, when you were ten. It rained and the ink ran. I kept it anyway but you can't read it." },
    ],
    choices: [
      { id: "ten", t: "What happened in that game?", then: [{ who: "parent", t: "You cried because they called it early. In the rain. You were the only one still out there." }], do: [{ rel: "parent", by: 9 }, { flag: "ticket.rain", is: true }] },
      { id: "room", t: "Leave some room in there.", then: [{ who: "parent", t: "I bought a second one. Tuesday. Don't tell anybody I'm that sure." }], do: [{ rel: "parent", by: 8 }, { persona: "loud", by: 3 }] },
    ],
  },

  // ---- the friend
  {
    id: "all.college.friend-small", kind: "text", stage: ["college"], from: "friend", rank: 2,
    if: [{ flag: "friend.path", is: "small" }, { fact: "stage", is: "college", within: 12 }, { count: "game.win", gte: 1, season: true }],
    beats: [
      { who: "friend", t: "our bus broke down in a town with one gas station" },
      { who: "friend", t: "coach made us practice in the parking lot. a lady brought us sandwiches. she asked for my autograph" },
      { who: "friend", t: "MINE" },
    ],
    choices: [
      { id: "sign", t: "What did you sign", then: [{ who: "friend", t: "her receipt. i wrote my number big so she'd think i start" }], do: [{ rel: "friend", by: 7 }] },
      { id: "trade", t: "We flew. The seats had our names on them", then: [{ who: "friend", t: "did anybody bring you a sandwich tho" }], do: [{ rel: "friend", by: 2 }, { persona: "brand", by: 3 }] },
      { id: "miss", t: "I'd kill for a parking lot right now", then: [{ who: "friend", t: "no you wouldn't. but thanks for lying" }], do: [{ rel: "friend", by: 6 }] },
    ],
  },
  {
    id: "all.college.friend-quits", kind: "call", stage: ["college"], from: "friend", rank: 3, title: "{friend} calling",
    if: [{ after: "all.college.friend-small", gap: 14 }, { flag: "friend.path", is: "small" }],
    beats: [
      { who: "friend", t: "Don't make it weird. I turned my stuff in today." },
      { who: "friend", t: "I'm not hurt. I'm just third string at a place you've never heard of, and I've got a chemistry class I actually like. Isn't that the dumbest thing you ever heard?" },
    ],
    choices: [
      { id: "chem", t: "You like chemistry?", then: [{ who: "friend", t: "I know! I didn't know either! There's this thing with the colors, I'll show you." }], do: [{ rel: "friend", by: 12 }, { flag: "friend.now", is: "chem" }] },
      { id: "sure", t: "Are you sure?", then: [{ who: "friend", t: "I was sure in the parking lot. I just liked the sandwich too much to say it." }], do: [{ rel: "friend", by: 6 }, { flag: "friend.now", is: "chem" }] },
      { id: "stay", t: "One more year. You'd start.", then: [{ who: "friend", t: "You're the only person who'd say that and mean it. No. But thank you." }], do: [{ rel: "friend", by: 3 }, { flag: "friend.now", is: "coach" }] },
    ],
  },
  {
    id: "all.college.friend-visits", kind: "scene", stage: ["college"], from: "friend", place: "campus", rank: 2,
    if: [{ fact: "starter" }, { me: "followers", gte: 20000 }, { rel: "friend", gte: 15 }],
    beats: [
      { who: "narrator", t: "{friend} drove up for the weekend. In forty minutes, six people have asked for a picture. He's taken all six." },
      { who: "friend", t: "The last guy asked me if I was your security." },
      { who: "friend", t: "I said yes. I told him to step back from the principal." },
    ],
    choices: [
      { id: "raise", t: "You're getting a raise.", then: [{ who: "friend", t: "From what? From zero?" }], do: [{ rel: "friend", by: 7 }] },
      { id: "hood", t: "Put your hood up and go get food", then: [{ who: "narrator", t: "You eat in his car behind a laundromat. It's the best meal you've had all fall." }], do: [{ rel: "friend", by: 10 }, { persona: "brand", by: -5 }, { wear: -2 }] },
      { id: "one", t: "One more picture, then we go.", then: [{ who: "friend", t: "It's never one, man." }], do: [{ followers: 3 }, { persona: "brand", by: 5 }, { rel: "friend", by: -3 }] },
    ],
  },

  // ---- the rival
  {
    id: "all.college.rival-sits", kind: "text", stage: ["college"], from: "rival", rank: 2,
    if: [{ flag: "rival.met" }, { fact: "depth", gte: 2, within: 10 }, { rel: "rival", gte: -30 }],
    beats: [
      { who: "rival", t: "you playing?" },
      { who: "rival", t: "i'm not. i got a towel. they gave me a whole towel job" },
    ],
    choices: [
      { id: "same", t: "I hold the clipboard", then: [{ who: "rival", t: "number one and number two in the country. towel and clipboard" }], do: [{ rel: "rival", by: 10 }, { flag: "towel", is: true }] },
      { id: "learn", t: "I'm learning a lot", then: [{ who: "rival", t: "who is this give him his phone back" }], do: [{ rel: "rival", by: 5 }] },
      { id: "soon", t: "Not for long", then: [{ who: "rival", t: "there he is" }], do: [{ rel: "rival", by: 3 }, { persona: "loud", by: 5 }] },
    ],
  },
  {
    id: "all.college.rival-towel", kind: "text", stage: ["college", "predraft", "pro"], from: "rival", rank: 2,
    if: [{ flag: "towel" }, { fact: "starter", within: 3 }],
    beats: [
      { who: "rival", t: "heard you start now" },
      { who: "rival", t: "what'd you do with the clipboard" },
    ],
    choices: [
      { id: "gave", t: "Gave it to a freshman. He was honored", then: [{ who: "rival", t: "i framed the towel. not even joking. my mom hung it up" }], do: [{ rel: "rival", by: 8 }] },
      { id: "kept", t: "Kept it. In case", then: [{ who: "rival", t: "smart. they can always give it back to you" }], do: [{ rel: "rival", by: 6 }, { persona: "loud", by: -4 }] },
    ],
  },
  {
    id: "all.college.rival-hurt-you", kind: "text", stage: ["college", "pro"], from: "rival", rank: 2,
    if: [{ flag: "rival.met" }, { fact: "injury", within: 2 }],
    beats: [
      { who: "rival", t: "saw it" },
      { who: "rival", t: "i'm not gonna say anything nice so don't screenshot this" },
      { who: "rival", t: "hurry up. it's boring" },
    ],
    choices: [
      { id: "nice", t: "That's the nicest thing you've ever said", then: [{ who: "rival", t: "delete it" }], do: [{ rel: "rival", by: 9 }, { wear: -2 }] },
      { id: "enjoy", t: "Enjoy first place while it lasts", then: [{ who: "rival", t: "i am. it's weird up here" }], do: [{ rel: "rival", by: 4 }, { persona: "loud", by: 3 }] },
    ],
  },

  // ---- the coach who stayed home
  {
    id: "all.college.hscoach-drawer", kind: "text", stage: ["college"], from: "hsCoach", rank: 1,
    if: [{ flag: "letters", is: "kept" }, { fact: "stage", is: "college" }, { any: [{ count: "game.win", gte: 6 }, { count: "game.loss", gte: 6 }] }],
    beats: [
      { who: "hsCoach", t: "Cleaning out the office. Your letters are still in the bottom drawer." },
      { who: "hsCoach", t: "I count nineteen now. They kept coming after you signed. Somebody's computer didn't get the news." },
    ],
    choices: [
      { id: "keep", t: "Keep them. I like knowing where they are", then: [{ who: "hsCoach", t: "Then I need a new drawer. I've got a sophomore." }], do: [{ rel: "hsCoach", by: 7 }, { flag: "sophomore", is: true }] },
      { id: "burn", t: "Recycle them", then: [{ who: "hsCoach", t: "I'll keep the one with the typo in your name." }], do: [{ rel: "hsCoach", by: 4 }, { persona: "brand", by: -4 }] },
    ],
  },
  {
    id: "all.college.hscoach-next", kind: "text", stage: ["college", "pro"], from: "hsCoach", rank: 2,
    if: [{ flag: "next.one" }, { last: "grade", lte: 45 }, { last: "won", lte: 0 }],
    beats: [{ who: "hsCoach", t: "Watched it. You know what I'm going to say." }],
    choices: [
      { id: "next", t: "Next one", then: [{ who: "hsCoach", t: "There you go. The bus is fixed, by the way." }], do: [{ rel: "hsCoach", by: 8 }, { badge: "ice", xp: 8 }] },
      { id: "no", t: "Say it anyway", then: [{ who: "hsCoach", t: "Next one." }], do: [{ rel: "hsCoach", by: 10 }, { wear: -1 }] },
    ],
  },

  // ---- the writer
  {
    id: "all.college.writer-first-start", kind: "press", stage: ["college"], from: "writer", place: "press", rank: 2, title: "After his first start",
    if: [{ fact: "starter", within: 2 }, { any: [{ last: "won", gte: 1 }, { last: "won", lte: 0 }] }],
    beats: [
      { who: "writer", t: "{writer}. We met in a hallway. You looked over at the sideline before the first play today, and then you laughed. What was that?" },
    ],
    choices: [
      { id: "real", t: "The guy I replaced gave me a thumbs up. With a cast on.", then: [{ who: "writer", t: "He's got a cast on his thumb." }, { who: "narrator", t: "The whole room laughs. That's the story they all write." }], do: [{ rel: "writer", by: 8 }, { rel: "teammate", by: 6 }, { followers: 3 }] },
      { id: "nerves", t: "I forgot my mouthpiece. I remembered right then.", then: [{ who: "writer", t: "So you played the first series without it?" }, { who: "me", t: "Please don't print that." }], do: [{ rel: "writer", by: 7 }, { persona: "loud", by: -3 }] },
      { id: "nothing", t: "Nothing. I was focused.", then: [{ who: "narrator", t: "{writer.first} writes down one word. You'd like to know which." }], do: [{ rel: "writer", by: -4 }] },
    ],
  },
  {
    id: "all.college.writer-losing", kind: "press", stage: ["college", "pro"], from: "writer", place: "press", rank: 2, title: "After another loss",
    if: [{ last: "won", lte: 0 }, { count: "game.loss", gte: 4, season: true }, { fact: "starter" }],
    beats: [
      { who: "writer", t: "Your locker room's quiet. Is that the good kind or the bad kind?" },
    ],
    choices: [
      { id: "bad", t: "Bad kind. Nobody wants to go first.", then: [{ who: "writer", t: "Did you?" }, { who: "me", t: "I just did." }], do: [{ rel: "writer", by: 8 }, { badge: "leader", xp: 14 }, { rel: "coach", by: -3 }] },
      { id: "good", t: "It's the kind where people are thinking.", then: [{ who: "writer", t: "I hope they think fast." }], do: [{ rel: "coach", by: 4 }] },
      { id: "sing", t: "You want me to sing?", then: [{ who: "narrator", t: "Nobody laughs. It's on every screen in the building by dinner." }], do: [{ persona: "loud", by: 8 }, { followers: 4 }, { rel: "coach", by: -5 }] },
    ],
  },
  {
    id: "all.college.writer-piece", kind: "headline", stage: ["college"], from: "writer", rank: 2, title: "The quiet part of {last}'s week",
    if: [{ flag: "writer.trust" }, { rel: "writer", gte: 18 }, { fact: "starter" }, { last: "grade", gte: 72 }],
    beats: [
      { who: "writer", t: "On Mondays he does his own laundry. There are machines for that at {team}, and people to run them, and he goes to the one in the basement of his dorm that eats quarters." },
      { who: "writer", t: "I asked him why. He said it takes forty minutes and nobody down there cares about {opp}. Then he asked if I had a quarter." },
      { who: "writer", t: "I did. He still owes it to me." },
    ],
    do: [{ followers: 5 }, { flag: "quarter", is: true }],
  },

  // ---- the show
  {
    id: "all.college.voice-wrong", kind: "show", stage: ["college"], from: "voice", rank: 2, title: "Did we miss on {last}?",
    if: [{ flag: "voice.doubt" }, { fact: "starter" }, { last: "grade", gte: 82 }],
    beats: [
      { who: "voice", t: "Roll the tape from two years ago. No, let it play. That's me. That's me saying {last} was the second best player in his own class." },
      { who: "voice", t: "I'd like it noted that I had a cold." },
      { who: "voice", t: "I'm not apologizing. I'm saying that if I were going to apologize, today would be a sensible day for it." },
    ],
    do: [{ followers: 6 }, { rel: "voice", by: 10 }, { flag: "voice.near-sorry", is: true }],
  },
  {
    id: "all.college.voice-award", kind: "show", stage: ["college"], from: "voice", rank: 2, title: "Who gets the trophy?",
    if: [{ fact: "award.finalist", within: 3 }],
    beats: [
      { who: "voice", t: "I have a vote. People forget that. They gave me a vote, and I've never told anybody who I picked before the show." },
      { who: "voice", t: "I'm looking at my ballot. It says {last}. It's in pen." },
    ],
    do: [{ followers: 7 }],
  },

  // ---- fame
  {
    id: "all.college.sponsor", kind: "scene", stage: ["college", "pro"], from: "teammate", place: "locker", rank: 2,
    if: [{ fact: "sponsor", within: 2 }],
    beats: [
      { who: "narrator", t: "Forty boxes from {v:sponsor} are stacked in front of your locker. {teammate} is sitting on them." },
      { who: "teammate", t: "I counted. There's enough for everybody and one left over. Just doing math out loud." },
    ],
    choices: [
      { id: "all", t: "Everybody takes one.", then: [{ who: "teammate", t: "HE SAID EVERYBODY." }, { who: "narrator", t: "It takes ninety seconds. Someone takes the tape too." }], do: [{ rel: "teammate", by: 12 }, { badge: "leader", xp: 14 }, { persona: "brand", by: -4 }] },
      { id: "post", t: "Help me open them on camera first.", then: [{ who: "teammate", t: "I want a speaking part." }], do: [{ followers: 6 }, { persona: "brand", by: 8 }, { rel: "teammate", by: 4 }] },
      { id: "home", t: "Those are going to my old high school.", then: [{ who: "teammate", t: "Man. I can't even be mad at that." }], do: [{ rel: "hsCoach", by: 12 }, { rel: "teammate", by: 2 }, { flag: "sent.home", is: true }] },
    ],
  },
  {
    id: "all.college.sent-home", kind: "text", stage: ["college", "pro"], from: "hsCoach", rank: 2,
    if: [{ flag: "sent.home" }, { after: "all.college.sponsor", gap: 2, choice: "home" }],
    beats: [
      { who: "hsCoach", t: "Forty boxes. The kids lined up like it was a fire drill." },
      { who: "hsCoach", t: "One of them asked if you really used to sit where he sits. I said yes, and you left gum under it. He checked." },
    ],
    choices: [
      { id: "gum", t: "Was it still there", then: [{ who: "hsCoach", t: "He's telling everybody it's yours. I'm not cleaning it." }], do: [{ rel: "hsCoach", by: 6 }] },
      { id: "not", t: "That was {friend}'s gum", then: [{ who: "hsCoach", t: "I won't tell him that." }], do: [{ rel: "hsCoach", by: 5 }, { rel: "friend", by: 2 }] },
    ],
  },

  // ---- the feed and the paper, which can come back
  {
    id: "all.college.feed-good", kind: "feed", stage: ["college"], from: "anon", rank: 1, again: 9,
    if: [{ last: "grade", gte: 78 }],
    beats: [
      { who: "anon", t: "my professor ended class early so we could all go. he said it was for \"cultural reasons\"" },
      { who: "anon", t: "Whoever is in charge of finding a way to stop {last}, {opp} would like your number" },
      { who: "anon", t: "he held the door for me at the dining hall once so i've basically been part of this from the start" },
      { who: "anon", t: "{last} is in my statistics section. He sits in the back. He asked to borrow a pencil and I have kept that pencil" },
      { who: "anon", t: "The marching band kid next to me stopped playing to watch. Just stopped. Tuba on his lap." },
      { who: "anon", t: "i camped out for these seats and it rained and i'd do it again tonight if you told me to" },
      { who: "anon", t: "Alumni here, class of a long time ago. Wore the old sweater. The old sweater is undefeated when {last} plays like that" },
      { who: "anon", t: "roommate and i are not talking about the final paper due tomorrow. we're talking about number {num}" },
      { who: "anon", t: "The lady who runs the salad bar has his picture up now. Right over the croutons." },
      { who: "anon", t: "my mom, who went to {opp}, has asked me not to call tonight" },
    ],
    do: [{ followers: 1 }],
  },
  {
    id: "all.college.feed-bad", kind: "feed", stage: ["college"], from: "anon", rank: 1, again: 10,
    if: [{ last: "grade", lte: 45 }, { last: "won", lte: 0 }],
    beats: [
      { who: "anon", t: "I drove five hours for that. I'm in a gas station parking lot reconsidering everything" },
      { who: "anon", t: "everyone relax he's a college student. i failed a quiz today and nobody booed" },
      { who: "anon", t: "{last} looked like I feel" },
      { who: "anon", t: "painted my whole chest for this. it's not coming off. i have work tomorrow" },
      { who: "anon", t: "Saw {last} at the library an hour after the game. He was just sitting there. Somebody put a cookie on his table and left" },
      { who: "anon", t: "The band played well." },
      { who: "anon", t: "i'm transferring. not schools. to a different couch" },
    ],
  },
  {
    id: "all.college.headline-title", kind: "headline", stage: ["college"], from: "writer", rank: 3, title: "{team} wins it all, and nobody can find the trophy",
    if: [{ fact: "title", is: "national", within: 2 }],
    beats: [
      { who: "writer", t: "For eleven minutes on the best night in the history of the program, the trophy was missing. It turned up in a laundry cart, under towels, being pushed toward the bus by a freshman who'd been told to protect it." },
      { who: "writer", t: "{name} rode most of the way with it buckled in beside him. Somebody asked if he'd sleep. He said the trophy had the window." },
    ],
    do: [{ followers: 15 }],
  },

  // ---- before the draft
  {
    id: "all.predraft.agent-first", kind: "scene", stage: ["predraft"], from: "agent", place: "office", rank: 3,
    if: [{ fact: "agent", within: 4 }],
    beats: [
      { who: "narrator", t: "There are two chairs in {agent}'s office. Yours is a little lower." },
      { who: "agent", t: "First thing. From now on when a team asks how you are, you're great. If your leg's in a bucket, you're great." },
      { who: "agent", t: "Second thing. I'll always tell you what I want out of it. Most of the time we'll want the same thing. The rest of the time, ask me twice." },
    ],
    choices: [
      { id: "chair", t: "Is this chair lower?", then: [{ who: "agent", t: "Four years I've had those chairs. You're the first one to say it." }, { who: "narrator", t: "{agent.first} switches with you." }], do: [{ rel: "agent", by: 12 }, { flag: "chair", is: true }] },
      { id: "twice", t: "What do you want out of it?", then: [{ who: "agent", t: "Three percent and your second contract. See? That didn't hurt." }], do: [{ rel: "agent", by: 7 }] },
      { id: "great", t: "I'm great.", then: [{ who: "agent", t: "Oh, you're going to do fine." }], do: [{ rel: "agent", by: 5 }, { persona: "loud", by: 3 }] },
    ],
  },
  {
    id: "all.predraft.mock-falls", kind: "text", stage: ["predraft"], from: "friend", rank: 2,
    if: [{ fact: "mock", within: 2, gte: 33 }],
    beats: [
      { who: "friend", t: "ok so i made my own mock draft" },
      { who: "friend", t: "you go first. i also go, in the sixth round, as a gesture" },
    ],
    choices: [
      { id: "who", t: "Who drafts you", then: [{ who: "friend", t: "your team. they needed a guy who knows what you eat" }], do: [{ rel: "friend", by: 8 }, { wear: -2 }] },
      { id: "read", t: "Stop reading those", then: [{ who: "friend", t: "I'm not reading them. i'm WRITING them" }], do: [{ rel: "friend", by: 6 }] },
    ],
  },
  {
    id: "all.predraft.mock-high", kind: "show", stage: ["predraft"], from: "voice", rank: 2, title: "How high can {last} go?",
    // (0 = in nobody's mock at all.)
    if: [{ fact: "mock", within: 2, gte: 1, lte: 12 }],
    beats: [
      { who: "voice", t: "I called four teams this week and asked about {last}. Three of them said they love him." },
      { who: "voice", t: "The fourth one said no comment and hung up. That's the one that wants him." },
    ],
    do: [{ followers: 6 }],
  },
  {
    id: "all.predraft.interview-worst", kind: "interview", stage: ["predraft"], from: "gm", place: "office", rank: 2, title: "A team interview",
    if: [{ fact: "interview", within: 1 }],
    beats: [
      { who: "narrator", t: "Seven people, one table, no water for you. Nobody says hello." },
      { who: "gm", t: "You're moving. You can bring three people to help carry the couch. Who's coming, and who's going to be late?" },
    ],
    choices: [
      { id: "true", t: "{friend}, {parent}, and {rival}. I'm the one who's late.", then: [{ who: "gm", t: "Your rival's carrying your couch?" }, { who: "me", t: "He'd do it just to say he carried me." }], do: [{ rel: "gm", by: 9 }, { rel: "rival", by: 3 }] },
      { id: "plan", t: "Whoever's strongest. And nobody's late, I'd tell them an hour early.", then: [{ who: "narrator", t: "Two of the seven write that down." }], do: [{ rel: "gm", by: 6 }, { persona: "me", by: -4 }] },
      { id: "buy", t: "I'd buy a couch there.", then: [{ who: "gm", t: "With whose money?" }], do: [{ rel: "gm", by: -3 }, { persona: "loud", by: 5 }] },
    ],
  },
  {
    id: "all.predraft.night-before", kind: "scene", stage: ["predraft"], from: "parent", place: "home", rank: 3,
    if: [{ fact: "mock" }, { count: "interview", gte: 2 }],
    beats: [
      { who: "narrator", t: "It's the week of the draft. {parent} has ironed the same shirt twice." },
      { who: "parent", t: "I've been practicing my face. For if it takes a long time. They keep the camera on you the whole time, did you know that?" },
      { who: "parent", t: "This is it. This is the face." },
    ],
    choices: [
      { id: "face", t: "That's the worst face I've ever seen.", then: [{ who: "parent", t: "I'll work on it." }], do: [{ rel: "parent", by: 8 }, { flag: "the.face", is: true }] },
      { id: "home", t: "What if we just watch it here?", then: [{ who: "parent", t: "On the couch? With the good chicken?" }, { who: "narrator", t: "You've never seen anyone put an iron down so fast." }], do: [{ rel: "parent", by: 11 }, { persona: "brand", by: -6 }] },
      { id: "first", t: "It won't take a long time.", then: [{ who: "parent", t: "Okay. I'm keeping the face ready." }], do: [{ rel: "parent", by: 3 }, { persona: "loud", by: 6 }] },
    ],
  },
];
