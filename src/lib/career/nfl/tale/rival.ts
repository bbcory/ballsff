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
    if: all(tullHere, (n) => year(n) === 0 && week(n) <= 2),
    lines: [
      see("You're the first one into the position room. You're the second one. There's somebody at the table, and two coffees on it."),
      emory((n) => `You're ${me(n)}. I'm Emory. Same position, same class. I thought one of us should be nice about it, so I came early.`),
      emory("I guessed on the coffee. Is it right?"),
      see("It's right."),
      emory("I moved your things to the locker by the door. The one they gave you is under the vent. I've taken that one. I don't mind the cold.", { mood: "easy" }),
      him((n) => `I don't trust him. He knew my name. He spelled it with the ${names(n).key}.`, { if: all(road("came", "bags"), not(silent)) }),
    ],
    choices: [
      { id: "thanks", t: "Thanks. I owe you one.", lines: [emory("You don't. But it's nice to hear.")], do: [...nearerTo(1), mark("tull.owed")] },
      { id: "how", t: "How did you know how I take it?", lines: [emory("I asked. People tell you nearly anything if you ask them nicely.")], do: [...nearerTo(0, 1), mark("tull.asked-how")] },
      { id: "own", t: "I'll get my own.", lines: [emory("Of course. The machine only takes exact change."), see("There's a small stack of coins next to the second cup. It's exact.")], do: [...nearerTo(-1, 1), mark("tull.exact-change")] },
    ],
  },
  {
    id: "nfl.tull.the-notebook", thread: "tull.college", kind: "talk", when: "between", stage: ["college"], place: "locker", title: "The second notebook",
    if: all(tullHere, saw("nfl.tull.two-coffees", 4), (n) => year(n) === 0 && week(n) >= 2, not(has("tull.took")), calm()),
    lines: [
      see("A notebook on your chair. Your name is on it, in somebody else's very neat handwriting."),
      emory("That's all of it. Every call they've put in since camp, and what they really want when they say it. I was writing mine out anyway, so I did it twice."),
      ...first("who",
        emory("You're starting. So you should have it. It would be a waste on my shelf.", { if: starts }),
        emory("They like me for it at the moment. That can change by Thursday. You should have what I have.", { if: tullAhead }),
        emory("Neither of us is playing much. We may as well not play much and know everything."),
      ),
      emory("They told me I'd get a real shot by week six. Did they tell you that? The same week, even? That's funny.", { if: (n) => !!W(n).hs?.promise[W(n).col?.ab ?? ""] }),
    ],
    choices: [
      { id: "use", t: "Use it.", lines: [see("Every page of it is right. On page nine there's a small question mark in pencil, and nothing under it.")], do: [...nearerTo(1), mark("tull.used")] },
      { id: "check", t: "Check it against your own first.", lines: [see("One call is different. You ask him."), emory("Oh. They changed that one this morning. I was on my way to tell you.")], do: [...nearerTo(-1, 1), mark("tull.checked")] },
      { id: "back", t: "Write him something back.", lines: [see("You fill in what he had wrong. Four things. The next day there are two pens on your chair.")], do: [...nearerTo(1, 1), mark("tull.wrote-back")] },
    ],
  },
  {
    id: "nfl.tull.the-short-meeting", thread: "tull.took", kind: "talk", when: "between", stage: ["college"], place: "locker", title: "A short meeting",
    if: all(tullAhead, saw("nfl.tull.two-coffees", 3), not(has("tull.took")), any(fact("benched", 5), (n) => week(n) >= 5)),
    do: [mark("tull.took"), mark("tull.took-the-spot")],
    lines: [
      emory("They've gone with me. They told me ten minutes ago. I wanted you to hear it from a person and not off the wall."),
      emory("I said I'd have picked you. It was a short meeting."),
      ...first("echo",
        echo("tull.used", see("You think about page nine.")),
        echo("tull.checked", emory("You were right to check. I'd have checked.")),
        echo("tull.wrote-back", emory("The four things you wrote in my book. They asked me about two of them.")),
      ),
      emory("Week six came for one of us, then. They did say.", { if: fact("promise.broken", 12) }),
      see("He has two towels over his arm. He holds one out."),
    ],
    choices: [
      { id: "hand", t: "Shake his hand. He earned it.", lines: [emory("I'd like to think so. Thank you."), see("He looks at his hand for a moment afterwards.")], do: [...nearerTo(2, 1), mark("tull.shook-hands")] },
      { id: "knew", t: "Did you know before today?", lines: [emory("I knew it was close. I told you it was close. I told you in August, with the coffee.")], do: [...nearerTo(-2), mark("tull.accused")] },
      { id: "back", t: "I'm taking it back.", lines: [emory("I know. I'd hurry."), emory("I mean that nicely.")], do: [...nearerTo(0, 2), mark("tull.taking-it-back")] },
    ],
  },
  {
    id: "nfl.tull.the-list", thread: "tull.college", kind: "talk", when: "between", stage: ["college"], place: "office", title: "A list, in case",
    if: all(tullHere, starts, not(has("tull.took")), saw("nfl.tull.two-coffees", 10), (n) => W(n).col!.phase === "offseason" || (year(n) >= 1 && week(n) >= 9), calm()),
    lines: [
      emory((n) => `I've found somewhere. ${school(rivalSchool(W(n))).name}. They need a ${spot(n)}, and I'd play. I wanted to tell you before I told them.`),
      emory("I made you a list as well. Schools, who's leaving, who to ring. It's only in case. Don't open it until you need it."),
      see("Two envelopes. The other one has his own name on it. It's thinner."),
    ],
    choices: [
      { id: "keep", t: "Keep the envelope.", lines: [see("It's heavier than a list ought to be.")], do: [...nearerTo(1), mark("tull.kept-the-envelope"), { world: "tull.leaves" }] },
      { id: "bin", t: "Give it back. I won't need it.", lines: [emory("No. I don't think you will either.")], do: [...nearerTo(0, 2), mark("tull.gave-it-back"), { world: "tull.leaves" }] },
      { id: "stay", t: "Stay. It's better with you here.", lines: [emory("You're the first person who's asked me that. Anywhere."), see("He goes all the same. He leaves you the coins for the machine.")], do: [...nearerTo(3), mark("tull.asked-to-stay"), { world: "tull.leaves" }] },
    ],
  },
  {
    id: "nfl.tull.the-honor", thread: "tull.took", kind: "phone", when: "between", stage: ["college"], title: "Emory Tull",
    if: all(college, passedOver, (n) => !!W(n).tale?.rivalGone && year(n) >= 1, not(has("tull.took")), saw("nfl.tull.the-list", 3)),
    do: [mark("tull.took"), mark("tull.took-the-honor"), { world: "tull.award", value: "Named to the all-conference team" }],
    lines: [
      see((n) => `The list goes up at noon. ${honor(n)}: Emory Tull, ${r(n)?.at.team ?? ""}. You read it as far as the end, and then again from the top.`),
      emory("They've made a mistake. I've written to them to say so. I copied you in."),
      see("He has. It's a good letter. It has your numbers in it, and they're right."),
      emory("They won't change it. But I wanted there to be a letter."),
    ],
    choices: [
      { id: "deserve", t: "You had the better year.", lines: [emory("I had the easier schedule. But thank you. I'm going to read that again later.")], do: [...nearerTo(2, 1), mark("tull.better-year")] },
      { id: "why", t: "Why would you copy me in?", lines: [emory("So you'd know I had.")], do: [...nearerTo(-1, 1), mark("tull.copied-in")] },
      { id: "nothing", t: "Don't answer.", lines: [see("An hour later he sends the letter again, in case it didn't come through.")], do: [...nearerTo(-2), mark("tull.no-answer")] },
    ],
  },
  {
    id: "nfl.tull.brown-jacket", thread: "tull.pro", kind: "talk", when: "between", stage: ["predraft"], place: "tunnel", title: "The man in the brown jacket",
    if: (n) => W(n).stage === "predraft" && !!r(n) && !r(n)!.done,
    lines: [
      see("A hotel corridor, eleven doors, a team behind every one. Emory is coming out of the one you're going into. He has two bottles of water."),
      emory("Brown jacket, on the left. He'll ask you which teammate you'd cut. He asks everybody. He doesn't want a name, he wants to see how long it takes."),
      emory("I said me."),
    ],
    choices: [
      { id: "how-long", t: "How long did it take you?", lines: [emory("No time at all."), see("The door opens before he can say if that was the right answer.")], do: [...nearerTo(1, 1), mark("tull.no-time-at-all")] },
      { id: "his", t: "I'd say you too.", lines: [emory("Oh, good. Then at least we agree.", { mood: "easy" })], do: [...nearerTo(1), mark("tull.said-him")] },
      { id: "why", t: "Why are you telling me?", lines: [emory("Somebody told me.")], do: [...nearerTo(0, 1), mark("tull.somebody-told-me")] },
    ],
  },
  {
    id: "nfl.tull.four-minutes", thread: "tull.pro", kind: "phone", when: "event", stage: ["pro"], title: "Emory Tull",
    if: all(pro, (n) => pros(n) === 0 && !!r(n), any(fact("draft.pick", 6), fact("draft.undrafted", 6))),
    lines: [
      ...first("order",
        emory((n) => `${picks(n).his! < picks(n).mine! ? "I've gone" : "I'm still waiting, and you've gone"}. I had us the other way round, on paper. I had it written down.`, { if: both }),
        emory((n) => `The ${r(n)!.at.team}. I'd told them they should ring you as well. I gave them the number.`, { if: all(inLeague, fact("draft.undrafted", 6)) }),
        emory("Nobody rang me. That's all right. I've had your name on the television since the second you were picked, and I turned it up.", { if: all((n) => !!r(n)!.done, fact("draft.pick", 6)) }),
        emory("Neither of us, then. I bought two cakes. I'm looking at them."),
      ),
      ...first("next",
        emory("Your new building has two doors. Use the one by the loading bay. The front one's all cameras on the first day.", { if: all(fact("draft.pick", 6), inLeague) }),
        emory("I start on Monday, by the way. Upstairs, in an office. They let me choose the team. I'll be able to tell you things.", { if: (n) => !!r(n)!.done }),
      ),
    ],
    choices: [
      { id: "congrats", t: "Congratulations, Emory.", lines: [emory("Congratulations. I'd typed that already. We must have sent it at the same time.")], do: [...nearerTo(1)] },
      { id: "door", t: "How do you know about the doors?", if: all(fact("draft.pick", 6), inLeague), lines: [emory("I went and looked. I went and looked at all of them.")], do: [...nearerTo(0, 1), mark("tull.looked-at-all-of-them")] },
      { id: "read", t: "Leave it on read.", lines: [emory("No rush.")], do: [...nearerTo(-1), mark("tull.no-rush")] },
    ],
  },
  {
    id: "nfl.tull.your-number", thread: "tull.took", kind: "phone", when: "between", stage: ["pro"], title: "Emory Tull",
    if: all(pro, not(has("tull.took")), inLeague, (n) => { const w = W(n), c = w.tale?.club, now = w.pro!.league.teams[w.pro!.t]?.ab; return !!c && c !== now && r(n)!.at.ab !== c; }, any(fact("cut", 8), fact("trade", 8), fact("team", 8))),
    do: [mark("tull.took"), mark("tull.took-the-team"), { world: "tull.team" }],
    lines: [
      emory((n) => `I'd rather you heard it from me. The ${W(n).pro!.league.teams.find((x) => x.ab === W(n).tale?.club)?.n ?? "old team"} have signed me. I'm in your old room.`),
      emory("They gave me your locker. I asked for the one next to it."),
      emory("You left a pair of gloves. I've got them. I've got a spare pair now, in fact."),
    ],
    choices: [
      { id: "keep", t: "Keep the gloves.", lines: [emory("I'll look after them. They're better than mine.")], do: [...nearerTo(2, 1), mark("tull.kept-the-gloves")] },
      { id: "send", t: "Send them back.", lines: [see("They come the next morning, overnight, in tissue paper. There are two pairs.")], do: [...nearerTo(0, 1), mark("tull.sent-the-gloves")] },
      { id: "wait", t: "Were you waiting for me to go?", lines: [emory("Not for you to go. No."), emory("I was waiting, though. I'll give you that.")], do: [...nearerTo(-1, 2), mark("tull.was-waiting")] },
    ],
  },
  {
    id: "nfl.tull.the-lean", thread: "tull.pro", kind: "phone", when: "between", stage: ["pro"], title: "Emory Tull",
    if: all(pro, onTeam, (n) => pros(n) >= 1 && !!r(n), saw("nfl.tull.four-minutes", 6), calm(4)),
    lines: [
      emory("You lean. Before the snap, when it's coming your way. An inch. I've got eleven clips of it. I've sent them."),
      ...first("where",
        emory((n) => `Everybody at the ${r(n)!.at.team} knows. I asked them not to use it until I'd told you.`, { if: elsewhere }),
        emory("We've all seen it in the building. Nobody wanted to be the one to say.", { if: inLeague }),
        emory("They have it upstairs, in a folder. The folder has your name on it. I'm not supposed to say there's a folder."),
      ),
      see("You watch the clips. He's right. It's an inch."),
      ...first("echo",
        echo("tull.exact-change", see("Beside the last clip he has written how to fix it. It's exact.")),
        echo("tull.owed", see("You owe him one. He hasn't mentioned it. You notice him not mentioning it.")),
        echo("tull.asked-how", see("You don't ask how he got them. He asked somebody nicely.")),
      ),
    ],
    choices: [
      { id: "fix", t: "Fix it. Say thank you.", lines: [emory("It's nothing. It's an inch.")], do: [...nearerTo(2), mark("tull.fixed-the-inch")] },
      { id: "who", t: "Who else did you tell?", lines: [emory("You first. Then nobody. I thought about the order quite a lot.")], do: [...nearerTo(0, 2), mark("tull.told-first")] },
      { id: "watch", t: "Send him one of his own.", lines: [see("He blinks. Right before he goes, both eyes. It takes you most of a night to find."), emory("Nobody has ever sent me anything back."), emory("Is it both eyes?")], do: [...nearerTo(2, 3), mark("tull.both-eyes")] },
    ],
  },
  {
    id: "nfl.tull.two-crutches", thread: "tull.setback", kind: "talk", when: "between", stage: ["college", "pro"], place: "training", title: "Two of everything",
    if: all((n) => !!r(n), saw("nfl.tull.two-coffees", 4), fact("injury", 4), calm(2)),
    lines: [
      see("The door of the treatment room. A knock, and then the same knock again, as if he'd brought a spare."),
      emory("I've had one of those. I kept the ice machine. It's in my car. There's another one at home, so there's no hurry."),
      emory("Don't read about it. I read about it for you. It's boring, and you'll be fine."),
      emory("I've told them I'll take your reps. They'd have asked me anyway. This way it sounds kind.", { if: tullHere, mood: "easy" }),
    ],
    choices: [
      { id: "sit", t: "Sit down for a bit.", lines: [see("He looks for the second chair. There's only one. He stands there for a while with nothing in his hands.")], do: [...nearerTo(2), mark("tull.one-chair")] },
      { id: "reps", t: "Enjoy my reps.", if: tullHere, lines: [emory("I'll keep them warm. I'll put them back where I found them.")], do: [...nearerTo(-1, 1), mark("tull.kept-warm")] },
      { id: "why", t: "Why do you always have two?", lines: [emory("In case somebody needs the other one."), see("He says it as if everybody did that.")], do: [...nearerTo(1, 1), mark("tull.asked-why-two")] },
    ],
  },
  {
    id: "nfl.tull.seventeen", thread: "tull.pro", kind: "talk", when: "between", stage: ["pro"], place: "stage", title: "Seventeen",
    if: all(pro, onTeam, (n) => pros(n) >= 3 && !!r(n), saw("nfl.tull.the-lean", 4), calm(4)),
    lines: [
      see("A charity dinner. Round tables, small forks. There's a card with your name on it, and next to it there's a card with his. You didn't ask for that. Somebody did."),
      emory("When I was seventeen four coaches came to my house. They were very polite. Every one of them asked me what I'd heard about you."),
      emory((n) => `So I thought, whoever that is, I'd like to see it up close. That's why I picked ${school(W(n).hist.find((h) => h.stage === "college")?.ab ?? "").name}. I didn't have anything else to go on.`),
      ...first("echo",
        echo("tull.asked-why-two", emory("You asked me why I always bring two. I'd never been anywhere by myself that somebody was pleased about.")),
        echo("tull.kept-the-envelope", emory("Did you ever open the envelope? No? It was one page. The rest was so it wouldn't look thin.")),
        echo("tull.asked-to-stay", emory("You asked me to stay, once. I've told that story to a lot of people. I tell it as if I did.")),
        echo("tull.taking-it-back", emory("You said you were taking it back. I slept four hours a night for a year. I've never thanked you for that.")),
        echo("tull.accused", emory("You asked me if I knew. I've thought about it since. I think I did. I think I brought the towels because I knew.")),
      ),
    ],
    choices: [
      { id: "close", t: "And? Now you've seen it up close.", lines: [emory("It's mostly getting up early."), emory("I could have done that at home.", { mood: "easy" })], do: [...nearerTo(2, 2), mark("tull.up-close")] },
      { id: "mean", t: "Did you mean any of it? The coffee?", lines: [emory("I've wondered. I bought it every day for a year. I think at some point that's the same thing.")], do: [...nearerTo(2, 1), mark("tull.meant-it")] },
      { id: "table", t: "Swap the card. Sit somewhere else.", lines: [see("You look over once. He has moved your card back to where it was, and he's talking to the empty chair's other neighbor.")], do: [...nearerTo(-3), mark("tull.swapped-the-card")] },
    ],
  },

  // ---- the end: one of three
  {
    id: "nfl.tull.end-friend", thread: "tull.end", kind: "talk", when: "event", stage: ["retired"], place: "locker", title: "One coffee", end: "friend",
    if: (n) => tull(n).close >= 6,
    lines: [
      see("You clear out your locker early, so nobody will be there. He's there. There's one coffee on the bench."),
      emory("I only brought the one. I thought we could see if we'd manage."),
      ...first("echo",
        echo("tull.both-eyes", emory("I still blink. Eleven years I tried. You're the only one who ever told me.", { if: (n) => pros(n) >= 11 })),
        echo("tull.both-eyes", emory("I still blink, you know. I never got rid of it. You're the only one who ever told me.")),
        echo("tull.kept-the-gloves", see("He's wearing your gloves. He sees you see it.")),
        echo("tull.one-chair", see("There's one chair. You both look at it. You both stay standing.")),
        echo("tull.took-the-spot", emory("I took your place once. I'd like you to know I didn't enjoy it as much as I'd planned.")),
      ),
      see("You drink half and pass it back. It's how he takes it, not how you do. In all this time you'd never asked."),
    ],
  },
  {
    id: "nfl.tull.end-honest", thread: "tull.end", kind: "phone", when: "event", stage: ["retired"], title: "Emory Tull", end: "honest",
    if: (n) => tull(n).close < 6 && tull(n).respect >= 5,
    lines: [
      emory("I've added it all up. Every season, side by side. I'd like to send it to you, but I'm going to tell you what it says first."),
      ...first("took",
        echo("tull.took-the-spot", emory("I had the job for a while and you had it longer. I've counted it three ways.", { if: (n) => pros(n) >= 4 })),
        echo("tull.took-the-honor", emory("I have one plaque that should say your name. I've looked at it every day. I'm not giving it back.")),
        echo("tull.took-the-team", emory("They were better with you. I asked them. I made them say it twice.")),
      ),
      emory("It says you. It isn't close. I'd have liked it to be closer."),
      emory("I meant about half of it, all those years. I'm telling you because I think you knew which half."),
    ],
  },
  {
    id: "nfl.tull.end-stranger", thread: "tull.end", kind: "headline", when: "event", stage: ["retired"], title: "From the same class", end: "stranger",
    if: (n) => tull(n).close < 6 && tull(n).respect < 5,
    lines: [
      see((n) => `A long piece about you in the paper back home. Near the end they've asked an Emory Tull, who played the same position and came in the same year at ${school(W(n).hist.find((h) => h.stage === "college")?.ab ?? "").name}.`),
      see('"We were friendly," he says. "I always made sure he had what he needed. I don\'t think he ever liked me much, and I don\'t blame him. He was very good. I\'d have liked to have known him."'),
      see("There's a photograph. It's the position room, your first week. Two coffees on a table. You don't remember anybody taking it.", { if: not(has("tull.swapped-the-card")), group: "end" }),
      see("There's a photograph, from a dinner. A round table, and a card with your name on it, and nobody in the chair.", { group: "end" }),
    ],
  },
];

