/** Career — both sports: the pros, the end of a career, and after. */
import type { Scene } from "./types";

export const PRO_CHAPTER: Scene[] = [
  // ---- draft night and the first days
  {
    id: "all.pro.drafted-first", kind: "scene", stage: ["pro"], from: "parent", place: "stage", rank: 3,
    if: [{ fact: "draft.round", is: 1 }, { fact: "stage", is: "pro", within: 5 }],
    beats: [
      { who: "narrator", t: "By the time you're off the stage, {parent} has met the owner, two trainers and somebody's grandmother, and is holding a {team} hat with both hands." },
      { who: "parent", t: "I told them you don't like tomatoes. I don't know why! I just felt like somebody here should know." },
    ],
    choices: [
      { id: "like", t: "I eat tomatoes now.", then: [{ who: "parent", t: "Since when?" }, { who: "me", t: "Since college." }, { who: "parent", t: "I've been picking them off your sandwiches for four years!" }], do: [{ rel: "parent", by: 9 }] },
      { id: "hat", t: "Put the hat on.", then: [{ who: "narrator", t: "It's too big. It stays on for the whole ride home anyway." }], do: [{ rel: "parent", by: 8 }, { followers: 3 }] },
      { id: "work", t: "I report Thursday. I should get some sleep.", then: [{ who: "parent", t: "You should. You're not going to, but you should. Did you even get dinner?" }], do: [{ persona: "me", by: -3 }, { rel: "parent", by: 3 }] },
    ],
  },
  {
    id: "all.pro.drafted-late", kind: "scene", stage: ["pro"], from: "friend", place: "home", rank: 3,
    if: [{ fact: "draft.round", gte: 2 }, { fact: "stage", is: "pro", within: 5 }],
    beats: [
      { who: "narrator", t: "Everybody had gone home except {friend}, who was asleep with a plate on his chest when the phone rang." },
      { who: "friend", t: "Wait, who was that? Was that them? What'd they say? Did you say thank you?" },
      { who: "narrator", t: "You can't remember if you said thank you." },
    ],
    choices: [
      { id: "back", t: "Call them back and say it", then: [{ who: "narrator", t: "A man in the {team} draft room laughs for ten seconds. He says nobody's ever called back to do that before." }], do: [{ rel: "gm", by: 8 }, { rel: "friend", by: 5 }, { flag: "called.back", is: true }] },
      { id: "count", t: "Write down everybody who got picked before me.", then: [{ who: "friend", t: "Like, all of them? Okay, hang on, I'm gonna need a way bigger napkin." }], do: [{ persona: "loud", by: 5 }, { flag: "the.list", is: true }, { rel: "friend", by: 5 }] },
      { id: "wake", t: "Go wake up {parent}", then: [{ who: "narrator", t: "{parent} wasn't asleep. {parent} was sitting on the stairs the whole time." }], do: [{ rel: "parent", by: 12 }] },
    ],
  },
  {
    id: "all.pro.undrafted", kind: "call", stage: ["pro"], from: "agent", rank: 3, title: "{agent} calling",
    if: [{ fact: "draft.undrafted" }, { fact: "stage", is: "pro", within: 5 }],
    beats: [
      { who: "agent", t: "Okay, so here's the good news about nobody picking you. Now you get to pick! And {team} wants you in camp." },
      { who: "agent", t: "I'm gonna be honest, they're giving you one of those numbers nobody ever gets to keep. But it gets you in the door, and that's all I need tonight." },
    ],
    choices: [
      { id: "door", t: "The door's all I need, too.", then: [{ who: "agent", t: "Ooh, that's good. I'm gonna start telling people I said that." }], do: [{ rel: "agent", by: 8 }, { flag: "the.door", is: true }] },
      { id: "why", t: "Did anybody say why?", then: [{ who: "agent", t: "They all had something, and not one of them told me you can't play. Go get some sleep, okay? We'll talk in the morning." }], do: [{ rel: "agent", by: 5 }, { badge: "ice", xp: 8 }] },
      { id: "list", t: "Send me everybody they took instead.", then: [{ who: "agent", t: "That's a pretty long list." }, { who: "me", t: "That's okay, I've got time." }], do: [{ flag: "the.list", is: true }, { persona: "loud", by: 4 }] },
    ],
  },
  {
    id: "all.pro.the-door", kind: "text", stage: ["pro"], from: "agent", rank: 3,
    if: [{ flag: "the.door" }, { fact: "roster.made", within: 3 }],
    beats: [
      { who: "agent", t: "You made it!!" },
      { who: "agent", t: "I'm at the airport and I just yelled \"he made it!\" at a man selling pretzels. He gave me one for free." },
    ],
    choices: [
      { id: "pretzel", t: "Save me half", then: [{ who: "agent", t: "Too late, I ate it. It was a really good pretzel. Congratulations!!" }], do: [{ rel: "agent", by: 10 }] },
      { id: "number", t: "Ask if I can get a new number", then: [{ who: "agent", t: "Let's think about it. Nobody's ever lasted in that one, and you just did. I'd keep it." }], do: [{ rel: "agent", by: 7 }, { flag: "kept.number", is: true }] },
    ],
  },
  {
    id: "all.pro.the-list", kind: "scene", stage: ["pro"], from: "friend", place: "home", rank: 2,
    if: [{ flag: "the.list" }, { any: [{ fact: "allstar", within: 4 }, { fact: "allpro", within: 4 }, { fact: "mvp", within: 4 }] }],
    beats: [
      { who: "narrator", t: "{friend} still has the list. It's laminated now, and most of the names are crossed out." },
      { who: "friend", t: "Okay, so this guy sells boats now. This guy's a youth pastor. And this one's still good, which I hate." },
    ],
    choices: [
      { id: "stop", t: "You know you can stop keeping that, right?", then: [{ who: "friend", t: "YOU can stop. I've been doing this for me for, like, years now." }], do: [{ rel: "friend", by: 9 }] },
      { id: "boats", t: "Is he any good at boats?", then: [{ who: "friend", t: "He's REALLY good at it. I almost bought one." }], do: [{ rel: "friend", by: 7 }, { persona: "loud", by: -4 }] },
      { id: "frame", t: "We should frame it.", then: [{ who: "friend", t: "Way ahead of you. I already called a guy and asked what it costs." }], do: [{ persona: "loud", by: 6 }, { rel: "friend", by: 5 }] },
    ],
  },
  {
    id: "all.pro.mentor-meets", kind: "scene", stage: ["pro"], from: "mentor", place: "locker", rank: 3,
    // (His first season: he calls him a rookie.)
    if: [{ fact: "roster.made", within: 8 }, { me: "age", lte: 24 }, { fact: "stage", is: "pro", within: 45 }],
    beats: [
      { who: "narrator", t: "{mentor} has been here twelve years. He's eating cereal out of a coffee mug, and he doesn't look up." },
      { who: "mentor", t: "So they gave you the chair by the door, huh? Yeah, it's freezing over there. Every rookie gets that one. I had it too." },
      { who: "mentor", t: "It's not all bad, though. You get to see who comes in early and who doesn't. Took me till March to figure out that's why they do it." },
    ],
    choices: [
      { id: "who", t: "Who comes in early?", then: [{ who: "mentor", t: "Sit there till March." }], do: [{ rel: "mentor", by: 9 }, { badge: "film", xp: 10 }] },
      { id: "cereal", t: "Is there any more of that cereal?", then: [{ who: "narrator", t: "He slides you the box without looking. It's the kind with marshmallows, and he's picked most of them out." }], do: [{ rel: "mentor", by: 11 }] },
      { id: "move", t: "Can I get a different chair?", then: [{ who: "mentor", t: "Yeah, I asked for one too. Let me know how that goes for you." }], do: [{ rel: "mentor", by: -3 }, { persona: "me", by: 6 }] },
    ],
  },
  {
    id: "all.pro.first-check", kind: "text", stage: ["pro"], from: "parent", rank: 2,
    if: [{ after: "all.pro.mentor-meets", gap: 3 }, { me: "age", lte: 24 }],
    beats: [
      { who: "parent", t: "There's money in my account and I didn't put it there" },
      { who: "parent", t: "I called the bank and they said it's from you. I made them check twice" },
    ],
    choices: [
      { id: "roof", t: "It's for the roof", then: [{ who: "parent", t: "The roof is fine! I've got a bucket under it" }, { who: "parent", t: "Okay. Okay, I'll call the roof man" }], do: [{ rel: "parent", by: 10 }, { flag: "roof", is: true }] },
      { id: "chicken", t: "It's for the second plate", then: [{ who: "parent", t: "You can't say things like that to me when I'm at work" }], do: [{ rel: "parent", by: 12 }] },
      { id: "quit", t: "You can quit your job now", then: [{ who: "parent", t: "And do what? Sit home all day and look at the roof?" }], do: [{ rel: "parent", by: 6 }, { flag: "parent.works", is: true }] },
    ],
  },
  {
    id: "all.pro.parent-works", kind: "text", stage: ["pro"], from: "parent", rank: 2,
    if: [{ flag: "parent.works" }, { count: "award", gte: 1 }, { after: "all.pro.first-check", gap: 20 }],
    beats: [
      { who: "parent", t: "They hung your picture up in the break room" },
      { who: "parent", t: "And somebody wrote under it, ask {parent}'s kid if he's hiring" },
    ],
    choices: [
      { id: "hire", t: "Tell them I am", then: [{ who: "parent", t: "I will not. Four of them would quit on the spot" }], do: [{ rel: "parent", by: 6 }] },
      { id: "quit", t: "Are you ever going to retire", then: [{ who: "parent", t: "You first" }], do: [{ rel: "parent", by: 7 }, { flag: "you.first", is: true }] },
    ],
  },

  // ---- bad days
  {
    id: "all.pro.cut", kind: "call", stage: ["pro"], from: "friend", rank: 3, title: "{friend} calling",
    if: [{ fact: "cut", within: 2 }],
    beats: [
      { who: "friend", t: "I'm outside your place. And don't tell me you're fine, I can see you through the window." },
      { who: "friend", t: "I brought that terrible pizza you like. But you gotta say something normal first or I'm not coming in." },
    ],
    choices: [
      { id: "normal", t: "Did you get the peppers on it?", then: [{ who: "friend", t: "There he is! Yes, I got the peppers. Come open the door." }], do: [{ rel: "friend", by: 12 }, { wear: -3 }] },
      { id: "garage", t: "They gave me a trash bag for my stuff.", then: [{ who: "friend", t: "A trash bag? Wait, like, a good one?" }, { who: "narrator", t: "You laugh for the first time in two days." }], do: [{ rel: "friend", by: 10 }, { flag: "trash.bag", is: true }] },
      { id: "alone", t: "Not today, man.", then: [{ who: "narrator", t: "He leaves the pizza on the step and texts you to come get it. When you do, he's still sitting out there in his car." }], do: [{ rel: "friend", by: 4 }] },
    ],
  },
  {
    id: "all.pro.trash-bag", kind: "scene", stage: ["pro"], from: "mentor", place: "locker", rank: 2,
    if: [{ flag: "trash.bag" }, { fact: "starter", within: 4 }],
    beats: [
      { who: "narrator", t: "Your nameplate is up. {mentor} is looking at the folded trash bag on the top shelf of your locker." },
      { who: "mentor", t: "Oh, man, you kept yours too? I've got one of those at home, from Cleveland." },
    ],
    choices: [
      { id: "keep", t: "You ever think about throwing it out?", then: [{ who: "mentor", t: "I did, one time. Went back out to the can that same night and got it. My wife still tells people that story." }], do: [{ rel: "mentor", by: 11 }, { badge: "leader", xp: 10 }] },
      { id: "bag", t: "It's just a bag.", then: [{ who: "mentor", t: "Uh-huh. Yeah, mine's just a bag too." }], do: [{ rel: "mentor", by: 4 }] },
    ],
  },
  {
    id: "all.pro.trade", kind: "call", stage: ["pro"], from: "agent", rank: 3, title: "{agent} calling",
    if: [{ fact: "trade", within: 2 }, { noFact: "draft.pick", within: 2 }],
    beats: [
      { who: "agent", t: "Hey, are you sitting down? You've been traded. I only found out four minutes ago, and for one of those I was in an elevator." },
      { who: "agent", t: "There's a flight at six, and somebody's gonna come pack up your place. Is there anything in there you don't want a stranger touching?" },
    ],
    choices: [
      { id: "box", t: "There's a shoebox in the closet.", then: [{ who: "agent", t: "Okay. What's in it?" }, { who: "me", t: "Stuff from high school." }, { who: "agent", t: "Then I'll go get it myself." }], do: [{ rel: "agent", by: 12 }] },
      { id: "nothing", t: "No, it's just stuff.", then: [{ who: "agent", t: "Everybody tells me that, and then they call me at midnight about some blanket." }], do: [{ rel: "agent", by: 4 }] },
      { id: "why", t: "Did they say why?", then: [{ who: "agent", t: "They said it was a really hard decision. I mean, they always say that. It took them an hour." }], do: [{ rel: "gm", by: -8 }, { rel: "agent", by: 5 }] },
    ],
  },
  {
    id: "all.pro.benched", kind: "scene", stage: ["pro"], from: "mentor", place: "training", rank: 3,
    if: [{ fact: "benched", within: 2 }, { me: "age", lte: 30 }],
    beats: [
      { who: "narrator", t: "{mentor} is in the ice tub next to yours. He keeps quiet for about as long as he can stand it." },
      { who: "mentor", t: "They sat me down in my fourth year. You know what I did? I drove home and mowed the lawn. In November. There wasn't even any grass." },
    ],
    choices: [
      { id: "help", t: "Did that help?", then: [{ who: "mentor", t: "Well, the neighbors came out, and one lady brought me a coat. So, yeah, a little bit." }], do: [{ rel: "mentor", by: 10 }, { wear: -2 }] },
      { id: "back", t: "How'd you get your spot back?", then: [{ who: "mentor", t: "See, the guy they gave it to was good, and I kept waiting for him to mess up. Took me way too long to quit that and just go practice." }], do: [{ rel: "mentor", by: 8 }, { points: 1 }] },
      { id: "wrong", t: "They're wrong about me, man.", then: [{ who: "mentor", t: "They could be! You still gotta say good morning to everybody tomorrow, though." }], do: [{ persona: "loud", by: 5 }, { rel: "mentor", by: 3 }] },
    ],
  },
  {
    id: "all.pro.no-backup", kind: "text", stage: ["pro"], from: "hsCoach", rank: 3,
    if: [{ flag: "said.no-backup" }, { fact: "depth", gte: 2, within: 6 }],
    beats: [
      { who: "hsCoach", t: "I was just thinking about signing day. Remember when you told that whole gym you weren't going anywhere to be a backup?" },
      { who: "hsCoach", t: "I'm not trying to be mean about it. It's just that the kids here still say it to each other." },
    ],
    choices: [
      { id: "tell", t: "Tell them I'm a backup now", then: [{ who: "hsCoach", t: "I did. One of them goes, \"Wait, for {team}?\" and ran off to tell everybody that instead." }], do: [{ rel: "hsCoach", by: 9 }, { persona: "loud", by: -5 }] },
      { id: "still", t: "It's still true", then: [{ who: "hsCoach", t: "Good. Then you know what I'm going to say. Next one." }], do: [{ rel: "hsCoach", by: 6 }, { persona: "loud", by: 4 }] },
    ],
  },
  {
    id: "all.pro.injury-mentor", kind: "scene", stage: ["pro"], from: "mentor", place: "training", rank: 2,
    if: [{ fact: "injury", within: 2 }],
    beats: [
      { who: "narrator", t: "It's seven in the morning in the training room. {mentor} has left a crossword on your table, and a pencil with no eraser." },
      { who: "mentor", t: "Do one of these a day. You're gonna be terrible at it. Then right when you finally get good, they'll clear you to play, and you'll kind of miss it." },
    ],
    choices: [
      { id: "six", t: "What's a six-letter word for bored?", then: [{ who: "mentor", t: "Try \"rookie.\"" }], do: [{ rel: "mentor", by: 10 }, { wear: -3 }] },
      { id: "when", t: "How long were you out with yours?", then: [{ who: "mentor", t: "Forty-one crosswords. I couldn't tell you how many days that is." }], do: [{ rel: "mentor", by: 8 }, { flag: "crosswords", is: true }] },
      { id: "early", t: "I'm coming back early.", then: [{ who: "mentor", t: "Yeah, I did that once. You can ask my knee about it, it still complains every time I take the stairs." }], do: [{ badge: "iron", xp: 12 }, { persona: "loud", by: 3 }] },
    ],
  },
  {
    id: "all.pro.crosswords", kind: "text", stage: ["pro"], from: "mentor", rank: 2,
    if: [{ flag: "crosswords" }, { fact: "return", within: 2 }],
    beats: [{ who: "mentor", t: "So how many did you do" }],
    choices: [
      { id: "count", t: "I lost count around thirty", then: [{ who: "mentor", t: "No you didn't. Nobody loses count of those" }], do: [{ rel: "mentor", by: 8 }] },
      { id: "good", t: "I'm really good at them now", then: [{ who: "mentor", t: "I know. That's the worst part. Welcome back, man" }], do: [{ rel: "mentor", by: 10 }] },
    ],
  },

  // ---- good days
  {
    id: "all.pro.contract", kind: "scene", stage: ["pro"], from: "agent", place: "office", rank: 3,
    if: [{ fact: "contract", gte: 3, within: 2 }, { me: "age", gte: 23 }],
    beats: [
      { who: "narrator", t: "{v:contract} years. There's a pen on the table that somebody else has chewed on." },
      { who: "agent", t: "Real quick, before you sign. Everybody goes out and buys one stupid thing. I gave up fighting it, I just want to hear what it is ahead of time." },
    ],
    choices: [
      { id: "washer", t: "A washer and dryer, for {parent}.", then: [{ who: "agent", t: "Okay, that's not stupid at all." }, { who: "me", t: "It's the kind that plays a song when it's done." }], do: [{ rel: "parent", by: 12 }, { rel: "agent", by: 4 }] },
      { id: "bus", t: "A bus, for my high school.", then: [{ who: "agent", t: "A bus. Like, a whole bus?" }, { who: "me", t: "The old one won't start." }], do: [{ rel: "hsCoach", by: 18 }, { flag: "bus", is: true }] },
      { id: "car", t: "The car. You know which car.", then: [{ who: "agent", t: "Oh, I know. It's always that car. I've got a parking lot full of guys with that car." }], do: [{ persona: "brand", by: 8 }, { followers: 4 }] },
      { id: "sleep", t: "Nothing. I just want to sleep for a week.", then: [{ who: "agent", t: "You know what, I love that. I'm not calling you till next Monday." }], do: [{ wear: -5 }, { rel: "agent", by: 5 }] },
    ],
  },
  {
    id: "all.pro.bus", kind: "text", stage: ["pro"], from: "hsCoach", rank: 3,
    if: [{ flag: "bus" }, { after: "all.pro.contract", gap: 3, choice: "bus" }],
    beats: [
      { who: "hsCoach", t: "There's a bus in my parking lot." },
      { who: "hsCoach", t: "It's got a heater! I sat in it for an hour with the heat on. I don't really know what to say to you." },
    ],
    choices: [
      { id: "ok", t: "You don't have to say anything", then: [{ who: "hsCoach", t: "Good, because I don't think I can." }, { who: "hsCoach", t: "It has cup holders, too." }], do: [{ rel: "hsCoach", by: 14 }] },
      { id: "drive", t: "Does it start?", then: [{ who: "hsCoach", t: "Every single time! I keep shutting it off just so I can start it again." }], do: [{ rel: "hsCoach", by: 14 }] },
    ],
  },
  {
    id: "all.pro.allstar-rival", kind: "text", stage: ["pro"], from: "rival", rank: 2,
    if: [{ flag: "rival.met" }, { any: [{ fact: "allstar", within: 3 }, { fact: "allpro", within: 3 }] }],
    beats: [
      { who: "rival", t: "ok so i'm looking at the list" },
      { who: "rival", t: "you're on it. and i'm right above you. and don't tell me it's cause it's alphabetical" },
    ],
    choices: [
      { id: "photo", t: "See you in the class photo", then: [{ who: "rival", t: "ayyy. only took us forever" }], do: [{ rel: "rival", by: 12 }] },
      { id: "count", t: "It's alphabetical, man", then: [{ who: "rival", t: "wow. ok. i'm taking the window seat then" }], do: [{ rel: "rival", by: 7 }, { persona: "loud", by: 3 }] },
      { id: "one", t: "Two kids off the camp list", then: [{ who: "rival", t: "don't get all soft on me. ok a little. it IS kinda crazy" }], do: [{ rel: "rival", by: 14 }, { persona: "loud", by: -3 }] },
    ],
  },
  {
    id: "all.pro.mvp", kind: "headline", stage: ["pro"], from: "writer", rank: 3, title: "{last} is the best player in the league. He'd like to talk about something else.",
    if: [{ fact: "mvp", within: 3 }],
    beats: [
      { who: "writer", t: "They counted the votes on a Thursday. By the time I got hold of {name} he'd already heard, and he was in his driveway, trying to get a couch through a door." },
      { who: "writer", t: "\"Can you grab this end?\" he said. I've covered this league a long time, and nobody has ever asked me that. We got it in. It's a good couch." },
      { who: "writer", t: "I first met him in a hallway in {town}. I wrote back then that he was going to be good. I'd love to say I knew he'd be this good, but I didn't, and he didn't either." },
    ],
    do: [{ followers: 14 }],
  },
  {
    id: "all.pro.title", kind: "scene", stage: ["pro"], from: "mentor", place: "locker", rank: 3,
    if: [{ fact: "title", is: "pro", within: 2 }],
    beats: [
      { who: "narrator", t: "It's four in the morning and the floor is sticky. {mentor} is the only one sitting down, and he still has his tape on." },
      { who: "mentor", t: "I don't want to take it off. Is that stupid? I've been putting tape on since I was nine, and I feel like once it's off, this is over, you know?" },
    ],
    choices: [
      { id: "leave", t: "So leave it on.", then: [{ who: "narrator", t: "He wears it on the plane, and then he wears it to the parade." }], do: [{ rel: "mentor", by: 14 }, { badge: "leader", xp: 16 }] },
      { id: "help", t: "I'll do one side, you do the other.", then: [{ who: "narrator", t: "It takes a long time. Neither of you is in a hurry." }], do: [{ rel: "mentor", by: 18 }] },
      { id: "again", t: "Then we've gotta do it again next year.", then: [{ who: "mentor", t: "Listen to this guy! We've had it for one hour." }], do: [{ persona: "loud", by: 6 }, { rel: "mentor", by: 6 }] },
    ],
  },
  {
    id: "all.pro.voice-sorry", kind: "show", stage: ["pro"], from: "voice", rank: 2, title: "An apology, sort of",
    if: [{ flag: "voice.doubt" }, { any: [{ fact: "allstar" }, { fact: "allpro" }, { fact: "mvp" }] }],
    beats: [
      { who: "voice", t: "So my producer keeps a jar. Every time I'm wrong about {last}, I put a dollar in it. This morning she asked me if she could buy a boat." },
      { who: "voice", t: "So okay, kid, here it is. I'm saying it one time, and I'm saying it fast. Iwaswrongaboutyou. We'll be right back, folks!" },
    ],
    do: [{ followers: 7 }, { rel: "voice", by: 15 }],
  },
  {
    id: "all.pro.quarter", kind: "text", stage: ["pro"], from: "writer", rank: 2,
    if: [{ flag: "quarter" }, { fact: "contract", gte: 3, within: 6 }],
    beats: [
      { who: "writer", t: "I just read about the contract. Congratulations, I mean it." },
      { who: "writer", t: "So, about my quarter." },
    ],
    choices: [
      { id: "mail", t: "What's your address?", then: [{ who: "writer", t: "It came today. You mailed me one quarter, in a full-size box, with tissue paper." }], do: [{ rel: "writer", by: 10 }] },
      { id: "interest", t: "I'm good for it", then: [{ who: "writer", t: "You've been good for it since college." }], do: [{ rel: "writer", by: 6 }] },
    ],
  },
  {
    id: "all.pro.famous", kind: "scene", stage: ["pro"], from: "friend", place: "home", rank: 2,
    if: [{ me: "followers", gte: 2000000 }, { rel: "friend", gte: 10 }],
    beats: [
      { who: "narrator", t: "{friend} came over to watch a movie. Your phone has lit up eleven times, and it's still the opening credits." },
      { who: "friend", t: "Okay, don't get mad. But half the time I can't tell if I'm hanging out with you or waiting for you." },
    ],
    choices: [
      { id: "freezer", t: "Put the phone in the freezer", then: [{ who: "friend", t: "The freezer? For real?" }, { who: "narrator", t: "It buzzes against the frozen peas for two hours. You don't get up." }], do: [{ rel: "friend", by: 15 }, { persona: "brand", by: -7 }, { wear: -2 }] },
      { id: "fair", t: "Yeah. No, that's fair.", then: [{ who: "friend", t: "Oh. I thought you were gonna argue. I had, like, a whole list." }], do: [{ rel: "friend", by: 8 }] },
      { id: "job", t: "This is my job, man.", then: [{ who: "friend", t: "I know it is. I just kinda miss when it was a game and I was in it too." }], do: [{ rel: "friend", by: -9 }, { persona: "brand", by: 5 }] },
    ],
  },
  {
    id: "all.pro.friend-coach", kind: "text", stage: ["pro"], from: "friend", rank: 2,
    if: [{ flag: "friend.now", is: "coach" }, { me: "age", gte: 25 }],
    beats: [
      { who: "friend", t: "so i coach now. ten year olds. we're 0 and 6 lol" },
      { who: "friend", t: "one of them had my whistle in his mouth for like twenty minutes before i noticed. all the way in" },
    ],
    choices: [
      { id: "come", t: "When's practice", then: [{ who: "narrator", t: "Tuesday at five. None of the kids believe it's really you, and one of them tells you your form is off." }], do: [{ rel: "friend", by: 16 }, { badge: "mentor", xp: 16 }, { wear: -1 }] },
      { id: "six", t: "0 and 6 is a rough start", then: [{ who: "friend", t: "START?? the season's over" }], do: [{ rel: "friend", by: 7 }] },
    ],
  },
  {
    id: "all.pro.friend-chem", kind: "text", stage: ["pro"], from: "friend", rank: 2,
    if: [{ flag: "friend.now", is: "chem" }, { me: "age", gte: 25 }],
    beats: [
      { who: "friend", t: "so they let me name something at work" },
      { who: "friend", t: "it's a coating that goes inside pipes so nobody's ever gonna see it. but officially it's called coating {num}" },
    ],
    choices: [
      { id: "pipe", t: "Wait so I'm inside a pipe", then: [{ who: "friend", t: "you're in SO many pipes. you're under like most of ohio" }], do: [{ rel: "friend", by: 14 }] },
      { id: "proud", t: "That's the best award I've ever gotten", then: [{ who: "friend", t: "shut up. wait do you mean it" }], do: [{ rel: "friend", by: 16 }, { persona: "brand", by: -4 }] },
    ],
  },
  {
    id: "all.pro.losing-year", kind: "scene", stage: ["pro"], from: "owner", place: "tunnel", rank: 2,
    if: [{ last: "won", lte: 0 }, { count: "game.loss", gte: 9, season: true }, { fact: "starter" }],
    beats: [
      { who: "narrator", t: "{owner} is waiting in the tunnel in a very nice coat, holding half a hot dog." },
      { who: "owner", t: "I've been coming to these games since I was six, you know. I really thought it would hurt less if I owned the team." },
      { who: "owner", t: "It's so much worse." },
    ],
    choices: [
      { id: "bite", t: "Are you gonna finish that?", then: [{ who: "narrator", t: "{owner} looks at the hot dog, then hands it over. You eat it right there in the tunnel, and you both feel a little better." }], do: [{ rel: "owner", by: 12 }] },
      { id: "help", t: "Then get us some help.", then: [{ who: "owner", t: "All right. You write me a list, an honest one, and I'll read it myself. I won't even send it upstairs first." }], do: [{ rel: "owner", by: 6 }, { rel: "gm", by: -6 }, { persona: "me", by: 4 }] },
      { id: "stay", t: "I'm not going anywhere.", then: [{ who: "owner", t: "I'd love to believe that. I'm going to remember you said it, and I'm going to be very annoying about it." }], do: [{ rel: "owner", by: 14 }, { flag: "told.owner", is: true }] },
    ],
  },

  // ---- things that can come around again
  {
    id: "all.pro.feed-good", kind: "feed", stage: ["pro"], from: "anon", rank: 1, again: 70,
    if: [{ last: "grade", gte: 80 }, { last: "won", gte: 1 }],
    beats: [
      { who: "anon", t: "my newborn slept through that entire game and honestly i'm a little disappointed in her" },
      { who: "anon", t: "{last} had {theopp} looking like it was their first day" },
      { who: "anon", t: "Told my boss I had a family emergency. I was watching it end {score}" },
      { who: "anon", t: "my grandpa's watched this team for 60 years and all he said tonight was \"huh.\" that's the nicest thing i've ever heard him say" },
      { who: "anon", t: "I almost went to bed at halftime. Can you imagine" },
      { who: "anon", t: "who let him do that. like who was supposed to be watching him" },
      { who: "anon", t: "my neighbor and i haven't talked in two years because of a fence and we just hugged in the driveway" },
      { who: "anon", t: "The {oppnick} announcers went quiet for eleven whole seconds. I rewound it and counted" },
      { who: "anon", t: "dropped my nachos when he did that and i don't even care. the dog doesn't care either" },
      { who: "anon", t: "Somebody please make {last} a sandwich, he's earned it" },
      { who: "anon", t: "I ref middle school games and I stood up in my own living room and made the signal" },
      { who: "anon", t: "my wife asked me who {last} is and i told her to get her coat, we're going for a walk, this is gonna take a while" },
      { who: "anon", t: "Everybody on my block has number {num} hanging on their porch now. We never even talked about it" },
      { who: "anon", t: "I teach fourth grade and I already know what all nineteen kids are bringing up at show and tell tomorrow" },
      { who: "anon", t: "i don't even like this sport, my roommate had it on. anyway i love him now" },
      { who: "anon", t: "I yelled so loud I woke up the neighbors' baby. I'm so sorry. It was worth it though" },
      { who: "anon", t: "There's a man at my bus stop doing the {last} move with an umbrella and we're all just letting him" },
      { who: "anon", t: "I work nights at a hospital. Two nurses, a security guard and a man with a broken toe all watched that on my phone" },
      { who: "anon", t: "I want whatever {last} had for breakfast" },
      { who: "anon", t: "My dad never calls. He called tonight, said \"you see that?\" and hung up" },
      { who: "anon", t: "hey {oppnick} fans come sit with us. we have snacks. it's ok" },
      { who: "anon", t: "my seat was behind a pole so i heard most of it. still a great night" },
      { who: "anon", t: "I have a presentation at 8 a.m. and I'm putting {last} in it. I don't care what it's about" },
      { who: "anon", t: "the guy next to me clapped for the replay because he thought he'd done it AGAIN" },
      { who: "anon", t: "My kid wrote {last} a letter. It's mostly about our cat" },
      { who: "anon", t: "Saving that one so I can show my kids someday. I don't have kids yet" },
    ],
    do: [{ followers: 1 }],
  },
  {
    id: "all.pro.feed-bad", kind: "feed", stage: ["pro"], from: "anon", rank: 1, again: 64,
    if: [{ last: "grade", lte: 44 }, { last: "won", lte: 0 }],
    beats: [
      { who: "anon", t: "I'd like to speak to {last}'s manager. I know that's the coach. Put him on" },
      { who: "anon", t: "Turned it off and went out and cleaned the gutters. The gutters look great" },
      { who: "anon", t: "he's gonna be fine. i'm not, but he is" },
      { who: "anon", t: "{last} owes me one evening and a pot of chili" },
      { who: "anon", t: "My son asked me if {last} is okay. I said I don't know, buddy, I'm not okay either" },
      { who: "anon", t: "I've seen {last} be great, so I know that wasn't it. Where was his head tonight" },
      { who: "anon", t: "everybody has a day where you pour orange juice on your cereal. that was his" },
      { who: "anon", t: "Fell asleep, woke up, it was worse. So I went back to sleep on purpose" },
      { who: "anon", t: "i'm not gonna yell about it. i'm just gonna fold this laundry really hard" },
      { who: "anon", t: "Imagine having your worst day at work and everybody bought a ticket and a drink to watch" },
      { who: "anon", t: "the {oppnick} mascot patted me on the back on my way out. that's how bad it was" },
      { who: "anon", t: "Well, the good news is he can't play worse than that. Right? Somebody say right" },
      { who: "anon", t: "I typed {last} and my phone changed it to \"lost.\" Even my phone watched the game" },
      { who: "anon", t: "I've still got the jersey on. I just put a coat over it" },
    ],
  },
  {
    id: "all.pro.feed-loss", kind: "feed", stage: ["pro"], from: "anon", rank: 1, again: 72,
    if: [{ last: "grade", gte: 78 }, { last: "won", lte: 0 }],
    beats: [
      { who: "anon", t: "{last} did everything tonight except sell the popcorn, and I didn't check who was selling the popcorn" },
      { who: "anon", t: "Can somebody look at his back? He's been carrying this whole team" },
      { who: "anon", t: "we lost {score} and i'd still watch that whole game again tomorrow" },
      { who: "anon", t: "Everybody in that building should have to sign a card for {last}. \"Sorry about that\"" },
      { who: "anon", t: "it's like he's bailing out the boat and everybody else is just telling him it's wet" },
      { who: "anon", t: "I'm not mad at number {num}. I'm mad at every other number out there" },
      { who: "anon", t: "He was the last one off again. He does that every time they lose, I always look for it" },
      { who: "anon", t: "We had the best player out there and still lost. How do you do that" },
      { who: "anon", t: "can we please get {last} some help. or just somebody for him to talk to" },
      { who: "anon", t: "I stayed and clapped for him till they turned the lights down. The usher clapped too" },
    ],
    do: [{ followers: 1 }],
  },
  {
    id: "all.pro.voice-hot", kind: "show", stage: ["pro"], from: "voice", rank: 1, title: "How good is {last} right now?",
    if: [{ last: "grade", gte: 86 }, { count: "game.win", gte: 4, season: true }],
    beats: [
      { who: "voice", t: "I had a whole segment ready about somebody else tonight. My staff worked on it all day, there were graphics!" },
      { who: "voice", t: "And then I watched what {last} did to {theopp}. So we're throwing it all out. Sorry, Kevin. They were great graphics." },
    ],
    do: [{ followers: 2 }],
  },

  // ---- getting old
  {
    id: "all.pro.mentor-leaves", kind: "scene", stage: ["pro"], from: "mentor", place: "locker", rank: 3,
    if: [{ after: "all.pro.mentor-meets", gap: 30 }, { me: "age", gte: 25 }, { rel: "mentor", gte: 5 }],
    beats: [
      { who: "narrator", t: "{mentor}'s locker is empty except for the coffee mug. There's a note in it that says YOURS." },
      { who: "mentor", t: "Aw, man, you're early. I was trying to be in the car before you got here." },
      { who: "mentor", t: "Listen, there's a new kid coming, and they're gonna stick him in that chair by the door. He'll ask you who comes in early. You know what to tell him, right?" },
    ],
    choices: [
      { id: "march", t: "Sit there till March.", then: [{ who: "mentor", t: "Ha! Look at you. Okay. Okay, now I really gotta go." }], do: [{ rel: "mentor", by: 15 }, { flag: "the.mug", is: true }, { badge: "mentor", xp: 16 }] },
      { id: "stay", t: "Come on, one more year.", then: [{ who: "mentor", t: "I said that last year! I said it in the mirror, even. Man, I looked tired." }], do: [{ rel: "mentor", by: 12 }, { flag: "the.mug", is: true }] },
      { id: "carry", t: "Walk him to the car", then: [{ who: "narrator", t: "He only has one box. You carry it out for him, and neither of you mentions how light it is." }], do: [{ rel: "mentor", by: 18 }, { flag: "the.mug", is: true }] },
    ],
  },
  {
    id: "all.pro.rookie-poster", kind: "scene", stage: ["pro"], from: "rookie", place: "locker", rank: 3,
    if: [{ me: "age", gte: 29 }, { fact: "starter" }],
    beats: [
      { who: "narrator", t: "{rookie} is in the chair by the door. He stands up when you come in, sits down, and then stands up again." },
      { who: "rookie", t: "Hi. Um, so, I had your poster? On my door? I'm not gonna say how old I was, because I think you'd be upset." },
    ],
    choices: [
      { id: "old", t: "How old were you?", then: [{ who: "rookie", t: "Ten? I was ten. Is that bad?" }, { who: "narrator", t: "It's a little bad." }], do: [{ rel: "rookie", by: 12 }] },
      { id: "chair", t: "That chair's freezing. They do that on purpose, you know.", then: [{ who: "rookie", t: "Really? How come?" }, { who: "me", t: "Sit there till March." }], do: [{ rel: "rookie", by: 10 }, { badge: "mentor", xp: 20 }] },
      { id: "job", t: "So are you here for my job?", then: [{ who: "rookie", t: "No! I mean, they said I should compete. So, kind of? But no! Sorry. Is that okay?" }], do: [{ rel: "rookie", by: 3 }, { persona: "loud", by: 5 }, { flag: "rookie.job", is: true }] },
    ],
  },
  {
    id: "all.pro.rookie-asks", kind: "text", stage: ["pro"], from: "rookie", rank: 2,
    if: [{ after: "all.pro.rookie-poster", gap: 5 }, { rel: "rookie", gte: 5 }],
    beats: [
      { who: "rookie", t: "Hi sorry to text so late. Do you still get nervous before games?" },
      { who: "rookie", t: "You can say no. Actually please say yes" },
    ],
    choices: [
      { id: "yes", t: "I threw up before the last one", then: [{ who: "rookie", t: "Oh thank you. THANK you. I'm going to sleep so good" }], do: [{ rel: "rookie", by: 14 }, { badge: "mentor", xp: 18 }, { rel: "teammate", by: 3 }] },
      { id: "bed", t: "Go to bed, rook", then: [{ who: "rookie", t: "Yes sir. Sorry, not sir. Is sir okay? Goodnight" }], do: [{ rel: "rookie", by: 5 }] },
    ],
  },
  {
    id: "all.pro.coach-called", kind: "scene", stage: ["pro"], from: "rookie", place: "training", rank: 2,
    if: [{ flag: "coach.called" }, { me: "age", gte: 28 }, { after: "all.pro.rookie-poster", gap: 12 }],
    beats: [
      { who: "narrator", t: "{rookie} has a cousin who plays in a town with one traffic light. He's six foot nothing, and nobody's coming to see him." },
      { who: "rookie", t: "I'm not asking for anything, I swear. He just wanted me to ask if you maybe watched his tape? It's totally fine if you didn't." },
    ],
    choices: [
      { id: "call", t: "Give me his coach's number.", then: [{ who: "narrator", t: "You call fourteen schools. One of them thinks the town has closed. \"Then come see it,\" you hear yourself say." }], do: [{ badge: "mentor", xp: 30 }, { rel: "hsCoach", by: 10 }, { fact: { k: "feat", v: "mentor", t: "Made the calls for a kid nobody had seen" } }] },
      { id: "watch", t: "I'll watch it tonight.", then: [{ who: "rookie", t: "Tonight? Like, tonight tonight? Oh man, he's gonna pass out. Can I call him?" }], do: [{ badge: "mentor", xp: 14 }, { rel: "rookie", by: 8 }] },
      { id: "luck", t: "Tell him I said keep going.", then: [{ who: "rookie", t: "Oh. Okay. Yeah, I'll tell him that." }], do: [{ rel: "rookie", by: -4 }] },
    ],
  },
  {
    id: "all.pro.body", kind: "scene", stage: ["pro"], from: "parent", place: "home", rank: 2,
    if: [{ me: "age", gte: 31 }, { me: "wear", gte: 35 }],
    beats: [
      { who: "narrator", t: "You're taking the stairs at {parent}'s house one at a time, holding the rail. {parent} is coming the other way, doing the same thing." },
      { who: "parent", t: "Well, look at the two of us. This is embarrassing." },
    ],
    choices: [
      { id: "race", t: "Race you.", then: [{ who: "narrator", t: "{parent} wins. You did have farther to go." }], do: [{ rel: "parent", by: 11 }, { wear: -2 }] },
      { id: "knee", t: "Which knee is it?", then: [{ who: "parent", t: "The left one. What about you?" }, { who: "me", t: "Left." }, { who: "parent", t: "That's from my side of the family. Sorry about that." }], do: [{ rel: "parent", by: 9 }] },
      { id: "fine", t: "I'm just stiff.", then: [{ who: "parent", t: "That's what I tell people too. You know I counted how long that took you? I still count." }], do: [{ rel: "parent", by: 4 }, { badge: "iron", xp: 8 }] },
    ],
  },
  {
    id: "all.pro.rival-ends", kind: "text", stage: ["pro"], from: "rival", rank: 3,
    if: [{ flag: "rival.met" }, { me: "age", gte: 32 }, { rel: "rival", gte: 0 }],
    beats: [
      { who: "rival", t: "hey i wanted you to hear it from me first" },
      { who: "rival", t: "i'm done man. told them this morning. it's ok, my kid asked if i can be home for halloween now" },
      { who: "rival", t: "so i guess you gotta do the rest of it without me" },
    ],
    choices: [
      { id: "top", t: "So who's gonna be the one on top", then: [{ who: "rival", t: "for now? you" }], do: [{ rel: "rival", by: 20 }, { flag: "rival.done", is: true }] },
      { id: "towel", t: "I don't know how to do it without you", then: [{ who: "rival", t: "yeah you do. you were doing it the whole time, i was just next to you" }], do: [{ rel: "rival", by: 22 }, { flag: "rival.done", is: true }, { persona: "loud", by: -5 }] },
      { id: "costume", t: "What's he going as", then: [{ who: "rival", t: "YOU. he's going as YOU. i'm so mad" }], do: [{ rel: "rival", by: 18 }, { flag: "rival.done", is: true }] },
    ],
  },
  {
    id: "all.pro.writer-late", kind: "interview", stage: ["pro"], from: "writer", place: "tunnel", rank: 3, title: "{writer}, for the last time this year",
    if: [{ me: "age", gte: 33 }, { rel: "writer", gte: 5 }],
    beats: [
      { who: "writer", t: "Different building, same kind of hallway. I've got an old question for you. When you're bad at something, what does it look like?" },
    ],
    choices: [
      { id: "slow", t: "I'm late to stuff I used to be early for.", then: [{ who: "writer", t: "That's going to be my first line, you know. I'm telling you now so you can get mad at me ahead of time." }], do: [{ rel: "writer", by: 14 }] },
      { id: "same", t: "Quiet. I still get quiet.", then: [{ who: "writer", t: "You were like that at seventeen, too. I went and found my old notebook before I drove over here." }], do: [{ rel: "writer", by: 16 }] },
      { id: "you", t: "You tell me. You've seen all of it.", then: [{ who: "writer", t: "Honestly, it looks like you staying late. Every time you had a bad one, I'd go home and you'd still be out there." }], do: [{ rel: "writer", by: 12 }, { persona: "loud", by: -3 }] },
    ],
  },
  {
    id: "all.pro.you-first", kind: "call", stage: ["pro"], from: "parent", rank: 3, title: "{parent} calling",
    if: [{ flag: "you.first" }, { me: "age", gte: 33 }],
    beats: [
      { who: "parent", t: "Well, I did it. I gave my notice today. They're getting me a cake." },
      { who: "parent", t: "I know I said you first. But I saw your knees on TV Sunday, and I thought, one of us should have some sense." },
    ],
    choices: [
      { id: "cake", t: "What kind of cake?", then: [{ who: "parent", t: "A sheet cake, and they spelled my name wrong. I love it." }], do: [{ rel: "parent", by: 12 }] },
      { id: "soon", t: "I'm right behind you.", then: [{ who: "parent", t: "You take your time, I'm fine. I've got that roof to look at." }], do: [{ rel: "parent", by: 14 }] },
    ],
  },

  // ---- after
  {
    id: "all.retired.first-monday", kind: "scene", stage: ["retired"], from: "friend", place: "home", rank: 3,
    if: [{ fact: "retire" }],
    beats: [
      { who: "narrator", t: "You woke up at five anyway. {friend} is on the porch with two coffees, because he knew you would." },
      { who: "friend", t: "So what do you want to do today?" },
      { who: "narrator", t: "You can't remember the last time somebody asked you that. You might have been ten." },
    ],
    choices: [
      { id: "nothing", t: "Man, I have no idea.", then: [{ who: "friend", t: "Perfect, 'cause I made a list. Number one is pancakes. That's as far as I got." }], do: [{ rel: "friend", by: 15 }] },
      { id: "play", t: "You want to go play?", then: [{ who: "narrator", t: "It's just the two of you, at the old place. He's terrible, and you let him win. He knows, and he doesn't care." }], do: [{ rel: "friend", by: 18 }] },
      { id: "sit", t: "Let's just sit here a while.", then: [{ who: "narrator", t: "The bus goes by, and it starts right up at the light. You'd know that sound anywhere." }], do: [{ rel: "friend", by: 12 }] },
    ],
  },
  {
    id: "all.retired.hof-in", kind: "call", stage: ["retired"], from: "hsCoach", rank: 3, title: "{hsCoach} calling",
    if: [{ fact: "hof", is: "in" }],
    beats: [
      { who: "hsCoach", t: "So they called me first. You've still got me down as your emergency number, from high school!" },
      { who: "hsCoach", t: "I'm standing there with a bucket of towels, and some man says \"Hall of Fame\" to me. I made him say it again." },
      { who: "hsCoach", t: "I've been trying to figure out what to tell you for twenty minutes now. That's why you've got four missed calls." },
    ],
    choices: [
      { id: "next", t: "Just say it, Coach.", then: [{ who: "hsCoach", t: "What, \"next one\"? No. There isn't a next one, kid. This was the one." }], do: [{ rel: "hsCoach", by: 25 }] },
      { id: "speech", t: "Will you come stand up there with me?", then: [{ who: "hsCoach", t: "Do I have to wear a tie?" }, { who: "me", t: "Yes." }, { who: "hsCoach", t: "Fine. I'll drive the bus." }], do: [{ rel: "hsCoach", by: 25 }] },
    ],
  },
  {
    id: "all.retired.hof-out", kind: "text", stage: ["retired"], from: "rival", rank: 3,
    if: [{ fact: "hof", is: "out" }, { flag: "rival.met" }],
    beats: [
      { who: "rival", t: "they're idiots. every one of them" },
      { who: "rival", t: "i had to play against you for ten years and nobody asked ME" },
    ],
    choices: [
      { id: "you", t: "I'd take your vote over theirs", then: [{ who: "rival", t: "well you've got it. it's not worth anything but you've got it" }], do: [{ rel: "rival", by: 20 }] },
      { id: "photo", t: "Did you get in?", then: [{ who: "rival", t: "lmao no. so it's a class photo of two. come over sunday" }], do: [{ rel: "rival", by: 20 }] },
    ],
  },
];
