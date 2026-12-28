/**
 * Career · Football, the new story: the rival. Emory Tull plays the player's own position and is in his recruiting class. He is friendly, he is
 * helpful, he is always there first, and he has always brought two of whatever it is. Nobody can say whether he means it, and that includes him.
 *
 * In the world he is the man at the player's spot at his first school (college.ts), so who starts is decided by the football and nothing else.
 * He takes one thing in a career, and only one the player really lost: his place, an honor, or his team (`tull.took`).
 */
import type { Moment, TaleLine, TaleNow, Test } from "../../tale/types";
import { school } from "../world/schools";
import { rivalSchool } from "./doors";
import { rivalIn } from "./friend";
import { hadTheNight } from "./call";
import { all, any, calm, emory, fact, has, him, mark, names, not, onTeam, pros, road, saw, see, silent, starts, tull, tullAhead, tullHere, W, week, year } from "./read";

const r = (n: TaleNow) => rivalIn(W(n));
const college: Test = (n) => W(n).stage === "college";
const pro: Test = (n) => W(n).stage === "pro";
const inLeague: Test = (n) => { const w = W(n), g = r(n); return !!g && !g.done && g.at.stage === "pro" && !!w.pro?.league.players.some((x) => x.id === g.id && x.t >= 0); };
const elsewhere: Test = (n) => inLeague(n) && r(n)!.at.ab !== W(n).pro!.league.teams[W(n).pro!.t]?.ab;
const first = (group: string, ...lines: TaleLine[]) => lines.map((l) => ({ ...l, group }));
const echo = (m: string, l: TaleLine): TaleLine => ({ ...l, if: l.if ? all(has(m), l.if) : has(m) });
const me = (n: TaleNow) => n.save.player.first;
const nearerTo = (close: number, respect = 0) => [...(close ? [{ close: "tull", by: close } as const] : []), ...(respect ? [{ respect: "tull", by: respect } as const] : [])];
const SPOT: Record<string, string> = { QB: "quarterback", RB: "running back", WR: "receiver", TE: "tight end", EDGE: "edge rusher", LB: "linebacker", CB: "cornerback", S: "safety" };
const spot = (n: TaleNow) => SPOT[n.save.player.pos] ?? "man";
/** The college season that has just ended: his years there are done or being decided, and it brought him no honor. */
const passedOver: Test = (n) => {
  const w = W(n), col = w.col;
  return !!col && w.stage === "college" && col.phase === "offseason" && col.run.gs >= 4 && !n.save.facts.some((x) => ["allconf", "allamerican", "award"].includes(x.k) && x.s === col.run.year);
};
const honor = (n: TaleNow) => `All-conference ${spot(n)}`;
/** Where he and the player went in the draft: the pick numbers, when both were called. */
const picks = (n: TaleNow) => {
  const night = W(n).night ?? [];
  return { his: night.find((x) => x.name === names(n).rival.name)?.pick, mine: night.find((x) => x.me)?.pick };
};
const both: Test = (n) => !!picks(n).his && !!picks(n).mine;

