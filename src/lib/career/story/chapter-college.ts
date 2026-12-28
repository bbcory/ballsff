/** Career — both sports: college, and the weeks before the draft. The people who follow him from home, and the ones who start calling (docs/career/STORY.md). */
import type { Scene } from "./types";

export const COLLEGE_CHAPTER: Scene[] = [
  // ---- home
  {
    id: "all.college.first-sunday", kind: "text", stage: ["college"], from: "parent", rank: 2,
    if: [{ fact: "stage", is: "college", within: 6 }, { any: [{ count: "game.win", gte: 1, season: true }, { count: "game.loss", gte: 1, season: true }] }],
    beats: [
      { who: "parent", t: "I set two plates tonight" },
      { who: "parent", t: "I didn't even notice till I sat down. I just wanted to tell somebody" },
    ],
    choices: [
      { id: "eat", t: "Eat both", then: [{ who: "parent", t: "Oh I'm going to. It's the good chicken" }], do: [{ rel: "parent", by: 5 }] },
      { id: "call", t: "Call instead of texting back", then: [{ who: "narrator", t: "{parent} props the phone up next to the second plate. You two talk until the chicken's cold." }], do: [{ rel: "parent", by: 9 }, { wear: -2 }] },
      { id: "busy", t: "Watching film, I'll call you tomorrow", then: [{ who: "parent", t: "Okay. Tomorrow then. Make sure you eat something" }], do: [{ rel: "parent", by: -3 }, { flag: "owes.call", is: true }] },
    ],
  },
  {
    id: "all.college.owed-call", kind: "text", stage: ["college"], from: "parent", rank: 2,
    if: [{ flag: "owes.call" }, { after: "all.college.first-sunday", gap: 3, choice: "busy" }],
    beats: [
      { who: "parent", t: "You said you'd call me tomorrow. That was a while ago" },
      { who: "parent", t: "I'm not mad. I just thought you might like to know what day it is" },
    ],
    choices: [
      { id: "now", t: "Calling you right now", then: [{ who: "parent", t: "Not now, I'm at work! Call me at six. I'll act like I wasn't waiting" }], do: [{ rel: "parent", by: 6 }, { flag: "owes.call", is: false }] },
      { id: "sorry", t: "I keep thinking it's Tuesday", then: [{ who: "parent", t: "It's Friday, baby" }], do: [{ rel: "parent", by: 3 }, { flag: "owes.call", is: false }] },
    ],
  },
  {
    id: "all.college.parent-far-seat", kind: "scene", stage: ["college"], from: "parent", place: "tunnel", rank: 2,
    if: [{ fact: "starter", within: 4 }, { last: "won", gte: 1 }],
    beats: [
      { who: "narrator", t: "{parent} is waiting by the ropes in a new {team} shirt, with the size sticker still on the front." },
      { who: "parent", t: "We were so high up I had to watch it on the big screen. And the man next to me says, that {last} kid is something. I said, oh, is he?" },
      { who: "parent", t: "He went on about you for an hour! I never told him. I just let him talk." },
    ],
    choices: [
      { id: "sticker", t: "You've still got the sticker on.", then: [{ who: "parent", t: "That's a sticker? I thought that was the design!" }], do: [{ rel: "parent", by: 6 }] },
      { id: "tell", t: "Next time, tell him whose kid I am.", then: [{ who: "parent", t: "But then he'd have stopped talking, and I was having a great time." }], do: [{ rel: "parent", by: 5 }, { persona: "brand", by: 3 }] },
      { id: "seats", t: "I'm getting you better seats.", then: [{ who: "parent", t: "Oh, don't, I liked those. I had company up there." }], do: [{ rel: "parent", by: 4 }, { flag: "better.seats", is: true }] },
    ],
  },
  {
    id: "all.college.parent-benched", kind: "call", stage: ["college"], from: "parent", rank: 2, title: "{parent} calling",
    if: [{ fact: "benched", within: 2 }],
    beats: [
      { who: "parent", t: "Hi. So I'm not calling about that. The dryer's making a noise, that's the only reason I'm calling." },
      { who: "parent", t: "It's sort of a thumping. It stops if I lean on it." },
    ],
    choices: [
      { id: "shoe", t: "There's probably a shoe in it.", then: [{ who: "parent", t: "There's no shoe in my dryer. Hold on. Okay, there's a shoe in it. It's yours." }], do: [{ rel: "parent", by: 7 }, { wear: -2 }] },
      { id: "talk", t: "They benched me.", then: [{ who: "parent", t: "I know, I saw. Okay. I'm just going to stand here and lean on the dryer, and you tell me all of it." }], do: [{ rel: "parent", by: 10 }, { persona: "loud", by: -3 }] },
      { id: "later", t: "Can we do the dryer later?", then: [{ who: "parent", t: "Sure, sure. Of course. It's only a dryer." }], do: [{ rel: "parent", by: -2 }] },
    ],
  },
  {
    id: "all.college.folder-back", kind: "scene", stage: ["college", "predraft"], from: "parent", place: "home", rank: 3,
    if: [{ flag: "folder" }, { fact: "declare", within: 6 }],
    beats: [
      { who: "narrator", t: "The folder is on the kitchen table. The loan forms are gone, and now it has a ticket stub from every game you've played." },
      { who: "parent", t: "Well, it was a good folder. I wasn't going to just throw it out." },
      { who: "parent", t: "There's one you can't read, though. Riverside, when you were ten. It rained and the ink ran all over. I kept it anyway." },
    ],
    choices: [
      { id: "ten", t: "What happened in that one?", then: [{ who: "parent", t: "They called it early because of the rain, and you cried. Everybody else was in their cars already and you were still standing out there." }], do: [{ rel: "parent", by: 9 }, { flag: "ticket.rain", is: true }] },
      { id: "room", t: "Leave some room in there.", then: [{ who: "parent", t: "I bought a second folder on Tuesday. Don't tell anybody, they'll think I'm getting ahead of myself." }], do: [{ rel: "parent", by: 8 }, { persona: "loud", by: 3 }] },
    ],
  },

  // ---- the friend
  {
    id: "all.college.friend-small", kind: "text", stage: ["college"], from: "friend", rank: 2,
    if: [{ flag: "friend.path", is: "small" }, { fact: "stage", is: "college", within: 12 }, { count: "game.win", gte: 1, season: true }],
    beats: [
      { who: "friend", t: "so our bus broke down in a town with literally one gas station" },
      { who: "friend", t: "coach made us practice in the parking lot and this lady brought us all sandwiches. and then she asked for my autograph" },
      { who: "friend", t: "MINE" },
    ],
    choices: [
      { id: "sign", t: "What did you sign", then: [{ who: "friend", t: "her receipt. i wrote my number really big so she'd think i start" }], do: [{ rel: "friend", by: 7 }] },
      { id: "trade", t: "We flew. The seats had our names on them", then: [{ who: "friend", t: "ok but did anybody bring you a sandwich" }], do: [{ rel: "friend", by: 2 }, { persona: "brand", by: 3 }] },
      { id: "miss", t: "Honestly I'd love a parking lot right now", then: [{ who: "friend", t: "no you wouldn't lol. nice of you to say though" }], do: [{ rel: "friend", by: 6 }] },
    ],
  },
  {
    id: "all.college.friend-quits", kind: "call", stage: ["college"], from: "friend", rank: 3, title: "{friend} calling",
    if: [{ after: "all.college.friend-small", gap: 14 }, { flag: "friend.path", is: "small" }],
    beats: [
      { who: "friend", t: "Okay, don't make this weird, but I turned my stuff in today." },
      { who: "friend", t: "I'm not hurt or anything. I'm just third string at a school nobody's heard of, and I've got this chemistry class I really like. How dumb is that?" },
    ],
    choices: [
      { id: "chem", t: "Wait, you like chemistry?", then: [{ who: "friend", t: "I know, right? I had no idea! There's this thing where it changes colors, I gotta show you." }], do: [{ rel: "friend", by: 12 }, { flag: "friend.now", is: "chem" }] },
      { id: "sure", t: "Are you sure about this?", then: [{ who: "friend", t: "I think I kinda knew back in that parking lot. I just didn't want to say it right after the sandwich thing, you know?" }], do: [{ rel: "friend", by: 6 }, { flag: "friend.now", is: "chem" }] },
      { id: "stay", t: "Give it one more year. You'd start.", then: [{ who: "friend", t: "You're the only person who'd say that and actually mean it. But no, man. Thanks, though. Really." }], do: [{ rel: "friend", by: 3 }, { flag: "friend.now", is: "coach" }] },
    ],
  },
  {
    id: "all.college.friend-visits", kind: "scene", stage: ["college"], from: "friend", place: "campus", rank: 2,
    if: [{ fact: "starter" }, { me: "followers", gte: 20000 }, { rel: "friend", gte: 15 }],
    beats: [
      { who: "narrator", t: "{friend} drove up for the weekend. In forty minutes, six people have asked for a picture with you. He's taken all six." },
      { who: "friend", t: "That last guy asked me if I was your security." },
      { who: "friend", t: "So I said yeah! I told him, sir, I'm gonna need you to take a step back." },
    ],
    choices: [
      { id: "raise", t: "You're getting a raise.", then: [{ who: "friend", t: "A raise from what? You don't pay me anything!" }], do: [{ rel: "friend", by: 7 }] },
      { id: "hood", t: "Put your hood up and go get food", then: [{ who: "narrator", t: "You two eat in his car behind a laundromat. It's the best meal you've had all fall." }], do: [{ rel: "friend", by: 10 }, { persona: "brand", by: -5 }, { wear: -2 }] },
      { id: "one", t: "One more picture, then we'll go.", then: [{ who: "friend", t: "It's never just one, man. You said that three pictures ago." }], do: [{ followers: 3 }, { persona: "brand", by: 5 }, { rel: "friend", by: -3 }] },
    ],
  },

  // ---- the rival
  {
    id: "all.college.rival-sits", kind: "text", stage: ["college"], from: "rival", rank: 2,
    if: [{ flag: "rival.met" }, { fact: "depth", gte: 2, within: 10 }, { rel: "rival", gte: -30 }],
    beats: [
      { who: "rival", t: "are you playing at all" },
      { who: "rival", t: "cause i'm not. they gave me a towel. like that's my whole job, i'm the towel guy" },
    ],
    choices: [
      { id: "same", t: "I hold the clipboard", then: [{ who: "rival", t: "so number one and number two in the country are on towel and clipboard. great" }], do: [{ rel: "rival", by: 10 }, { flag: "towel", is: true }] },
      { id: "learn", t: "I'm learning a lot", then: [{ who: "rival", t: "who is this. give him his phone back" }], do: [{ rel: "rival", by: 5 }] },
      { id: "soon", t: "Not for long", then: [{ who: "rival", t: "there he is. i was getting worried" }], do: [{ rel: "rival", by: 3 }, { persona: "loud", by: 5 }] },
    ],
  },
  {
    id: "all.college.rival-towel", kind: "text", stage: ["college", "predraft", "pro"], from: "rival", rank: 2,
    if: [{ flag: "towel" }, { fact: "starter", within: 3 }],
    beats: [
      { who: "rival", t: "so i heard you're starting now" },
      { who: "rival", t: "what happened to the clipboard" },
    ],
    choices: [
      { id: "gave", t: "Gave it to a freshman. He was honored", then: [{ who: "rival", t: "i framed my towel. i'm serious, my mom hung it up in the hallway" }], do: [{ rel: "rival", by: 8 }] },
      { id: "kept", t: "Kept it, just in case", then: [{ who: "rival", t: "smart. they can always hand it right back to you" }], do: [{ rel: "rival", by: 6 }, { persona: "loud", by: -4 }] },
    ],
  },
  {
    id: "all.college.rival-hurt-you", kind: "text", stage: ["college", "pro"], from: "rival", rank: 2,
    if: [{ flag: "rival.met" }, { fact: "injury", within: 2 }],
    beats: [
      { who: "rival", t: "hey i saw what happened" },
      { who: "rival", t: "i'm gonna be nice for one second so don't screenshot this" },
      { who: "rival", t: "hurry up and get back. it's boring without you" },
    ],
    choices: [
      { id: "nice", t: "That's the nicest thing you've ever said", then: [{ who: "rival", t: "delete it right now" }], do: [{ rel: "rival", by: 9 }, { wear: -2 }] },
      { id: "enjoy", t: "Enjoy first place while it lasts", then: [{ who: "rival", t: "i'm trying to. it's kinda weird up here by myself" }], do: [{ rel: "rival", by: 4 }, { persona: "loud", by: 3 }] },
    ],
  },

  // ---- the coach who stayed home
  {
    id: "all.college.hscoach-drawer", kind: "text", stage: ["college"], from: "hsCoach", rank: 1,
    if: [{ flag: "letters", is: "kept" }, { fact: "stage", is: "college" }, { any: [{ count: "game.win", gte: 6 }, { count: "game.loss", gte: 6 }] }],
    beats: [
      { who: "hsCoach", t: "I'm cleaning out my office, and your letters are still in the bottom drawer." },
      { who: "hsCoach", t: "There's nineteen of them now! They kept coming even after you signed. I guess nobody told the computer." },
    ],
    choices: [
      { id: "keep", t: "Hang on to them for me. I like knowing where they are", then: [{ who: "hsCoach", t: "Then I need to go buy another drawer. I've got a sophomore who's starting to get mail." }], do: [{ rel: "hsCoach", by: 7 }, { flag: "sophomore", is: true }] },
      { id: "burn", t: "You can recycle them", then: [{ who: "hsCoach", t: "All right. I'm keeping the one where they spelled your name wrong, though." }], do: [{ rel: "hsCoach", by: 4 }, { persona: "brand", by: -4 }] },
    ],
  },
  {
    id: "all.college.hscoach-next", kind: "text", stage: ["college", "pro"], from: "hsCoach", rank: 2,
    if: [{ flag: "next.one" }, { last: "grade", lte: 45 }, { last: "won", lte: 0 }],
    beats: [{ who: "hsCoach", t: "I watched it. You already know what I'm going to say, don't you?" }],
    choices: [
      { id: "next", t: "Next one", then: [{ who: "hsCoach", t: "There you go. Oh, and they fixed the bus, by the way." }], do: [{ rel: "hsCoach", by: 8 }, { badge: "ice", xp: 8 }] },
      { id: "no", t: "Say it anyway", then: [{ who: "hsCoach", t: "Next one. Feel any better?" }], do: [{ rel: "hsCoach", by: 10 }, { wear: -1 }] },
    ],
  },

  // ---- the writer
  {
    id: "all.college.writer-first-start", kind: "press", stage: ["college"], from: "writer", place: "press", rank: 2, title: "After his first start",
    if: [{ fact: "starter", within: 2 }, { any: [{ last: "won", gte: 1 }, { last: "won", lte: 0 }] }],
    beats: [
      { who: "writer", t: "{writer}, hi. We met in a hallway once. Right before your first play today you looked over at the sideline and started laughing. What was that about?" },
    ],
    choices: [
      { id: "real", t: "The guy I replaced gave me a thumbs up. In a cast.", then: [{ who: "writer", t: "Isn't the thumb the part that's broken?" }, { who: "narrator", t: "The whole room cracks up. That's the story they all write." }], do: [{ rel: "writer", by: 8 }, { rel: "teammate", by: 6 }, { followers: 3 }] },
      { id: "nerves", t: "I forgot my mouthpiece, and that's when I remembered.", then: [{ who: "writer", t: "Hold on, so you played the whole first series without it?" }, { who: "me", t: "Please don't print that." }], do: [{ rel: "writer", by: 7 }, { persona: "loud", by: -3 }] },
      { id: "nothing", t: "Nothing, really. I was just focused.", then: [{ who: "narrator", t: "{writer.first} writes down one word. You can't see what it is." }], do: [{ rel: "writer", by: -4 }] },
    ],
  },
  {
    id: "all.college.writer-losing", kind: "press", stage: ["college", "pro"], from: "writer", place: "press", rank: 2, title: "After another loss",
    if: [{ last: "won", lte: 0 }, { count: "game.loss", gte: 4, season: true }, { fact: "starter" }],
    beats: [
      { who: "writer", t: "It's pretty quiet in your locker room right now. Is that a good quiet or a bad quiet?" },
    ],
    choices: [
      { id: "bad", t: "Bad, I think. Nobody wants to talk first.", then: [{ who: "writer", t: "Have you tried?" }, { who: "me", t: "I guess I just did." }], do: [{ rel: "writer", by: 8 }, { badge: "leader", xp: 14 }, { rel: "coach", by: -3 }] },
      { id: "good", t: "Good. Guys are in there thinking about it.", then: [{ who: "writer", t: "Okay. I hope they're quick thinkers, you've got another game coming." }], do: [{ rel: "coach", by: 4 }] },
      { id: "sing", t: "You want me to go in there and sing?", then: [{ who: "narrator", t: "Nobody laughs. The clip is on every screen in the building by dinner." }], do: [{ persona: "loud", by: 8 }, { followers: 4 }, { rel: "coach", by: -5 }] },
    ],
  },
  {
    id: "all.college.writer-piece", kind: "headline", stage: ["college"], from: "writer", rank: 2, title: "The quiet part of {last}'s week",
    if: [{ flag: "writer.trust" }, { rel: "writer", gte: 18 }, { fact: "starter" }, { last: "grade", gte: 72 }],
    beats: [
      { who: "writer", t: "Every Monday he does his own laundry. {team} has machines for that, and people to run them, but he goes down to the one in his dorm basement that only takes quarters." },
      { who: "writer", t: "I asked him why. He said it takes forty minutes, and nobody down there wants to talk about {opp}. Then he asked me if I had a quarter." },
      { who: "writer", t: "I did. He still hasn't paid me back." },
    ],
    do: [{ followers: 5 }, { flag: "quarter", is: true }],
  },

  // ---- the show
  {
    id: "all.college.voice-wrong", kind: "show", stage: ["college"], from: "voice", rank: 2, title: "Did we miss on {last}?",
    if: [{ flag: "voice.doubt" }, { fact: "starter" }, { last: "grade", gte: 82 }],
    beats: [
      { who: "voice", t: "Okay, roll the tape from two years ago. No, let it play, let it play! That's me, telling all of you {last} was the second best player in his own class." },
      { who: "voice", t: "In my defense, folks, I had a cold." },
      { who: "voice", t: "Now, this is not an apology. I'm just saying, if I ever did apologize to somebody, today would be a pretty good day for it." },
    ],
    do: [{ followers: 6 }, { rel: "voice", by: 10 }, { flag: "voice.near-sorry", is: true }],
  },
  {
    id: "all.college.voice-award", kind: "show", stage: ["college"], from: "voice", rank: 2, title: "Who gets the trophy?",
    if: [{ fact: "award.finalist", within: 3 }],
    beats: [
      { who: "voice", t: "You people forget I get a vote on this. An actual vote! And I have never once told anybody my pick before the show." },
      { who: "voice", t: "Well, here's my ballot, and it says {last}. I wrote it in pen, folks. I couldn't change it if I wanted to." },
    ],
    do: [{ followers: 7 }],
  },

  // ---- fame
  {
    id: "all.college.sponsor", kind: "scene", stage: ["college", "pro"], from: "teammate", place: "locker", rank: 2,
    if: [{ fact: "sponsor", within: 2 }],
    beats: [
      { who: "narrator", t: "There are forty boxes from {v:sponsor} stacked in front of your locker. {teammate} is sitting on them." },
      { who: "teammate", t: "So I counted, and there's one for everybody plus one extra. I'm not asking for anything! I'm just telling you I counted." },
    ],
    choices: [
      { id: "all", t: "Everybody take one.", then: [{ who: "teammate", t: "HE SAID EVERYBODY! Let's go!" }, { who: "narrator", t: "They're gone in ninety seconds. Somebody takes the packing tape too." }], do: [{ rel: "teammate", by: 12 }, { badge: "leader", xp: 14 }, { persona: "brand", by: -4 }] },
      { id: "post", t: "Help me open them on camera first.", then: [{ who: "teammate", t: "Okay, but I get to talk in it. I want lines." }], do: [{ followers: 6 }, { persona: "brand", by: 8 }, { rel: "teammate", by: 4 }] },
      { id: "home", t: "Those are all going to my old high school.", then: [{ who: "teammate", t: "Aw, man. I can't even be mad about that." }], do: [{ rel: "hsCoach", by: 12 }, { rel: "teammate", by: 2 }, { flag: "sent.home", is: true }] },
    ],
  },
  {
    id: "all.college.sent-home", kind: "text", stage: ["college", "pro"], from: "hsCoach", rank: 2,
    if: [{ flag: "sent.home" }, { after: "all.college.sponsor", gap: 2, choice: "home" }],
    beats: [
      { who: "hsCoach", t: "So forty boxes showed up here today. The kids lined up so fast I thought it was a fire drill." },
      { who: "hsCoach", t: "One of them wanted to know if you really used to sit where he sits. I said sure, and you left your gum under there. So he checked." },
    ],
    choices: [
      { id: "gum", t: "Was it still there", then: [{ who: "hsCoach", t: "Yep. And now he's telling everybody it's yours. I'm not scraping it off, either." }], do: [{ rel: "hsCoach", by: 6 }] },
      { id: "not", t: "That was {friend}'s gum", then: [{ who: "hsCoach", t: "Well, I'm not telling him that! He's so happy." }], do: [{ rel: "hsCoach", by: 5 }, { rel: "friend", by: 2 }] },
    ],
  },

  // ---- the feed and the paper, which can come back
  {
    id: "all.college.feed-good", kind: "feed", stage: ["college"], from: "anon", rank: 1, again: 9,
    if: [{ last: "grade", gte: 78 }],
    beats: [
      { who: "anon", t: "my professor let us out early so we could all go to the game. he said it was for \"cultural reasons\"" },
      { who: "anon", t: "Does anybody know how to stop {last}? Asking for {opp}" },
      { who: "anon", t: "he held the door for me at the dining hall one time so basically i've been here since the beginning" },
      { who: "anon", t: "{last} is in my stats class. He borrowed a pencil from me once and I'm never using that pencil again" },
      { who: "anon", t: "There was a marching band kid next to me who just quit playing so he could watch. Tuba in his lap and everything" },
      { who: "anon", t: "camped out for these seats and it rained the whole night. i'd do it again tomorrow" },
      { who: "anon", t: "Old alum here. I wore my old sweater tonight and I'm pretty sure {last} plays better when I wear it, so I can never wash it" },
      { who: "anon", t: "we have a final paper due tomorrow and my roommate and i have done nothing but talk about number {num}" },
      { who: "anon", t: "The lady at the salad bar put a picture of him up. It's right over the croutons" },
      { who: "anon", t: "my mom went to {opp} and she just asked me not to call her tonight" },
    ],
    do: [{ followers: 1 }],
  },
  {
    id: "all.college.feed-bad", kind: "feed", stage: ["college"], from: "anon", rank: 1, again: 10,
    if: [{ last: "grade", lte: 45 }, { last: "won", lte: 0 }],
    beats: [
      { who: "anon", t: "Drove five hours for that. I'm sitting in a gas station parking lot thinking about my choices" },
      { who: "anon", t: "can everybody relax, he's a college student. i failed a quiz today and nobody booed me" },
      { who: "anon", t: "{last} looked out there how i feel every monday morning" },
      { who: "anon", t: "painted my whole chest for this and it won't come off. i have work tomorrow" },
      { who: "anon", t: "Saw {last} at the library like an hour after the game, just sitting there. Somebody left a cookie on his table" },
      { who: "anon", t: "Well, the band sounded good tonight" },
      { who: "anon", t: "i'm transferring. not schools, just to a different couch" },
    ],
  },
  {
    id: "all.college.headline-title", kind: "headline", stage: ["college"], from: "writer", rank: 3, title: "{team} wins it all, and nobody can find the trophy",
    if: [{ fact: "title", is: "national", within: 2 }],
    beats: [
      { who: "writer", t: "On the best night this program has ever had, nobody could find the trophy for eleven minutes. It was in a laundry cart, under some towels. A freshman had been told to protect it, and he was pushing it out to the bus." },
      { who: "writer", t: "{name} buckled it into the seat next to him for most of the ride. Somebody asked if he was going to get any sleep. He said probably not, the trophy had taken the window." },
    ],
    do: [{ followers: 15 }],
  },

  // ---- before the draft
  {
    id: "all.predraft.agent-first", kind: "scene", stage: ["predraft"], from: "agent", place: "office", rank: 3,
    if: [{ fact: "agent", within: 4 }],
    beats: [
      { who: "narrator", t: "There are two chairs in {agent}'s office. Yours is a little lower." },
      { who: "agent", t: "Okay, first thing. From now on, if a team asks how you're feeling, you feel great. Your leg could be in a bucket of ice, you feel great." },
      { who: "agent", t: "Second thing. I'm always gonna tell you what's in it for me. Mostly we'll want the same stuff. When you're not sure, ask me twice." },
    ],
    choices: [
      { id: "chair", t: "Is this chair lower than yours?", then: [{ who: "agent", t: "I've had those chairs four years, and you're the first person who's said anything!" }, { who: "narrator", t: "{agent.first} switches with you." }], do: [{ rel: "agent", by: 12 }, { flag: "chair", is: true }] },
      { id: "twice", t: "Okay, so what's in it for you?", then: [{ who: "agent", t: "Three percent, and I want to be there for your second contract. See, that was easy." }], do: [{ rel: "agent", by: 7 }] },
      { id: "great", t: "I feel great.", then: [{ who: "agent", t: "Oh, you're good at this. We're gonna get along fine." }], do: [{ rel: "agent", by: 5 }, { persona: "loud", by: 3 }] },
    ],
  },
  {
    id: "all.predraft.mock-falls", kind: "text", stage: ["predraft"], from: "friend", rank: 2,
    if: [{ fact: "mock", within: 2, gte: 33 }],
    beats: [
      { who: "friend", t: "ok so i got mad and made my own mock draft" },
      { who: "friend", t: "you go first overall. i also go, in the sixth round, just to be nice to me" },
    ],
    choices: [
      { id: "who", t: "Who drafts you", then: [{ who: "friend", t: "same team as you obviously. they need a guy who knows what you eat" }], do: [{ rel: "friend", by: 8 }, { wear: -2 }] },
      { id: "read", t: "Stop reading those things", then: [{ who: "friend", t: "i'm not reading them, i'm WRITING them" }], do: [{ rel: "friend", by: 6 }] },
    ],
  },
  {
    id: "all.predraft.mock-high", kind: "show", stage: ["predraft"], from: "voice", rank: 2, title: "How high can {last} go?",
    // (0 = in nobody's mock at all.)
    if: [{ fact: "mock", within: 2, gte: 1, lte: 12 }],
    beats: [
      { who: "voice", t: "I called four teams this week and asked them about {last}. Three of them love him. They would not get off the phone about it!" },
      { who: "voice", t: "The fourth one says \"no comment\" and hangs up on me. And folks, that's the team that wants him." },
    ],
    do: [{ followers: 6 }],
  },
  {
    id: "all.predraft.interview-worst", kind: "interview", stage: ["predraft"], from: "gm", place: "office", rank: 2, title: "A team interview",
    if: [{ fact: "interview", within: 1 }],
    beats: [
      { who: "narrator", t: "There are seven people behind one table. Nobody says hello, and nobody offers you any water." },
      { who: "gm", t: "Let's say you're moving, and you get three people to help you carry the couch. Who do you call, and which one of you shows up late?" },
    ],
    choices: [
      { id: "true", t: "{friend}, {parent} and {rival}. And I'm the one who's late.", then: [{ who: "gm", t: "I'm sorry, your rival is helping you carry a couch?" }, { who: "me", t: "Oh, he'd do it. Then he'd tell everybody he carried me." }], do: [{ rel: "gm", by: 9 }, { rel: "rival", by: 3 }] },
      { id: "plan", t: "The three strongest guys I know. And I'd tell them an hour early.", then: [{ who: "narrator", t: "Two of the seven write that down." }], do: [{ rel: "gm", by: 6 }, { persona: "me", by: -4 }] },
      { id: "buy", t: "I'd just buy a couch when I got there.", then: [{ who: "gm", t: "I see. And whose money is that?" }], do: [{ rel: "gm", by: -3 }, { persona: "loud", by: 5 }] },
    ],
  },
  {
    id: "all.predraft.night-before", kind: "scene", stage: ["predraft"], from: "parent", place: "home", rank: 3,
    if: [{ fact: "mock" }, { count: "interview", gte: 2 }],
    beats: [
      { who: "narrator", t: "It's the week of the draft. {parent} has ironed the same shirt twice." },
      { who: "parent", t: "I've been practicing my face, in case it takes a while. Did you know they keep the camera on you the entire time?" },
      { who: "parent", t: "Okay, look at me. This is it. How's this?" },
    ],
    choices: [
      { id: "face", t: "That's the worst face I've ever seen.", then: [{ who: "parent", t: "Really? Okay. No, okay, I'll keep working on it." }], do: [{ rel: "parent", by: 8 }, { flag: "the.face", is: true }] },
      { id: "home", t: "What if we just watch it here?", then: [{ who: "parent", t: "Here? On our couch? I could make the good chicken!" }, { who: "narrator", t: "You've never seen anybody put down an iron that fast." }], do: [{ rel: "parent", by: 11 }, { persona: "brand", by: -6 }] },
      { id: "first", t: "It's not gonna take that long.", then: [{ who: "parent", t: "I hope you're right. I'm keeping the face ready anyway." }], do: [{ rel: "parent", by: 3 }, { persona: "loud", by: 6 }] },
    ],
  },
];
