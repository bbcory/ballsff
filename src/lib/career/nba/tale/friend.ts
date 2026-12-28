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
    act("It's your gym after hours, and Coach Amos gave you ten minutes and is pretending to look for his keys. Tay's got a letter in a back pocket and has sat on it twice."),
    tays("So I got one."),
    act("Just the one, and the envelope's thin. The school's two hours away, and their gym has a stage behind one basket."),
    ...first("film",
      tays("I went to that game by myself, you know. When you had film. I told people I was scouting. I liked saying it.", mark("went-to-film")),
      tays("That night up in the top row was the best seat I ever had. They don't even have a top row there. I asked.", mark("came-to-watch"))),
  ],
  choices: [
    pick("ask", "Ask your coach to make a call for Tay.", [act("He writes the name down real slow. \"I'll call,\" he says. \"I've been saving one up for you.\""), tays("What did you do? He called me \"chief\". Is that good?")], [nearTay(2), coach(-3), note("spent-the-call")]),
    pick("drive", "\"I'll drive you there the first day.\"", [tays("In what? You don't have a car."), tays("Okay. In what, though?")], [nearTay(2), note("drove-tay")]),
    pick("fine", "\"You're gonna be great there.\"", [tays("Yeah no totally."), act("Tay folds the letter up along a line that wasn't there before.")], [nearTay(-1), note("said-youll-be-great")]),
  ],
};
const stage: Moment = {
  id: "nba.tay.the-stage", thread: T, kind: "phone", when: "between", stage: COLLEGE, title: "Tay's calling",
  if: all((n) => since(n) <= 1 && week(n) >= 5 && week(n) <= 9, calm()),
  lines: [
    act("It's eleven at night, and you've got a six o'clock lift."),
    tays("ok so somebody fell off the stage"),
    tays("middle of the play. just gone. we kept playing four on five and nobody said anything"),
    ...first("you",
      tays((n) => `anyway i saw you guys are ${myRec(n)}. i tell people i know you. theyre like ok`, starting),
      tays((n) => `anyway i saw you guys are ${myRec(n)}. i look for you on the bench. you sit real straight`)),
    act("It takes a little too long to get to the next joke."),
  ],
  choices: [
    pick("stay", "Stay on the phone.", [tays("it was me. i fell off the stage"), act("It takes forty more minutes to get to the rest of it. You lift on three hours of sleep, and it shows.")], [nearTay(2), coach(-1), note("stayed-on")]),
    pick("tomorrow", "\"Can I call you tomorrow?\"", [tays("yes. go to sleep. be tall"), act("You remember to on Thursday.")], [nearTay(-1), note("call-you-tomorrow")]),
    pick("who", "\"Hey, was it you that fell?\"", [tays("..."), tays("the drummer was real nice about it. there was a drummer")], [nearTay(1), note("stayed-on")]),
  ],
};

// ---------------------------------------------------------------- the setback, and which road

const fork: Moment = {
  id: "nba.tay.third-row-of-the-bus", thread: T, kind: "talk", when: "between", stage: ["college", "predraft"], place: "bus",
  if: all((n) => !road(n) && (n.stage === "predraft" || week(n) >= 11 || year(n) >= 2), calm()),
  lines: [
    act("You rode a bus to see Tay's last game of the season in a gym that holds four hundred. Tay played six minutes, and dove for a ball that was already out."),
    act("Now you're both on the team bus, parked with the heater running, third row."),
    tays("Coach says there's a spot for me next year if I want it. He said it to his clipboard."),
    ...first("thing",
      tays("You know what's dumb. I saw every one of their plays before they ran it. I was yelling 'em out from the bench. The other bench asked me to stop.", (n) => cl(n) >= 3),
      tays("I can't tell if I'm bad or if I'm just here.", (n) => cl(n) >= 0),
      tays("I wasn't gonna tell you. You've got a whole thing going.")),
  ],
  choices: [
    pick("stay", "\"Keep playing. I'm not done watching you.\"", [act("Tay looks out at the empty parking lot for a bit."), tays("Okay. One more year. But you gotta quit taking buses, you look insane.")], [nearTay(1), note("tay-plays")], (n) => cl(n) >= 1),
    pick("stay-no", "\"Keep playing. I'm not done watching you.\"", [act("Tay looks at you for a bit."), tays("You seen me play one time this year."), act("Tay isn't being mean, it's just true. The letter goes back in on Monday.")], [note("tay-left")], (n) => cl(n) < 1),
    pick("coach", "\"You called every single play. You know how rare that is?\"", [tays("It was annoying is what it was."), act("But Tay quit laughing, and you can see it sink in, in the window.")], [nearTay(1), note("tay-coaches")]),
    pick("stop", "\"You're allowed to quit, you know.\"", [act("The heater ticks."), tays("Nobody said that yet. Everybody keeps saying the other thing.")], [nearTay(1), note("tay-left"), note("said-you-can-stop")]),
  ],
};

