/**
 * Career — senior year in basketball's own words (arcade look). The coach's first talk, the first offer, the rival, the writer, the friend and
 * signing day used to be the same in both sports, so a second career began with a rerun. Each of these takes the place of the shared one
 * (`insteadOf`) and leaves the same marks for later, except the ones about a thing that isn't here (the folder, the drawer of letters).
 */
import type { Scene } from "./types";

const NEW: Scene["if"] = [{ count: "game.win", lte: 0 }, { count: "game.loss", lte: 0 }];

export const NBA_OWN_CHAPTER: Scene[] = [
  {
    id: "nba.hs.open-chairs", insteadOf: "all.hs.open-bluechip", kind: "scene", stage: ["hs"], sport: "nba", from: "hsCoach", place: "gym", rank: 3,
    if: [{ origin: ["bluechip"] }, ...NEW],
    beats: [
      { who: "narrator", t: "There are more people at this practice than there were at last year's home opener. Three of them brought clipboards." },
      { who: "hsCoach", t: "They're all here for you, you know that? I put out nine chairs and that's it. Somebody's gotta mop around those things later." },
    ],
    choices: [
      { id: "mop", t: "I can mop, Coach.", then: [{ who: "hsCoach", t: "You? Well, okay. Now they've got something to write down." }], do: [{ rel: "hsCoach", by: 9 }, { persona: "me", by: -5 }] },
      { id: "hi", t: "Should I go say hi to them?", then: [{ who: "hsCoach", t: "After practice. They drove all this way, they can sit and watch you shoot some free throws first." }], do: [{ rel: "hsCoach", by: 6 }, { persona: "brand", by: 4 }] },
      { id: "ten", t: "Put out a tenth one. More people are coming.", then: [{ who: "hsCoach", t: "Oh, is that right? Go stretch, superstar." }], do: [{ persona: "loud", by: 8 }, { rel: "hsCoach", by: 3 }] },
    ],
  },
  {
    id: "nba.hs.open-scoreboard", insteadOf: "all.hs.open-smalltown", kind: "scene", stage: ["hs"], sport: "nba", from: "hsCoach", place: "gym", rank: 3,
    if: [{ origin: ["smalltown"] }, ...NEW],
    beats: [
      { who: "narrator", t: "The scoreboard in {town} has been stuck on 88 since the spring. Everybody just keeps the score in their head." },
      { who: "hsCoach", t: "So I sent your film to sixteen coaches this summer, and one of them wrote back. You know what he asked me? If our scoreboard's broken." },
    ],
    choices: [
      { id: "film", t: "Which film did you send them?", then: [{ who: "hsCoach", t: "The one where you're passing. Everybody else sends dunks, and I figured he's seen a dunk before." }], do: [{ rel: "hsCoach", by: 7 }, { persona: "brand", by: -4 }] },
      { id: "one", t: "One's all I need.", then: [{ who: "hsCoach", t: "Ha! That's what I told my wife. She said it kind of depends on which one." }], do: [{ rel: "hsCoach", by: 5 }, { persona: "loud", by: 5 }] },
      { id: "fix", t: "I could try and fix that scoreboard.", then: [{ who: "hsCoach", t: "Don't you dare. You know how crazy that thing makes the other team?" }], do: [{ rel: "hsCoach", by: 9 }] },
    ],
  },
  {
    id: "nba.hs.open-trombone", insteadOf: "all.hs.open-latebloomer", kind: "scene", stage: ["hs"], sport: "nba", from: "hsCoach", place: "gym", rank: 3,
    if: [{ origin: ["latebloomer"] }, ...NEW],
    beats: [
      { who: "narrator", t: "Two winters ago you were in the school band, third row, trombone. You still count the rests when you're at the free throw line." },
      { who: "hsCoach", t: "Okay, so everybody you'll play has been doing this their whole life. We're gonna take one thing and do it till you're sick of it, and then you pick the next one." },
    ],
    choices: [
      { id: "what", t: "So what's the first thing?", then: [{ who: "hsCoach", t: "Catching it. I'm serious. Catch the ball first, then look where you're going. Half the kids in this league do it backwards." }], do: [{ rel: "hsCoach", by: 7 }, { badge: "film", xp: 8 }] },
      { id: "sick", t: "I'm kind of sick of it already.", then: [{ who: "hsCoach", t: "We haven't even started! Go get a ball." }], do: [{ rel: "hsCoach", by: 4 }, { persona: "loud", by: 6 }] },
      { id: "band", t: "Do I have to quit band?", then: [{ who: "hsCoach", t: "What? No! God, no. You're the only one I've got out there who can count." }], do: [{ rel: "hsCoach", by: 9 }] },
    ],
  },
  {
    id: "nba.hs.open-salt", insteadOf: "all.hs.open-coachkid", kind: "scene", stage: ["hs"], sport: "nba", from: "parent", place: "home", rank: 3,
    if: [{ origin: ["coachkid"] }, ...NEW],
    beats: [
      { who: "narrator", t: "On your kitchen table the salt is the point guard. It has been since you were five." },
      { who: "parent", t: "So, I'm not going to be on the bench this year. I already told them no. I'd like to just sit up there and watch you for once, like the other parents." },
    ],
    choices: [
      { id: "quarter", t: "You'll last one quarter.", then: [{ who: "parent", t: "One quarter? I'll make it to halftime, easy. I'm bringing gum." }], do: [{ rel: "parent", by: 8 }] },
      { id: "yell", t: "So who's gonna yell at me?", then: [{ who: "parent", t: "Oh, don't worry, you've got a whole town for that. I'm going to clap. I hear it's nice." }], do: [{ rel: "parent", by: 7 }, { persona: "loud", by: 3 }] },
      { id: "asked", t: "You could've asked me first.", then: [{ who: "parent", t: "You're right, I should have. Okay, so I'm asking now. Would that be all right with you?" }], do: [{ rel: "parent", by: 5 }, { persona: "me", by: 3 }] },
    ],
  },

  // (Nobody picked where he comes from: his play says what he is, later.)
  {
    id: "nba.hs.open-flyer", kind: "scene", stage: ["hs"], sport: "nba", from: "hsCoach", place: "gym", rank: 3,
    if: [{ origin: ["open"] }, ...NEW],
    beats: [
      { who: "narrator", t: "The schedule is taped to the gym door. Somebody circled two dates in pen and wrote your number next to them." },
      { who: "hsCoach", t: "The lady from the diner did that. She wanted to know if you're any good, and I told her to bring a cushion and come see." },
    ],
    choices: [
      { id: "really", t: "But what do you really think?", then: [{ who: "hsCoach", t: "Honestly? You beat me here every morning, and I'm the one with the key. Ask me about the rest in a few weeks." }], do: [{ rel: "hsCoach", by: 8 }] },
      { id: "good", t: "You could've just said yes.", then: [{ who: "hsCoach", t: "And then she'd expect something! Go on, go get loose." }], do: [{ rel: "hsCoach", by: 4 }, { persona: "loud", by: 5 }] },
      { id: "cushion", t: "She's gonna need that cushion.", then: [{ who: "hsCoach", t: "Everybody does. Those bleachers are older than I am, and I've got to sit on them too." }], do: [{ rel: "hsCoach", by: 6 }] },
    ],
  },
  {
    id: "nba.hs.first-offer", insteadOf: "all.hs.first-offer", kind: "scene", stage: ["hs"], sport: "nba", from: "parent", place: "home", rank: 3,
    // (Not on the night of a loss by twenty-five or more, as before.)
    if: [{ count: "offer", gte: 1 }, { noFact: "commit" }, { any: [{ last: "margin", gte: -24 }, { noFact: "game.loss", within: 0 }] }],
    beats: [
      { who: "narrator", t: "The car's been in the driveway for ten minutes with the engine off. Neither of you has gotten out." },
      { who: "parent", t: "He just said it. \"Scholarship.\" Like he was telling us it might rain later. Did you hear how he said it?" },
    ],
    choices: [
      { id: "in", t: "You want to go inside?", then: [{ who: "parent", t: "Give me a minute. Once we're in there I've got laundry, and I have to figure out dinner." }], do: [{ rel: "parent", by: 10 }] },
      { id: "again", t: "Ask me again what he said.", then: [{ who: "narrator", t: "You tell it again from the beginning. {parent} makes you go back when you skip a part." }], do: [{ rel: "parent", by: 9 }] },
      { id: "one", t: "It's only one school.", if: [{ any: [{ noFlag: "sight" }, { count: "offer", lte: 1 }] }], then: [{ who: "parent", t: "One school! You know how many scholarships we've had in this car before today?" }], do: [{ rel: "parent", by: -2 }, { persona: "loud", by: 4 }] },
      { id: "letter", t: "It's only one letter.", if: [{ flag: "sight" }, { count: "offer", gte: 2 }], then: [{ who: "parent", t: "One letter! You know how many of those we've had in this car before today?" }], do: [{ rel: "parent", by: -2 }, { persona: "loud", by: 4 }] },
    ],
  },
  {
    id: "nba.hs.rival-roommate", insteadOf: "all.hs.rival-intro", kind: "text", stage: ["hs"], sport: "nba", from: "rival", rank: 3,
    if: [{ any: [{ count: "game.win", gte: 1 }, { count: "game.loss", gte: 1 }] }, { noFlag: "rival.met" }],
    beats: [
      { who: "rival", t: "hey this is {rival}. you don't know me yet" },
      { who: "rival", t: "so they've got us at the same camp in june. same room too" },
      { who: "rival", t: "important question. do you snore" },
    ],
    choices: [
      { id: "for-now", t: "Yeah, really loud", then: [{ who: "rival", t: "ok well i talk in my sleep so nobody's sleeping i guess" }], do: [{ rel: "rival", by: 6 }, { persona: "loud", by: 4 }, { flag: "rival.met", is: "respect" }] },
      { id: "congrats", t: "A little. I'll bring you earplugs", then: [{ who: "rival", t: "dude. i had a whole plan to not like you and you're already ruining it" }], do: [{ rel: "rival", by: 14 }, { persona: "loud", by: -5 }, { flag: "rival.met", is: "friend" }] },
      { id: "read", t: "Who gave you this number", then: [{ who: "rival", t: "wow ok. i'm taking the top bunk then" }], do: [{ rel: "rival", by: -14 }, { flag: "rival.met", is: "cold" }] },
    ],
  },
  {
    id: "nba.hs.rival-card", insteadOf: "all.hs.rival-commits", kind: "text", stage: ["hs"], sport: "nba", from: "rival", rank: 2,
    if: [{ flag: "rival.met" }, { count: "offer", gte: 2 }, { noFact: "commit" }, { rel: "rival", gte: -5 }],
    beats: [
      { who: "rival", t: "{v:offer} called you too right" },
      { who: "rival", t: "did he do the whole \"i've never seen anybody quite like you\" thing" },
    ],
    choices: [
      { id: "first", t: "Yeah. Word for word", then: [{ who: "rival", t: "HE HAS A CARD. i swear he's reading it off a card" }], do: [{ rel: "rival", by: 8 }, { flag: "speech.twice", is: true }] },
      { id: "take", t: "Are you going there?", then: [{ who: "rival", t: "idk man. i asked who plays in front of me and he started telling me about the cafeteria" }], do: [{ rel: "rival", by: 4 }] },
      { id: "quiet", t: "I kinda liked him", then: [{ who: "rival", t: "everybody does lol. i think that's his whole job" }], do: [{ rel: "rival", by: 2 }, { persona: "loud", by: -3 }] },
    ],
  },
  {
    id: "nba.hs.writer-notebook", insteadOf: "all.hs.writer-intro", kind: "interview", stage: ["hs"], sport: "nba", from: "writer", place: "tunnel", rank: 3, title: "{writer}, high school basketball",
    if: [{ any: [{ last: "grade", gte: 70 }, { fact: "stars", gte: 4 }] }, { any: [{ count: "game.win", gte: 1 }, { count: "game.loss", gte: 1 }] }],
    beats: [
      { who: "writer", t: "Hi, I'm {writer}. I've talked to about forty of you guys this year, and nearly everybody tells me they just want to win. I quit writing that one down." },
      { who: "writer", t: "So tell me something about you that I haven't heard yet." },
    ],
    choices: [
      { id: "honest", t: "I count my dribbles. Like, out loud, if the gym's loud enough.", then: [{ who: "writer", t: "Huh! No, nobody's told me that one. Okay. Then I'll be straight with you too, on the good nights and the bad ones." }], do: [{ rel: "writer", by: 14 }, { flag: "writer.trust", is: true }] },
      { id: "dodge", t: "I mean, I just want to win.", then: [{ who: "writer", t: "Right. Well, that makes forty-one. Thanks for your time." }], do: [{ rel: "writer", by: -5 }, { persona: "loud", by: -3 }] },
      { id: "joke", t: "Come ask me after a bad game.", then: [{ who: "writer", t: "Oh, I will. I'm there for all of those, unfortunately." }], do: [{ rel: "writer", by: 4 }, { persona: "loud", by: 6 }, { flag: "writer.ask-later", is: true }] },
    ],
  },
  {
    id: "nba.hs.friend-books", insteadOf: "all.hs.friend-plan", kind: "scene", stage: ["hs"], sport: "nba", from: "friend", place: "gym", rank: 2,
    if: [{ rel: "friend", gte: 24 }, { count: "offer", gte: 1 }, { noFact: "commit" }],
    beats: [
      { who: "narrator", t: "{friend.first} is the last one in the gym again, shooting from the one spot he always misses from." },
      { who: "friend", t: "So there's this school that'll take me if I pay for my own books. You've never heard of it. I don't think they even sell a hat." },
    ],
    choices: [
      { id: "not", t: "If they sell one, I'm wearing it.", then: [{ who: "friend", t: "You'd be the only one! It's forty minutes up the road, so you have to come watch. I've been to, like, all of yours." }], do: [{ rel: "friend", by: 14 }, { flag: "friend.path", is: "small" }] },
      { id: "ask", t: "I could put in a word for you somewhere.", then: [{ who: "friend", t: "I mean, if somebody asks about me, sure. Just don't go bugging people, okay?" }], do: [{ rel: "friend", by: 6 }, { flag: "friend.path", is: "small" }] },
      { id: "real", t: "You should take it, man.", then: [{ who: "friend", t: "I already did, on Tuesday. I just really wanted to hear you say it." }], do: [{ rel: "friend", by: 9 }, { flag: "friend.path", is: "small" }] },
    ],
  },
  {
    id: "nba.hs.signing", insteadOf: "all.hs.signing", kind: "scene", stage: ["hs", "college"], sport: "nba", from: "parent", place: "stage", rank: 3, title: "Signing day",
    if: [{ fact: "commit", within: 2 }],
    beats: [
      { who: "narrator", t: "They've put the table at half court. {hsCoach} swept the floor first, and nobody had asked him to." },
      { who: "parent", t: "Wait, wait, not yet! My hands are shaking, and I'm the one filming this." },
      { who: "narrator", t: "You sign for {v:commit}. The pen skips, so you have to do it twice." },
    ],
    choices: [
      { id: "thank", t: "Make {hsCoach} come sit next to you", then: [{ who: "hsCoach", t: "Me? What for? I don't have anything to sign." }, { who: "narrator", t: "He sits down anyway." }], do: [{ rel: "hsCoach", by: 12 }, { persona: "me", by: -6 }] },
      { id: "promise", t: "\"I'm not going there to sit.\"", then: [{ who: "parent", t: "Oh boy. You know all four of those cameras got that, right?" }], do: [{ persona: "loud", by: 10 }, { followers: 60 }, { flag: "said.no-backup", is: true }] },
      { id: "short", t: "\"So, is there food?\"", then: [{ who: "narrator", t: "There is. It's the only thing anybody quotes the next day." }], do: [{ persona: "loud", by: -5 }, { rel: "parent", by: 5 }] },
    ],
  },
];
