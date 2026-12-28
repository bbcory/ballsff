/**
 * Career story · Basketball, part two: Tay, the friend from home. All lower case, and jokes where the worry is. Tay takes a
 * smaller road, and what you do decides which: still playing somewhere far away, coaching, or out of the game.
 * Tay is never described, so nothing here says he or she.
 */
import type { HoopsWorld } from "../world/state";
import type { Moment, Test } from "../../tale/types";
import {
  act, after, age, all, any, atMost, b, calm, close, coach, coachTrust, DAD, drafted, first, has, hall, mark, myClub, myRec, near, not, note, pick, proYears, say, seasonWord, seasons, since, starting, summer, TAY, talking,
  tays, W, week, year,
} from "./read";

/** 1st, 2nd, 3rd, 11th. */
const nth = (p: number) => `${p}${p % 100 > 10 && p % 100 < 14 ? "th" : (["th", "st", "nd", "rd"][p % 10] ?? "th")}`;
const T = "nba.tay";
const COLLEGE: Moment["stage"] = ["college"];
const PRO: Moment["stage"] = ["pro"];
const DONE: Moment["stage"] = ["retired"];
const cl = (n: Parameters<Test>[0]) => close(n, TAY);
const plays = mark("tay-plays"), coaches = mark("tay-coaches"), left = mark("tay-left");
const road = any(plays, coaches, left);
const nearTay = (by: number) => near(by, TAY);

// ---------------------------------------------------------------- where Tay goes

const oneLetter: Moment = {
  id: "nba.tay.one-letter", thread: T, kind: "talk", when: "between", stage: ["hs"], place: "gym",
  if: (n) => n.stage === "hs" && !!W(n).hs && ["top3", "sign", "signed"].includes(W(n).hs!.step) && !!n.tale.seen["nba.home.two"],
  lines: [
    act("Your gym, after hours. Coach Amos has given you ten minutes and is pretending to look for his keys. Tay has a letter in a back pocket and has sat on it twice."),
    tays("so i got one."),
    act("One. The envelope is thin. The school is two hours away, and its gym has a stage behind one basket."),
    ...first("film",
      tays("i went to that game by myself, you know. when you had film. i told people i was scouting. i liked saying it.", mark("went-to-film")),
      tays("that night in the top row was the best seat i ever had. they don't have a top row there. i asked.", mark("came-to-watch"))),
  ],
  choices: [
    pick("ask", "Ask your coach to make a call for Tay.", [act("He writes the name down slowly. \"I'll make one,\" he says. \"I had one saved up for you.\""), tays("what did you do. he called me \"chief\". is that good")], [nearTay(2), coach(-3), note("spent-the-call")]),
    pick("drive", "\"I'll drive you there. First day.\"", [tays("in what. you don't have a car"), tays("ok. in what though")], [nearTay(2), note("drove-tay")]),
    pick("fine", "\"You'll be great there.\"", [tays("yeah no totally"), act("Tay folds the letter along a line that wasn't there before.")], [nearTay(-1), note("said-youll-be-great")]),
  ],
};
const stage: Moment = {
  id: "nba.tay.the-stage", thread: T, kind: "phone", when: "between", stage: COLLEGE, title: "Tay calling",
  if: all((n) => since(n) <= 1 && week(n) >= 5 && week(n) <= 9, calm()),
  lines: [
    act("Eleven at night. You have a six o'clock lift."),
    tays("ok so somebody fell off the stage"),
    tays("mid play. just gone. we kept playing four on five and nobody said anything"),
    ...first("you",
      tays((n) => `anyway i saw you guys are ${myRec(n)}. i tell people i know you. they're like ok`, starting),
      tays((n) => `anyway i saw you guys are ${myRec(n)}. i look for you on the bench. you sit very straight`)),
    act("There is a little too long before the next joke."),
  ],
  choices: [
    pick("stay", "Stay on the phone.", [tays("it was me. i fell off the stage"), act("It takes forty minutes to get to the rest of it. You lift on three hours of sleep, and it shows.")], [nearTay(2), coach(-1), note("stayed-on")]),
    pick("tomorrow", "\"Call you tomorrow?\"", [tays("yes. go sleep. be tall"), act("You remember on Thursday.")], [nearTay(-1), note("call-you-tomorrow")]),
    pick("who", "\"Was it you?\"", [tays("..."), tays("the drummer was very nice about it. there was a drummer")], [nearTay(1), note("stayed-on")]),
  ],
};

