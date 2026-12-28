/** Career — chapter one, both sports: senior year. The standard every other scene is held to (docs/career/STORY.md). */
import type { Scene } from "./types";

export const SHARED_CHAPTER: Scene[] = [
  // ---- the opening, one for each background
  {
    id: "all.hs.open-bluechip", kind: "scene", stage: ["hs"], from: "hsCoach", place: "office", rank: 3,
    if: [{ origin: ["bluechip"] }, { count: "game.win", lte: 0 }, { count: "game.loss", lte: 0 }],
    beats: [
      { who: "narrator", t: "There are eleven unopened envelopes on your coach's desk. All of them have your name on them." },
      { who: "hsCoach", t: "These came to the school. I stopped forwarding them in July." },
      { who: "hsCoach", t: "Everybody who walks into this building this year is coming to see if you're as good as the internet says. You can't do anything about that. You can do something about Friday." },
    ],
    choices: [
      { id: "open", t: "Can I open one?", then: [{ who: "hsCoach", t: "One. Then you leave the rest here until the season's over, and we never talk about it again." }, { who: "narrator", t: "You take the one on top. A college you've watched on television, asking when it can come and see you play." }], do: [{ persona: "brand", by: 6 }, { flag: "letters", is: "opened" }] },
      { id: "keep", t: "Hold on to them for me.", then: [{ who: "hsCoach", t: "Bottom drawer. It locks." }], do: [{ rel: "hsCoach", by: 8 }, { persona: "brand", by: -6 }, { flag: "letters", is: "kept" }] },
      { id: "more", t: "Only eleven?", then: [{ who: "hsCoach", t: "Get out of my office." }, { who: "narrator", t: "He waits until you're in the hallway to laugh." }], do: [{ persona: "loud", by: 8 }, { rel: "hsCoach", by: 3 }] },
    ],
  },
  {
    id: "all.hs.open-smalltown", kind: "scene", stage: ["hs"], from: "hsCoach", place: "bus", rank: 3,
    if: [{ origin: ["smalltown"] }, { count: "game.win", lte: 0 }, { count: "game.loss", lte: 0 }],
    beats: [
      { who: "narrator", t: "{town} to anywhere is a long ride. {hsCoach} drives the bus because nobody else has the license." },
      { who: "hsCoach", t: "I called fourteen schools about you this summer. Want to know how many had heard of us?" },
      { who: "hsCoach", t: "One. And he thought we'd closed." },
    ],
    choices: [
      { id: "film", t: "Did you send them the film?", then: [{ who: "hsCoach", t: "Sent it twice. This year we make them come see it." }], do: [{ persona: "brand", by: -5 }, { rel: "hsCoach", by: 6 }] },
      { id: "hear", t: "They'll hear about us.", then: [{ who: "hsCoach", t: "That's what I told him. Then the bus wouldn't start, so it lost something." }], do: [{ persona: "loud", by: 7 }, { rel: "hsCoach", by: 4 }] },
      { id: "why", t: "Why do you keep calling?", then: [{ who: "hsCoach", t: "Because somebody called for me once, and I wasn't half of what you are." }], do: [{ rel: "hsCoach", by: 10 }, { flag: "coach.called", is: true }] },
    ],
  },
  {
    id: "all.hs.open-latebloomer", kind: "scene", stage: ["hs"], from: "hsCoach", place: "gym", rank: 3,
    if: [{ origin: ["latebloomer"] }, { count: "game.win", lte: 0 }, { count: "game.loss", lte: 0 }],
    beats: [
      { who: "narrator", t: "Last year you ran track. The year before that, you were four inches shorter." },
      { who: "hsCoach", t: "You're the best athlete I've ever had and you still ask me where to stand." },
      { who: "hsCoach", t: "I'm not complaining. I just want you to know that everyone you play this year has been doing this since they were six." },
    ],
    choices: [
      { id: "teach", t: "Then teach me faster.", then: [{ who: "hsCoach", t: "Six in the morning. Bring your own coffee." }], do: [{ rel: "hsCoach", by: 9 }, { badge: "film", xp: 10 }, { persona: "brand", by: -6 }] },
      { id: "six", t: "They had a head start. So?", then: [{ who: "hsCoach", t: "So nothing. I wanted to see if it bothered you." }], do: [{ persona: "loud", by: 6 }] },
      { id: "track", t: "Track was easier.", then: [{ who: "hsCoach", t: "Nobody hits you in track. Go get changed." }], do: [{ rel: "hsCoach", by: 4 }] },
    ],
  },
  {
    id: "all.hs.open-coachkid", kind: "scene", stage: ["hs"], from: "parent", place: "home", rank: 3,
    if: [{ origin: ["coachkid"] }, { count: "game.win", lte: 0 }, { count: "game.loss", lte: 0 }],
    beats: [
      { who: "narrator", t: "There's film on the kitchen TV. There has been film on the kitchen TV your whole life." },
      { who: "parent", t: "I'm going to ask you something and I want you to answer as my kid and not as my player." },
      { who: "parent", t: "Do you want this? Or did you just grow up in the room where it was happening?" },
    ],
    choices: [
      { id: "want", t: "I want it. I'd want it if you sold insurance.", then: [{ who: "parent", t: "Okay. Then I'm done asking. Sit down, their left side is a mess." }], do: [{ rel: "parent", by: 8 }, { flag: "wants.it", is: true }] },
      { id: "both", t: "Does it matter which?", then: [{ who: "parent", t: "It will in about February. We can talk about it then." }], do: [{ flag: "wants.it", is: "unsure" }, { rel: "parent", by: 3 }] },
      { id: "yours", t: "I want to be better than you were.", then: [{ who: "parent", t: "Low bar, but I appreciate the thought." }], do: [{ persona: "loud", by: 7 }, { rel: "parent", by: 5 }] },
    ],
  },

  // ---- the rival
  {
    id: "all.hs.rival-intro", kind: "text", stage: ["hs"], from: "rival", rank: 3,
    if: [{ any: [{ count: "game.win", gte: 1 }, { count: "game.loss", gte: 1 }] }, { noFlag: "rival.met" }],
    beats: [
      { who: "rival", t: "yo this {rival}. got your number from the camp list" },
      { who: "rival", t: "they got us right next to each other in the rankings so figured i should know you" },
      { who: "rival", t: "i'm the one on top" },
    ],
    choices: [
      { id: "for-now", t: "For now", then: [{ who: "rival", t: "lol okay. okay i like that" }], do: [{ rel: "rival", by: 6 }, { persona: "loud", by: 5 }, { flag: "rival.met", is: "respect" }] },
      { id: "congrats", t: "Congrats man, you earned it", then: [{ who: "rival", t: "wait you serious" }, { who: "rival", t: "nobody ever just says that. respect" }], do: [{ rel: "rival", by: 14 }, { persona: "loud", by: -5 }, { flag: "rival.met", is: "friend" }] },
      { id: "read", t: "Leave him on read", then: [{ who: "rival", t: "cool. see you in the class photo" }], do: [{ rel: "rival", by: -14 }, { flag: "rival.met", is: "cold" }] },
    ],
  },
  {
    id: "all.hs.rival-commits", kind: "text", stage: ["hs"], from: "rival", rank: 2,
    if: [{ flag: "rival.met" }, { count: "offer", gte: 2 }, { noFact: "commit" }, { rel: "rival", gte: -5 }],
    beats: [
      { who: "rival", t: "you got a {v:offer} offer? they called me tuesday" },
      { who: "rival", t: "same coach. same speech about being the first call he made" },
    ],
    choices: [
      { id: "first", t: "He told me I was the first call", then: [{ who: "rival", t: "he told BOTH of us that lmaooo" }], do: [{ rel: "rival", by: 8 }, { flag: "speech.twice", is: true }] },
      { id: "take", t: "You taking it?", then: [{ who: "rival", t: "nah. only one of us can play there and i already told my mom i'm not sitting" }], do: [{ rel: "rival", by: 4 }] },
      { id: "quiet", t: "I'd keep that to yourself", then: [{ who: "rival", t: "true. my bad. good luck fr" }], do: [{ rel: "rival", by: 2 }, { persona: "loud", by: -3 }] },
    ],
  },

  // ---- the writer
  {
    id: "all.hs.writer-intro", kind: "interview", stage: ["hs"], from: "writer", place: "tunnel", rank: 3, title: "{writer}, recruiting reporter",
    if: [{ any: [{ last: "grade", gte: 70 }, { fact: "stars", gte: 4 }] }, { any: [{ count: "game.win", gte: 1 }, { count: "game.loss", gte: 1 }] }],
    beats: [
      { who: "writer", t: "{writer}. I cover recruiting, which means I've driven four hours to talk to a teenager in a hallway. Two questions." },
      { who: "writer", t: "First one's easy. When you're bad at something, what does it look like?" },
    ],
    choices: [
      { id: "honest", t: "I get quiet and I try to do it all myself.", then: [{ who: "writer", t: "Nobody answers that one. You just did. I'll be fair with you, for as long as you do that." }], do: [{ rel: "writer", by: 14 }, { flag: "writer.trust", is: true }] },
      { id: "dodge", t: "I don't think about it like that.", then: [{ who: "writer", t: "Everybody says that too. Forget the second question, I've got what I need." }], do: [{ rel: "writer", by: -5 }, { persona: "loud", by: -3 }] },
      { id: "joke", t: "Ask me when it happens.", then: [{ who: "writer", t: "I'll hold you to that. I keep notes." }], do: [{ rel: "writer", by: 4 }, { persona: "loud", by: 6 }, { flag: "writer.ask-later", is: true }] },
    ],
  },
  {
    id: "all.hs.writer-dud", kind: "text", stage: ["hs"], from: "writer", rank: 2,
    if: [{ flag: "writer.ask-later" }, { last: "grade", lte: 48 }],
    beats: [
      { who: "writer", t: "It's {writer.first}. You said to ask you when it happens." },
      { who: "writer", t: "It happened. {opp} had an answer for you all night. So what does it look like?" },
    ],
    choices: [
      { id: "own", t: "Like that. I forced it and I knew I was forcing it.", then: [{ who: "writer", t: "Thank you. That's the whole story and it's kinder than the one I had." }], do: [{ rel: "writer", by: 12 }, { flag: "writer.trust", is: true }] },
      { id: "no", t: "No comment", then: [{ who: "writer", t: "That's a comment." }], do: [{ rel: "writer", by: -8 }] },
    ],
  },

  // ---- home
  {
    id: "all.hs.first-offer", kind: "scene", stage: ["hs"], from: "parent", place: "home", rank: 3,
    // (Not on the night of a loss by thirty or more, twenty-five in basketball: somebody has something to say about that first.)
    if: [{ count: "offer", gte: 1 }, { noFact: "commit" }, { any: [{ last: "margin", gte: -29 }, { noFact: "game.loss", within: 0 }, { pos: ["PG", "SG", "SF", "PF", "C"] }] }, { any: [{ last: "margin", gte: -24 }, { noFact: "game.loss", within: 0 }, { pos: ["QB", "RB", "WR", "TE", "EDGE", "LB", "CB", "S"] }] }],
    beats: [
      { who: "narrator", t: "{parent} read the letter standing up, then sat down and read it again." },
      { who: "parent", t: "It says full. It says it right here. Full." },
      { who: "parent", t: "I had a folder. In the closet. With loan forms in it. I don't know why I'm telling you that." },
    ],
    choices: [
      { id: "shred", t: "We can throw the folder out.", then: [{ who: "parent", t: "I'm keeping the folder. I want to look at it sometimes and not need it." }], do: [{ rel: "parent", by: 10 }, { flag: "folder", is: true }] },
      { id: "first", t: "It's just the first one.", if: [{ any: [{ noFlag: "sight" }, { count: "offer", lte: 1 }] }], then: [{ who: "parent", t: "Not to me it isn't. Let me have this one for a minute." }], do: [{ rel: "parent", by: -2 }, { persona: "loud", by: 4 }] },
      { id: "letter", t: "It's just a letter.", if: [{ flag: "sight" }, { count: "offer", gte: 2 }], then: [{ who: "parent", t: "Not to me it isn't. Let me have this one for a minute." }], do: [{ rel: "parent", by: -2 }, { persona: "loud", by: 4 }] },
      { id: "hug", t: "Say nothing", then: [{ who: "narrator", t: "Neither of you says anything for a while. Dinner burns." }], do: [{ rel: "parent", by: 8 }] },
    ],
  },
  {
    id: "all.hs.no-offers", kind: "call", stage: ["hs"], from: "hsCoach", rank: 3, title: "{hsCoach} calling",
    if: [{ any: [{ count: "game.win", gte: 3 }, { count: "game.loss", gte: 3 }] }, { noFact: "offer" }],
    beats: [
      { who: "hsCoach", t: "You're counting. Don't tell me you're not, I can hear it in how you practice." },
      { who: "hsCoach", t: "Nobody's offered yet. That's true. It's also true that a man from a real school asked me for your transcript this morning, and they don't do that for fun." },
    ],
    choices: [
      { id: "who", t: "Which school?", then: [{ who: "hsCoach", t: "If I tell you, you'll play for him Friday and not for us. So, no." }], do: [{ rel: "hsCoach", by: 3 }, { persona: "me", by: 4 }] },
      { id: "grades", t: "Are my grades okay?", then: [{ who: "hsCoach", t: "They are, and you're the first kid who ever asked me that before asking which school." }], do: [{ rel: "hsCoach", by: 9 }, { persona: "me", by: -4 }] },
    ],
  },

  // ---- the team
  {
    id: "all.hs.group-win", kind: "group", stage: ["hs"], from: "friend", rank: 1, title: "seniors only",
    if: [{ last: "won", gte: 1 }, { last: "grade", gte: 74 }],
    beats: [
      { who: "friend", t: "somebody check on {opp}" },
      { who: "teammate", t: "my grandma said number {num} is her favorite player. she's never said that about ME" },
      { who: "friend", t: "you fell asleep on the bus and drooled on her purse bro" },
      { who: "teammate", t: "she didn't mention that part" },
    ],
    choices: [
      { id: "grandma", t: "Tell her I said hi", then: [{ who: "teammate", t: "absolutely not" }], do: [{ rel: "teammate", by: 6 }, { rel: "friend", by: 3 }] },
      { id: "you", t: "I don't get loose without you two", then: [{ who: "friend", t: "SCREENSHOTTED" }], do: [{ rel: "friend", by: 7 }, { rel: "teammate", by: 7 }, { persona: "me", by: -6 }, { badge: "leader", xp: 6 }] },
      { id: "best", t: "She's got good taste", then: [{ who: "friend", t: "here we go" }], do: [{ persona: "me", by: 6 }, { persona: "loud", by: 4 }] },
    ],
  },
  {
    id: "all.hs.friend-plan", kind: "scene", stage: ["hs"], from: "friend", place: "bus", rank: 2,
    if: [{ rel: "friend", gte: 24 }, { count: "offer", gte: 1 }, { noFact: "commit" }],
    beats: [
      { who: "narrator", t: "Back row, last ride home of the regular season. {friend.first} has had his headphones in with nothing playing for an hour." },
      { who: "friend", t: "I got one offer. It's a small place. Forty minutes from here." },
      { who: "friend", t: "I kept thinking we'd end up on the same team somehow. That's dumb, right?" },
    ],
    choices: [
      { id: "not", t: "It's not dumb. I thought it too.", then: [{ who: "friend", t: "Okay. Good. I'm gonna take it, I think. Forty minutes is close enough to come watch me." }], do: [{ rel: "friend", by: 14 }, { flag: "friend.path", is: "small" }] },
      { id: "ask", t: "I could ask them about you.", then: [{ who: "friend", t: "Don't. If they say no I'd have to know that you know." }], do: [{ rel: "friend", by: 6 }, { flag: "friend.path", is: "small" }] },
      { id: "real", t: "You should take it. It's a real offer.", then: [{ who: "friend", t: "Yeah. That's what my dad said. He said it nicer." }], do: [{ rel: "friend", by: -3 }, { flag: "friend.path", is: "small" }] },
    ],
  },

  // ---- signing day
  {
    id: "all.hs.signing", kind: "scene", stage: ["hs", "college"], from: "parent", place: "stage", rank: 3, title: "Signing day",
    if: [{ fact: "commit", within: 2 }],
    beats: [
      { who: "narrator", t: "The tablecloth has the school's name on it. There is one pen. Somebody's little brother is asleep in the front row." },
      { who: "parent", t: "Sign it slow. I'm recording and I don't trust this phone." },
      { who: "narrator", t: "You write your name under {v:commit}. It takes four seconds." },
    ],
    choices: [
      { id: "thank", t: "Thank {hsCoach} first", then: [{ who: "hsCoach", t: "I said I wasn't going to do this in front of people." }, { who: "narrator", t: "He does it in front of people." }], do: [{ rel: "hsCoach", by: 12 }, { persona: "me", by: -6 }] },
      { id: "promise", t: "\"I didn't come this far to be a backup.\"", then: [{ who: "parent", t: "Well. That's going to be on the news." }], do: [{ persona: "loud", by: 10 }, { followers: 60 }, { flag: "said.no-backup", is: true }] },
      { id: "short", t: "\"Thanks for coming. There's cake.\"", then: [{ who: "narrator", t: "There is cake. It's the best-reviewed speech of the day." }], do: [{ persona: "loud", by: -5 }, { rel: "parent", by: 5 }] },
    ],
  },
  {
    id: "all.hs.coach-goodbye", kind: "call", stage: ["hs", "college"], from: "hsCoach", rank: 2, title: "{hsCoach} calling",
    if: [{ after: "all.hs.signing", gap: 1 }, { rel: "hsCoach", gte: 20 }],
    beats: [
      { who: "hsCoach", t: "I cleaned out your locker. You left a shoe. One shoe. I'm not going to ask." },
      { who: "hsCoach", t: "Listen. Where you're going, they'll have a guy for everything. A guy for your sleep. When it gets to be too many guys, you call me and I'll tell you what I always told you." },
    ],
    choices: [
      { id: "what", t: "What did you always tell me?", then: [{ who: "hsCoach", t: "Next one. That's it. That's the whole job." }], do: [{ rel: "hsCoach", by: 6 }, { flag: "next.one", is: true }] },
      { id: "shoe", t: "I need that shoe.", then: [{ who: "hsCoach", t: "It's on my desk. It's going to stay on my desk." }], do: [{ rel: "hsCoach", by: 8 }] },
    ],
  },
];
