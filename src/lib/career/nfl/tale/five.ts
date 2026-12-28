/**
 * Career · Football, the new story: the first five games, ten scenes. The words are the script's. The scene numbers are the script's too.
 * A choice that does more when something else is true is two choices with the same words, and only one of them is ever there.
 */
import type { Moment, TaleChoice, TaleEffect, TaleLine, TaleNow, Test } from "../../tale/types";
import { starsShown } from "../world/hs";
import { school } from "../world/schools";
import { saturdaySchool } from "./doors";
import { all, close, dad, friendAt, has, him, lineWords, mark, mom, names, near, nearer, not, road, saw, says, see, somewhere, stars, starsWord, W } from "./read";

const coach = says("coach.hs");
const dunn = says("dunn");
// (The short school plays two of the five: what was written after the first four happens between them, and the fifth is the second.)
const reached = (n: TaleNow, games: number) => (!W(n).short ? n.games === games : games === 0 ? n.games === 0 : games >= 5 ? n.games === 2 : n.games === 1);
const hs = (games: number, ...t: Test[]): Test => all((n) => !!W(n).hs && reached(n, games), ...t);
const promised = has("friend.promised");
const together = (n: TaleNow) => n.last?.together ?? W(n).tale?.night?.how ?? "middling";
const badNight: Test = (n) => together(n) === "bad";
const hisNight: Test = (n) => together(n) === "big";
const cold = not(near(2));
const signed: Test = (n) => !!W(n).hs?.signed && W(n).stage === "hs";

/** One answer that does something else when `t` is true: the same words, and only one of the two is there. */
const either = (id: string, t: Test, c: Omit<TaleChoice, "id" | "if" | "do">, yes: TaleEffect[], no: TaleEffect[]): TaleChoice[] => [
  { ...c, id: `${id}.p`, if: t, do: yes },
  { ...c, id, if: not(t), do: no },
];

const signing: TaleLine[] = [dad("They spelled it right. That's a good school.", { mood: "proud" })];
/** "Mom" or "Dad", as this career has it. */
const folk = (n: TaleNow) => n.tale.people["parent"]?.name ?? "Dad";
const read: TaleLine = see((n) => `${folk(n)} reads it upside down, from across the table.`);
type End = "came" | "bags" | "away" | "stopped" | "left";
const goes = (end: End): TaleEffect[] => [
  { world: "friend.road", value: end },
  mark(`friend.${end}`),
  ...(end === "stopped" || end === "left" ? [{ silent: "friend", is: true } as const] : []),
];
const sign = (id: string, t: string, if_: Test, lines: TaleLine[], end: End, more: TaleEffect[] = []): TaleChoice => ({ id, t, if: if_, lines: [...lines, read, ...signing], do: [...more, ...goes(end)] });

const COME = "Come with me.";
const GO = "Go where they want you.";
const SAY = "Sign. Say nothing.";
const nowhere = not(somewhere);
/** Careers made since the mends sign once, at signing day: the friend's table stops before the pen. */
const sight: Test = (n) => !!n.save.player.sight;
const dry = (c: TaleChoice): TaleChoice[] => [
  { ...c, if: all(c.if!, not(sight)) },
  { ...c, id: `${c.id}.s`, t: c.t === SAY ? "Say nothing." : c.t, lines: c.lines!.slice(0, -2), if: all(c.if!, sight) },
];

