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

/** Careers made since the mends sign once, at signing day: the friend's table stops before the pen. */
const sight: Test = (n) => !!n.save.player.sight;
const signing: TaleLine[] = [dad("Well, they spelled your name right. I like this school already.", { mood: "proud", if: (n) => !n.save.player.sight })];
/** "Mom" or "Dad", as this career has it. */
const folk = (n: TaleNow) => n.tale.people["parent"]?.name ?? "Dad";
const read: TaleLine = see((n) => `${folk(n)} is trying to read it upside down from across the table.`, { if: (n) => !n.save.player.sight });
type End = "came" | "bags" | "away" | "stopped" | "left";
const goes = (end: End): TaleEffect[] => [
  { world: "friend.road", value: end },
  mark(`friend.${end}`),
  ...(end === "stopped" || end === "left" ? [{ silent: "friend", is: true } as const] : []),
];
const sign = (id: string, t: string, if_: Test, lines: TaleLine[], end: End, more: TaleEffect[] = []): TaleChoice => ({ id, t, if: if_, lines: [...lines, read, ...signing], do: [...more, ...goes(end)] });

const COME = "Come with me.";
const GO = "You should go where they want you.";
const SAY = "Just sign. Don't say anything.";
const nowhere = not(somewhere);

export const FIVE: Moment[] = [
  {
    // 1. The list
    id: "nfl.friend.the-list", thread: "friend.five", kind: "talk", when: "before-game", stage: ["hs"], place: "field", title: "The list",
    if: hs(0),
    do: [{ world: "begin" }],
    lines: [
      see((n) => `${names(n).first} is sitting on his helmet, writing the names of five colleges on his wrist tape.`),
      him("I'm doing them in alphabetical order, so nobody gets their feelings hurt.", { mood: "easy" }),
      him("You see the third row? That's four college coaches, and they're all here for you. One of them talked to me! He needed the bathroom.", { mood: "easy" }),
      him("So if anybody asks who you like playing with, can you say my name? Just one time. You don't even have to mean it."),
    ],
    choices: [
      { id: "promise", t: "Yeah, I'll say your name.", lines: [him((n) => `Okay, it's ${names(n).last}. ${names(n).spell}, tell them that part. ${names(n).wrong}`)], do: [...nearer(1), mark("friend.promised")] },
      { id: "earn", t: "Nah, make them ask about you.", lines: [him("That IS the plan. It's been the plan since freshman year."), him("It's just going kind of slow, is all.")], do: [mark("friend.told-to-earn")] },
      { id: "joke", t: "I'll tell them about the bathroom.", lines: [him("Hey, he said I gave great directions.", { mood: "easy" }), see("He laughs, and then he waits a second to see if you'll say anything else.")], do: [mark("friend.joked")] },
    ],
  },
  {
    // 2. Anybody else
    id: "nfl.friend.anybody-else", thread: "friend.five", kind: "phone", when: "after-game", stage: ["hs"], place: "field", title: (n) => names(n).dunn,
    if: hs(1),
    lines: [
      dunn((n) => { const l = lineWords(n.last?.stats); return `Hi, this is ${names(n).dunn}, I was in the third row. ${l ? `${l}, right? I wrote it down.` : "I watched you all night."} I'll be back ${W(n).short ? "for rivalry night" : "for game three"}.`; }),
      dunn("Let me ask you something. Is there anybody else on that team I should be looking at?"),
      see((n) => `${names(n).first}, two yards away, just stopped to untie his shoe. It's taking him a really long time.`),
      see((n) => `${names(n).first} doesn't look up, but he shakes his head at you. Not after tonight.`, { if: badNight }),
    ],
    choices: [
      ...either("name", promised, {
        t: "Tell him about your friend.",
        lines: [
          { who: "you", t: (n) => `Yeah. Number ${W(n).tale?.num ?? ""}, ${names(n).last}. You should really watch him.` },
          dunn("Is that the loud one? I could hear him from up there."),
          dunn("Okay, send me his film. Just be careful, son. If you two come as a pair, people are going to talk about you as a pair."),
          see("You hang up."),
          him("Who was that? Was that anybody?"),
          see("He's still working on that shoe."),
          him("I shook my head at you! I was terrible tonight, and you still told him?", { if: badNight, group: "after" }),
          him((n) => `You said my name! You even said it right, with the ${names(n).key}!`, { if: not(badNight), group: "after", mood: "proud" }),
          him("Thanks, though. Seriously.", { if: badNight, mood: "hurt" }),
        ],
      }, [...nearer(2), { world: "friend.star" }, mark("friend.named")], [...nearer(1), { world: "friend.star" }, mark("friend.named")]),
      ...either("tape", promised, {
        t: "Just watch the film. You'll see.",
        lines: [dunn("Fair enough. I'll do that."), him("No, that was good. That's what a pro would say. I would've said that too, probably."), see("He finally gets the shoe off. Then he just puts it back on.")],
      }, [...nearer(-1), mark("friend.unsaid")], [mark("friend.kept-out")]),
      ...either("credit", promised, {
        t: "I make everybody out there look good.",
        lines: [dunn("Ha! I like that. I'm going to use that."), see((n) => `${names(n).first} ties his shoe and walks off without waiting for you.`)],
      }, [...nearer(-3), { followers: 6 }, mark("friend.took-credit")], [...nearer(-2), { followers: 6 }, mark("friend.took-credit")]),
    ],
  },
  {
    // 3. The house + 1
    id: "nfl.friend.house", thread: "friend.five", kind: "phone", when: "between", stage: ["hs"], title: (n) => `${names(n).last.toUpperCase()} HOUSE + 1`,
    if: hs(1, has("friend.named", "friend.took-credit", "friend.unsaid", "friend.kept-out")),
    lines: [
      mom("A COLLEGE COACH CALLED OUR HOUSE", { if: has("friend.named") }),
      mom("I HUNG UP ON HIM. I THOUGHT IT WAS THE CABLE COMPANY", { if: has("friend.named") }),
      him("MOM", { if: has("friend.named") }),
      mom("HE CALLED BACK. VERY NICE MAN", { if: has("friend.named") }),
      mom("YOU EAT HERE SUNDAY", { if: has("friend.named") }),
      mom((n) => `${names(n).given.toUpperCase()} SAYS HE'S NOT HUNGRY TONIGHT`, { if: has("friend.took-credit") }),
      mom("THAT BOY IS ALWAYS HUNGRY", { if: has("friend.took-credit") }),
      mom("WHAT DID YOU TWO DO", { if: has("friend.took-credit") }),
      see((n) => `It says ${names(n).first} saw it. He doesn't answer either of you.`, { if: has("friend.took-credit") }),
      see((n) => `${names(n).first} sends a clip of himself.`, { if: has("friend.unsaid", "friend.kept-out") }),
      him("ok look at this", { if: has("friend.unsaid", "friend.kept-out") }),
      him("no but LOOK at it", { if: has("friend.unsaid", "friend.kept-out") }),
      him("nobody else was filming. you saw me though right. you were right there", { if: has("friend.unsaid", "friend.kept-out") }),
      mom("I SAW IT. OK I WAS IN THE CAR. BUT I HEARD THE YELLING", { if: has("friend.unsaid", "friend.kept-out") }),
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
      see("It's a screenshot of his own name on the page. He circled it about fourteen times.", { if: (n) => stars(n) > 2 }),
      him((n) => `${starsWord(stars(n))}. look at that half. the half was all me`, { if: (n) => stars(n) % 1 === 0.5, group: "stars" }),
      him((n) => `${starsWord(stars(n))}. no more half. i kind of liked the half, not gonna lie`, { if: (n) => stars(n) > 2, group: "stars" }),
      him((n) => `${starsShown(W(n).hs!.stars)} stars for you. come on. get more, i'm telling people i know you`, { group: "stars" }),
    ],
  },
  {
    // 5. Saturday
    id: "nfl.friend.saturday", thread: "friend.five", kind: "talk", when: "before-game", short: "between", stage: ["hs"], place: "field", title: "Saturday",
    if: hs(2),
    do: [{ world: "saturday" }],
    lines: [
      see((n) => `${names(n).first} is sitting on the bleachers, looking at his wrist tape. Two of the five schools are crossed off now.`),
      him("Okay, so, big news. A coach is driving down here Saturday. For ME. It's four hours, and he's bringing his own cones!", { if: near(2), mood: "proud" }),
      him("You've got to come work out with me. You know how I get by myself. I'll start talking to the cones.", { if: near(2) }),
      see("He sees you coming and puts his hand in his pocket. Then your phone buzzes.", { if: cold }),
      mom((n) => `A COACH IS COMING SATURDAY TO SEE ${names(n).given.toUpperCase()}. HE WON'T ASK YOU TO COME SO I'M ASKING YOU`, { if: cold }),
      see("Your phone buzzes while he's still talking.", { if: near(2) }),
      see("Then it buzzes again.", { if: cold }),
      coach((n) => `${school(saturdaySchool(W(n)) ?? "").name} wants you up there this Saturday for an official visit. I'd go, son. They're not going to ask you twice.`),
    ],
    choices: [
      {
        id: "stay", t: "Stay and work out with him.",
        lines: [
          see((n) => `Saturday morning there's just you two, a man with a clipboard, and his cones. ${names(n).first} has the best forty minutes of his life.`),
          him("Did you see that? I didn't talk to a single cone!", { mood: "proud" }),
          see((n) => `${school(saturdaySchool(W(n)) ?? "").name} gave your visit to somebody else, and they pulled their offer for this year.`),
        ],
        do: [...nearer(2), { world: "friend.star" }, { world: "saturday.stay" }, mark("friend.stayed")],
      },
      {
        id: "go", t: "Go on the visit.",
        lines: [
          see("The recruiting page has a picture of you on their field, in their colors. Late that night you get two texts."),
          him("the coach left halfway through my workout", { mood: "hurt" }),
          him("are they allowed to do that? just leave in the middle of a person", { mood: "hurt" }),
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
      see((n) => `You're both on the bench when a phone rings, and it's ${names(n).first}'s. He stares at it, and then he puts it on speaker.`),
      dunn((n) => `Hi, is this ${names(n).last}? With ${names(n).aKey}, right? I'd love to get you up here for a visit, if you're interested.`),
      see((n) => `The call's over, and ${names(n).first} doesn't say anything. That's never happened before.`),
      him((n) => `He said the ${names(n).key}. Did you hear that? He got the ${names(n).key} right!`, { mood: "proud" }),
      him("Wait, they want you too. Could that be, like, OUR school?", { if: (n) => !!W(n).tale?.dunn && !!W(n).hs?.offers.includes(W(n).tale!.dunn!) }),
    ],
    choices: [
      { id: "mom", t: "Go tell your mom! Right now!", lines: [see("He's already running. He comes back for his helmet, and then he takes off again.")], do: [...nearer(2), mark("friend.glad")] },
      { id: "about-time", t: "About time somebody asked you.", lines: [him("I know, right?"), him("Slow plan, though. I told you it was a plan.", { mood: "easy" })], do: [...nearer(1), mark("friend.saw-it-coming")] },
      { id: "for-me", t: "He only saw you because he came for me.", lines: [see((n) => `${names(n).first} looks at his phone for a second and puts it in his bag.`), him("Yeah. I mean, yeah, probably.", { mood: "hurt" }), see("He goes on the visit by himself. He never tells you how it went.")], do: [...nearer(-2), mark("friend.made-it-yours")] },
    ],
  },
  {
    // 6. The turn: not his night
    id: "nfl.friend.nothing-on-the-tape", thread: "friend.five", kind: "talk", when: "after-game", stage: ["hs"], place: "field", title: "Nothing on the tape",
    if: hs(3, not(hisNight)),
    do: [{ world: "friend.sit", value: 0 }],
    lines: [
      coach((n) => `Listen up. ${names(n).tre.last} is starting in ${names(n).last}'s spot on Friday. The scouts asked to see him, so they're going to see him.`),
      see((n) => `Practice is over. ${names(n).first} is taping his wrist, and he isn't talking. He didn't write anything on the tape.`),
      see("Down at the other end, the sophomore is still running sprints. He's really fast."),
    ],
    choices: [
      { id: "bat", t: "Tell Coach you play better with your friend.", lines: [coach("I make the lineup, not you."), coach("Fine. He gets the first series. After that it's the kid, and I don't want to hear any more about it.")], do: [...nearer(2), { trust: -4 }, { world: "friend.sit", value: 1 }, mark("friend.went-to-bat")] },
      { id: "late", t: "Stay and work with him till dark.", lines: [see("You two stay out there until somebody shuts the lights off on you."), him((n) => `${names(n).tre.first}'s really fast, man.`), him("And I'm really loud. I thought that would count for more.")], do: [...nearer(1), mark("friend.stayed-late")] },
      { id: "fast", t: "The new kid's fast, though.", lines: [him("Yeah. I saw.", { mood: "hurt" }), see("He doesn't say anything else the whole way home.")], do: [...nearer(-2), mark("friend.new-kid")] },
    ],
  },
  {
    // 7. Four minutes
    id: "nfl.friend.four-minutes", thread: "friend.five", kind: "phone", when: "after-game", stage: ["hs"], title: (n) => (close(n) >= 2 ? names(n).first : names(n).mom),
    if: hs(4),
    lines: [
      see((n) => `${names(n).first} sent you a video. It's four minutes of your best plays, and he's yelling over all of it. One play in the middle isn't you.`, { if: near(5) }),
      him("ok that one's me. i made the video so i get to be in it", { if: near(5), mood: "easy" }),
      mom("HE WAS UP UNTIL 3 MAKING THAT. PLEASE TELL HIM IT'S GOOD", { if: near(5) }),
      him("one more friday. then you're famous and i'm the guy who knew you", { if: all(near(2), not(near(5))) }),
      him("i'm going to be so annoying about it", { if: all(near(2), not(near(5))) }),
      mom("SENIOR NIGHT IS FRIDAY. ARE YOU TWO WALKING OUT TOGETHER? HE WON'T TELL ME", { if: cold }),
    ],
  },
  {
    // 8. Senior night
    id: "nfl.friend.senior-night", thread: "friend.five", kind: "moment", when: "before-game", stage: ["hs"], place: "tunnel", title: "Senior night",
    if: hs(4),
    lines: [
      see("You walk out side by side. He grabs your wrist and turns it over. He's written five schools on your tape, too.", { if: near(5) }),
      him("I did yours in alphabetical order, too.", { if: near(5), mood: "proud" }),
      see("He walks out a step behind you. Right at the end he bumps your shoulder pad with his.", { if: all(near(2), not(near(5))) }),
      him("Don't get weird on me. It's just the last one ever, that's all.", { if: all(near(2), not(near(5))) }),
      see((n) => `He walks out with ${names(n).tre.first}. He looks over at you one time.`, { if: cold }),
      see((n) => `In the stands: ${folk(n)}, and ${names(n).mom} with a big sign that says ${names(n).last.toUpperCase()}. She underlined the ${names(n).key}.`, { if: near(2), group: "stands" }),
      see((n) => `Up in the stands, ${folk(n)} is already standing.`, { group: "stands" }),
    ],
  },
  {
    // 9. The table
    id: "nfl.friend.the-table", thread: "friend.five", must: true, lapses: ["say.own", "say.no", "say.claps"], kind: "talk", when: "event", stage: ["hs"], place: "field", title: "The table",
    if: all(signed, road("")),
    lines: [
      see((n) => `They put a folding table on the fifty-yard line. You've got the pen, and ${folk(n)} is next to you.`, { if: not(sight) }),
      see((n) => `They put a folding table on the fifty-yard line. Somebody went to find a pen. ${folk(n)} is next to you.`, { if: sight }),
      see((n) => `${names(n).first} is at the other end of the table. He's got his own paper to sign.`, { if: somewhere }),
      him((n) => `I'm going to ${friendAt(n)}! It's four hours from you. I looked it up both ways, in case it was shorter coming back.`, { if: somewhere, mood: "proud" }),
      see((n) => `${names(n).first} is standing in the back, behind the cameras.`, { if: nowhere }),
      him("Come on, sign it. Don't look at me, look at the paper! I'm fine. I'm going to be fine all day.", { if: all(nowhere, not(sight)), mood: "hurt" }),
      him(() => "Go sit down, man. Don't look at me, they're all waiting for you! I'm fine. I'm going to be fine all day.", { if: all(nowhere, sight), mood: "hurt" }),
    ],
    choices: [
      sign("come.close", COME, all(somewhere, near(5)), [see("He folds his own paper in half."), him("Good. Four hours was way too far anyway.", { mood: "proud" })], "came"),
      sign("come.bags", COME, all(nowhere, near(5)), [him("Come with you? They don't even want me up there."), dad("They don't know him yet, that's all."), him("Okay. I can carry your bags. I'm really good with bags.", { mood: "easy" })], "bags"),
      sign("come.own", COME, all(somewhere, near(3), not(near(5))), [him("Now you ask me? Come on, man."), him("I've got my own school. They asked me first.")], "away"),
      sign("come.no", COME, all(somewhere, not(near(3))), [him("We don't even talk anymore, and now you want me to come with you?", { mood: "hurt" }), him("I've got my own school.")], "stopped"),
      sign("come.what", COME, all(nowhere, not(near(5))), [him("Come with you and do what? Carry your stuff?", { mood: "hurt" }), see("Nobody at the table knows what to say.")], "left"),
      sign("go.own", GO, all(somewhere, near(2)), [him("I am! That's the nicest way anybody ever told me to get lost.")], "away", nearer(1)),
      sign("go.no", GO, all(somewhere, cold), [him("Yeah. I was going to. You don't have to tell me.", { mood: "hurt" })], "stopped", nearer(1)),
      sign("go.nobody", GO, nowhere, [him("Nobody wants me, man. You know that. You could've just said so.", { mood: "hurt" })], "left"),
      sign("say.own", SAY, all(somewhere, near(3)), [see("He signs his own. He doesn't look up.")], "away"),
      sign("say.no", SAY, all(somewhere, not(near(3))), [see("He signs his own. He doesn't look up.")], "stopped"),
      sign("say.claps", SAY, nowhere, [see("Your friend starts clapping. He's the first one in the whole place.")], "left"),
    ],
  },
  {
    // 10. Alphabetical: the same bus
    id: "nfl.friend.same-bus", thread: "friend.five", must: true, kind: "moment", when: "event", stage: ["hs", "college"], place: "bus", title: "Same bus", end: "same-bus",
    if: has("friend.came", "friend.bags"),
    lines: [
      see((n) => `It's summer, and you're on the bus to college. ${names(n).first} is in the seat next to you, writing on his wrist.`),
      him("I'm writing down five things I'm going to do up there. In alphabetical order, obviously."),
      see('He shows you. The first one is "Be quiet." He already crossed it off.'),
      him("I thought about it, and it wasn't going to happen.", { mood: "easy" }),
    ],
  },
  {
    // 10. Saturdays
    id: "nfl.friend.saturdays", thread: "friend.five", must: true, kind: "phone", when: "between", stage: ["college"], title: (n) => names(n).first, end: "saturdays",
    if: all(has("friend.away"), (n) => n.games >= 1 || (W(n).col?.years ?? 0) > 0),
    lines: [
      him((n) => `${lineWords(n.last?.stats ?? W(n).tale?.last?.stats)}. i'm keeping track of all of them, somebody has to`, { if: (n) => playedLately(n), group: "line" }),
      him("you didn't get in today. i'm keeping track of that too, don't worry", { group: "line" }),
      see("He sends a picture of his wrist tape. It has your number on it."),
      mom("WE HAD HIS GAME ON THE TV AND YOURS ON MY PHONE. DON'T TELL HIM, BUT I LOOKED AT THE PHONE A LOT"),
    ],
  },
  {
    // 10. Read
    id: "nfl.friend.read", thread: "friend.five", must: true, kind: "phone", when: "between", stage: ["college"], title: (n) => names(n).first, end: "read",
    if: all(has("friend.stopped", "friend.left"), (n) => n.games >= 1 || (W(n).col?.years ?? 0) > 0),
    lines: [
      { who: "you", t: "hey. played today" },
      see("A little later it says Read under it."),
      see("He doesn't write back."),
      mom("HE WORKS AT HIS UNCLE'S NOW. HE SAYS HE'S DONE WITH FOOTBALL", { if: has("friend.left") }),
      mom("HE WATCHED YOUR GAME THOUGH. HE'LL NEVER TELL YOU", { if: has("friend.left") }),
      mom("HE PLAYED TODAY TOO. HE WON'T SEND YOU THE SCORE", { if: has("friend.stopped") }),
      mom("SO I'M GOING TO SEND YOU THE SCORE", { if: has("friend.stopped") }),
    ],
  },
];

/** The last game anybody read was one of this season's, and there is something to say about it. */
function playedLately(n: TaleNow): boolean {
  const w = W(n), last = w.tale?.last, g = w.col?.run.games.filter((x) => x.res).at(-1);
  return !!last && !!g && g.vs.name === last.vs && g.res?.line !== "Did not play" && lineWords(last.stats) !== "";
}
