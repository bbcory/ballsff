/**
 * Career story · Basketball, part two: the rival after high school. He counts everything, and he remembers. What was
 * said and done in the five games comes back here; every number is a real one from the world (read.ts).
 */
import type { HoopsWorld } from "../world/state";
import type { Moment, Test } from "../../tale/types";
import {
  act, after, age, all, any, askedFor, atMost, B, b, bell, better, calm, close, coach, door, drafted, fans, first, full, has, hall, hisClub, hisCollege, hisCollegeAvg, hisPick, hisRec, isIn, kneed, lucky, mark, metBefore, metNow,
  moved, myClub, myCollege, myRec, near, nextIsHim, not, note, onClub, orSilent, pick, proYears, PRUITT, quiet, rate, respect, say, seasonWord, seasons, silent, since, starting, summer, talking, tays, together, week, year,
} from "./read";
import { said } from "./five";

const T = "nba.bell";
const COLLEGE: Moment["stage"] = ["college"];
const PRO: Moment["stage"] = ["pro"];
const fresh: Test = (n) => n.stage === "college" && since(n) <= 1 && week(n) >= 1 && week(n) <= 5;
const cold: Test = (n) => has(n, "bell-went-cold") && silent(n);

// ---------------------------------------------------------------- where you go

const maps: Moment = {
  id: "nba.bell.two-maps", thread: T, kind: "phone", when: "between", stage: COLLEGE,
  if: all(fresh, calm(), mark("bells-sunday-gym")),
  lines: [
    act((n) => `A photo from ${B(n)}: a paper road map, folded wrong. ${myCollege(n)} has a pencil dot on it. So does ${hisCollege(n)}.`),
    bell("it's four fingers. i measured"),
    bell("nobody opens a gym here at seven on a sunday. i asked three people. one of them called somebody"),
    bell("i saved you the top row here. one seat. it's behind a pole", mark("came-to-watch")),
  ],
  choices: [
    pick("half", "\"Two fingers each. Find a gym in the middle.\"", [act("Nine minutes go by."), bell("there's a church with a hoop. one hoop. it has carpet")], [near(1), note("halfway-gym")]),
    pick("november", "\"Save it for when we play you.\"", [bell("ok. i'm saving it. i have a drawer")], [rate(1), note("saved-it")]),
    pick("busy", "\"I'll be pretty busy this year.\"", [bell("right"), act("He doesn't send the next photo.")], [near(-2), note("too-busy")]),
  ],
};
const schedule: Moment = {
  id: "nba.bell.the-schedule", thread: T, kind: "phone", when: "between", stage: COLLEGE,
  if: all(fresh, calm(), mark("bell-respects-you")),
  lines: [
    act((n) => `A photo from ${B(n)}: the ${hisCollege(n)} schedule, taped inside a locker. One game has a box around it. It's yours.`),
    bell("they gave me a pen for signing stuff. nobody's asked me to sign anything. so"),
    ...first("why", bell("coach amos asked how you are. i said ask him yourself. he said he's asking me", mark("needle")), bell("still can't believe that was you up there with the hood. wait no. that was me", mark("came-to-watch"))),
  ],
  choices: [
    pick("box", "Send him yours. Same game, same box.", [bell("your box is crooked"), bell("mine's better")], [rate(1), near(1), note("saved-it")]),
    pick("gym", "\"Are you still up at seven on Sundays?\"", [act("A long wait."), bell("six now"), bell("it's an hour. bring your own ball")], [near(2), note("halfway-gym")]),
    pick("fine", "\"Tell him I'm fine.\"", [bell("tell him yourself. i'm not your phone")], [rate(-1), note("too-busy")]),
  ],
};
const paper: Moment = {
  id: "nba.bell.not-from-him", thread: T, kind: "phone", when: "between", stage: COLLEGE,
  if: all(fresh, calm(), cold),
  lines: [
    say(PRUITT, (n) => `Doing one last piece on the class. ${B(n)} says he picked ${hisCollege(n)} because nobody there had heard of you.`),
    say(PRUITT, "He laughed when he said it. I've been doing this a while. It wasn't a laugh."),
  ],
  choices: [
    pick("write", "Write to him. One line.", [act("You write four and delete three. What's left: \"Good luck up there.\" Delivered."), act("In the morning there is a small gray word under it. Read.")], [near(1), note("wrote-first")]),
    pick("quote", "\"Tell him I hadn't heard of it either.\"", [say(PRUITT, "That one I'll print."), act("It is a small piece on page nine. Everybody you know sends it to you.")], [rate(-1), fans(6), note("page-nine")]),
    pick("nothing", "\"No comment.\"", [say(PRUITT, "He said you'd say that.")], []),
  ],
};