// ---------------------------------------------------------------- the setback, and which road

const fork: Moment = {
  id: "nba.tay.third-row-of-the-bus", thread: T, kind: "talk", when: "between", stage: ["college", "predraft"], place: "bus",
  if: all((n) => !road(n) && (n.stage === "predraft" || week(n) >= 11 || year(n) >= 2), calm()),
  lines: [
    act("You took a bus to see Tay's last game of the season. The gym holds four hundred. Tay played six minutes, and dived for a ball that was already out."),
    act("Now it is the team bus, parked, heater on. The two of you are in the third row."),
    tays("coach says there's a spot for me next year if i want it. he said it to his clipboard."),
    ...first("thing",
      tays("you know what's dumb. i saw every one of their plays before they ran it. i was yelling them out. from the bench. the other bench asked me to stop.", (n) => cl(n) >= 3),
      tays("i can't tell if i'm bad or if i'm just here.", (n) => cl(n) >= 0),
      tays("i wasn't going to tell you. you've got a whole thing going.")),
  ],
  choices: [
    pick("stay", "\"Play. I'm not done watching you.\"", [act("Tay looks out at the empty lot for a bit."), tays("ok. one more. but you have to stop taking buses, you look insane")], [nearTay(1), note("tay-plays")], (n) => cl(n) >= 1),
    pick("stay-no", "\"Play. I'm not done watching you.\"", [act("Tay looks at you for a bit."), tays("you've seen me play once this year."), act("It isn't mean. It's just true. The letter goes back in on Monday.")], [note("tay-left")], (n) => cl(n) < 1),
    pick("coach", "\"You called every play. You know how rare that is?\"", [tays("it was annoying is what it was"), act("But Tay has stopped laughing. In the window you can see it land.")], [nearTay(1), note("tay-coaches")]),
    pick("stop", "\"You're allowed to stop, you know.\"", [act("The heater ticks."), tays("nobody said that yet. everybody keeps saying the other thing.")], [nearTay(1), note("tay-left"), note("said-you-can-stop")]),
  ],
};

// ---------------------------------------------------------------- draft night

const kitchen: Moment = {
  id: "nba.tay.the-kitchen", thread: T, kind: "talk", when: "between", stage: PRO, place: "home", title: "That night",
  // Draft night is June's: told before the summer is over, or not at all.
  must: true, turn: true, date: "June", if: all((n) => proYears(n) === 0, (n) => n.save.tale !== undefined && (n.save.world as HoopsWorld).pro?.ph === "summer"),
  lines: [
    act((n) => (drafted(n) ? `The kitchen at home, after. You went ${nth(drafted(n)!.pick)}, and everybody has gone out into the yard to shout. There are eleven kinds of potato salad.` : "The kitchen at home, after. They read sixty names and none was yours, and then the phone rang anyway. There are eleven kinds of potato salad.")),
    ...first("tay",
      act("Tay is doing the dishes. All of them. In a suit.", (n) => cl(n) >= 2),
      act("Tay is by the door with a coat on.")),
    ...first("say",
      tays("i'm not crying, it's onions. there's no onions. i checked.", (n) => cl(n) >= 2),
      tays("i can't stay. i just wanted to see your face when it happened. it did a thing.")),
    say(DAD, "Leave those. Somebody leave those."),
  ],
  choices: [
    pick("dry", "Take a towel and dry.", [act("Forty plates. Outside they start chanting your name, and Tay hands you a pot."), tays("missed a spot, millionaire")], [nearTay(2), note("dried-the-plates")]),
    pick("out", "\"Come on. Come outside.\"", [act("Tay comes outside. In every photo from that night, there's half of Tay.")], [nearTay(1)]),
    pick("wave", "Somebody is shouting for you. Go.", [act("When you get back the kitchen is clean and the light is off.")], [nearTay(-2), note("left-the-kitchen")]),
  ],
};

// ---------------------------------------------------------------- the smaller road