export const FIVE: Moment[] = [
  {
    // 1. The list
    id: "nfl.friend.the-list", thread: "friend.five", kind: "talk", when: "before-game", stage: ["hs"], place: "field", title: "The list",
    if: hs(0),
    do: [{ world: "begin" }],
    lines: [
      see((n) => `${names(n).first} is sitting on his helmet, writing five schools on his wrist tape.`),
      him("Alphabetical, so nobody's feelings get hurt.", { mood: "easy" }),
      him("Third row. Four coaches, all here for you. One asked me where the bathroom was. I was very helpful.", { mood: "easy" }),
      him("If one asks who you like playing with, say my name. Once. You don't have to mean it."),
    ],
    choices: [
      { id: "promise", t: "I'll say it.", lines: [him((n) => `${names(n).last}. ${names(n).spell}. ${names(n).wrong}`)], do: [...nearer(1), mark("friend.promised")] },
      { id: "earn", t: "Make them ask you.", lines: [him("That's the plan. That's been the plan for four years."), him("It's a slow plan.")], do: [mark("friend.told-to-earn")] },
      { id: "joke", t: "I'll tell them about the bathroom.", lines: [him("That's my best film.", { mood: "easy" }), see("He laughs. He looks at you a second longer than the joke needs.")], do: [mark("friend.joked")] },
    ],
  },
  {
    // 2. Anybody else
    id: "nfl.friend.anybody-else", thread: "friend.five", kind: "phone", when: "after-game", stage: ["hs"], place: "field", title: (n) => names(n).dunn,
    if: hs(1),
    lines: [
      dunn((n) => { const l = lineWords(n.last?.stats); return `${names(n).dunn}. Third row. ${l ? `${l} tonight.` : "I saw you tonight."} I'll be back ${W(n).short ? "for rivalry night" : "for game three"}.`; }),
      dunn("Anybody else on that field I ought to be watching?"),
      see((n) => `${names(n).first}, two yards away, has stopped to untie a shoe. It is taking him a very long time.`),
      see((n) => `Without looking up, ${names(n).first} shakes his head once. Not tonight.`, { if: badNight }),
    ],
    choices: [
      ...either("name", promised, {
        t: "Give him the number, and the name.",
        lines: [
          { who: "you", t: (n) => `Number ${W(n).tale?.num ?? ""}. ${names(n).last}.` },
          dunn("The loud one?"),
          dunn("Send me his film. One piece of advice. Kids who come as a pair get talked about as a pair."),
          see("The call ends."),
          him("Who was that."),
          see("You don't answer. He is still on the shoe."),
          him("I shook my head. You saw me shake my head.", { if: badNight, group: "after" }),
          him((n) => `You said it. You said it with the ${names(n).key}.`, { if: not(badNight), group: "after", mood: "proud" }),
          him("Thank you.", { if: badNight, mood: "hurt" }),
        ],
      }, [...nearer(2), { world: "friend.star" }, mark("friend.named")], [...nearer(1), { world: "friend.star" }, mark("friend.named")]),
      ...either("tape", promised, {
        t: "Watch the tape. You'll see.",
        lines: [dunn("Fair enough."), him("Good answer. That's the professional answer. I'd have said that."), see("He gets the shoe off. He didn't need it off.")],
      }, [...nearer(-1), mark("friend.unsaid")], [mark("friend.kept-out")]),
      ...either("credit", promised, {
        t: "I make everybody out there look good.",
        lines: [dunn("I like that. I'm writing that down."), see((n) => `${names(n).first} puts the shoe back on. He ties it. He walks.`)],
      }, [...nearer(-3), { followers: 6 }, mark("friend.took-credit")], [...nearer(-2), { followers: 6 }, mark("friend.took-credit")]),
    ],
  },
  {
    // 3. The house + 1
    id: "nfl.friend.house", thread: "friend.five", kind: "phone", when: "between", stage: ["hs"], title: (n) => `${names(n).last.toUpperCase()} HOUSE + 1`,
    if: hs(1, has("friend.named", "friend.took-credit", "friend.unsaid", "friend.kept-out")),
    lines: [
      mom("A COACH CALLED THE HOUSE", { if: has("friend.named") }),
      mom("I HUNG UP. I THOUGHT IT WAS THE CABLE", { if: has("friend.named") }),
      him("mom", { if: has("friend.named") }),
      mom("HE CALLED BACK. HE HAS MANNERS", { if: has("friend.named") }),
      mom("YOU EAT HERE SUNDAY", { if: has("friend.named") }),
      mom((n) => `${names(n).given.toUpperCase()} SAYS HE IS NOT HUNGRY`, { if: has("friend.took-credit") }),
      mom("HE IS ALWAYS HUNGRY", { if: has("friend.took-credit") }),
      mom("WHAT HAPPENED", { if: has("friend.took-credit") }),
      see((n) => `Under it: seen by ${names(n).first}. He doesn't answer either of you.`, { if: has("friend.took-credit") }),
      see((n) => `${names(n).first} sends a clip of himself.`, { if: has("friend.unsaid", "friend.kept-out") }),
      him("look at this", { if: has("friend.unsaid", "friend.kept-out") }),
      him("LOOK at it", { if: has("friend.unsaid", "friend.kept-out") }),
      him("nobody was filming. you saw it though. you saw it right", { if: has("friend.unsaid", "friend.kept-out") }),
      mom("I SAW IT. I WAS IN THE CAR BUT I FELT IT", { if: has("friend.unsaid", "friend.kept-out") }),
    ],
  },
  {
    // 4. The half is the best part
    id: "nfl.friend.the-page", thread: "friend.five", kind: "headline", when: "after-game", stage: ["hs"], title: "The recruiting page",
    if: hs(2),
    lines: [
      see((n) => { const h = W(n).hs!, s = starsShown(h.stars), o = h.offers.length; return `${n.save.player.first} ${n.save.player.last}. ${s} stars, ${o === 0 ? "no offers yet" : `${o} offer${o === 1 ? "" : "s"}`}.`; }),
      see((n) => `Far down the same page, under "Others at ${W(n).hs!.team.name.replace(/ [^ ]+$/, "")}": ${names(n).last}.`),
    ],
  },
  {
    id: "nfl.friend.the-half", thread: "friend.five", kind: "phone", when: "between", stage: ["hs"], title: (n) => names(n).first,
    if: hs(2, near(2), saw("nfl.friend.the-page")),
    lines: [
      see("A screenshot of his own line, circled about fourteen times.", { if: (n) => stars(n) > 2 }),
      him((n) => `${starsWord(stars(n))}. the half is the best part. that's the part i did`, { if: (n) => stars(n) % 1 === 0.5, group: "stars" }),
      him((n) => `${starsWord(stars(n))}. there was a half in there for about a minute. i miss it. that was the part i did`, { if: (n) => stars(n) > 2, group: "stars" }),
      him((n) => `${starsShown(W(n).hs!.stars)} stars. you're embarrassing me. get more`, { group: "stars" }),
    ],
  },
  {
    // 5. Saturday
    id: "nfl.friend.saturday", thread: "friend.five", kind: "talk", when: "before-game", short: "between", stage: ["hs"], place: "field", title: "Saturday",
    if: hs(2),
    do: [{ world: "saturday" }],
    lines: [
      see((n) => `${names(n).first} is on the bottom row of the bleachers with his wrist out. Two of the five schools are crossed off.`),
      him("Okay. News. A coach is driving down Saturday. For me. Four hours. He's bringing his own cones.", { if: near(2), mood: "proud" }),
      him("I need you there. I'm no good alone. You know I'm no good alone, I talk to the cones.", { if: near(2) }),
      see("He sees you, and he puts the wrist in his pocket. Your phone goes.", { if: cold }),
      mom((n) => `A COACH IS COMING SATURDAY FOR ${names(n).given.toUpperCase()}. HE WILL NOT ASK YOU. I AM ASKING YOU`, { if: cold }),
      see("Your phone, at the same time:", { if: near(2) }),
      see("Then it goes again:", { if: cold }),
      coach((n) => `${school(saturdaySchool(W(n)) ?? "").name} wants you on campus Saturday. Official visit. They don't ask twice.`),
    ],
    choices: [
      {
        id: "stay", t: "Stay. Work out with him.",
        lines: [
          see((n) => `Saturday morning, an empty field, a man with a clipboard and a line of cones. ${names(n).first} runs the best forty minutes of his life.`),
          him("I didn't talk to one cone.", { mood: "proud" }),
          see((n) => `${school(saturdaySchool(W(n)) ?? "").name} gives your visit to somebody else, and its offer is gone for this year.`),
        ],
        do: [...nearer(2), { world: "friend.star" }, { world: "saturday.stay" }, mark("friend.stayed")],
      },
      {
        id: "go", t: "Go on the visit.",
        lines: [
          see("You, in their colors, on their field, on the recruiting page. Late that night, two messages."),
          him("he left at halftime of me", { mood: "hurt" }),
          him("is that a thing. can you leave at halftime of a person", { mood: "hurt" }),
        ],
        do: [...nearer(-1), { world: "saturday.go" }, mark("friend.went")],
      },
    ],
  },
  {
    // 6. The turn: his night
    id: "nfl.friend.his-night", thread: "friend.five", kind: "phone", when: "after-game", stage: ["hs"], place: "field", title: "On speaker",
    if: hs(3, hisNight),
    lines: [
      see((n) => `The bench, helmets off. A phone rings, and it's ${names(n).first}'s. He holds it out at arm's length, as if it were hot. He puts it on speaker.`),
      dunn((n) => `${names(n).last}? With ${names(n).aKey}? I'd like to talk about getting you up here for a visit.`),
      see((n) => `The call ends. For the first time in four years, ${names(n).first} has nothing to say.`),
      him((n) => `He said the ${names(n).key}.`, { mood: "proud" }),
      him("That's your school. Is that our school?", { if: (n) => !!W(n).tale?.dunn && !!W(n).hs?.offers.includes(W(n).tale!.dunn!) }),
    ],
    choices: [
      { id: "mom", t: "Go and get your mom. Tell her tonight.", lines: [see("He is already running. He comes back for his helmet. He runs again.")], do: [...nearer(2), mark("friend.glad")] },
      { id: "about-time", t: "About time somebody asked you.", lines: [him("Slow plan."), him("I told you it was a plan.", { mood: "easy" })], do: [...nearer(1), mark("friend.saw-it-coming")] },
      { id: "for-me", t: "He only saw you because he came for me.", lines: [see((n) => `${names(n).first} looks at the phone. He puts it in his bag.`), him("Yeah. Probably.", { mood: "hurt" }), see("He takes the visit alone. You never hear how it went.")], do: [...nearer(-2), mark("friend.made-it-yours")] },
    ],
  },
  {
    // 6. The turn: not his night
    id: "nfl.friend.nothing-on-the-tape", thread: "friend.five", kind: "talk", when: "after-game", stage: ["hs"], place: "field", title: "Nothing on the tape",
    if: hs(3, not(hisNight)),
    do: [{ world: "friend.sit", value: 0 }],
    lines: [
      coach((n) => `Friday: ${names(n).tre.last} starts in ${names(n).last}'s spot. The scouts asked to see him.`),
      see((n) => `The field after practice. ${names(n).first} is taping his wrist. He isn't talking. There is nothing written on the tape.`),
      see("At the far end, a sophomore is still running, and he is fast."),
    ],
    choices: [
      { id: "bat", t: "Go to your coach: play him. I'm better with him.", lines: [coach("That's not how this works."), coach("First series. He gets the first series.")], do: [...nearer(2), { trust: -4 }, { world: "friend.sit", value: 1 }, mark("friend.went-to-bat")] },
      { id: "late", t: "Say nothing. Stay, and work with him till the lights go off.", lines: [see("The two of you, alone on the field. It gets dark. Somewhere a switch is thrown."), him((n) => `${names(n).tre.first}'s fast.`), him("I'm loud. Turns out those aren't the same thing.")], do: [...nearer(1), mark("friend.stayed-late")] },
      { id: "fast", t: "The new kid's fast, though.", lines: [him("Yeah.", { mood: "hurt" }), see("That is all he says.")], do: [...nearer(-2), mark("friend.new-kid")] },
    ],
  },
  {
    // 7. Four minutes
    id: "nfl.friend.four-minutes", thread: "friend.five", kind: "phone", when: "after-game", stage: ["hs"], title: (n) => (close(n) >= 2 ? names(n).first : names(n).mom),
    if: hs(4),
    lines: [
      see((n) => `A video from ${names(n).first}. Four minutes of your best plays, with his voice over all of it. One play in the middle isn't yours.`, { if: near(5) }),
      him("that one's me. i'm in your tape. it's my tape too", { if: near(5), mood: "easy" }),
      mom("HE WAS UP UNTIL 3 MAKING THAT. TELL HIM IT IS GOOD", { if: near(5) }),
      him("one more friday. then you're famous and i knew you", { if: all(near(2), not(near(5))) }),
      him("i'm going to be so annoying about it", { if: all(near(2), not(near(5))) }),
      mom("SENIOR NIGHT IS FRIDAY. ARE YOU TWO WALKING OUT TOGETHER. HE WILL NOT SAY", { if: cold }),
    ],
  },
  {
    // 8. Senior night
    id: "nfl.friend.senior-night", thread: "friend.five", kind: "moment", when: "before-game", stage: ["hs"], place: "tunnel", title: "Senior night",
    if: hs(4),
    lines: [
      see("You walk out side by side. He takes your wrist and turns it over. He has written on your tape too: five schools.", { if: near(5) }),
      him("Alphabetical.", { if: near(5), mood: "proud" }),
      see("He walks out a step behind you. At the last moment he knocks your shoulder pad with his.", { if: all(near(2), not(near(5))) }),
      him("Don't be weird. It's only the last one.", { if: all(near(2), not(near(5))) }),
      see((n) => `He walks out with ${names(n).tre.first}. He looks over at you once. That is all.`, { if: cold }),
      see((n) => `In the stands: ${folk(n)}, and ${names(n).mom} holding a sign. It says ${names(n).last.toUpperCase()}. The ${names(n).key} is underlined.`, { if: near(2), group: "stands" }),
      see((n) => `In the stands, ${folk(n)} is standing already.`, { group: "stands" }),
    ],
  },
  {
    // 9. The table
    id: "nfl.friend.the-table", thread: "friend.five", must: true, lapses: ["say.own", "say.no", "say.claps", "say.own.s", "say.no.s", "say.claps.s"], kind: "talk", when: "event", stage: ["hs"], place: "field", title: "The table",
    if: all(signed, road("")),
    lines: [
      see((n) => `A folding table on the fifty-yard line. You have the pen. ${folk(n)} is beside you.`, { if: not(sight) }),
      see((n) => `A folding table on the fifty-yard line. Somebody has gone to find the pen. ${folk(n)} is beside you.`, { if: sight }),
      see((n) => `${names(n).first} is at the other end of the table with a paper of his own.`, { if: somewhere }),
      him((n) => `${friendAt(n)}. It's four hours from yours. I checked. Twice. In both directions, in case it was shorter one way.`, { if: somewhere, mood: "proud" }),
      see((n) => `${names(n).first} is standing behind the cameras.`, { if: nowhere }),
      him("Sign it. Don't look at me, sign it. I'm fine. I've got a very full day of being fine.", { if: all(nowhere, not(sight)), mood: "hurt" }),
      him("Sit down. Don't look at me, go and sit down. I'm fine. I've got a very full day of being fine.", { if: all(nowhere, sight), mood: "hurt" }),
    ],
    choices: [
      sign("come.close", COME, all(somewhere, near(5)), [see("He folds his own paper in half."), him("Four hours was too far anyway.", { mood: "proud" })], "came"),
      sign("come.bags", COME, all(nowhere, near(5)), [him("They don't want me up there."), dad("They don't know him yet."), him("I'll carry the bags. I'm good at bags.", { mood: "easy" })], "bags"),
      sign("come.own", COME, all(somewhere, near(3), not(near(5))), [him("You don't get to ask me that. Not now."), him("I've got my own.")], "away"),
      sign("come.no", COME, all(somewhere, not(near(3))), [him("You don't get to ask me that. Not now.", { mood: "hurt" }), him("I've got my own.")], "stopped"),
      sign("come.what", COME, all(nowhere, not(near(5))), [him("As what.", { mood: "hurt" }), see("Nobody answers.")], "left"),
      sign("go.own", GO, all(somewhere, near(2)), [him("That's the nicest way anybody's told me to leave.")], "away", nearer(1)),
      sign("go.no", GO, all(somewhere, cold), [him("That's the nicest way anybody's told me to leave.", { mood: "hurt" })], "stopped", nearer(1)),
      sign("go.nobody", GO, nowhere, [him("Nobody does. That's the part you're not saying.", { mood: "hurt" })], "left"),
      sign("say.own", SAY, all(somewhere, near(3)), [see("He signs his own. He doesn't look up.")], "away"),
      sign("say.no", SAY, all(somewhere, not(near(3))), [see("He signs his own. He doesn't look up.")], "stopped"),
      sign("say.claps", SAY, nowhere, [see("He claps. He is the first one to clap.")], "left"),
    ].flatMap(dry),
  },
  {
    // 10. Alphabetical: the same bus
    id: "nfl.friend.same-bus", thread: "friend.five", must: true, kind: "moment", when: "event", stage: ["hs", "college"], place: "bus", title: "Same bus", end: "same-bus",
    if: has("friend.came", "friend.bags"),
    lines: [
      see((n) => `Summer. A bus. ${names(n).first} is in the seat beside you, writing on his wrist.`),
      him("Five things I'm going to do up there. Alphabetical."),
      see('He shows you. The first one is "Be quiet". It is already crossed off.'),
      him("Wasn't going to happen.", { mood: "easy" }),
    ],
  },
  {
    // 10. Saturdays
    id: "nfl.friend.saturdays", thread: "friend.five", must: true, kind: "phone", when: "between", stage: ["college"], title: (n) => names(n).first, end: "saturdays",
    if: all(has("friend.away"), (n) => n.games >= 1 || (W(n).col?.years ?? 0) > 0),
    lines: [
      him((n) => `${lineWords(n.last?.stats ?? W(n).tale?.last?.stats)}. i'm keeping track. somebody should`, { if: (n) => playedLately(n), group: "line" }),
      him("you didn't get in. i'm keeping track of that too. somebody should", { group: "line" }),
      see("A photo: his wrist, taped. Your number is written on it."),
      mom("WE WATCHED YOURS ON THE PHONE AND HIS ON THE TELEVISION. DO NOT TELL HIM IT WAS THAT WAY ROUND"),
    ],
  },
  {
    // 10. Read
    id: "nfl.friend.read", thread: "friend.five", must: true, kind: "phone", when: "between", stage: ["college"], title: (n) => names(n).first, end: "read",
    if: all(has("friend.stopped", "friend.left"), (n) => n.games >= 1 || (W(n).col?.years ?? 0) > 0),
    lines: [
      { who: "you", t: "played today" },
      see("Under it, a little later: Read."),
      see("Nothing else."),
      mom("HE IS WORKING AT HIS UNCLES. HE SAYS HE IS DONE WITH IT", { if: has("friend.left") }),
      mom("HE WATCHED YOUR GAME. HE WILL NOT SAY SO", { if: has("friend.left") }),
      mom("HE PLAYED TODAY TOO. HE WILL NOT SEND YOU THE SCORE", { if: has("friend.stopped") }),
      mom("I AM SENDING YOU THE SCORE", { if: has("friend.stopped") }),
    ],
  },
];

/** The last game anybody read was one of this season's, and there is something to say about it. */
function playedLately(n: TaleNow): boolean {
  const w = W(n), last = w.tale?.last, g = w.col?.run.games.filter((x) => x.res).at(-1);
  return !!last && !!g && g.vs.name === last.vs && g.res?.line !== "Did not play" && lineWords(last.stats) !== "";
}