// ---- won back: what was said about his ankle

const sorry: Moment = {
  id: "nba.bell.the-clipping", thread: T, kind: "phone", when: "between", stage: COLLEGE,
  if: all(calm(4), mark("piled-on"), (n) => since(n) > 1 || week(n) >= 7),
  lines: [
    act((n) => `Somebody has sent you a photo from inside the ${hisCollege(n)} gym. A corkboard, by the ice machine. A bus schedule, a lost key, and a piece of the Ledger.`),
    act("The headline on it is one word, in quotes: EASIER. The paper has gone yellow. Somebody has moved it from his old gym to this one.", mark("said-easier")),
    act("It is his worst line of that season, the way you posted it, printed out. The paper has gone soft at the corners. Somebody has carried it from his old gym to this one.", mark("posted-his-line")),
    tays("ok so he KEPT it"),
  ],
  choices: [
    pick("say", "Write him: \"That was a cheap thing to say. I'm sorry.\"", [
      act("Nothing. Not that night, not the next day."), act("On the third day there is a photo. The same corkboard. The bus schedule, the lost key, and a pin with nothing on it."),
    ], [near(3), note("said-sorry"), quiet(false)]),
    pick("joke", "Write him: \"You could frame it.\"", [act("Read. That's all it ever says.")], [near(-1), rate(-1)]),
    pick("leave", "Leave it up there.", [tays("ok. your call. i just think a guy who keeps the paper wants something")], []),
  ],
};

// ---------------------------------------------------------------- the first year's promise: a night against him

const again: Moment = {
  id: "nba.bell.same-look", thread: T, kind: "faceoff", when: "before-game", stage: COLLEGE, place: "gym",
  if: all(nextIsHim, not(after("nba.bell.same-look"))),
  lines: [
    act((n) => `Layup lines. ${full(n)}, ${hisCollege(n)} across the chest, is the last one still shooting.`),
    ...first("look",
      act("He looks through you, at the clock.", silent),
      bell("Carpet's bad for my knees. Come on. Let's do it on wood.", mark("halfway-gym")),
      bell("Opened the drawer this morning. It was all you in there.", mark("saved-it")),
      bell("You owe me one from Friday.", mark("kept-the-promise")),
      bell("Say something nice about the other team. You used to be good at that.", mark("praised-him")),
      bell("I counted. Nobody in this building has guarded you twice. Except me.")),
  ],
};
const seasonBook: Moment = {
  id: "nba.bell.nobody-keeps-the-book", thread: T, kind: "talk", when: "after-game", stage: COLLEGE, place: "tunnel",
  if: all((n) => !!metNow(n)),
  lines: [
    act("The hallway between the two locker rooms. There is a screen on the wall with the final on it. Nobody writes it down by hand here."),
    ...first("score",
      act((n) => `${B(n)} stops under it. ${metNow(n)!.his!["pts"]} for him, ${metNow(n)!.pts} for you. He reads it twice, the way you would check a receipt. Then he goes in without looking round.`, silent),
      bell((n) => `${metNow(n)!.his!["pts"]}. And you had ${metNow(n)!.pts}. I don't like that I have to read it off a TV.`, (n) => metNow(n)!.won),
      bell((n) => `${metNow(n)!.his!["pts"]}. You had ${metNow(n)!.pts}. I'd like it in pencil.`)),
    ...first("paper",
      bell("That writer still calls me, you know. He asks if you've said anything. I say you gave him nothing once and he never got over it.", all(talking, mark("gave-him-nothing"))),
      bell("My mom has it in a frame. \"Hardest worker.\" I told you not to do that.", all(talking, mark("praised-him"))),
      act("Written on the tape around his wrist, small, in his own hand: ALL VOLUME.", mark("was-quoted"))),
  ],
  choices: [
    pick("pencil", "Write it on his hand. In pen.", [act("He holds still for it. Both numbers, and the date."), bell("I have to shower, you know."), act("He doesn't wash it off. You hear that later.")], [near(1), rate(1), note("wrote-it-down")], talking),
    pick("next", "\"Same time next year.\"", [bell("I'll have more."), act("A moment."), bell("You'll have more too. That's the annoying part.")], [rate(1)], talking),
    pick("sit", "Sit down against the wall. Say nothing.", [act("He sits down against the other one. Two buses are running outside. It takes four minutes, and then somebody shouts his name.")], [near(2), note("wrote-it-down")], talking),
    pick("call", "Say his name.", [act("He stops with his hand on the door. He doesn't turn round. You say \"good game\", out loud this time."), act((n) => `"Yeah," says ${B(n)}. It's the first word in months.`)], [near(2), quiet(false), note("said-his-name")], silent),
    pick("let", "Let him go.", [act("The door swings twice and stops.")], [], silent),
  ],
};