const small: Test = all((n) => proYears(n) >= 1 && proYears(n) <= 3 && !summer(n), calm(4));
const farGym: Moment = {
  id: "nba.tay.far-gym", thread: T, kind: "phone", when: "between", stage: PRO, if: all(plays, small),
  lines: [
    act("A photo: a gym with a mural of a fish on one wall. The caption is in a language neither of you reads."),
    tays("they pay me in the coach's office. in an envelope. there's a goat outside, it's somebody's"),
    tays("a lady at the bakery knows my name. she says it wrong. i've decided it's better"),
    tays("i had 22 last night. nobody in the world knows that except me and the fish"),
  ],
  choices: [
    pick("know", "\"I know it now. 22.\"", [tays("write it down"), act("You write it on the tape on your wrist. It's on TV that night, if you know where to look.")], [nearTay(2), note("wrote-22")]),
    pick("go", "\"When's your season over? I'm coming.\"", [tays("you'd have to change planes four times and one of them is a boat")], [nearTay(1), note("said-id-come")]),
    pick("home", "\"When are you coming home?\"", [act("Read."), tays("idk. soon. idk")], [nearTay(-1)]),
  ],
};
const jv: Moment = {
  id: "nba.tay.jv-bus", thread: T, kind: "phone", when: "between", stage: PRO, if: all(coaches, small),
  lines: [
    tays("i'm driving the bus. nobody told me coaching was mostly a bus"),
    tays("junior varsity. we are one and nine. the one was a forfeit. their bus broke down. i felt so bad i lent them ours"),
    ...first("amos",
      tays("coach amos came to one. he sat there with the book and at the end he goes \"hm\". i've been thinking about the hm for four days")),
  ],
  choices: [
    pick("zoom", "\"Put me on speaker at practice.\"", [act("Fourteen kids, very quiet. One of them asks what you eat. Tay asks you about help defense, and you both pretend it isn't a test."), tays("they ran it. THEY RAN IT")], [nearTay(2), note("on-speaker")]),
    pick("hm", "\"From him that's a speech.\"", [tays("right?? it was like a warm hm")], [nearTay(1)]),
    pick("busy", "\"Ha.\"", [act("It's the last text for a while.")], [nearTay(-2)]),
  ],
};
const yard: Moment = {
  id: "nba.tay.the-yard", thread: T, kind: "phone", when: "between", stage: PRO, if: all(left, small),
  lines: [
    say(DAD, "i gave Tay a job at the yard. good with the sander. doesn't say much. sings"),
    act("Then, an hour later, from Tay:"),
    tays("your family is my boss now. it's fine. i get yelled at in your voice"),
    tays("i haven't touched a ball since the bus. my hands feel weird. like they forgot to put something down", not(mark("said-you-can-stop"))),
    tays("i sleep really good. is that bad. i keep waiting for it to be bad", mark("said-you-can-stop")),
  ],
  choices: [
    pick("home", "Go home for a day. Bring nothing.", [act("You sand a hull next to Tay for five hours. Nobody asks for a picture. On the drive to the airport you smell like varnish.")], [nearTay(3), coach(-1), note("sanded-a-boat")]),
    pick("ball", "Send a ball.", [act("It comes back a week later, sanded perfectly smooth."), tays("it's funny. it's a funny thing. laugh")], [nearTay(-1)]),
    pick("sing", "\"What do you sing?\"", [tays("mostly the song from the fish commercial"), tays("all of it. there's four verses")], [nearTay(1)]),
  ],
};

// ---------------------------------------------------------------- the first thing Tay ever asks for

const ask: Moment = {
  id: "nba.tay.the-first-ask", thread: T, kind: "phone", when: "between", stage: PRO, title: "Tay calling",
  if: all((n) => proYears(n) >= 4, road, calm(4)),
  lines: [
    ...first("asked",
      act("In all these years Tay has asked you for one thing, and that was a title. So when the phone rings and nobody makes a joke, you stand up.", (n) => !!n.tale.seen["nba.payroll.title"]),
      act("In all these years Tay has never asked you for one thing. So when the phone rings and nobody makes a joke, you stand up.")),
    tays("i need you to not say yes right away"),
    tays("they're closing amos's gym. it's the roof. they need somebody to stand there on the twelfth and be tall. and they need a roof"),
    ...first("old",
      tays("it's where i gave him your number", mark("kept-it-short")),
      tays("it's where the lights are on a timer")),
  ],
  choices: [
    pick("both", "Go. The twelfth is a team day.", [
      act("You stand there and are tall. It rains, and it comes in on you, and that does more than the speech."),
      act((n) => `${b(n).replace(/^./, (c) => c.toUpperCase())} is there too, at the back, looking at the ceiling. "Four leaks," he says, to nobody.`, talking),
    ], [nearTay(3), coach(-3), note("fixed-the-roof")]),
    pick("money", "\"Send me the bill for the roof.\"", [tays("ok"), tays("thank you. really. i mean it"), act("It's the right number of words. It's the wrong number of jokes.")], [note("paid-the-roof")]),
    pick("no", "\"I can't do the twelfth.\"", [tays("no yeah. course. i said don't say yes right away. you did great")], [nearTay(-3), note("missed-the-twelfth")]),
  ],
};