// ---------------------------------------------------------------- draft night

const kitchen: Moment = {
  id: "nba.tay.the-kitchen", thread: T, kind: "talk", when: "between", stage: PRO, place: "home", title: "That night",
  // Draft night is June's: told before the summer is over, or not at all.
  must: true, turn: true, date: "June", if: all((n) => proYears(n) === 0, (n) => n.save.tale !== undefined && (n.save.world as HoopsWorld).pro?.ph === "summer"),
  lines: [
    act((n) => (drafted(n) ? `It's the kitchen at home, after. You went ${nth(drafted(n)!.pick)}, and everybody's out in the yard yelling. There's eleven kinds of potato salad.` : "It's the kitchen at home, after. They read sixty names and none of them was yours, and then the phone rang anyway. There's eleven kinds of potato salad.")),
    ...first("tay",
      act("Tay's doing the dishes, every one of them, in a suit.", (n) => cl(n) >= 2),
      act("Tay's standing by the door with a coat on.")),
    ...first("say",
      tays("I'm not crying, it's onions. There aren't any onions. I checked.", (n) => cl(n) >= 2),
      tays("I can't stay. I just wanted to see your face when it happened. It did a thing.")),
    say(DAD, "Hey, leave those. Somebody make Tay leave those."),
  ],
  choices: [
    pick("dry", "Grab a towel and dry.", [act("It's forty plates. Outside they start yelling your name, and Tay hands you a pot."), tays("You missed a spot, millionaire.")], [nearTay(2), note("dried-the-plates")]),
    pick("out", "\"Come on. Come outside with us.\"", [act("Tay comes outside. In every picture from that night there's half of Tay.")], [nearTay(1)]),
    pick("wave", "Somebody's yelling for you. Get out there.", [act("When you get back the kitchen's clean and the light's off.")], [nearTay(-2), note("left-the-kitchen")]),
  ],
};

// ---------------------------------------------------------------- the smaller road

const small: Test = all((n) => proYears(n) >= 1 && proYears(n) <= 3 && !summer(n), calm(4));
const farGym: Moment = {
  id: "nba.tay.far-gym", thread: T, kind: "phone", when: "between", stage: PRO, if: all(plays, small),
  lines: [
    act("Tay sends a picture of a gym with a fish painted on one wall. The caption's in a language neither one of you can read."),
    tays("they pay me in the coachs office. in an envelope. theres a goat outside, its somebodys"),
    tays("a lady at the bakery knows my name. she says it wrong. ive decided its better"),
    tays("i had 22 last night. nobody in the world knows that except me and the fish"),
  ],
  choices: [
    pick("know", "\"Well, I know it now. 22.\"", [tays("write it down"), act("You write it on your wrist tape. It's on TV that night, if you know where to look.")], [nearTay(2), note("wrote-22")]),
    pick("go", "\"When's your season over? I'm coming to see you.\"", [tays("youd have to change planes four times and one of em is a boat")], [nearTay(1), note("said-id-come")]),
    pick("home", "\"So when are you coming home?\"", [act("It says Read."), tays("idk. soon. idk")], [nearTay(-1)]),
  ],
};
const jv: Moment = {
  id: "nba.tay.jv-bus", thread: T, kind: "phone", when: "between", stage: PRO, if: all(coaches, small),
  lines: [
    tays("im driving the bus. nobody told me coaching was mostly a bus"),
    tays("jv. we are one and nine. the one was a forfeit. their bus broke down. i felt so bad i lent em ours"),
    ...first("amos",
      tays("coach amos came to one. he sat there with the book and at the end he goes \"hm\". ive been thinking about the hm for four days")),
  ],
  choices: [
    pick("zoom", "\"Put me on speaker at your practice.\"", [act("Fourteen kids, dead quiet. One of them asks what you eat. Tay asks you about help defense, and you both pretend it isn't a test."), tays("they ran it. THEY RAN IT")], [nearTay(2), note("on-speaker")]),
    pick("hm", "\"Coming from him, that's a whole speech.\"", [tays("right?? it was like a warm hm")], [nearTay(1)]),
    pick("busy", "\"Ha.\"", [act("It's the last text for a while.")], [nearTay(-2)]),
  ],
};
const yard: Moment = {
  id: "nba.tay.the-yard", thread: T, kind: "phone", when: "between", stage: PRO, if: all(left, small),
  lines: [
    say(DAD, "i gave Tay a job at the yard. good with the sander. doesnt say much. sings"),
    act("Then an hour later, from Tay:"),
    tays("your family is my boss now. its fine. i get yelled at in your voice"),
    tays("i havent touched a ball since the bus. my hands feel weird. like they forgot to put something down", not(mark("said-you-can-stop"))),
    tays("i sleep really good. is that bad. i keep waiting for it to be bad", mark("said-you-can-stop")),
  ],
  choices: [
    pick("home", "Go home for one day and don't bring anything.", [act("You sand a boat next to Tay for five hours, and nobody asks you for a picture. On the drive to the airport you smell like varnish.")], [nearTay(3), coach(-1), note("sanded-a-boat")]),
    pick("ball", "Send Tay a ball.", [act("It comes back a week later, sanded totally smooth."), tays("its funny. its a funny thing. laugh")], [nearTay(-1)]),
    pick("sing", "\"So what do you sing?\"", [tays("mostly the song from the fish commercial"), tays("all of it. theres four verses")], [nearTay(1)]),
  ],
};