const standings: Moment = {
  id: "nba.bell.two-columns", thread: T, kind: "phone", when: "between", stage: COLLEGE,
  if: all((n) => n.stage === "college" && week(n) >= 10 && week(n) <= 14 && kneed(n) === undefined, calm()),
  lines: [
    act((n) => `A page of standings, the small print. ${hisCollege(n)} ${hisRec(n)}, ${B(n)} at ${hisCollegeAvg(n)} a game. ${myCollege(n)} ${myRec(n)}.`),
    ...first("who",
      act("He didn't send it. Tay did. There's a coffee ring on it.", silent),
      bell("we're up on you. i'm not saying anything. i'm just sending you a picture of the paper", better),
      bell("you're up on us. my roommate asked why i was drawing on the sports section")),
    ...first("you",
      bell("you start there. i looked", all(talking, starting)),
      bell("they've got you on the bench. are they ok", talking)),
  ],
  choices: [
    pick("count", "\"It's not over till March.\"", [bell("i know how many weeks that is. i'm not going to say it. you'd worry about me")], [rate(1)], talking),
    pick("real", "\"How is it up there, really?\"", [act("It takes him until the next morning."), bell("loud. then really quiet"), bell("you?")], [near(2), note("asked-really")], talking),
    pick("help", "\"Come sit next to me, then.\"", [bell("don't joke"), bell("which side")], [near(1)], all(talking, not(starting))),
    pick("mail", "Put it in an envelope and mail it to him.", [act("No note. You ring your own line in pen. A week later it comes back, with his line ringed too.")], [near(2), quiet(false), note("wrote-first")], silent),
    pick("bin", "Throw it out.", [], [near(-1)], silent),
  ],
};

// ---------------------------------------------------------------- the setback: his knee