// ---------------------------------------------------------------- stay or go

const job: Moment = {
  id: "nba.tay.the-chair-at-the-end", thread: T, kind: "talk", when: "between", stage: PRO, place: "office",
  if: all((n) => proYears(n) >= 7 && myClub(n) !== "", any(plays, coaches), (n) => cl(n) >= 3, after("nba.tay.the-first-ask"), calm(4)),
  lines: [
    act((n) => `There is a chair at the end of the ${myClub(n)} bench, and nobody in it. Player development, they call it. It's mostly rebounding.`),
    act("Tay's last season was in a gym with a fish on the wall. Tay's knees make a noise on stairs now.", plays),
    act("Tay's junior varsity went eleven and four. Nobody outside of one town knows it.", coaches),
    ...first("ask", tays("don't. i know that face. i don't want it because of you.", (n) => cl(n) >= 5), tays("what. why are you being quiet. you're only quiet when you did something.")),
  ],
  choices: [
    pick("yes", "Go upstairs and say Tay's name.", [
      act("They ask what Tay has done. You tell them about a bus, and a bench, and somebody calling out every play before it was run."),
      act("\"Bring Tay in Monday,\" they say."), tays("i bought a TIE. do they wear ties. i'm wearing it"),
    ], [nearTay(1), coach(-2), note("tay-on-the-bench")], (n) => coachTrust(n) >= 45),
    pick("tried", "Go upstairs and say Tay's name.", [
      act("They are polite. They say it's a coaching decision. Your coach says it's an upstairs decision. You haven't got enough saved up with either."),
      tays("you ASKED? for me?"), act("It's a long time before Tay says anything else."), tays("ok well now i'm going to be impossible"),
    ], [nearTay(2), note("asked-upstairs")], (n) => coachTrust(n) < 45),
    pick("no", "Say nothing. Tay said no.", [act("The chair goes to somebody's nephew.")], [note("left-the-chair")]),
  ],
};
const missed: Moment = {
  id: "nba.tay.nine-calls", thread: T, kind: "phone", when: "between", stage: PRO,
  if: all((n) => proYears(n) >= 6, road, (n) => cl(n) < 3, calm(4)),
  lines: [
    act("You scroll back to find an address, and you see it. Nine missed calls from Tay, spread over a year. Nine times you meant to."),
    act("The last one has a message. It is four seconds long. It's just somebody deciding not to say it."),
    act("There is also a photo of a roof.", any(mark("paid-the-roof"), mark("missed-the-twelfth"))),
  ],
  choices: [
    pick("call", "Call. Now. Whatever time it is there.", [act("It rings for a long time."), tays("who died"), act("Nobody died. You say that. Then you say the other thing, and it takes a while.")], [nearTay(3), note("called-back")]),
    pick("text", "\"Sorry, crazy year. We'll catch up soon!\"", [act("The exclamation mark looks worse every time you look at it."), tays("for sure!")], [nearTay(-1), note("exclamation-mark")]),
  ],
};
const lastOne: Moment = {
  id: "nba.tay.who-gets-told", thread: T, kind: "phone", when: "between", stage: PRO,
  if: all((n) => age(n) >= 34, road, calm(3)),
  lines: [
    act("You haven't told anybody it might be the last one. You've typed it to Tay three times."),
    ...first("say",
      tays("you're typing and stopping. i can see you typing and stopping. i've known you since you had one shoe", (n) => cl(n) >= 3),
      act("The last thing in that thread is a year old. It's a thumbs up.")),
  ],
  choices: [
    pick("tell", "Send it.", [act("Eleven seconds."), tays("ok"), tays("ok. then i'm going to see all of them"), act("Tay does.")], [nearTay(2), note("told-tay-first")]),
    pick("no", "Delete it.", [act("Tay finds out from the paper, like everybody.")], [nearTay(-1), note("deleted-it")]),
  ],
};

// ---------------------------------------------------------------- three endings

