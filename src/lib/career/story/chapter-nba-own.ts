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
      { who: "narrator", t: "There are more people at practice than there were at last year's home opener. Three of them have clipboards." },
      { who: "hsCoach", t: "They're here for you. I put out nine chairs and I'm not putting out a tenth. Somebody has to mop around them." },
    ],
    choices: [
      { id: "mop", t: "I'll mop.", then: [{ who: "hsCoach", t: "Well. Now they've got something to write down." }], do: [{ rel: "hsCoach", by: 9 }, { persona: "me", by: -5 }] },
      { id: "hi", t: "Should I say hi to them?", then: [{ who: "hsCoach", t: "After. They drove this far, they can wait for a few free throws." }], do: [{ rel: "hsCoach", by: 6 }, { persona: "brand", by: 4 }] },
      { id: "ten", t: "Put out the tenth.", then: [{ who: "hsCoach", t: "There he is. Go stretch." }], do: [{ persona: "loud", by: 8 }, { rel: "hsCoach", by: 3 }] },
    ],
  },
  {
    id: "nba.hs.open-scoreboard", insteadOf: "all.hs.open-smalltown", kind: "scene", stage: ["hs"], sport: "nba", from: "hsCoach", place: "gym", rank: 3,
    if: [{ origin: ["smalltown"] }, ...NEW],
    beats: [
      { who: "narrator", t: "The scoreboard in {town} has been stuck on 88 since the spring. Everybody plays the first quarter from memory." },
      { who: "hsCoach", t: "I sent your film to sixteen coaches. One wrote back. He wanted to know if our scoreboard was broken." },
    ],
    choices: [
      { id: "film", t: "Which film did you send?", then: [{ who: "hsCoach", t: "The one where you pass. Everybody sends the dunks." }], do: [{ rel: "hsCoach", by: 7 }, { persona: "brand", by: -4 }] },
      { id: "one", t: "One's enough.", then: [{ who: "hsCoach", t: "That's what I told my wife. She said it depends on the one." }], do: [{ rel: "hsCoach", by: 5 }, { persona: "loud", by: 5 }] },
      { id: "fix", t: "I could take a look at the scoreboard.", then: [{ who: "hsCoach", t: "Don't you touch it. The other teams hate it." }], do: [{ rel: "hsCoach", by: 9 }] },
    ],
  },
  {
    id: "nba.hs.open-trombone", insteadOf: "all.hs.open-latebloomer", kind: "scene", stage: ["hs"], sport: "nba", from: "hsCoach", place: "gym", rank: 3,
    if: [{ origin: ["latebloomer"] }, ...NEW],
    beats: [
      { who: "narrator", t: "Two winters ago you were in the school band. Third row, trombone. You still count rests at the free throw line." },
      { who: "hsCoach", t: "They've played this all their lives. So we do one thing until you're sick of it, and then you tell me what's next." },
    ],
    choices: [
      { id: "what", t: "What's the one thing?", then: [{ who: "hsCoach", t: "Catch it before you look where you're going. You'd be amazed how many never learn." }], do: [{ rel: "hsCoach", by: 7 }, { badge: "film", xp: 8 }] },
      { id: "sick", t: "I'm sick of it already.", then: [{ who: "hsCoach", t: "That was fast. Ball's over there." }], do: [{ rel: "hsCoach", by: 4 }, { persona: "loud", by: 6 }] },
      { id: "band", t: "Do I have to quit the band?", then: [{ who: "hsCoach", t: "God, no. I need somebody out there who can count." }], do: [{ rel: "hsCoach", by: 9 }] },
    ],
  },
  {
    id: "nba.hs.open-salt", insteadOf: "all.hs.open-coachkid", kind: "scene", stage: ["hs"], sport: "nba", from: "parent", place: "home", rank: 3,
    if: [{ origin: ["coachkid"] }, ...NEW],
    beats: [
      { who: "narrator", t: "On your kitchen table the salt is the point guard. It has been since you were five. The pepper never moves without the ball." },
      { who: "parent", t: "I won't be on the bench this year. I told them no. I'd like to find out what it's like to just sit there and watch you." },
    ],
    choices: [
      { id: "quarter", t: "You'll last a quarter.", then: [{ who: "parent", t: "I'll last a half. I'm bringing gum." }], do: [{ rel: "parent", by: 8 }] },
      { id: "yell", t: "Then who's going to yell at me?", then: [{ who: "parent", t: "There's a whole town for that. I'm going to clap once and see how it feels." }], do: [{ rel: "parent", by: 7 }, { persona: "loud", by: 3 }] },
      { id: "asked", t: "You could have asked me first.", then: [{ who: "parent", t: "I could have. I'm asking now. Is it all right?" }], do: [{ rel: "parent", by: 5 }, { persona: "me", by: 3 }] },
    ],
  },

  // (Nobody picked where he comes from: his play says what he is, later.)
  {
    id: "nba.hs.open-flyer", kind: "scene", stage: ["hs"], sport: "nba", from: "hsCoach", place: "gym", rank: 3,
    if: [{ origin: ["open"] }, ...NEW],
    beats: [
      { who: "narrator", t: "The schedule is taped to the gym door. Somebody has circled two dates in pen and written your number next to them." },
      { who: "hsCoach", t: "That's the lady from the diner. She asked me if you're any good. I told her to bring a cushion and find out." },
    ],
    choices: [
      { id: "really", t: "What do you really think?", then: [{ who: "hsCoach", t: "I think you're in here before I am, and I've got the key. The rest I'll know in a few weeks." }], do: [{ rel: "hsCoach", by: 8 }] },
      { id: "good", t: "You could have said yes.", then: [{ who: "hsCoach", t: "Then she'd expect it. Go get loose." }], do: [{ rel: "hsCoach", by: 4 }, { persona: "loud", by: 5 }] },
      { id: "cushion", t: "She'll need the cushion.", then: [{ who: "hsCoach", t: "Those bleachers are older than me. Everybody needs the cushion." }], do: [{ rel: "hsCoach", by: 6 }] },
    ],
  },
  {
    id: "nba.hs.first-offer", insteadOf: "all.hs.first-offer", kind: "scene", stage: ["hs"], sport: "nba", from: "parent", place: "home", rank: 3,
    // (Not on the night of a loss by twenty-five or more, as before.)
    if: [{ count: "offer", gte: 1 }, { noFact: "commit" }, { any: [{ last: "margin", gte: -24 }, { noFact: "game.loss", within: 0 }] }],
    beats: [
      { who: "narrator", t: "The car has been in the driveway for ten minutes. The engine's off. Neither of you has got out." },
      { who: "parent", t: "He said scholarship. He said it the way you'd say it's raining." },
    ],
    choices: [
      { id: "in", t: "We could go in.", then: [{ who: "parent", t: "In a minute. In there it turns into laundry and dinner." }], do: [{ rel: "parent", by: 10 }] },
      { id: "again", t: "Ask me again what he said.", then: [{ who: "narrator", t: "You tell it again from the start. It's better the second time." }], do: [{ rel: "parent", by: 9 }] },
      { id: "one", t: "It's one school.", if: [{ any: [{ noFlag: "sight" }, { count: "offer", lte: 1 }] }], then: [{ who: "parent", t: "It's one more than this car has ever had in it." }], do: [{ rel: "parent", by: -2 }, { persona: "loud", by: 4 }] },
      { id: "letter", t: "It's one letter.", if: [{ flag: "sight" }, { count: "offer", gte: 2 }], then: [{ who: "parent", t: "It's one more than this car has ever had in it." }], do: [{ rel: "parent", by: -2 }, { persona: "loud", by: 4 }] },
    ],
  },
  {
    id: "nba.hs.rival-roommate", insteadOf: "all.hs.rival-intro", kind: "text", stage: ["hs"], sport: "nba", from: "rival", rank: 3,
    if: [{ any: [{ count: "game.win", gte: 1 }, { count: "game.loss", gte: 1 }] }, { noFlag: "rival.met" }],
    beats: [
      { who: "rival", t: "this is {rival}. you don't know me" },
      { who: "rival", t: "they've got us at the same camp in june. same room" },
      { who: "rival", t: "so. do you snore" },
    ],
    choices: [
      { id: "for-now", t: "Loud", then: [{ who: "rival", t: "great. i talk. we'll be up all night" }], do: [{ rel: "rival", by: 6 }, { persona: "loud", by: 4 }, { flag: "rival.met", is: "respect" }] },
      { id: "congrats", t: "I'll bring you earplugs", then: [{ who: "rival", t: "no see i had a whole plan to not like you" }], do: [{ rel: "rival", by: 14 }, { persona: "loud", by: -5 }, { flag: "rival.met", is: "friend" }] },
      { id: "read", t: "Who gave you this number", then: [{ who: "rival", t: "ok. top bunk's mine then" }], do: [{ rel: "rival", by: -14 }, { flag: "rival.met", is: "cold" }] },
    ],
  },
  {
    id: "nba.hs.rival-card", insteadOf: "all.hs.rival-commits", kind: "text", stage: ["hs"], sport: "nba", from: "rival", rank: 2,
    if: [{ flag: "rival.met" }, { count: "offer", gte: 2 }, { noFact: "commit" }, { rel: "rival", gte: -5 }],
    beats: [
      { who: "rival", t: "{v:offer} called you too right" },
      { who: "rival", t: "did he say he's never seen anybody quite like you" },
    ],
    choices: [
      { id: "first", t: "Word for word", then: [{ who: "rival", t: "HE'S GOT A CARD. he's reading it off a card" }], do: [{ rel: "rival", by: 8 }, { flag: "speech.twice", is: true }] },
      { id: "take", t: "Are you going there?", then: [{ who: "rival", t: "asked him who plays in front of me and he started talking about the cafeteria" }], do: [{ rel: "rival", by: 4 }] },
      { id: "quiet", t: "I liked him", then: [{ who: "rival", t: "everybody likes him. that's the whole job" }], do: [{ rel: "rival", by: 2 }, { persona: "loud", by: -3 }] },
    ],
  },
  {
    id: "nba.hs.writer-notebook", insteadOf: "all.hs.writer-intro", kind: "interview", stage: ["hs"], sport: "nba", from: "writer", place: "tunnel", rank: 3, title: "{writer}, high school basketball",
    if: [{ any: [{ last: "grade", gte: 70 }, { fact: "stars", gte: 4 }] }, { any: [{ count: "game.win", gte: 1 }, { count: "game.loss", gte: 1 }] }],
    beats: [
      { who: "writer", t: "{writer}. I've got about forty of you in this notebook. Most of them tell me they just want to win, so I've stopped writing that down." },
      { who: "writer", t: "Give me one I don't have." },
    ],
    choices: [
      { id: "honest", t: "I count my dribbles. Out loud, if the gym's loud enough.", then: [{ who: "writer", t: "Huh. No, I don't have that one. I'll be straight with you from here on, good nights and bad." }], do: [{ rel: "writer", by: 14 }, { flag: "writer.trust", is: true }] },
      { id: "dodge", t: "I just want to win.", then: [{ who: "writer", t: "Page nine. Thanks for your time." }], do: [{ rel: "writer", by: -5 }, { persona: "loud", by: -3 }] },
      { id: "joke", t: "Ask me when I've had a bad one.", then: [{ who: "writer", t: "I'm always there for the bad ones." }], do: [{ rel: "writer", by: 4 }, { persona: "loud", by: 6 }, { flag: "writer.ask-later", is: true }] },
    ],
  },
  {
    id: "nba.hs.friend-books", insteadOf: "all.hs.friend-plan", kind: "scene", stage: ["hs"], sport: "nba", from: "friend", place: "gym", rank: 2,
    if: [{ rel: "friend", gte: 24 }, { count: "offer", gte: 1 }, { noFact: "commit" }],
    beats: [
      { who: "narrator", t: "{friend.first} is the last one in the gym again, shooting from the one spot he always misses from." },
      { who: "friend", t: "There's a school that'll take me if I pay for my own books. Nobody's ever going to put it on a hat." },
    ],
    choices: [
      { id: "not", t: "I'd wear the hat.", then: [{ who: "friend", t: "It's forty minutes up the road. You'd have to come see me play. I've seen you plenty." }], do: [{ rel: "friend", by: 14 }, { flag: "friend.path", is: "small" }] },
      { id: "ask", t: "I could say your name to somebody.", then: [{ who: "friend", t: "Say it if they ask. Don't make them ask." }], do: [{ rel: "friend", by: 6 }, { flag: "friend.path", is: "small" }] },
      { id: "real", t: "Take it.", then: [{ who: "friend", t: "I did. Tuesday. I wanted to hear if you'd say it." }], do: [{ rel: "friend", by: 9 }, { flag: "friend.path", is: "small" }] },
    ],
  },
  {
    id: "nba.hs.signing", insteadOf: "all.hs.signing", kind: "scene", stage: ["hs", "college"], sport: "nba", from: "parent", place: "stage", rank: 3, title: "Signing day",
    if: [{ fact: "commit", within: 2 }],
    beats: [
      { who: "narrator", t: "They've put the table at half court. {hsCoach} swept first. Nobody asked him to." },
      { who: "parent", t: "Not yet. My hands are shaking, and I'm the one filming." },
      { who: "narrator", t: "You sign for {v:commit}. The pen skips, so you do it twice." },
    ],
    choices: [
      { id: "thank", t: "Make {hsCoach} sit down next to you", then: [{ who: "hsCoach", t: "I've got nothing to sign." }, { who: "narrator", t: "He sits." }], do: [{ rel: "hsCoach", by: 12 }, { persona: "me", by: -6 }] },
      { id: "promise", t: "\"I'm not going there to sit.\"", then: [{ who: "parent", t: "They got that. All four of them got that." }], do: [{ persona: "loud", by: 10 }, { followers: 60 }, { flag: "said.no-backup", is: true }] },
      { id: "short", t: "\"Is there food?\"", then: [{ who: "narrator", t: "There is food. It's the only thing anybody quotes the next day." }], do: [{ persona: "loud", by: -5 }, { rel: "parent", by: 5 }] },
    ],
  },
];