// ---------------------------------------------------------------- the first thing Tay ever asks for

const ask: Moment = {
  id: "nba.tay.the-first-ask", thread: T, kind: "phone", when: "between", stage: PRO, title: "Tay's calling",
  if: all((n) => proYears(n) >= 4, road, calm(4)),
  lines: [
    ...first("asked",
      act("In all these years Tay's asked you for one thing, and that was a title. So when your phone rings and there's no joke, you stand up.", (n) => !!n.tale.seen["nba.payroll.title"]),
      act("In all these years Tay's never asked you for one thing. So when your phone rings and there's no joke, you stand up.")),
    tays("i need you to not say yes right away"),
    tays("theyre closing amoss gym. its the roof. they need somebody to stand there on the twelfth and be tall. and they need a roof"),
    ...first("old",
      tays("its where i gave him your number", mark("kept-it-short")),
      tays("its where the lights are on a timer")),
  ],
  choices: [
    pick("both", "Go, even though the twelfth is a team day.", [
      act("You stand there and you're tall. It rains, and the rain comes right in on you, and that does more than the speech does."),
      act((n) => `${b(n).replace(/^./, (c) => c.toUpperCase())} is there too, in the back, staring up at the ceiling. "Four leaks," he says, to nobody.`, talking),
    ], [nearTay(3), coach(-3), note("fixed-the-roof")]),
    pick("money", "\"Just send me the bill for the roof.\"", [tays("ok"), tays("thank you. really. i mean it"), act("That's the right number of words, and no jokes at all.")], [note("paid-the-roof")]),
    pick("no", "\"I can't make the twelfth.\"", [tays("no yeah. course. i said dont say yes right away. you did great")], [nearTay(-3), note("missed-the-twelfth")]),
  ],
};

// ---------------------------------------------------------------- stay or go