const onBench: Test = (n) => has(n, "tay-on-the-bench") && cl(n) >= 3;
/** Tay has always done the calling. It keeps coming if you were there for enough of it. */
const THERE = ["spent-the-call", "drove-tay", "stayed-on", "dried-the-plates", "wrote-22", "on-speaker", "sanded-a-boat", "fixed-the-roof", "asked-upstairs", "called-back", "told-tay-first"];
const NOT = ["call-you-tomorrow", "left-the-kitchen", "missed-the-twelfth", "exclamation-mark", "deleted-it"];
const there = (n: Parameters<Test>[0]) => THERE.filter((k) => has(n, k)).length - NOT.filter((k) => has(n, k)).length;
const calls: Test = (n) => !onBench(n) && cl(n) >= 2 && there(n) >= 2;
const END = (id: string, end: string, when: Test, place: Moment["place"], lines: Moment["lines"]): Moment => ({ id, thread: T, kind: "moment", when: "between", stage: DONE, ...(place ? { place } : {}), end, if: when, lines });
const ends: Moment[] = [
  END("nba.tay.end-bench", "on-the-bench", onBench, "tunnel", [
    act("The last one. You came out with a little left on the clock and they stood up, all of them, and you didn't know where to look. So you looked at the end of the bench."),
    act("Tay had the clipboard upside down."),
    tays("i wrote down every shot you took this year. in case somebody asks. nobody's going to ask."),
    tays("some of them were bad."),
    act("There is tape on Tay's wrist. It says 22.", mark("wrote-22")),
    act("Afterward there is a pile of towels, and neither of you has to do it, and you do it.", mark("dried-the-plates")),
    tays("the roof doesn't leak, by the way. i checked this morning.", any(mark("fixed-the-roof"), mark("paid-the-roof"))),
    tays("you told me before anybody. i want that written down too.", mark("told-tay-first")),
  ]),
  END("nba.tay.end-call", "once-a-year", calls, "home", [
    act("It comes every year on the same night in April, the night of the regional final. Late. Tay never says hello."),
    tays("ok so who falls off the stage first, me or you"),
    act((n) => `${seasonWord(seasons(n))}, and Tay has seen more of them than you thought. From a boat. From a bus. Once from a hospital waiting room, with the sound off.`),
    act("Somewhere behind Tay, somebody is sanding something, and somebody is singing about fish.", left),
    act("Somewhere behind Tay, fourteen kids are being told to get off the bus.", coaches),
    act("Somewhere behind Tay there's a goat.", plays),
    tays("you said you'd come see me play, that time. four planes and a boat. it's ok. i saved you a seat anyway, it's next to the fish", mark("said-id-come")),
    tays("somebody's nephew is still in that chair. he waves at me. i think he thinks i'm somebody", mark("left-the-chair")),
    tays("they asked. you asked, i mean. upstairs. i never got over that", mark("asked-upstairs")),
    tays("you called me back that time. at four in the morning. i still tell people somebody died", mark("called-back")),
    tays("you made the hall. i told the goat. i don't have a goat anymore. i told A goat", all(hall, plays)),
    act("You talk for two hours. Then not for a year. It's the best call either of you gets."),
  ]),
  END("nba.tay.end-door", "at-the-door", (n) => !onBench(n) && !calls(n), "home", [
    act("A street two over from the yard. You have the address on a piece of paper because you were ashamed to ask for it."),
    act("There is a hoop over the garage. No net. The paint on the driveway is worn away in one spot, the spot Tay always missed from."),
    act("You have been standing at the door for a minute. Inside, somebody is telling a joke, and somebody is laughing."),
    // (At most two, the heaviest first: the letter, the day you weren't there, the kitchen, then the small ones.)
    ...atMost(2,
      act("You remember saying \"you'll be great there\", and a letter being folded.", mark("said-youll-be-great")),
      act("You remember the twelfth.", mark("missed-the-twelfth")),
      act("You remember a kitchen with the light off.", mark("left-the-kitchen")),
      act("You remember that you were going to call on a Tuesday, and that it was Thursday.", mark("call-you-tomorrow")),
      act("You remember an exclamation mark.", mark("exclamation-mark"))),
    act("You knock."),
    tays("it's open. it's always open. who is it"),
  ]),
];

export const FRIEND: Moment[] = [oneLetter, stage, fork, kitchen, farGym, jv, yard, ask, job, missed, lastOne, ...ends];