const kneeDue: Test = (n) => kneed(n) === undefined && !together(n) && ((n.stage === "college" && year(n) >= 2 && week(n) >= 7 && week(n) <= 20) || (onClub(n) && proYears(n) >= 3 && !summer(n)));
const knee: Moment = {
  id: "nba.bell.the-knee", thread: T, kind: "talk", when: "between", stage: ["college", "pro"], place: "gym", title: "The other one",
  if: all(kneeDue, calm()), do: [door("bell-hurt")],
  lines: [
    act((n) => `Nobody touched him. He planted, and then he was sitting on the floor looking at his own leg like it had said something. ${B(n)} is out for months.`),
    ...first("who",
      tays("they carried him again. that's twice i've watched that", mark("showed-up")),
      tays("you texted him two words last time. i'm just saying", mark("texted")),
      tays("i know what you said about the ankle. everybody knows. what are you going to say about this", all(mark("piled-on"), not(mark("said-sorry")))),
      tays("he sent you four clips when it was you", mark("took-his-help")),
      tays("he told you about your elbow and you told him you were fine. he won't tell you he's not", mark("too-proud")),
      tays("you wrote \"fair\" once. he still talks about that. one word", mark("owned-it")),
      tays("he posted your bad night once and you let it go. now it's his", mark("let-it-go")),
      tays("he won't call anybody. you know that")),
  ],
  choices: [
    pick("go", "Go. You'll miss a day of practice.", [
      act((n) => `A gym with the lights half on. ${B(n)} is on a bench under the basket, brace out straight. There is one ball. He has been rolling after it.`),
      ...first("chair",
        bell("You're late. Last time it was the ankle and you were here in a day.", mark("showed-up")),
        bell("If you're here to say it got easier, it did. For everybody.", mark("said-easier")),
        bell("I'm not going to cry. I did that already. It was Tuesday.", silent),
        bell("I've made two hundred and six from this bench. I'm counting the ones that roll back.")),
      act("You get the rebound. You pass. He shoots. Neither of you says anything until two hundred and fifty."),
    ], [near(3), rate(1), coach(-2), note("went-to-the-chair"), quiet(false)]),
    pick("call", "Call him. Every Sunday, at seven.", [act("The first one he doesn't pick up. The second one he picks up and says nothing, and you hear a ball. The third one he says: \"It's six where I am.\"")], [near(2), note("called-sundays"), quiet(false)]),
    pick("word", "Text him: \"get right.\"", [act("Delivered. You know that word by now.", silent), bell("k. second time you've sent me that", all(talking, mark("texted"))), bell("k", all(talking, not(mark("texted"))))], []),
    pick("none", "You've got a game tomorrow.", [act("You do have a game tomorrow. Nobody asks you about it afterward.")], [near(-2), note("said-nothing"), quiet(true)]),
  ],
};

// ---------------------------------------------------------------- draft night, twice