const job: Moment = {
  id: "nba.tay.the-chair-at-the-end", thread: T, kind: "talk", when: "between", stage: PRO, place: "office",
  if: all((n) => proYears(n) >= 7 && myClub(n) !== "", any(plays, coaches), (n) => cl(n) >= 3, after("nba.tay.the-first-ask"), calm(4)),
  lines: [
    act((n) => `There's an empty chair at the end of the ${myClub(n)} bench. They call it player development. It's mostly rebounding.`),
    act("Tay's last season was in a gym with a fish on the wall, and Tay's knees make noise on stairs now.", plays),
    act("Tay's jv team went eleven and four, and nobody outside one town knows it.", coaches),
    ...first("ask", tays("Don't. I know that face. I don't want it cause of you.", (n) => cl(n) >= 5), tays("What? Why are you being quiet? You only get quiet when you did something.")),
  ],
  choices: [
    pick("yes", "Go upstairs and say Tay's name.", [
      act("They ask you what Tay's done. You tell 'em about a bus, and a bench, and somebody calling out every play before it got run."),
      act("\"Bring Tay in Monday,\" they tell you."), tays("I bought a TIE. Do they wear ties? I'm wearing it."),
    ], [nearTay(1), coach(-2), note("tay-on-the-bench")], (n) => coachTrust(n) >= 45),
    pick("tried", "Go upstairs and say Tay's name.", [
      act("They're real polite about it. They say it's up to the coaches, and your coach says it's up to the front office. You don't have enough pull with either one."),
      tays("You ASKED? For me?"), act("It's a long time before Tay says anything else."), tays("Okay well now I'm gonna be impossible."),
    ], [nearTay(2), note("asked-upstairs")], (n) => coachTrust(n) < 45),
    pick("no", "Don't say anything. Tay told you no.", [act("The chair goes to somebody's nephew.")], [note("left-the-chair")]),
  ],
};
const missed: Moment = {
  id: "nba.tay.nine-calls", thread: T, kind: "phone", when: "between", stage: PRO,
  if: all((n) => proYears(n) >= 6, road, (n) => cl(n) < 3, calm(4)),
  lines: [
    act("You're scrolling back for an address when you see them: nine missed calls from Tay over about a year. Nine times you meant to call back."),
    act("The last one left a message. It's four seconds long, just somebody deciding not to say it."),
    act("There's also a picture of a roof.", any(mark("paid-the-roof"), mark("missed-the-twelfth"))),
  ],
  choices: [
    pick("call", "Call right now, whatever time it is over there.", [act("It rings a long time."), tays("who died"), act("Nobody died, you tell Tay. Then you say the other thing, and that takes a while.")], [nearTay(3), note("called-back")]),
    pick("text", "\"Sorry, crazy year. We'll catch up soon!\"", [act("That exclamation mark looks worse every time you look at it."), tays("for sure!")], [nearTay(-1), note("exclamation-mark")]),
  ],
};
const lastOne: Moment = {
  id: "nba.tay.who-gets-told", thread: T, kind: "phone", when: "between", stage: PRO,
  if: all((n) => age(n) >= 34, road, calm(3)),
  lines: [
    act("You haven't told anybody this might be the last one. You've typed it to Tay three times."),
    ...first("say",
      tays("youre typing and stopping. i can see you typing and stopping. ive known you since you had one shoe", (n) => cl(n) >= 3),
      act("The last thing in the thread is a year old, and it's a thumbs up.")),
  ],
  choices: [
    pick("tell", "Hit send.", [act("Eleven seconds go by."), tays("ok"), tays("ok. then im gonna see all of em"), act("And Tay does.")], [nearTay(2), note("told-tay-first")]),
    pick("no", "Delete it.", [act("Tay finds out from the paper, like everybody else.")], [nearTay(-1), note("deleted-it")]),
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
    act("The last one. You checked in with a little time left and they all stood up, and you didn't know where to look, so you looked at the end of the bench."),
    act("Tay had the clipboard upside down."),
    tays("I wrote down every shot you took this year. In case somebody asks. Nobody's gonna ask."),
    tays("Some of 'em were bad."),
    act("There's tape on Tay's wrist, and it says 22.", mark("wrote-22")),
    act("After, there's a pile of towels that neither one of you has to pick up, and you both do.", mark("dried-the-plates")),
    tays("The roof doesn't leak, by the way. I checked this morning.", any(mark("fixed-the-roof"), mark("paid-the-roof"))),
    tays("You told me before anybody. I want that written down too.", mark("told-tay-first")),
  ]),
  END("nba.tay.end-call", "once-a-year", calls, "home", [
    act("It comes every year, late, the night of the regional final in April. Tay never says hello first."),
    tays("Okay so who falls off the stage first, me or you?"),
    act((n) => `${seasonWord(seasons(n))}, and Tay saw more of 'em than you thought. From a boat, from a bus, and one time from a hospital waiting room with the sound off.`),
    act("Somewhere behind Tay somebody's sanding something, and somebody's singing about fish.", left),
    act("Somewhere behind Tay fourteen kids are getting yelled at to get off the bus.", coaches),
    act("Somewhere behind Tay there's a goat.", plays),
    tays("You said you'd come see me play, that one time. Four planes and a boat. It's okay. I saved you a seat anyway, it's next to the fish.", mark("said-id-come")),
    tays("Somebody's nephew is still in that chair. He waves at me. I think he thinks I'm somebody.", mark("left-the-chair")),
    tays("They asked. You asked, I mean. Upstairs. I never got over that.", mark("asked-upstairs")),
    tays("You called me back that time. At four in the morning. I still tell people somebody died.", mark("called-back")),
    tays("You made the hall. I told the goat. I don't have a goat anymore. I told A goat.", all(hall, plays)),
    act("You two talk for two hours, and then not again for a year. It's the best call either of you gets."),
  ]),
  END("nba.tay.end-door", "at-the-door", (n) => !onBench(n) && !calls(n), "home", [
    act("It's a street two over from the yard. You've got the address on a scrap of paper, because you were too ashamed to ask for it."),
    act("There's a hoop over the garage with no net, and the paint's worn off the driveway in one spot, the one Tay always missed from."),
    act("You've been standing at the door for a minute. Inside somebody's telling a joke, and somebody's laughing."),
    // (At most two, the heaviest first: the letter, the day you weren't there, the kitchen, then the small ones.)
    ...atMost(2,
      act("You remember saying \"you're gonna be great there,\" and Tay folding up a letter.", mark("said-youll-be-great")),
      act("You remember the twelfth.", mark("missed-the-twelfth")),
      act("You remember a kitchen with the light off.", mark("left-the-kitchen")),
      act("You remember you were gonna call on a Tuesday, and then it was Thursday.", mark("call-you-tomorrow")),
      act("You remember an exclamation mark.", mark("exclamation-mark"))),
    act("You knock."),
    tays("It's open. It's always open. Who is it?"),
  ]),
];

export const FRIEND: Moment[] = [oneLetter, stage, fork, kitchen, farGym, jv, yard, ask, job, missed, lastOne, ...ends];
