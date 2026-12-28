/** Career — both sports: the pros, the end of a career, and after. */
import type { Scene } from "./types";

export const PRO_CHAPTER: Scene[] = [
  // ---- draft night and the first days
  {
    id: "all.pro.drafted-first", kind: "scene", stage: ["pro"], from: "parent", place: "stage", rank: 3,
    if: [{ fact: "draft.round", is: 1 }, { fact: "stage", is: "pro", within: 5 }],
    beats: [
      { who: "narrator", t: "By the time you get off the stage, {parent} has met the owner, two trainers and somebody's grandmother, and is holding a {team} hat with both hands." },
      { who: "parent", t: "I told them you don't like tomatoes. I don't know why. It felt like they should know." },
    ],
    choices: [
      { id: "like", t: "I eat tomatoes now.", then: [{ who: "parent", t: "Since when?" }, { who: "me", t: "Since college." }, { who: "parent", t: "I've been picking them off for you for four years." }], do: [{ rel: "parent", by: 9 }] },
      { id: "hat", t: "Put the hat on.", then: [{ who: "narrator", t: "It's too big. It stays on for the whole ride home." }], do: [{ rel: "parent", by: 8 }, { followers: 3 }] },
      { id: "work", t: "I report Thursday. I should sleep.", then: [{ who: "parent", t: "You should. You won't." }], do: [{ persona: "me", by: -3 }, { rel: "parent", by: 3 }] },
    ],
  },
  {
    id: "all.pro.drafted-late", kind: "scene", stage: ["pro"], from: "friend", place: "home", rank: 3,
    if: [{ fact: "draft.round", gte: 2 }, { fact: "stage", is: "pro", within: 5 }],
    beats: [
      { who: "narrator", t: "Everyone had gone home except {friend}, who was asleep with a plate on his chest when the phone rang." },
      { who: "friend", t: "Who was it? Was it them? What did they say? Did you say thank you?" },
      { who: "narrator", t: "You don't remember if you said thank you." },
    ],
    choices: [
      { id: "back", t: "Call them back and say it", then: [{ who: "narrator", t: "A man in the {team} draft room laughs for ten seconds and says that's never happened before." }], do: [{ rel: "gm", by: 8 }, { rel: "friend", by: 5 }, { flag: "called.back", is: true }] },
      { id: "count", t: "Everybody picked before me. Write them down.", then: [{ who: "friend", t: "All of them? Hang on. I need a bigger plate." }], do: [{ persona: "loud", by: 5 }, { flag: "the.list", is: true }, { rel: "friend", by: 5 }] },
      { id: "wake", t: "Go wake up {parent}", then: [{ who: "narrator", t: "{parent} was not asleep. {parent} was sitting on the stairs." }], do: [{ rel: "parent", by: 12 }] },
    ],
  },
  {
    id: "all.pro.undrafted", kind: "call", stage: ["pro"], from: "agent", rank: 3, title: "{agent} calling",
    if: [{ fact: "draft.undrafted" }, { fact: "stage", is: "pro", within: 5 }],
    beats: [
      { who: "agent", t: "Okay. Good news about nobody picking you: now you get to pick. {team} wants you in camp." },
      { who: "agent", t: "I'll be honest, they're giving you a number no one has ever kept. But it's a number, and it's a shirt, and it's a door." },
    ],
    choices: [
      { id: "door", t: "I only need the door.", then: [{ who: "agent", t: "I'm going to use that. I'm going to tell people I said that." }], do: [{ rel: "agent", by: 8 }, { flag: "the.door", is: true }] },
      { id: "why", t: "Did anyone say why?", then: [{ who: "agent", t: "They all said the same thing in different words, and none of it was about whether you can play. Go to sleep." }], do: [{ rel: "agent", by: 5 }, { badge: "ice", xp: 8 }] },
      { id: "list", t: "Send me the names of everyone they took.", then: [{ who: "agent", t: "It's long." }, { who: "me", t: "I've got time." }], do: [{ flag: "the.list", is: true }, { persona: "loud", by: 4 }] },
    ],
  },
  {
    id: "all.pro.the-door", kind: "text", stage: ["pro"], from: "agent", rank: 3,
    if: [{ flag: "the.door" }, { fact: "roster.made", within: 3 }],
    beats: [
      { who: "agent", t: "You made it." },
      { who: "agent", t: "I'm in an airport. I just said \"he made it\" out loud to a man selling pretzels. He gave me one." },
    ],
    choices: [
      { id: "pretzel", t: "Save me half", then: [{ who: "agent", t: "It's gone. It was a really good pretzel. Congratulations." }], do: [{ rel: "agent", by: 10 }] },
      { id: "number", t: "Ask if I can change my number", then: [{ who: "agent", t: "No. Keep it. Be the first one who does." }], do: [{ rel: "agent", by: 7 }, { flag: "kept.number", is: true }] },
    ],
  },
  {
    id: "all.pro.the-list", kind: "scene", stage: ["pro"], from: "friend", place: "home", rank: 2,
    if: [{ flag: "the.list" }, { any: [{ fact: "allstar", within: 4 }, { fact: "allpro", within: 4 }, { fact: "mvp", within: 4 }] }],
    beats: [
      { who: "narrator", t: "{friend} still has the list. It's laminated now. Most of the names have a line through them." },
      { who: "friend", t: "That one sells boats. That one's a youth pastor. That one's still good, I hate that one." },
    ],
    choices: [
      { id: "stop", t: "You can stop keeping it.", then: [{ who: "friend", t: "You can stop. I've been doing it for me for a while now." }], do: [{ rel: "friend", by: 9 }] },
      { id: "boats", t: "Is he good at boats?", then: [{ who: "friend", t: "He's REALLY good at boats. I almost bought one." }], do: [{ rel: "friend", by: 7 }, { persona: "loud", by: -4 }] },
      { id: "frame", t: "Frame it.", then: [{ who: "friend", t: "Already priced it out." }], do: [{ persona: "loud", by: 6 }, { rel: "friend", by: 5 }] },
    ],
  },
  {
    id: "all.pro.mentor-meets", kind: "scene", stage: ["pro"], from: "mentor", place: "locker", rank: 3,
    if: [{ fact: "roster.made", within: 8 }, { me: "age", lte: 24 }],
    beats: [
      { who: "narrator", t: "{mentor} has been here twelve years. He's eating cereal out of a coffee mug and doesn't look up." },
      { who: "mentor", t: "You're in the chair by the door. It's cold. Every rookie gets it. I had it." },
      { who: "mentor", t: "There's one good thing about it. You see who comes in early and you see who doesn't. Took me till March to figure out that's why they put us there." },
    ],
    choices: [
      { id: "who", t: "Who comes in early?", then: [{ who: "mentor", t: "Sit there till March." }], do: [{ rel: "mentor", by: 9 }, { badge: "film", xp: 10 }] },
      { id: "cereal", t: "Is there more cereal?", then: [{ who: "narrator", t: "He slides the box across without looking. It's the kind with marshmallows. He's picked most of them out." }], do: [{ rel: "mentor", by: 11 }] },
      { id: "move", t: "I'd like a different chair.", then: [{ who: "mentor", t: "Me too, that year." }], do: [{ rel: "mentor", by: -3 }, { persona: "me", by: 6 }] },
    ],
  },
  {
    id: "all.pro.first-check", kind: "text", stage: ["pro"], from: "parent", rank: 2,
    if: [{ after: "all.pro.mentor-meets", gap: 3 }, { me: "age", lte: 24 }],
    beats: [
      { who: "parent", t: "There is money in my account that I did not put there" },
      { who: "parent", t: "I called the bank. They said it was from you. I made them check twice" },
    ],
    choices: [
      { id: "roof", t: "It's for the roof", then: [{ who: "parent", t: "The roof is fine. The bucket is right where it needs to be" }, { who: "parent", t: "Okay. I'll call the roof man" }], do: [{ rel: "parent", by: 10 }, { flag: "roof", is: true }] },
      { id: "chicken", t: "It's for the second plate", then: [{ who: "parent", t: "Don't do that to me at work" }], do: [{ rel: "parent", by: 12 }] },
      { id: "quit", t: "You can quit now", then: [{ who: "parent", t: "And do what? Sit here and look at the roof?" }], do: [{ rel: "parent", by: 6 }, { flag: "parent.works", is: true }] },
    ],
  },
  {
    id: "all.pro.parent-works", kind: "text", stage: ["pro"], from: "parent", rank: 2,
    if: [{ flag: "parent.works" }, { count: "award", gte: 1 }, { after: "all.pro.first-check", gap: 20 }],
    beats: [
      { who: "parent", t: "They put your picture up in the break room" },
      { who: "parent", t: "Somebody wrote under it, ask {parent}'s kid if he's hiring" },
    ],
    choices: [
      { id: "hire", t: "Tell them I am", then: [{ who: "parent", t: "Don't. Four of them will quit" }], do: [{ rel: "parent", by: 6 }] },
      { id: "quit", t: "Are you ever going to retire", then: [{ who: "parent", t: "You first" }], do: [{ rel: "parent", by: 7 }, { flag: "you.first", is: true }] },
    ],
  },

  // ---- bad days
  {
    id: "all.pro.cut", kind: "call", stage: ["pro"], from: "friend", rank: 3, title: "{friend} calling",
    if: [{ fact: "cut", within: 2 }],
    beats: [
      { who: "friend", t: "I'm outside. Don't say you're fine, I can see you through the window." },
      { who: "friend", t: "I brought the terrible pizza. The one you like. I'm not coming in unless you say something normal." },
    ],
    choices: [
      { id: "normal", t: "Did you get the peppers?", then: [{ who: "friend", t: "There he is. Yes I got the peppers. Open the door." }], do: [{ rel: "friend", by: 12 }, { wear: -3 }] },
      { id: "garage", t: "They gave me a trash bag for my stuff.", then: [{ who: "friend", t: "A trash bag? Like, a good one?" }, { who: "narrator", t: "You laugh for the first time in two days." }], do: [{ rel: "friend", by: 10 }, { flag: "trash.bag", is: true }] },
      { id: "alone", t: "Not today.", then: [{ who: "narrator", t: "He leaves the pizza on the step. He texts you when you've picked it up. He's still there." }], do: [{ rel: "friend", by: 4 }] },
    ],
  },
  {
    id: "all.pro.trash-bag", kind: "scene", stage: ["pro"], from: "mentor", place: "locker", rank: 2,
    if: [{ flag: "trash.bag" }, { fact: "starter", within: 4 }],
    beats: [
      { who: "narrator", t: "The nameplate's up. {mentor} is looking at a folded trash bag on the top shelf of your locker." },
      { who: "mentor", t: "I've got one of those. Mine's from Cleveland." },
    ],
    choices: [
      { id: "keep", t: "Do you ever throw it out?", then: [{ who: "mentor", t: "I tried once. Took it out of the can the same night. My wife still tells people." }], do: [{ rel: "mentor", by: 11 }, { badge: "leader", xp: 10 }] },
      { id: "bag", t: "It's just a bag.", then: [{ who: "mentor", t: "Sure. So's mine." }], do: [{ rel: "mentor", by: 4 }] },
    ],
  },
  {
    id: "all.pro.trade", kind: "call", stage: ["pro"], from: "agent", rank: 3, title: "{agent} calling",
    if: [{ fact: "trade", within: 2 }, { noFact: "draft.pick", within: 2 }],
    beats: [
      { who: "agent", t: "Are you sitting? You've been traded. I found out four minutes before you, and one of those was elevator." },
      { who: "agent", t: "There's a flight at six. Somebody will pack your place. What's the one thing you don't want a stranger touching?" },
    ],
    choices: [
      { id: "box", t: "The shoebox in the closet.", then: [{ who: "agent", t: "What's in it?" }, { who: "me", t: "High school." }, { who: "agent", t: "I'll get it myself." }], do: [{ rel: "agent", by: 12 }] },
      { id: "nothing", t: "Nothing. It's just stuff.", then: [{ who: "agent", t: "Everyone says that and then they call me about a blanket." }], do: [{ rel: "agent", by: 4 }] },
      { id: "why", t: "Did they say why?", then: [{ who: "agent", t: "They said it was hard. It's always hard. It took them an hour." }], do: [{ rel: "gm", by: -8 }, { rel: "agent", by: 5 }] },
    ],
  },
  {
    id: "all.pro.benched", kind: "scene", stage: ["pro"], from: "mentor", place: "training", rank: 3,
    if: [{ fact: "benched", within: 2 }, { me: "age", lte: 30 }],
    beats: [
      { who: "narrator", t: "{mentor} is in the ice tub next to yours. He lets it be quiet for exactly as long as he can stand it." },
      { who: "mentor", t: "I got sat down in my fourth year. I drove home and mowed the lawn. It was November. There wasn't any grass." },
    ],
    choices: [
      { id: "help", t: "Did it help?", then: [{ who: "mentor", t: "The neighbors came out. One of them brought me a coat. So a little." }], do: [{ rel: "mentor", by: 10 }, { wear: -2 }] },
      { id: "back", t: "How'd you get the job back?", then: [{ who: "mentor", t: "The guy who took it was good. I stopped waiting for him not to be." }], do: [{ rel: "mentor", by: 8 }, { points: 1 }] },
      { id: "wrong", t: "They're wrong about me.", then: [{ who: "mentor", t: "Could be. You still have to be nice at breakfast." }], do: [{ persona: "loud", by: 5 }, { rel: "mentor", by: 3 }] },
    ],
  },
  {
    id: "all.pro.no-backup", kind: "text", stage: ["pro"], from: "hsCoach", rank: 3,
    if: [{ flag: "said.no-backup" }, { fact: "depth", gte: 2, within: 6 }],
    beats: [
      { who: "hsCoach", t: "I was thinking about signing day. You told that whole gym you didn't go anywhere to be a backup." },
      { who: "hsCoach", t: "I'm not bringing it up to be mean. I'm bringing it up because the kids here still say it." },
    ],
    choices: [
      { id: "tell", t: "Tell them I'm a backup", then: [{ who: "hsCoach", t: "I did. One of them said, for {team}? Then he went and told everybody that instead." }], do: [{ rel: "hsCoach", by: 9 }, { persona: "loud", by: -5 }] },
      { id: "still", t: "It's still true", then: [{ who: "hsCoach", t: "Good. Next one." }], do: [{ rel: "hsCoach", by: 6 }, { persona: "loud", by: 4 }] },
    ],
  },
  {
    id: "all.pro.injury-mentor", kind: "scene", stage: ["pro"], from: "mentor", place: "training", rank: 2,
    if: [{ fact: "injury", within: 2 }],
    beats: [
      { who: "narrator", t: "The training room at seven in the morning. {mentor} has put a crossword on your table and a pencil with no eraser." },
      { who: "mentor", t: "Do one a day. You'll be terrible. By the time you're good at it you'll be back, and you'll be sorry, because you'll finally be good at it." },
    ],
    choices: [
      { id: "six", t: "What's a six-letter word for bored?", then: [{ who: "mentor", t: "Rookie." }], do: [{ rel: "mentor", by: 10 }, { wear: -3 }] },
      { id: "when", t: "How long did yours take?", then: [{ who: "mentor", t: "Forty-one crosswords." }], do: [{ rel: "mentor", by: 8 }, { flag: "crosswords", is: true }] },
      { id: "early", t: "I'm coming back early.", then: [{ who: "mentor", t: "I came back early once. Ask my knee how it went. It'll tell you. It talks." }], do: [{ badge: "iron", xp: 12 }, { persona: "loud", by: 3 }] },
    ],
  },
  {
    id: "all.pro.crosswords", kind: "text", stage: ["pro"], from: "mentor", rank: 2,
    if: [{ flag: "crosswords" }, { fact: "return", within: 2 }],
    beats: [{ who: "mentor", t: "How many" }],
    choices: [
      { id: "count", t: "I lost count around thirty", then: [{ who: "mentor", t: "You did not. Nobody loses count" }], do: [{ rel: "mentor", by: 8 }] },
      { id: "good", t: "I'm really good at them now", then: [{ who: "mentor", t: "I know. I'm sorry. Welcome back" }], do: [{ rel: "mentor", by: 10 }] },
    ],
  },

  // ---- good days
  {
    id: "all.pro.contract", kind: "scene", stage: ["pro"], from: "agent", place: "office", rank: 3,
    if: [{ fact: "contract", gte: 3, within: 2 }, { me: "age", gte: 23 }],
    beats: [
      { who: "narrator", t: "{v:contract} years. There's a pen on the table with somebody else's teeth marks in it." },
      { who: "agent", t: "Before you sign. Everybody buys one stupid thing. I don't try to stop it anymore, I just like to know in advance." },
    ],
    choices: [
      { id: "washer", t: "A washer and dryer. For {parent}.", then: [{ who: "agent", t: "That's not stupid." }, { who: "me", t: "It's the kind that plays a song." }], do: [{ rel: "parent", by: 12 }, { rel: "agent", by: 4 }] },
      { id: "bus", t: "A bus. For my high school.", then: [{ who: "agent", t: "A bus. Like a bus bus." }, { who: "me", t: "The old one doesn't start." }], do: [{ rel: "hsCoach", by: 18 }, { flag: "bus", is: true }] },
      { id: "car", t: "The car. You know which car.", then: [{ who: "agent", t: "I know which car. Everybody's is that car." }], do: [{ persona: "brand", by: 8 }, { followers: 4 }] },
      { id: "sleep", t: "Nothing. I want to sleep for a week.", then: [{ who: "agent", t: "I'll put that in the contract." }], do: [{ wear: -5 }, { rel: "agent", by: 5 }] },
    ],
  },
  {
    id: "all.pro.bus", kind: "text", stage: ["pro"], from: "hsCoach", rank: 3,
    if: [{ flag: "bus" }, { after: "all.pro.contract", gap: 3, choice: "bus" }],
    beats: [
      { who: "hsCoach", t: "There is a bus in my parking lot." },
      { who: "hsCoach", t: "It has a heater. I sat in it for an hour with the heater on. I'm not going to say anything else about it." },
    ],
    choices: [
      { id: "ok", t: "You don't have to", then: [{ who: "hsCoach", t: "Good. Because I won't." }, { who: "hsCoach", t: "It has cup holders." }], do: [{ rel: "hsCoach", by: 14 }] },
      { id: "drive", t: "Does it start", then: [{ who: "hsCoach", t: "First time. Every time. I keep turning it off so I can do it again." }], do: [{ rel: "hsCoach", by: 14 }] },
    ],
  },
  {
    id: "all.pro.allstar-rival", kind: "text", stage: ["pro"], from: "rival", rank: 2,
    if: [{ flag: "rival.met" }, { any: [{ fact: "allstar", within: 3 }, { fact: "allpro", within: 3 }] }],
    beats: [
      { who: "rival", t: "so i'm looking at the list" },
      { who: "rival", t: "and your name is on it. and mine is right above it. alphabetical doesn't count" },
    ],
    choices: [
      { id: "photo", t: "See you in the class photo", then: [{ who: "rival", t: "ayyy. took us long enough" }], do: [{ rel: "rival", by: 12 }] },
      { id: "count", t: "It absolutely counts", then: [{ who: "rival", t: "ok but who gets the window seat" }], do: [{ rel: "rival", by: 7 }, { persona: "loud", by: 3 }] },
      { id: "one", t: "Two kids from the camp list", then: [{ who: "rival", t: "don't get soft on me. ok a little. that's crazy though fr" }], do: [{ rel: "rival", by: 14 }, { persona: "loud", by: -3 }] },
    ],
  },
  {
    id: "all.pro.mvp", kind: "headline", stage: ["pro"], from: "writer", rank: 3, title: "{last} is the best player in the league. He'd like to talk about something else.",
    if: [{ fact: "mvp", within: 3 }],
    beats: [
      { who: "writer", t: "The votes were counted on a Thursday. By the time I reached {name} he already knew, and he was in his driveway trying to get a couch through a door." },
      { who: "writer", t: "\"Can you hold this end,\" he said. I've covered this league a long time and nobody has ever asked me that. We got it in. It's a good couch." },
      { who: "writer", t: "I first met him in a hallway in {town}. He was going to be good. I wrote that. I'd like to say I wrote this, too, but I didn't see this coming, and neither did he." },
    ],
    do: [{ followers: 14 }],
  },
  {
    id: "all.pro.title", kind: "scene", stage: ["pro"], from: "mentor", place: "locker", rank: 3,
    if: [{ fact: "title", is: "pro", within: 2 }],
    beats: [
      { who: "narrator", t: "It's four in the morning and the floor is sticky. {mentor} is the only one sitting down. He still has his tape on." },
      { who: "mentor", t: "I'm scared to take it off. That's stupid, right? I've put it on every day since I was nine, and if I take it off then it's a thing that already happened." },
    ],
    choices: [
      { id: "leave", t: "Then leave it on.", then: [{ who: "narrator", t: "He wears it on the plane. He wears it to the parade. As far as you know he's still wearing it." }], do: [{ rel: "mentor", by: 14 }, { badge: "leader", xp: 16 }] },
      { id: "help", t: "I'll do one side. You do the other.", then: [{ who: "narrator", t: "It takes a long time. Neither of you is in a hurry." }], do: [{ rel: "mentor", by: 18 }] },
      { id: "again", t: "We'll just have to do it again.", then: [{ who: "mentor", t: "Listen to him. One hour old." }], do: [{ persona: "loud", by: 6 }, { rel: "mentor", by: 6 }] },
    ],
  },
  {
    id: "all.pro.voice-sorry", kind: "show", stage: ["pro"], from: "voice", rank: 2, title: "An apology, sort of",
    if: [{ flag: "voice.doubt" }, { any: [{ fact: "allstar" }, { fact: "allpro" }, { fact: "mvp" }] }],
    beats: [
      { who: "voice", t: "My producer has a jar. Every time I'm wrong about {last} I put a dollar in it. This morning she asked if she could buy a boat." },
      { who: "voice", t: "So here it is, kid, and I'll only say it once, and I'll say it fast. Iwaswrongaboutyou. We'll be right back." },
    ],
    do: [{ followers: 7 }, { rel: "voice", by: 15 }],
  },
  {
    id: "all.pro.quarter", kind: "text", stage: ["pro"], from: "writer", rank: 2,
    if: [{ flag: "quarter" }, { fact: "contract", gte: 3, within: 6 }],
    beats: [
      { who: "writer", t: "Read about the contract. Congratulations." },
      { who: "writer", t: "I'd like my quarter." },
    ],
    choices: [
      { id: "mail", t: "What's your address", then: [{ who: "writer", t: "You mailed me one quarter. In a full-size box. With tissue paper." }], do: [{ rel: "writer", by: 10 }] },
      { id: "interest", t: "I'm good for it", then: [{ who: "writer", t: "That's what they all say after three years." }], do: [{ rel: "writer", by: 6 }] },
    ],
  },
  {
    id: "all.pro.famous", kind: "scene", stage: ["pro"], from: "friend", place: "home", rank: 2,
    if: [{ me: "followers", gte: 2000000 }, { rel: "friend", gte: 10 }],
    beats: [
      { who: "narrator", t: "{friend} came over to watch a movie. Your phone has lit up eleven times and it's still the credits at the start." },
      { who: "friend", t: "I'm going to say a thing and you're going to be mad. I don't know if I'm hanging out with you or waiting for you." },
    ],
    choices: [
      { id: "freezer", t: "Put the phone in the freezer", then: [{ who: "friend", t: "The freezer?" }, { who: "narrator", t: "It buzzes against the peas for two hours. You don't get up." }], do: [{ rel: "friend", by: 15 }, { persona: "brand", by: -7 }, { wear: -2 }] },
      { id: "fair", t: "That's fair.", then: [{ who: "friend", t: "I thought you'd argue. I had more." }], do: [{ rel: "friend", by: 8 }] },
      { id: "job", t: "This is my job, man.", then: [{ who: "friend", t: "I know. I just miss when it was a game and I was also in it." }], do: [{ rel: "friend", by: -9 }, { persona: "brand", by: 5 }] },
    ],
  },
  {
    id: "all.pro.friend-coach", kind: "text", stage: ["pro"], from: "friend", rank: 2,
    if: [{ flag: "friend.now", is: "coach" }, { me: "age", gte: 25 }],
    beats: [
      { who: "friend", t: "so i coach now. ten year olds. we're 0 and 6" },
      { who: "friend", t: "one of them ate the whistle. not swallowed. but he had it in there a while" },
    ],
    choices: [
      { id: "come", t: "When do you practice", then: [{ who: "narrator", t: "Tuesday at five. Not one of the kids believes it's really you. One of them tells you your form is off." }], do: [{ rel: "friend", by: 16 }, { badge: "mentor", xp: 16 }, { wear: -1 }] },
      { id: "six", t: "Zero and six is a rough start", then: [{ who: "friend", t: "it's the END of the season" }], do: [{ rel: "friend", by: 7 }] },
    ],
  },
  {
    id: "all.pro.friend-chem", kind: "text", stage: ["pro"], from: "friend", rank: 2,
    if: [{ flag: "friend.now", is: "chem" }, { me: "age", gte: 25 }],
    beats: [
      { who: "friend", t: "they let me name something" },
      { who: "friend", t: "it's a coating. for pipes. nobody will ever see it. officially it's coating {num}" },
    ],
    choices: [
      { id: "pipe", t: "I'm inside a pipe?", then: [{ who: "friend", t: "you're in a LOT of pipes. you're under most of ohio" }], do: [{ rel: "friend", by: 14 }] },
      { id: "proud", t: "That's the best award I've got", then: [{ who: "friend", t: "shut up. do you mean it" }], do: [{ rel: "friend", by: 16 }, { persona: "brand", by: -4 }] },
    ],
  },
  {
    id: "all.pro.losing-year", kind: "scene", stage: ["pro"], from: "owner", place: "tunnel", rank: 2,
    if: [{ last: "won", lte: 0 }, { count: "game.loss", gte: 9, season: true }, { fact: "starter" }],
    beats: [
      { who: "narrator", t: "{owner} is waiting in the tunnel in a very good coat, holding a half-eaten hot dog like it's evidence." },
      { who: "owner", t: "I've been coming here since I was six. I bought the team because I thought it would hurt less if it was mine." },
      { who: "owner", t: "It does not." },
    ],
    choices: [
      { id: "bite", t: "Can I have the rest of that?", then: [{ who: "narrator", t: "{owner} looks at the hot dog, then hands it over. You eat it standing there. It helps both of you." }], do: [{ rel: "owner", by: 12 }] },
      { id: "help", t: "Get us some help.", then: [{ who: "owner", t: "Make me a list. A real one. I'll read it myself." }], do: [{ rel: "owner", by: 6 }, { rel: "gm", by: -6 }, { persona: "me", by: 4 }] },
      { id: "stay", t: "I'm not going anywhere.", then: [{ who: "owner", t: "I'm going to hold you to that and you're going to regret it." }], do: [{ rel: "owner", by: 14 }, { flag: "told.owner", is: true }] },
    ],
  },

  // ---- things that can come around again
  {
    id: "all.pro.feed-good", kind: "feed", stage: ["pro"], from: "anon", rank: 1, again: 70,
    if: [{ last: "grade", gte: 80 }, { last: "won", gte: 1 }],
    beats: [
      { who: "anon", t: "my newborn slept through the whole game and I'm a little disappointed in her" },
      { who: "anon", t: "{last} made {opp} look like they were reading the instructions" },
      { who: "anon", t: "Told my boss I had a family emergency. The emergency was {score}." },
      { who: "anon", t: "grandpa has watched this team for 60 years and the only thing he said tonight was \"huh.\" highest praise there is" },
      { who: "anon", t: "I was going to go to bed at halftime. I want to thank me for not doing that" },
      { who: "anon", t: "who let him do that. genuinely who was in charge of that" },
      { who: "anon", t: "my neighbor and I have not spoken in two years over a fence and we just hugged in the driveway" },
      { who: "anon", t: "The {opp} broadcast went quiet for eleven full seconds. I counted. I rewound it and counted again." },
      { who: "anon", t: "dropped my nachos at the best possible moment. no regrets. the dog has no regrets either" },
      { who: "anon", t: "Somebody get {last} a sandwich, he's earned a sandwich" },
      { who: "anon", t: "I'm a referee for a middle school league and I stood up in my living room and signaled" },
      { who: "anon", t: "my wife asked who {last} was and I said get your coat we're going for a walk, I need to explain it properly" },
      { who: "anon", t: "Number {num} is on my whole block's porches now. We didn't discuss it. It just happened." },
      { who: "anon", t: "I teach fourth grade. Show and tell is going to be the same thing nineteen times tomorrow" },
      { who: "anon", t: "i don't even like this sport i was here for the chairs. new guy? love him" },
      { who: "anon", t: "Yelled so loud the baby monitor in the OTHER house went off" },
      { who: "anon", t: "There's a man at this bus stop doing the {last} thing with an umbrella and everybody's letting him" },
      { who: "anon", t: "I work nights and a security guard, two nurses and a man with a broken toe all watched that on my phone" },
      { who: "anon", t: "Whatever {last} had for breakfast I want it, and I want the plate" },
      { who: "anon", t: "My dad called me. My dad doesn't call. He said \"you see that\" and hung up." },
      { who: "anon", t: "{opp} fans, come sit with us. we have snacks. it's okay" },
      { who: "anon", t: "bought a ticket behind a pole. heard all of it. ten out of ten" },
      { who: "anon", t: "I have a presentation at 8 and it's going to have one slide about {last} in it whether they like it or not" },
      { who: "anon", t: "he did it so fast the guy next to me clapped for the replay thinking it was live" },
      { who: "anon", t: "My kid wrote a letter to {last}. It's mostly about our cat." },
      { who: "anon", t: "Put that one in the box with the good dishes" },
    ],
    do: [{ followers: 1 }],
  },
  {
    id: "all.pro.feed-bad", kind: "feed", stage: ["pro"], from: "anon", rank: 1, again: 64,
    if: [{ last: "grade", lte: 44 }, { last: "won", lte: 0 }],
    beats: [
      { who: "anon", t: "I want to speak to {last}'s manager. I know that's a coach. I want to speak to him" },
      { who: "anon", t: "Turned it off and cleaned the gutters. Gutters look great." },
      { who: "anon", t: "he'll be fine. I won't, but he will" },
      { who: "anon", t: "{last} owes me one evening and a pot of chili" },
      { who: "anon", t: "My son asked if {last} was okay. I said buddy, are any of us" },
      { who: "anon", t: "I've seen {last} be great. Tonight I saw what he looks like when he's thinking about something else" },
      { who: "anon", t: "everybody has a day where they pour orange juice in the cereal. that was his" },
      { who: "anon", t: "Fell asleep. Woke up. It was worse. Fell asleep on purpose." },
      { who: "anon", t: "not gonna yell about it. gonna fold this laundry very hard" },
      { who: "anon", t: "Imagine your worst day at work and forty thousand people brought drinks" },
      { who: "anon", t: "the {opp} mascot patted me on the back on the way out. I have never felt so low" },
      { who: "anon", t: "Good news is nobody can say he peaked tonight" },
      { who: "anon", t: "My phone autocorrected {last} to \"last.\" Seemed pointed." },
      { who: "anon", t: "I still have the jersey on. I'm just wearing a coat over it" },
    ],
  },
  {
    id: "all.pro.feed-loss", kind: "feed", stage: ["pro"], from: "anon", rank: 1, again: 72,
    if: [{ last: "grade", gte: 78 }, { last: "won", lte: 0 }],
    beats: [
      { who: "anon", t: "{last} did everything tonight except sell the popcorn and I'm not certain about the popcorn" },
      { who: "anon", t: "Somebody check on his back. He's been carrying." },
      { who: "anon", t: "lost {score} and I'd watch that exact game again tomorrow, with a different ending" },
      { who: "anon", t: "{last} deserves an apology card signed by the whole building" },
      { who: "anon", t: "it's like watching a guy bail out a boat while everyone else describes the water" },
      { who: "anon", t: "I'm not mad at number {num}. I'm mad at every other number" },
      { who: "anon", t: "He walked off last again. He always walks off last when they lose. I notice that stuff" },
      { who: "anon", t: "Best player out there was ours. Best team out there was not." },
      { who: "anon", t: "can we get {last} some help or at least some company" },
      { who: "anon", t: "I clapped for him until the lights went half off and an usher clapped with me" },
    ],
    do: [{ followers: 1 }],
  },
  {
    id: "all.pro.voice-hot", kind: "show", stage: ["pro"], from: "voice", rank: 1, title: "How good is {last} right now?",
    if: [{ last: "grade", gte: 86 }, { count: "game.win", gte: 4, season: true }],
    beats: [
      { who: "voice", t: "I had a whole segment ready about somebody else. My staff worked on it. There were graphics." },
      { who: "voice", t: "Then I watched {last} against {opp}. Throw the graphics away. I'm sorry, Kevin, they were good graphics." },
    ],
    do: [{ followers: 2 }],
  },

  // ---- getting old
  {
    id: "all.pro.mentor-leaves", kind: "scene", stage: ["pro"], from: "mentor", place: "locker", rank: 3,
    if: [{ after: "all.pro.mentor-meets", gap: 30 }, { me: "age", gte: 25 }, { rel: "mentor", gte: 5 }],
    beats: [
      { who: "narrator", t: "{mentor}'s locker is empty except for the coffee mug. There's a note in it. It says YOURS." },
      { who: "mentor", t: "You weren't supposed to be here yet. I wanted to be in the car." },
      { who: "mentor", t: "There's a kid coming in who's going to sit in that chair by the door. He'll ask you who comes in early. You know what to say." },
    ],
    choices: [
      { id: "march", t: "Sit there till March.", then: [{ who: "mentor", t: "Look at you. All right. All right, I'm going." }], do: [{ rel: "mentor", by: 15 }, { flag: "the.mug", is: true }, { badge: "mentor", xp: 16 }] },
      { id: "stay", t: "One more year.", then: [{ who: "mentor", t: "I said that last year. I said it to the mirror and the mirror looked tired." }], do: [{ rel: "mentor", by: 12 }, { flag: "the.mug", is: true }] },
      { id: "carry", t: "Walk him to the car", then: [{ who: "narrator", t: "He's got one box. You carry it. Neither of you says anything about how light it is." }], do: [{ rel: "mentor", by: 18 }, { flag: "the.mug", is: true }] },
    ],
  },
  {
    id: "all.pro.rookie-poster", kind: "scene", stage: ["pro"], from: "rookie", place: "locker", rank: 3,
    if: [{ me: "age", gte: 29 }, { fact: "starter" }],
    beats: [
      { who: "narrator", t: "{rookie} is in the chair by the door. He stands up when you come in. Then he sits down. Then he stands up again." },
      { who: "rookie", t: "I had your poster. On my door. I'm not going to say how old I was because you'll be upset." },
    ],
    choices: [
      { id: "old", t: "How old were you?", then: [{ who: "rookie", t: "Ten." }, { who: "narrator", t: "You're upset." }], do: [{ rel: "rookie", by: 12 }] },
      { id: "chair", t: "That chair's cold. There's a reason for it.", then: [{ who: "rookie", t: "What's the reason?" }, { who: "me", t: "Sit there till March." }], do: [{ rel: "rookie", by: 10 }, { badge: "mentor", xp: 20 }] },
      { id: "job", t: "You here for my job?", then: [{ who: "rookie", t: "No! I mean. They said I should compete. But no! Yes?" }], do: [{ rel: "rookie", by: 3 }, { persona: "loud", by: 5 }, { flag: "rookie.job", is: true }] },
    ],
  },
  {
    id: "all.pro.rookie-asks", kind: "text", stage: ["pro"], from: "rookie", rank: 2,
    if: [{ after: "all.pro.rookie-poster", gap: 5 }, { rel: "rookie", gte: 5 }],
    beats: [
      { who: "rookie", t: "Sorry to text so late. Do you ever get nervous still" },
      { who: "rookie", t: "You can say no. Actually please say yes" },
    ],
    choices: [
      { id: "yes", t: "I threw up before the last one", then: [{ who: "rookie", t: "THANK you. I'm going to sleep so good" }], do: [{ rel: "rookie", by: 14 }, { badge: "mentor", xp: 18 }, { rel: "teammate", by: 3 }] },
      { id: "bed", t: "Go to bed", then: [{ who: "rookie", t: "Yes sir. Sorry. Not sir. Goodnight" }], do: [{ rel: "rookie", by: 5 }] },
    ],
  },
  {
    id: "all.pro.coach-called", kind: "scene", stage: ["pro"], from: "rookie", place: "training", rank: 2,
    if: [{ flag: "coach.called" }, { me: "age", gte: 28 }, { after: "all.pro.rookie-poster", gap: 12 }],
    beats: [
      { who: "narrator", t: "{rookie} has a cousin. Six foot nothing, plays in a town with one light, nobody's coming to see him." },
      { who: "rookie", t: "I'm not asking for anything. He just asked me to ask you if you watched his tape. You don't have to have watched it." },
    ],
    choices: [
      { id: "call", t: "Give me his coach's number.", then: [{ who: "narrator", t: "You call fourteen schools. One of them thinks the town has closed. You hear yourself say, \"Then come see it.\"" }], do: [{ badge: "mentor", xp: 30 }, { rel: "hsCoach", by: 10 }, { fact: { k: "feat", v: "mentor", t: "Made the calls for a kid nobody had seen" } }] },
      { id: "watch", t: "I'll watch it tonight.", then: [{ who: "rookie", t: "He's going to pass out. He's going to fall down." }], do: [{ badge: "mentor", xp: 14 }, { rel: "rookie", by: 8 }] },
      { id: "luck", t: "Tell him I said keep going.", then: [{ who: "rookie", t: "Yeah. I'll tell him." }], do: [{ rel: "rookie", by: -4 }] },
    ],
  },
  {
    id: "all.pro.body", kind: "scene", stage: ["pro"], from: "parent", place: "home", rank: 2,
    if: [{ me: "age", gte: 31 }, { me: "wear", gte: 35 }],
    beats: [
      { who: "narrator", t: "You take the stairs at {parent}'s house one at a time, holding the rail. {parent} is doing the same thing, coming the other way." },
      { who: "parent", t: "Well this is a sorry sight." },
    ],
    choices: [
      { id: "race", t: "Race you.", then: [{ who: "narrator", t: "{parent} wins. You'd like it known that you had farther to go." }], do: [{ rel: "parent", by: 11 }, { wear: -2 }] },
      { id: "knee", t: "Which knee?", then: [{ who: "parent", t: "Left. You?" }, { who: "me", t: "Left." }, { who: "parent", t: "That's my side of the family." }], do: [{ rel: "parent", by: 9 }] },
      { id: "fine", t: "I'm just stiff.", then: [{ who: "parent", t: "I counted how long that took. I still count." }], do: [{ rel: "parent", by: 4 }, { badge: "iron", xp: 8 }] },
    ],
  },
  {
    id: "all.pro.rival-ends", kind: "text", stage: ["pro"], from: "rival", rank: 3,
    if: [{ flag: "rival.met" }, { me: "age", gte: 32 }, { rel: "rival", gte: 0 }],
    beats: [
      { who: "rival", t: "i'm telling you before it's out" },
      { who: "rival", t: "i'm done. told them this morning. it's ok. my kid asked if i can be home for halloween now" },
      { who: "rival", t: "you gotta do the rest of it without me i guess" },
    ],
    choices: [
      { id: "top", t: "Who's going to be the one on top", then: [{ who: "rival", t: "for now? you" }], do: [{ rel: "rival", by: 20 }, { flag: "rival.done", is: true }] },
      { id: "towel", t: "I don't know how to do it without you", then: [{ who: "rival", t: "yeah you do. you did it the whole time i was just next to you" }], do: [{ rel: "rival", by: 22 }, { flag: "rival.done", is: true }, { persona: "loud", by: -5 }] },
      { id: "costume", t: "What's the costume", then: [{ who: "rival", t: "he's going as YOU. i'm so mad" }], do: [{ rel: "rival", by: 18 }, { flag: "rival.done", is: true }] },
    ],
  },
  {
    id: "all.pro.writer-late", kind: "interview", stage: ["pro"], from: "writer", place: "tunnel", rank: 3, title: "{writer}, for the last time this year",
    if: [{ me: "age", gte: 33 }, { rel: "writer", gte: 5 }],
    beats: [
      { who: "writer", t: "Same hallway, different building. I'm asking the first question again. When you're bad at something, what does it look like?" },
    ],
    choices: [
      { id: "slow", t: "It looks like being late to things I used to be early for.", then: [{ who: "writer", t: "That's going to be the first line. I'm telling you now so you can be mad ahead of time." }], do: [{ rel: "writer", by: 14 }] },
      { id: "same", t: "Quiet. Still quiet.", then: [{ who: "writer", t: "I've got a notebook at home where you said that at seventeen. I checked before I came." }], do: [{ rel: "writer", by: 16 }] },
      { id: "you", t: "You tell me. You've seen all of it.", then: [{ who: "writer", t: "It looks like you staying after. It's always looked like that." }], do: [{ rel: "writer", by: 12 }, { persona: "loud", by: -3 }] },
    ],
  },
  {
    id: "all.pro.you-first", kind: "call", stage: ["pro"], from: "parent", rank: 3, title: "{parent} calling",
    if: [{ flag: "you.first" }, { me: "age", gte: 33 }],
    beats: [
      { who: "parent", t: "I gave my notice. They're doing a cake." },
      { who: "parent", t: "I know I said you first. But I looked at your knees on the television Sunday and I thought, one of us has to have some sense." },
    ],
    choices: [
      { id: "cake", t: "What kind of cake?", then: [{ who: "parent", t: "Sheet. With my name spelled wrong. I love it." }], do: [{ rel: "parent", by: 12 }] },
      { id: "soon", t: "I'm right behind you.", then: [{ who: "parent", t: "Take your time. I've got a roof to look at." }], do: [{ rel: "parent", by: 14 }] },
    ],
  },

  // ---- after
  {
    id: "all.retired.first-monday", kind: "scene", stage: ["retired"], from: "friend", place: "home", rank: 3,
    if: [{ fact: "retire" }],
    beats: [
      { who: "narrator", t: "You woke up at five anyway. {friend} is on the porch with two coffees, because he knew you would." },
      { who: "friend", t: "So what do you want to do today?" },
      { who: "narrator", t: "Nobody has asked you that since you were ten." },
    ],
    choices: [
      { id: "nothing", t: "I have no idea.", then: [{ who: "friend", t: "Great. I've got a whole list. Item one is pancakes. There's no item two." }], do: [{ rel: "friend", by: 15 }] },
      { id: "play", t: "You want to go play?", then: [{ who: "narrator", t: "Just the two of you, at the old place. He's terrible. You lose on purpose. He knows. He doesn't care." }], do: [{ rel: "friend", by: 18 }] },
      { id: "sit", t: "Sit here a while.", then: [{ who: "narrator", t: "The bus goes by. It starts right up at the light. You'd know that sound anywhere." }], do: [{ rel: "friend", by: 12 }] },
    ],
  },
  {
    id: "all.retired.hof-in", kind: "call", stage: ["retired"], from: "hsCoach", rank: 3, title: "{hsCoach} calling",
    if: [{ fact: "hof", is: "in" }],
    beats: [
      { who: "hsCoach", t: "They called here. Somebody had this as your emergency number. From high school." },
      { who: "hsCoach", t: "So I found out before you did. Some man said the words Hall of Fame to me while I was holding a bucket of towels." },
      { who: "hsCoach", t: "I've been trying to think what to say for twenty minutes. That's why you've got four missed calls." },
    ],
    choices: [
      { id: "next", t: "Say it, Coach.", then: [{ who: "hsCoach", t: "No. There isn't a next one. This was the one." }], do: [{ rel: "hsCoach", by: 25 }] },
      { id: "speech", t: "Will you come stand up there with me?", then: [{ who: "hsCoach", t: "Do I have to wear a tie?" }, { who: "me", t: "Yes." }, { who: "hsCoach", t: "I'll drive the bus." }], do: [{ rel: "hsCoach", by: 25 }] },
    ],
  },
  {
    id: "all.retired.hof-out", kind: "text", stage: ["retired"], from: "rival", rank: 3,
    if: [{ fact: "hof", is: "out" }, { flag: "rival.met" }],
    beats: [
      { who: "rival", t: "they're idiots" },
      { who: "rival", t: "i had to line up across from it for ten years nobody asked ME" },
    ],
    choices: [
      { id: "you", t: "I'd take your vote over theirs", then: [{ who: "rival", t: "ok well you have it. forever. it's not worth anything but you have it" }], do: [{ rel: "rival", by: 20 }] },
      { id: "photo", t: "Did you get in", then: [{ who: "rival", t: "no lmao. class photo of two. come over sunday" }], do: [{ rel: "rival", by: 20 }] },
    ],
  },
];