const ordinal = (k: number) => `${k}${k % 100 >= 11 && k % 100 <= 13 ? "th" : k % 10 === 1 ? "st" : k % 10 === 2 ? "nd" : k % 10 === 3 ? "rd" : "th"}`;
const yourNight: Moment = {
  id: "nba.bell.your-name", thread: T, kind: "phone", when: "between", stage: PRO,
  // (Draft night's phone: looked at that summer, or never.)
  date: "June", if: all((n) => proYears(n) === 0, (n) => (n.save.world as HoopsWorld).pro?.ph === "summer", not(isIn)),
  lines: [
    act((n) => (drafted(n) ? `Two hundred and some messages. One of them is from ${B(n)}. He sent it a minute after they said your name.` : `Nobody said your name, and you signed anyway, for the summer. ${B(n)} wrote before anybody else did.`), talking),
    act("Two hundred and some messages. You look for one name, and you look again. It isn't there.", all(silent, (n) => !!drafted(n))),
    act("Nobody said your name, and you signed anyway, for the summer. One person who counts everything hasn't written.", all(silent, (n) => !drafted(n))),
    ...first("word",
      bell((n) => `${ordinal(drafted(n)!.pick)}. i had you at ${Math.max(1, drafted(n)!.pick - 3)}. i was in the building in my head`, all(talking, (n) => !!drafted(n) && drafted(n)!.pick > 4)),
      bell((n) => `${ordinal(drafted(n)!.pick)}. ok. OK. now i know what i need`, all(talking, (n) => !!drafted(n))),
      bell("sixty names. i counted sixty. every one of them is going to have to see you in october", talking)),
    ...first("old",
      bell("nobody's calling it all volume now", all(talking, mark("was-quoted"))),
      bell("you wrote it on my hand once. do it again next year. i'll need more room", all(talking, mark("wrote-it-down")))),
  ],
  choices: [
    pick("next", "\"Your turn next year. I'll be there.\"", [bell("in the building or in your head"), act("You tell him you'll see.")], [near(1), note("promised-his-night")], talking),
    pick("gym", "\"Seven on Sunday?\"", [bell("you just got DRAFTED", (n) => !!drafted(n)), bell("ok. seven")], [near(1), rate(1)], talking),
    pick("write", "Write to him first.", [act("\"You'd have hated the suits.\" Delivered. Then, for the first time in a long time, three dots. They stop.")], [near(1), note("wrote-first")], silent),
    pick("no", "Put the phone face down.", [act("It buzzes all night.")]),
    pick("face-down", "Put the phone face down.", [act("It buzzes all night. It isn't him.")]),
  ],
};
const mine = (n: Parameters<Test>[0]) => drafted(n)?.pick ?? 99;
const higher: Test = (n) => hisPick(n) > 0 && hisPick(n) < mine(n);
const hisNight: Moment = {
  id: "nba.bell.his-night", thread: T, kind: "moment", when: "between", stage: PRO, place: "stage", title: "His night",
  if: all(isIn, (n) => onClub(n) || hisPick(n) > 0, calm(2)), do: [note("bell-is-in")],
  lines: [
    act((n) => `A year after yours. ${B(n)} goes ${ordinal(hisPick(n))}, in a gray suit with the tag still on the sleeve.`, (n) => hisPick(n) > 0),
    act((n) => `A year after yours. Sixty names, and ${B(n)}'s isn't one of them. By midnight he has a deal and a flight.`, (n) => hisPick(n) === 0),
    act("You kept your word. You are in the eleventh row, behind somebody's uncle.", mark("promised-his-night")),
    ...first("math",
      act((n) => `They ask him about you. "I'm ahead of somebody," says ${B(n)}. He gives your number, ${mine(n)}, and then his own, and he doesn't smile.`, all(silent, higher, (n) => !!drafted(n))),
      act((n) => `They ask him about you. "Who?" says ${B(n)}.`, silent),
      bell((n) => `${hisPick(n)}. You were ${mine(n)}. I did the math before I hugged my mom.`, all(higher, (n) => !!drafted(n))),
      bell((n) => `${hisPick(n)}. You were ${mine(n)}. I'm going to think about that until I'm about sixty.`, (n) => hisPick(n) > 0 && !!drafted(n)),
      bell("They read sixty names and I listened to all sixty. I can say them. Do you want me to say them?", (n) => hisPick(n) === 0),
      bell("Somebody finally called my name out loud. It sounded like a different guy.")),
  ],
  choices: [
    pick("tag", "\"You left the tag on.\"", [bell("It's going back Monday."), act("He is serious. You find out later that he took it back.")], [near(1), rate(1)], talking),
    pick("good", "\"You earned that one.\"", [act("He looks for the joke in it. It takes him a while to believe there isn't one."), bell("Okay. Don't do that.")], [near(2)], talking),
    pick("see", "\"See you in October.\"", [bell("I already know the date.")], [rate(1)], talking),
    pick("clap", "Stand up and clap.", [act((n) => `You are on your feet before most of the room. The camera finds you. So does ${B(n)}. He nods, once.`)], [near(2), quiet(false), note("said-his-name")], silent),
    pick("sit", "Turn the TV off.", [], [near(-1)], silent),
  ],
};

// ---------------------------------------------------------------- the first time on that floor together

const bigFloor: Moment = {
  id: "nba.bell.the-big-floor", thread: T, kind: "talk", when: "after-game", stage: PRO, place: "tunnel",
  if: all((n) => !!metNow(n) && metNow(n)!.stage === "pro"),
  lines: [
    act((n) => `The first one up here. ${metNow(n)!.his!["pts"]} for him, ${metNow(n)!.pts} for you. Eighteen thousand people are looking for their cars.`),
    ...first("then",
      act((n) => `${B(n)} shakes hands down the line. Yours takes exactly as long as everybody else's.`, silent),
      bell("Do you know who I am now?", mark("didnt-know-him")),
      act((n) => `He is getting his own rebounds, at the far basket, with the lights going off. You walk past. ${B(n)} nods first.`, mark("nodded")),
      bell("They wrote about both of us today. Nine lines. I counted.", mark("talked-first"))),
    bell("I still have the other one. The first one. It was four.", all(talking, mark("talked-first"))),
    act("Somewhere up in the top row there are two seats nobody bought. You both look at them.", all(talking, mark("came-to-watch"))),
  ],
  choices: [
    pick("again", "Rebound for him. Ten minutes.", [act("You rebound. He shoots. A man with a broom waits, and then he stops waiting and watches.")], [near(2), note("rebounded")], talking),
    pick("count", "\"What's the count? All of them, since school.\"", [act("He doesn't have to think about it. He has it by quarter.")], [rate(1), near(1)], all(talking, metBefore)),
    pick("bus", "Catch the bus.", [bell("Go. I've got forty more.")], [], talking),
    pick("wait", "Wait for him by the tunnel.", [act((n) => `It takes him half an hour. "You're still here," says ${B(n)}. It isn't a question. "So are you," you say.`)], [near(2), quiet(false), note("said-his-name")], silent),
    pick("go", "Go.", [], [near(-1)], silent),
  ],
};