export const RIVAL_MOMENTS: Moment[] = [
  {
    id: "nfl.tull.two-coffees", thread: "tull.college", kind: "talk", when: "event", stage: ["college"], place: "office", title: "Two coffees",
    // (After move-in day, the shared coach's: first the hallway, then the position room.)
    if: all(tullHere, (n) => year(n) === 0 && week(n) <= 2 && (!!n.tale.seen["all.promise.move-in"] || !n.tale.people["promiser"])),
    lines: [
      see("You thought you'd be the first one in the position room, but there's a guy at the table already, with two coffees."),
      emory((n) => `Hello! You're ${me(n)}, aren't you? I'm Emory. We play the same position, so I thought this could get awkward, and I'd better come early and say hi.`),
      emory("I had to guess how you take your coffee. Did I get it right?"),
      see("He did. Exactly right."),
      emory("Oh, and I moved your things to the locker by the door. They'd put you under the vent, and it blows on you all day. I've got that one now. I don't mind, I brought a sweater.", { mood: "easy" }),
      him((n) => `I don't trust that guy. He already knew my name, and he knew it's with the ${names(n).key}. Nobody ever knows about the ${names(n).key}!`, { if: all(road("came", "bags"), not(silent)) }),
    ],
    choices: [
      { id: "thanks", t: "Thanks. I owe you one.", lines: [emory("Oh, you really don't. It's nice of you to say, though.")], do: [...nearerTo(1), mark("tull.owed")] },
      { id: "how", t: "How'd you know how I take it?", lines: [emory("I asked around at your old school. Is that strange? People were very helpful about it.")], do: [...nearerTo(0, 1), mark("tull.asked-how")] },
      { id: "own", t: "No thanks, I'll get my own.", lines: [emory("Of course, no, that's fine. The machine's down the hall. It only takes exact change, though."), see("There's a little stack of coins next to the second cup. It's exactly enough.")], do: [...nearerTo(-1, 1), mark("tull.exact-change")] },
    ],
  },
  {
    id: "nfl.tull.the-notebook", thread: "tull.college", kind: "talk", when: "between", stage: ["college"], place: "locker", title: "The second notebook",
    if: all(tullHere, saw("nfl.tull.two-coffees", 4), (n) => year(n) === 0 && week(n) >= 2, not(has("tull.took")), calm()),
    lines: [
      see("There's a notebook on your chair with your name on it, in very neat handwriting. It's not yours."),
      emory("It's every call they've put in since camp, and what they actually want when they say it. I was copying mine out anyway, so I made you one."),
      ...first("who",
        emory("You're the one starting, so you'll need it more than I do. I'd just be reading it on the bench.", { if: starts }),
        emory("They've got me ahead of you right now, and it didn't seem right that I'd have better notes, too.", { if: tullAhead }),
        emory("Neither of us is playing much, are we? I thought we could at least be the two who know everything."),
      ),
      emory("Can I ask you something? They promised me a real shot by week six. Did they promise you that too? They did? The same week? Oh dear.", { if: (n) => !!W(n).hs?.promise[W(n).col?.ab ?? ""] }),
    ],
    choices: [
      { id: "use", t: "Thanks. I'll use it.", lines: [see("Every page of it is right. On page nine he has put a small question mark in pencil, and he never says what it's for.")], do: [...nearerTo(1), mark("tull.used")] },
      { id: "check", t: "Check it against your own notes first.", lines: [see("One call is different from what you have, so you ask him about it."), emory("Oh no, is it? They changed that one this morning. I was just coming to tell you, honestly.")], do: [...nearerTo(-1, 1), mark("tull.checked")] },
      { id: "back", t: "Fix his mistakes and give it back.", lines: [see("You find four things he had wrong and write them in. The next day there are two new pens on your chair.")], do: [...nearerTo(1, 1), mark("tull.wrote-back")] },
    ],
  },
  {
    id: "nfl.tull.the-short-meeting", thread: "tull.took", kind: "talk", when: "between", stage: ["college"], place: "locker", title: "A short meeting",
    if: all(tullAhead, saw("nfl.tull.two-coffees", 3), not(has("tull.took")), any(fact("benched", 5), (n) => week(n) >= 5)),
    do: [mark("tull.took"), mark("tull.took-the-spot")],
    lines: [
      emory("They picked me to start. They told me ten minutes ago, and I didn't want you to find out from the sheet on the wall."),
      emory("I did say I'd have picked you. They sort of laughed, and then the meeting was over."),
      ...first("echo",
        echo("tull.used", see("You think about that question mark on page nine.")),
        echo("tull.checked", emory("You were right to check my notes that time, by the way. I would have, if it was me.")),
        echo("tull.wrote-back", emory("Those four mistakes you fixed in my notebook? They asked me about two of them today. I'd have gotten them wrong.")),
      ),
      emory("So one of us did get his shot in week six. I feel awful that it's me. Well, no. I feel a bit awful.", { if: fact("promise.broken", 12) }),
      see("He has two towels over his arm. He holds one out to you."),
    ],
    choices: [
      { id: "hand", t: "Shake his hand. \"You earned it.\"", lines: [emory("Do you think so? I hope so. Thank you, that's really decent of you."), see("He looks at his hand for a moment afterwards.")], do: [...nearerTo(2, 1)] },
      { id: "knew", t: "Did you know before today?", lines: [emory("I knew it was close. I did tell you it was close! In August, when I brought the coffee. Maybe I didn't say it loud enough.")], do: [...nearerTo(-2), mark("tull.accused")] },
      { id: "back", t: "Enjoy it. I'm taking it back.", lines: [emory("I know you will. I haven't slept all week because of you."), emory("I'd hurry, though, if I were you. I really do mean that nicely.")], do: [...nearerTo(0, 2), mark("tull.taking-it-back")] },
    ],
  },
  {
    id: "nfl.tull.the-list", thread: "tull.college", kind: "talk", when: "between", stage: ["college"], place: "office", title: "A list, in case",
    if: all(tullHere, starts, not(has("tull.took")), saw("nfl.tull.two-coffees", 10), (n) => W(n).col!.phase === "offseason" || (year(n) >= 1 && week(n) >= 9), calm()),
    lines: [
      emory((n) => `I think I've found another school. ${school(rivalSchool(W(n))).name}. They need a ${spot(n)}, and I'd get to play. I haven't told anybody yet, I wanted you to know first.`),
      emory("I made you a list too, of schools with a spot open and who to call. You won't need it! It's only in case, so don't open it unless you have to."),
      see("He's holding two envelopes. The one with his own name on it is a lot thinner."),
    ],
    choices: [
      { id: "keep", t: "Thanks, man. I'll hang on to it.", lines: [see("It's pretty heavy for a list.")], do: [...nearerTo(1), mark("tull.kept-the-envelope"), { world: "tull.leaves" }] },
      { id: "bin", t: "Keep it. I won't need it.", lines: [emory("No, I don't think you will either. I'll throw it out, then. I'll throw it out later.")], do: [...nearerTo(0, 2), { world: "tull.leaves" }] },
      { id: "stay", t: "You should stay. It's better with you here.", lines: [emory("Really? Nobody's ever asked me to stay anywhere before. I don't know what to do with my face."), see("He goes anyway. He leaves you his stack of coins for the coffee machine.")], do: [...nearerTo(3), mark("tull.asked-to-stay"), { world: "tull.leaves" }] },
    ],
  },
  {
    id: "nfl.tull.the-honor", thread: "tull.took", kind: "phone", when: "between", stage: ["college"], title: "Emory Tull",
    if: all(college, passedOver, (n) => !!W(n).tale?.rivalGone && year(n) >= 1, not(has("tull.took")), saw("nfl.tull.the-list", 3)),
    do: [mark("tull.took"), mark("tull.took-the-honor"), { world: "tull.award", value: "Named to the all-conference team" }],
    lines: [
      see((n) => `The list comes out at noon. ${honor(n)}: Emory Tull, ${r(n)?.at.team ?? ""}. You read it all the way down, and you're not on it.`),
      emory("Hello, it's Emory. They've made a mistake, it should have been you. I've written them a letter about it, and I sent you a copy."),
      see("He really did. It's a good letter. All your numbers are in it, and they're all correct."),
      emory("They wrote back already. They're not going to change it. I'm glad I sent it, though, I'd have felt sick otherwise."),
    ],
    choices: [
      { id: "deserve", t: "You had the better year. You earned it.", lines: [emory("My schedule was a lot easier than yours. Thank you, though. I'm going to read that again before bed.")], do: [...nearerTo(2, 1)] },
      { id: "why", t: "Why would you send me a copy?", lines: [emory("Well, so you'd know I did it. That sounds worse now that I've typed it.")], do: [...nearerTo(-1, 1)] },
      { id: "nothing", t: "Don't answer him.", lines: [see("An hour later he sends you the letter again, in case the first one didn't come through.")], do: [...nearerTo(-2)] },
    ],
  },
  {
    id: "nfl.tull.brown-jacket", thread: "tull.pro", kind: "talk", when: "between", stage: ["predraft"], place: "tunnel", title: "The man in the brown jacket",
    // (Not where chapter 1 plays: it has its own Tull, and these weeks are full.)
    if: (n) => W(n).stage === "predraft" && !W(n).tale?.arcade && !!r(n) && !r(n)!.done,
    lines: [
      see("A hotel hallway with eleven doors, and a team behind every one. Emory is coming out of the room you're about to go into. He's holding two bottles of water."),
      emory("Listen, the man in the brown jacket is going to ask which teammate you'd cut. He asks everybody. I think he just wants to see how long it takes you."),
      emory("I said me. I panicked."),
    ],
    choices: [
      { id: "how-long", t: "How long did it take you?", lines: [emory("No time at all! Was that good? It might have been too fast. Now I'm worried it was too fast."), see("The door opens. They're ready for you.")], do: [...nearerTo(1, 1)] },
      { id: "his", t: "I'd say you too.", lines: [emory("Ha! Well, then he'll hear it twice today. Here, take a water.", { mood: "easy" })], do: [...nearerTo(1)] },
      { id: "why", t: "Why are you telling me this?", lines: [emory("The boy before me told me, and it helped a lot. So I thought I should tell whoever came next.")], do: [...nearerTo(0, 1)] },
    ],
  },
  {
    id: "nfl.tull.four-minutes", thread: "tull.pro", kind: "phone", when: "event", stage: ["pro"], title: "Emory Tull", must: true,
    // (Chapter 1 tells the night itself where it played: call.ts.)
    if: all(pro, not(hadTheNight), (n) => n.games === 0 && pros(n) === 0 && !!r(n), any(fact("draft.pick", 6), fact("draft.undrafted", 6))),
    lines: [
      ...first("order",
        emory((n) => `Hello, it's me. ${picks(n).his! < picks(n).mine! ? "They took me before you" : "They took you before me"}! I'd made a chart and I had us the other way around. I was so sure about that chart.`, { if: both }),
        emory((n) => `They took me. The ${r(n)!.at.team}. I told them they should be calling you too, and I made sure they wrote your number down. Did they call?`, { if: all(inLeague, fact("draft.undrafted", 6)) }),
        emory("Nobody called me, but that's all right. They keep showing you on TV. I turned it up so my whole street can hear.", { if: all((n) => !!r(n)!.done, fact("draft.pick", 6)) }),
        emory("So nobody picked either of us. I'd bought two cakes, one for each of us. Now I'm just sitting here looking at them."),
      ),
      ...first("next",
        emory("One tip for your first day. Your new building has a second door, by the loading dock. Use that one, the front is full of cameras.", { if: all(fact("draft.pick", 6), inLeague) }),
        emory("I've got some other news. I start a job on Monday, in an office, working for a team. They even let me choose which one. I'll be able to tell you things!", { if: (n) => !!r(n)!.done }),
      ),
    ],
    choices: [
      { id: "congrats", t: "Congratulations, Emory.", lines: [emory("Congratulations to you too! I'd typed that already, and then yours came in first. So now it looks like I'm copying you.")], do: [...nearerTo(1)] },
      { id: "door", t: "How do you know about their doors?", if: all(fact("draft.pick", 6), inLeague), lines: [emory("I drove over and looked. I looked at all the teams' doors, to be safe. It was a long week.")], do: [...nearerTo(0, 1)] },
      { id: "read", t: "Leave him on read.", lines: [emory("No rush! I can see you've read it. I'm not saying that to pressure you.")], do: [...nearerTo(-1)] },
    ],
  },
  {
    id: "nfl.tull.your-number", thread: "tull.took", kind: "phone", when: "between", stage: ["pro"], title: "Emory Tull",
    if: all(pro, not(has("tull.took")), inLeague, (n) => { const w = W(n), c = w.tale?.club, now = w.pro!.league.teams[w.pro!.t]?.ab; return !!c && c !== now && r(n)!.at.ab !== c; }, any(fact("cut", 8), fact("trade", 8), fact("team", 8))),
    do: [mark("tull.took"), mark("tull.took-the-team"), { world: "tull.team" }],
    lines: [
      emory((n) => `I'd rather you heard this from me. The ${W(n).pro!.league.teams.find((x) => x.ab === W(n).tale?.club)?.n ?? "old team"} just signed me. I'm sitting in your old position room right now.`),
      emory("They tried to give me your locker, and it felt wrong, so I asked for the one next to it."),
      emory("You left a pair of gloves here, did you know? They fit me. I've put them somewhere safe."),
    ],
    choices: [
      { id: "keep", t: "You can keep the gloves.", lines: [emory("Are you sure? They're much nicer than mine. I'll take good care of them, I promise.")], do: [...nearerTo(2, 1), mark("tull.kept-the-gloves")] },
      { id: "send", t: "Send them back, please.", lines: [see("They come the next morning, wrapped in tissue paper. There are two pairs in the box.")], do: [...nearerTo(0, 1)] },
      { id: "wait", t: "Were you waiting for me to leave?", lines: [emory("No! No. Not for you to leave, I'd never want that."), emory("I mean, I did have my phone on. I have to be honest about that.")], do: [...nearerTo(-1, 2)] },
    ],
  },
  {
    id: "nfl.tull.the-lean", thread: "tull.pro", kind: "phone", when: "between", stage: ["pro"], title: "Emory Tull",
    if: all(pro, onTeam, (n) => pros(n) >= 1 && !!r(n), saw("nfl.tull.four-minutes", 6), calm(4)),
    lines: [
      emory("This is a bit awkward. You lean before the snap when the play's coming your way. It's about an inch. I found eleven clips of it, and I've just sent them all to you."),
      ...first("where",
        emory((n) => `I'm afraid all of us on the ${r(n)!.at.team} know about it. I asked them not to use it until I'd told you, and they gave me till Sunday.`, { if: elsewhere }),
        emory("Everybody here in the building has noticed it. We sort of drew straws over who'd tell you.", { if: inLeague }),
        emory("The office where I work has a folder on it, with your name on the front. I'm not supposed to tell you there's a folder."),
      ),
      see("You watch all eleven. He's right, you do lean."),
      ...first("echo",
        echo("tull.exact-change", see("Under the last clip he has written down how to fix it. It works the first time you try it.")),
        echo("tull.owed", see("You still owe him one, from the first day. He doesn't bring it up.")),
        echo("tull.asked-how", see("You wonder who he asked for the clips. He probably just asked them nicely.")),
      ),
    ],
    choices: [
      { id: "fix", t: "I'll fix it. Thank you, man.", lines: [emory("Oh, it's nothing. I'd want somebody to tell me. Please, if you ever see anything, tell me.")], do: [...nearerTo(2)] },
      { id: "who", t: "Who else did you tell?", lines: [emory("Only you, I swear. Well, I practiced it on my mother first. She doesn't watch football.")], do: [...nearerTo(0, 2)] },
      { id: "watch", t: "Send him a clip of himself.", lines: [see("He blinks with both eyes right before he goes. It takes you most of the night to find it."), emory("You watched all that film of me? Nobody's ever done that for me. Thank you!"), emory("Wait, is it both eyes? Every time?")], do: [...nearerTo(2, 3), mark("tull.both-eyes")] },
    ],
  },
  {
    id: "nfl.tull.two-crutches", thread: "tull.setback", kind: "talk", when: "between", stage: ["college", "pro"], place: "training", title: "Two of everything",
    if: all((n) => !!r(n), saw("nfl.tull.two-coffees", 4), fact("injury", 4), calm(2)),
    lines: [
      see("You're in the treatment room when somebody knocks on the door. Then he knocks again, exactly the same way."),
      emory("Oh, I'm so sorry. I had one of those, and I kept the ice machine. It's in my car if you want it. You can keep it as long as you like, I've got another one at home."),
      emory("And please don't look it up online. I did that for you, all night, and it's boring and you're going to be fine."),
      emory("They're giving me your reps while you're out. I said yes before they asked, so it would sound friendlier. Did that work?", { if: tullHere, mood: "easy" }),
    ],
    choices: [
      { id: "sit", t: "You want to sit down for a bit?", lines: [see("There's only one chair, and you're in it. So he stands there with nothing in his hands, and he stays for an hour.")], do: [...nearerTo(2), mark("tull.one-chair")] },
      { id: "reps", t: "Have fun with my reps.", if: tullHere, lines: [emory("I won't have any fun, I promise. And you'll get them back exactly how you left them.")], do: [...nearerTo(-1, 1)] },
      { id: "why", t: "Why do you always bring two of everything?", lines: [emory("In case somebody needs the other one. Doesn't everybody do that?"), see("He really wants to know.")], do: [...nearerTo(1, 1), mark("tull.asked-why-two")] },
    ],
  },
  {
    id: "nfl.tull.seventeen", thread: "tull.pro", kind: "talk", when: "between", stage: ["pro"], place: "stage", title: "Seventeen",
    if: all(pro, onTeam, (n) => pros(n) >= 3 && !!r(n), saw("nfl.tull.the-lean", 4), calm(4)),
    lines: [
      see("A charity dinner at a round table. There's a card with your name on it, and the card next to it has Emory's. Somebody must have asked for that."),
      emory("Can I tell you something? When I was seventeen, four coaches came to our house, and every one of them spent the evening asking me about you."),
      emory((n) => `I got so curious. I thought, I have to go and see this person for myself. That's honestly the whole reason I picked ${school(W(n).hist.find((h) => h.stage === "college")?.ab ?? "").name}. I never told my parents that.`),
      ...first("echo",
        echo("tull.asked-why-two", emory("You asked me once why I bring two of everything. I think it's because nobody's ever sorry to see you if you've brought them a coffee.")),
        echo("tull.kept-the-envelope", emory("Did you ever open that envelope I gave you? No? It was only one page. I put blank paper in so it wouldn't look like I hadn't tried.")),
        echo("tull.asked-to-stay", emory("You asked me to stay that time, remember? I tell people that story a lot. When I tell it, I stay.")),
        echo("tull.taking-it-back", emory("When you said you were taking your job back, I was so scared that I slept four hours a night for a year. I got really good, though. So thank you.")),
        echo("tull.accused", emory("You asked me once if I knew they'd pick me. I've thought about it a lot since. I think I did know, and that's why I brought the towels. I'm sorry.")),
      ),
    ],
    choices: [
      { id: "close", t: "So? How's it look up close?", lines: [emory("You get up early and you eat a lot of chicken. I thought there'd be more to it!"), emory("I could have done that at home. I'm glad I didn't, though.", { mood: "easy" })], do: [...nearerTo(2, 2)] },
      { id: "mean", t: "Did you mean any of it? The coffee and all that?", lines: [emory("I don't always know. At first I was just scared of you, I think. But I bought that coffee every day for a year, and after a while I did like doing it.")], do: [...nearerTo(2, 1)] },
      { id: "table", t: "Swap the card and sit somewhere else.", lines: [see("Later you look over. He has put your card back where it was, and he's talking to whoever's on the other side of your empty chair.")], do: [...nearerTo(-3), mark("tull.swapped-the-card")] },
    ],
  },

  // ---- the end: one of three
  {
    id: "nfl.tull.end-friend", thread: "tull.end", kind: "talk", when: "event", stage: ["retired"], place: "locker", title: "One coffee", end: "friend",
    if: (n) => tull(n).close >= 6,
    lines: [
      see("You come in early to clear out your locker, so nobody will be there. Emory's there, with one coffee."),
      emory("I only brought one. I got all the way to the car with two and I went back in. I thought we might share. Is that odd?"),
      ...first("echo",
        echo("tull.both-eyes", emory("I still blink, you know. Eleven years I've worked on it. Nobody else ever told me, they just used it against me!", { if: (n) => pros(n) >= 11 })),
        echo("tull.both-eyes", emory("I still blink, you know. I never could get rid of it. Nobody else ever told me, they just used it against me!")),
        echo("tull.kept-the-gloves", see("He's wearing your old gloves. He puts his hands behind his back when he sees you looking.")),
        echo("tull.one-chair", see("There's one chair in the room. You both tell the other one to take it, and nobody does.")),
        echo("tull.took-the-spot", emory("I took your job once, back in school. I'd wanted it so badly, and then I didn't even enjoy it. I've always wanted to tell you that.")),
      ),
      see("You drink half and pass it back. It's made the way he likes it. In all these years you never asked him how he takes it."),
    ],
  },
  {
    id: "nfl.tull.end-honest", thread: "tull.end", kind: "phone", when: "event", stage: ["retired"], title: "Emory Tull", end: "honest",
    if: (n) => tull(n).close < 6 && tull(n).respect >= 6,
    lines: [
      emory("Hello, it's Emory. I've gone and added up both our careers, season by season, side by side. I'll send it to you, but can I tell you how it comes out first?"),
      ...first("took",
        echo("tull.took-the-spot", emory("I did have the job for a while, but you had it for longer. I counted it three different ways, hoping.", { if: (n) => pros(n) >= 4 })),
        echo("tull.took-the-honor", emory("I still have that plaque, the one that should have been yours. I see it every morning. I know I should send it to you, and I don't think I'm going to.")),
        echo("tull.took-the-team", emory("Your old team was better when they had you. I asked them, and then I asked again, in case they were only being polite.")),
      ),
      emory("You had the better career. It isn't very close, either. I checked it twice, because I'd really hoped it would be."),
      emory("And all those nice things I said over the years, I meant about half of them. I think you could always tell which half. I'm sorry about the rest."),
    ],
  },
  {
    id: "nfl.tull.end-stranger", thread: "tull.end", kind: "headline", when: "event", stage: ["retired"], title: "From the same class", end: "stranger",
    if: (n) => tull(n).close < 6 && tull(n).respect < 6,
    lines: [
      see((n) => `There's a long story about you in the paper back home. Near the end they talk to a man named Emory Tull, who played your position and started the same year as you at ${school(W(n).hist.find((h) => h.stage === "college")?.ab ?? "").name}.`),
      see("\"Oh, we were friendly,\" he says. \"I always tried to make sure he had what he needed. I don't think he liked me much, and I can't really blame him. I'd have liked to get to know him, though. He was so good.\""),
      see("There's a photo with it. It's the position room, your first week, with two coffees on the table. You don't remember anybody taking it.", { if: not(has("tull.swapped-the-card")), group: "end" }),
      see("There's a photo with it, from that dinner. It's a round table with your name on a card, and nobody in the chair.", { group: "end" }),
    ],
  },
];