// ---------------------------------------------------------------- stay or go

const boxes: Moment = {
  id: "nba.bell.eleven-boxes", thread: T, kind: "phone", when: "between", stage: PRO,
  if: all(onClub, (n) => moved(n).length > 0 && proYears(n) >= 2, not(together), calm()),
  lines: [
    act((n) => `${B(n)} is with the ${hisClub(n)} now. You heard it the way everybody did.`),
    ...first("first",
      act("It has been a long time since your phone said his name. It doesn't say it today.", silent),
      bell("eleven boxes. nine are shoes", talking)),
    ...first("then",
      bell("they told me at breakfast. i finished the eggs. what else do you do", talking)),
    bell((n) => `you said a thing to me once. "${said(n).toLowerCase().replace(/\.$/, "")}". and then you did it. i think about that when i'm carrying stuff`, all(talking, mark("kept-the-promise"))),
    bell((n) => `you said a thing to me once. "${said(n).toLowerCase().replace(/\.$/, "")}". and then i beat you. i'm not bringing it up. i'm in a good mood because of it`, all(talking, mark("broke-the-promise"))),
  ],
  choices: [
    pick("help", "\"I'm good with boxes.\"", [bell("you're not. you once taped a box to a floor"), bell("saturday")], [near(2), note("carried-boxes")], talking),
    pick("better", "\"They gave up on you. Good.\"", [act("Read. Then, much later:"), bell("i needed one person to say it like that")], [rate(2)], talking),
    pick("quiet", "\"That's the job.\"", [bell("yeah"), act("He doesn't write for a while.")], [near(-1)], talking),
    pick("send", "Send him tape. No note.", [act("A box comes back. Inside it is the same roll of tape, half used, and a drawing of a circle.")], [near(2), quiet(false), note("carried-boxes")], silent),
    pick("nothing", "Nothing.", [], [near(-1)], silent),
  ],
};

/** Rare on purpose: he has to be close, rate you, need a team or be ready to leave one, and the drawn chance has to be yours. */
const treatedRight: Test = (n) => talking(n) && close(n) >= 5 && respect(n) >= 3 && !has(n, "said-nothing");
const theAsk: Moment = {
  id: "nba.bell.one-locker", thread: T, kind: "phone", when: "between", stage: PRO,
  if: all(summer, isIn, treatedRight, not(together), (n) => proYears(n) >= 5 && myClub(n) !== "" && lucky(n, "join", 0.2), calm(2)),
  lines: [
    act("The front office asks who you'd want. They ask every summer. This time they have a list, and it is a short one, and his name is at the bottom in pencil."),
    act((n) => `Your phone, the same night. ${B(n)}.`),
    bell("i'm not asking"),
    bell("i'm just saying i looked at a map"),
  ],
  choices: [
    pick("yes", "Call the front office. Say his name.", [
      act("They ask if you're sure. You say you have been guarded by him since you were eighteen and you are tired of it."),
      bell("the least money there is"), bell("i said yes before he finished. don't tell my agent"),
    ], [near(1), door("bell-joins"), coach(-1)]),
    pick("no", "\"I need you across the floor.\"", [act("He takes a long time with that one."), bell("yeah"), bell("me too. i just wanted to see if you'd say it")], [rate(2), note("needed-him-there")]),
  ],
};
const nextLocker: Moment = {
  id: "nba.bell.next-locker", thread: T, kind: "talk", when: "between", stage: PRO, place: "locker",
  if: all(together, calm(2)), do: [note("same-side")],
  lines: [
    act((n) => `The locker next to yours. ${full(n)} is hanging up one shirt, and then moving it an inch.`),
    ...first("hello",
      act((n) => `The two of you haven't spoken in years. The equipment man looks from one to the other and finds somewhere to be.`, silent),
      bell("I've never seen you from this side. You're shorter.", askedFor),
      bell("Don't say anything. They traded for me. I didn't pick it. I'm fine with it. That's all I'm saying.")),
  ],
  choices: [
    pick("ball", "Throw him the ball.", [act("He catches it without looking. He never could stand it when people did that.")], [near(1), rate(1), quiet(false)]),
    pick("book", "\"Who's going to keep the book now?\"", [bell("Me. Yours too. Somebody has to."), act("He already has a pencil behind his ear.")], [near(1), quiet(false)]),
    pick("rules", "\"One rule. Don't count my shots.\"", [bell("Four."), act("It's been one drill.")], [rate(1), quiet(false)]),
  ],
};

// ---------------------------------------------------------------- the last lap

const lastLap: Moment = {
  id: "nba.bell.whos-first", thread: T, kind: "phone", when: "between", stage: PRO,
  if: all((n) => age(n) >= 33 && has(n, "bell-is-in"), calm()),
  lines: [
    act((n) => `${B(n)}, on the phone, for once. There is a ball in the background, and it stops.`, talking),
    act((n) => `A piece in a magazine about the class you came from. Two photos. In his, ${B(n)} is under a basket, alone, getting his own rebound.`, silent),
    ...first("word",
      act("They asked him who was the best he ever played against. He said he'd have to think about it. Then he said your name, and asked them not to use it. They used it.", silent),
      bell("The knee talks when it rains. The other one's started answering.", all(mark("went-to-the-chair"))),
      bell("I did Sunday by myself today. I kept passing it to nobody.", mark("called-sundays")),
      bell("Remember the man with the broom? He'd be about a hundred. I still do the extra ten minutes.", mark("rebounded")),
      bell("I threw out a box last night. The one with your tape on it. I kept the tape.", mark("carried-boxes")),
      bell("I've been doing the count. Of how many I've got left. I don't like this one.")),
  ],
  choices: [
    pick("same", "\"Whoever quits first buys the fish.\"", [bell("You're going to make me play till I'm forty over a fish."), act("He doesn't say no.")], [near(1), rate(1), note("fish-bet")], talking),
    pick("tell", "Tell him you're scared of it too.", [act("The ball doesn't start again for a while."), bell("Okay. Good. I thought it was just me.")], [near(2), note("said-it-out-loud")], talking),
    pick("write", "Write to him about the magazine.", [act("\"You could have just said it.\" Three dots. \"i did just say it\"")], [near(3), quiet(false), note("said-it-out-loud")], silent),
    pick("cut", "Cut the page out. Don't tell anybody.", [act("It's in a drawer with an old piece of the Ledger.")], [rate(1)], silent),
    pick("fine", "\"We've got years.\"", [bell("Sure.")], [near(-1)], talking),
  ],
};

// ---------------------------------------------------------------- three endings

const done: Moment["stage"] = ["retired"];
/** Friends are made by turning up, not by answering nicely: the times you did something for him, and the times you didn't. */
const DEEDS = ["showed-up", "took-his-help", "halfway-gym", "said-sorry", "wrote-it-down", "asked-really", "went-to-the-chair", "called-sundays", "promised-his-night", "rebounded", "carried-boxes", "said-it-out-loud", "same-side"];
const MISSED = ["too-proud", "too-busy", "said-nothing", "page-nine"];
const turnedUp = (n: Parameters<Test>[0]) => DEEDS.filter((k) => has(n, k)).length - MISSED.filter((k) => has(n, k)).length;
export const friends: Test = (n) => talking(n) && close(n) >= 4 && turnedUp(n) >= (seasons(n) < 4 ? 3 : 4) && (!has(n, "piled-on") || has(n, "said-sorry"));
export const rivals: Test = (n) => !friends(n) && talking(n) && respect(n) + (hall(n) ? 1 : 0) >= 2;
const END = (id: string, end: string, when: Test, lines: Moment["lines"]): Moment => ({ id, thread: T, kind: "moment", when: "between", stage: done, place: "gym", end, if: when, lines });
const ends: Moment[] = [
  END("nba.bell.end-seven", "seven-on-sunday", friends, [
    act((n) => `A Sunday, a little before seven. Coach Amos's old gym. ${seasonWord(seasons(n))} are over, and your key still works.`),
    act((n) => `${B(n)} is at the far basket, getting his own rebounds.`),
    ...first("say",
      bell("I had your locker next to mine and I still never beat you to the gym. I'm starting today. You're late.", mark("same-side")),
      bell("You sat down on a bench with me once. I kept you the other end of this one. You're late.", mark("went-to-the-chair")),
      bell("You asked me once how it really was. Nobody else did. It was bad. Also, you're late.", mark("asked-really")),
      bell("There's carpet on this one now. By the door. You're late.", mark("halfway-gym")),
      bell("You're late."),
    ),
    act("You're not late. It's six fifty-eight."),
    bell("You owe me a fish.", mark("fish-bet")),
    bell("They put you in the Hall. I read the whole plaque. There's a comma missing.", hall),
    act("You said it out loud once, that you were scared of this. It turns out it's a gym and a ball.", mark("said-it-out-loud")),
    act("He passes you the ball. You shoot. He gets the rebound."),
  ]),
  END("nba.bell.end-lines", "nine-lines", rivals, [
    act((n) => `The week after you stop, an envelope. No letter in it. A piece of newspaper, one paragraph ringed in pen, and a photo of a paper calendar with nothing circled.`),
    ...first("say",
      bell("nine lines about you. i'm in two of them. i'll take it", hall),
      bell("you wrote first. twice i didn't answer. i know how many times", mark("wrote-first")),
      bell("i needed you over there. you know that right", mark("needed-him-there")),
      bell("nine lines about you. i'm in three of them. the good ones")),
    act("You find the first one, the one from when you were eighteen, and put them in the same drawer.", mark("bell-respects-you")),
    act((n) => `You never did have dinner. You could draw his jump shot from memory. ${B(n)} could draw yours.`),
  ]),
  END("nba.bell.end-delivered", "still-delivered", (n) => !friends(n) && !rivals(n), [
    act((n) => `They ask you, at the end, who was the toughest. You say ${full(n)}. You say it into eleven microphones.`),
    act("That night you write it to him too, so he has it from you."),
    act("You look under it before you go to sleep. Delivered."),
    // (At most two, the heaviest first: his knee, what was in the paper, the year you were busy, then the small ones.)
    ...atMost(2,
      act("You think about a bench under a basket, and a day when you had a game tomorrow.", mark("said-nothing")),
      act("You think about a corkboard, and a pin that could have been empty.", all(mark("piled-on"), not(mark("said-sorry")))),
      act("You think about a road map with a pencil dot on it, and a year when you were pretty busy.", mark("too-busy")),
      act("You think about a page nine, and who it was for.", mark("page-nine")),
      act("You think about a tunnel, and one word, and how you left it at one.", mark("said-his-name"))),
    tays((n) => `${b(n)} asked me how you're doing. i said ask him yourself. he said he's asking me`),
  ]),
];

export const RIVAL: Moment[] = [maps, schedule, paper, sorry, again, ...orSilent(seasonBook, ["call", "let"]), ...orSilent(standings, ["mail", "bin"]), knee, ...orSilent(yourNight, ["write", "face-down"]), ...orSilent(hisNight, ["clap", "sit"]), ...orSilent(bigFloor, ["wait", "go"]), ...orSilent(boxes, ["send", "nothing"]), theAsk, nextLocker, ...orSilent(lastLap, ["write", "cut"]), ...ends];
