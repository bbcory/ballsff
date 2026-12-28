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
    act((n) => `${B(n)} sends you a picture of a paper road map, folded all wrong. There's a pencil dot on ${myCollege(n)}, and another one on ${hisCollege(n)}.`),
    bell("its four fingers. i measured"),
    bell("nobody opens a gym here at seven on a sunday. i asked three people. one of em called somebody"),
    bell("i saved you a top row seat here. one seat. its behind a pole", mark("came-to-watch")),
  ],
  choices: [
    pick("half", "\"Two fingers each. Find us a gym in the middle.\"", [act("Nine minutes go by."), bell("theres a church with a hoop. one hoop. it has carpet")], [near(1), note("halfway-gym")]),
    pick("november", "\"Save it for when we play you.\"", [bell("ok. im saving it. i got a drawer")], [rate(1), note("saved-it")]),
    pick("busy", "\"I'm gonna be pretty busy this year.\"", [bell("right"), act("He doesn't send the next picture.")], [near(-2), note("too-busy")]),
  ],
};
const schedule: Moment = {
  id: "nba.bell.the-schedule", thread: T, kind: "phone", when: "between", stage: COLLEGE,
  if: all(fresh, calm(), mark("bell-respects-you")),
  lines: [
    act((n) => `${B(n)} sends a picture of the ${hisCollege(n)} schedule taped up inside a locker. There's a box drawn around one game, and it's yours.`),
    bell("they gave me a pen for signing stuff. nobodys asked me to sign anything. so"),
    ...first("why", bell("coach amos asked how you are. i said ask him yourself. he said hes asking me", mark("needle")), bell("still cant believe that was you up there with the hood. wait no. that was me", mark("came-to-watch"))),
  ],
  choices: [
    pick("box", "Send him yours, same game with the same box.", [bell("your box is crooked"), bell("mines better")], [rate(1), near(1), note("saved-it")]),
    pick("gym", "\"You still getting up at seven on Sundays?\"", [act("It takes a long time."), bell("six now"), bell("its an hour. bring your own ball")], [near(2), note("halfway-gym")]),
    pick("fine", "\"Tell him I'm doing fine.\"", [bell("tell him yourself. im not your phone")], [rate(-1), note("too-busy")]),
  ],
};
const paper: Moment = {
  id: "nba.bell.not-from-him", thread: T, kind: "phone", when: "between", stage: COLLEGE,
  if: all(fresh, calm(), cold),
  lines: [
    say(PRUITT, (n) => `I'm doing one last piece on your class. ${B(n)} says he picked ${hisCollege(n)} 'cause nobody there ever heard of you.`),
    say(PRUITT, "He laughed when he said it. I've been doing this a while, and that wasn't a real laugh."),
  ],
  choices: [
    pick("write", "Write him one line.", [act("You write four lines and delete three. What's left says \"Good luck up there.\" Delivered."), act("In the morning there's one little gray word under it: Read.")], [near(1), note("wrote-first")]),
    pick("quote", "\"Tell him I'd never heard of it either.\"", [say(PRUITT, "Oh, I'm printing that one."), act("It's a little piece on page nine, and everybody you know sends it to you.")], [rate(-1), fans(6), note("page-nine")]),
    pick("nothing", "\"No comment.\"", [say(PRUITT, "He told me you'd say that.")], []),
  ],
};

// ---- won back: what was said about his ankle

const sorry: Moment = {
  id: "nba.bell.the-clipping", thread: T, kind: "phone", when: "between", stage: COLLEGE,
  if: all(calm(4), mark("piled-on"), (n) => since(n) > 1 || week(n) >= 7),
  lines: [
    act((n) => `Somebody sends you a picture from inside the ${hisCollege(n)} gym. There's a bulletin board by the ice machine with a bus schedule, a lost key, and a clipping from the Ledger.`),
    act("The headline on it is one word in quotes: EASIER. The paper's turned yellow. Somebody carried it from his old gym to this one.", mark("said-easier")),
    act("It's his worst game that season, the way you posted it, printed out and going soft at the corners. Somebody carried it from his old gym to this one.", mark("posted-his-line")),
    tays("ok so he KEPT it"),
  ],
  choices: [
    pick("say", "Text him \"That was a cheap thing to say. I'm sorry.\"", [
      act("Nothing. Not that night, and not the next day either."), act("On the third day he sends a picture of the same bulletin board. There's the bus schedule, the lost key, and a pin with nothing on it."),
    ], [near(3), note("said-sorry"), quiet(false)]),
    pick("joke", "Text him \"You oughta get that framed.\"", [act("It says Read, and that's all it ever says.")], [near(-1), rate(-1)]),
    pick("leave", "Just leave it up there.", [tays("ok. your call. i just think a guy who keeps the paper wants something")], []),
  ],
};

// ---------------------------------------------------------------- the first year's promise: a night against him

const again: Moment = {
  id: "nba.bell.same-look", thread: T, kind: "faceoff", when: "before-game", stage: COLLEGE, place: "gym",
  if: all(nextIsHim, not(after("nba.bell.same-look"))),
  lines: [
    act((n) => `Layup lines. ${full(n)} has ${hisCollege(n)} across his chest, and he's the last one still shooting.`),
    ...first("look",
      act("He looks right through you, up at the clock.", silent),
      bell("That carpet's bad for my knees, man. Come on. Let's do this on wood.", mark("halfway-gym")),
      bell("I opened the drawer this morning. It was nothing but you in there.", mark("saved-it")),
      bell("You owe me one from Friday.", mark("kept-the-promise")),
      bell("Say something nice about the other team. You used to be good at that.", mark("praised-him")),
      bell("I counted. Nobody in this whole building has guarded you two times. Except me.")),
  ],
};
const seasonBook: Moment = {
  id: "nba.bell.nobody-keeps-the-book", thread: T, kind: "talk", when: "after-game", stage: COLLEGE, place: "tunnel",
  if: all((n) => !!metNow(n)),
  lines: [
    act("You're in the hallway between the locker rooms, and there's a screen on the wall showing the final numbers. Nobody writes it down by hand here."),
    ...first("score",
      act((n) => `${B(n)} stops under it: ${metNow(n)!.his!["pts"]} for him, ${metNow(n)!.pts} for you. He reads it twice, like he's checking a receipt, and goes on in without looking around.`, silent),
      bell((n) => `${metNow(n)!.his!["pts"]}. And you had ${metNow(n)!.pts}. I don't like having to read it off a TV.`, (n) => metNow(n)!.won),
      bell((n) => `${metNow(n)!.his!["pts"]}. You had ${metNow(n)!.pts}. I'd like it in pencil.`)),
    ...first("paper",
      bell("That writer still calls me, you know. He asks did you say anything. I tell him you gave him nothing one time and he never got over it.", all(talking, mark("gave-him-nothing"))),
      bell("My mom framed it. \"Hardest worker.\" I told you not to do that.", all(talking, mark("praised-him"))),
      act("He's written something small on his wrist tape in his own handwriting: ALL VOLUME.", mark("was-quoted"))),
  ],
  choices: [
    pick("pencil", "Write it on his hand. In pen.", [act("He holds still while you do it, both numbers and the date."), bell("I gotta shower, you know."), act("You hear later that he didn't wash it off.")], [near(1), rate(1), note("wrote-it-down")], talking),
    pick("next", "\"Same time next year.\"", [bell("I'll have more than you."), act("A moment."), bell("You'll have more too. That's the annoying part.")], [rate(1)], talking),
    pick("sit", "Sit down against the wall and don't say anything.", [act("He sits down against the other wall. Two buses are running outside. Four minutes go by, and then somebody yells his name.")], [near(2), note("wrote-it-down")], talking),
    pick("call", "Say his name.", [act("He stops with his hand on the door and doesn't turn around. You say \"good game,\" out loud this time."), act((n) => `"Yeah," ${B(n)} says. It's the first word you've had from him in months.`)], [near(2), quiet(false), note("said-his-name")], silent),
    pick("let", "Let him go.", [act("The door swings a couple of times and stops.")], [], silent),
  ],
};

const standings: Moment = {
  id: "nba.bell.two-columns", thread: T, kind: "phone", when: "between", stage: COLLEGE,
  if: all((n) => n.stage === "college" && week(n) >= 10 && week(n) <= 14 && kneed(n) === undefined, calm()),
  lines: [
    act((n) => `It's a page of standings in tiny print: ${hisCollege(n)} ${hisRec(n)}, ${B(n)} at ${hisCollegeAvg(n)} a game, and ${myCollege(n)} ${myRec(n)}.`),
    ...first("who",
      act("He didn't send it, Tay did. There's a coffee ring on it.", silent),
      bell("were ahead of you. im not saying anything. im just sending you a picture of the paper", better),
      bell("youre ahead of us. my roommate asked why i was drawing on the sports page")),
    ...first("you",
      bell("you start there. i looked", all(talking, starting)),
      bell("they got you on the bench. are they ok over there", talking)),
  ],
  choices: [
    pick("count", "\"It's not over till March.\"", [bell("i know how many weeks that is. im not gonna say it. youd worry about me")], [rate(1)], talking),
    pick("real", "\"For real, how is it up there?\"", [act("It takes him till the next morning."), bell("loud. then real quiet"), bell("you?")], [near(2), note("asked-really")], talking),
    pick("help", "\"Come sit next to me, then.\"", [bell("dont play"), bell("which side")], [near(1)], all(talking, not(starting))),
    pick("mail", "Stick it in an envelope and mail it to him.", [act("You don't put a note in, you just circle your own line in pen. A week later it comes back with his line circled too.")], [near(2), quiet(false), note("wrote-first")], silent),
    pick("bin", "Throw it out.", [], [near(-1)], silent),
  ],
};

// ---------------------------------------------------------------- the setback: his knee

const kneeDue: Test = (n) => kneed(n) === undefined && !together(n) && ((n.stage === "college" && year(n) >= 2 && week(n) >= 7 && week(n) <= 20) || (onClub(n) && proYears(n) >= 3 && !summer(n)));
const knee: Moment = {
  id: "nba.bell.the-knee", thread: T, kind: "talk", when: "between", stage: ["college", "pro"], place: "gym", title: "The other one",
  if: all(kneeDue, calm()), do: [door("bell-hurt")],
  lines: [
    act((n) => `Nobody even touched him. He planted, and next thing he was sitting on the floor staring at his own leg like it had said something. ${B(n)} is out for months.`),
    ...first("who",
      tays("They carried him again. That's twice I've watched that.", mark("showed-up")),
      tays("You texted him two words last time. I'm just saying.", mark("texted")),
      tays("I know what you said about the ankle. Everybody knows. What are you gonna say about this?", all(mark("piled-on"), not(mark("said-sorry")))),
      tays("He sent you four clips when it was you.", mark("took-his-help")),
      tays("He told you about your elbow and you told him you were fine. He won't tell you he's not.", mark("too-proud")),
      tays("You wrote \"fair\" one time. He still talks about that. One word.", mark("owned-it")),
      tays("He posted your bad night one time and you let it go. Now it's his.", mark("let-it-go")),
      tays("He won't call anybody. You know that.")),
  ],
  choices: [
    pick("go", "Go. You'll miss a day of practice.", [
      act((n) => `The gym lights are half on. ${B(n)} is on a bench under the basket with a brace, leg straight out. There's one ball, and he's been rolling after it.`),
      ...first("chair",
        bell("You're late. Last time it was my ankle and you were here the next day.", mark("showed-up")),
        bell("If you came to say it got easier, it did. For everybody.", mark("said-easier")),
        bell("I'm not gonna cry. I did that already. It was Tuesday.", silent),
        bell("I made two hundred and six from this bench. I'm counting the ones that roll back.")),
      act("You rebound, you pass, he shoots. Neither one of you says a word till two hundred and fifty."),
    ], [near(3), rate(1), coach(-2), note("went-to-the-chair"), quiet(false)]),
    pick("call", "Call him every Sunday at seven.", [act("The first time he doesn't pick up. The second time he picks up, says nothing, and you hear a ball. The third time he says, \"It's six where I am.\"")], [near(2), note("called-sundays"), quiet(false)]),
    pick("word", "Text him \"get right.\"", [act("Delivered. You know that word real well by now.", silent), bell("k. thats the second time you sent me that", all(talking, mark("texted"))), bell("k", all(talking, not(mark("texted"))))], []),
    pick("none", "You've got a game tomorrow.", [act("You do have a game tomorrow. Nobody asks you about it after.")], [near(-2), note("said-nothing"), quiet(true)]),
  ],
};

// ---------------------------------------------------------------- draft night, twice

const ordinal = (k: number) => `${k}${k % 100 >= 11 && k % 100 <= 13 ? "th" : k % 10 === 1 ? "st" : k % 10 === 2 ? "nd" : k % 10 === 3 ? "rd" : "th"}`;
const yourNight: Moment = {
  id: "nba.bell.your-name", thread: T, kind: "phone", when: "between", stage: PRO,
  // (Draft night's phone: looked at that summer, or never.)
  date: "June", if: all((n) => proYears(n) === 0, (n) => (n.save.world as HoopsWorld).pro?.ph === "summer", not(isIn)),
  lines: [
    act((n) => (drafted(n) ? `You've got two hundred and some messages. One's from ${B(n)}, sent a minute after they called your name.` : `They never called your name, and you signed for the summer anyway. ${B(n)} texted before anybody else did.`), talking),
    act("Two hundred and some messages. You look for one name, and then you look again. It's not there.", all(silent, (n) => !!drafted(n))),
    act("They never called your name, and you signed for the summer anyway. The one guy who counts everything hasn't written.", all(silent, (n) => !drafted(n))),
    ...first("word",
      bell((n) => `${ordinal(drafted(n)!.pick)}. i had you at ${Math.max(1, drafted(n)!.pick - 3)}. i was in the building in my head`, all(talking, (n) => !!drafted(n) && drafted(n)!.pick > 4)),
      bell((n) => `${ordinal(drafted(n)!.pick)}. ok. OK. now i know what i need`, all(talking, (n) => !!drafted(n))),
      bell("sixty names. i counted all sixty. every one of em is gonna have to see you in october", talking)),
    ...first("old",
      bell("nobodys calling it all volume now", all(talking, mark("was-quoted"))),
      bell("you wrote it on my hand one time. do it again next year. ill need more room", all(talking, mark("wrote-it-down")))),
  ],
  choices: [
    pick("next", "\"Your turn next year. I'll be there.\"", [bell("in the building or in your head"), act("You tell him he'll see.")], [near(1), note("promised-his-night")], talking),
    pick("gym", "\"Seven on Sunday?\"", [bell("you just got DRAFTED", (n) => !!drafted(n)), bell("ok. seven")], [near(1), rate(1)], talking),
    pick("write", "Text him first.", [act("You text him \"You'd have hated the suits.\" Delivered. Then, for the first time in a long time, you see three dots. They stop.")], [near(1), note("wrote-first")], silent),
    pick("no", "Flip your phone face down.", [act("It buzzes all night.")]),
    pick("face-down", "Flip your phone face down.", [act("It buzzes all night, and none of it's him.")]),
  ],
};
const mine = (n: Parameters<Test>[0]) => drafted(n)?.pick ?? 99;
const higher: Test = (n) => hisPick(n) > 0 && hisPick(n) < mine(n);
const hisNight: Moment = {
  id: "nba.bell.his-night", thread: T, kind: "moment", when: "between", stage: PRO, place: "stage", title: "His night",
  if: all(isIn, (n) => onClub(n) || hisPick(n) > 0, calm(2)), do: [note("bell-is-in")],
  lines: [
    act((n) => `It's a year after yours. ${B(n)} goes ${ordinal(hisPick(n))}, in a gray suit with the tag still on the sleeve.`, (n) => hisPick(n) > 0),
    act((n) => `It's a year after yours. They read sixty names and ${B(n)}'s isn't one of them. By midnight he's got a deal and a flight.`, (n) => hisPick(n) === 0),
    act("You kept your word. You're in the eleventh row, behind somebody's uncle.", mark("promised-his-night")),
    ...first("math",
      act((n) => `They ask him about you. "I'm ahead of somebody," ${B(n)} says. He gives your number, ${mine(n)}, and then his own, and he doesn't smile.`, all(silent, higher, (n) => !!drafted(n))),
      act((n) => `They ask him about you. "Who?" ${B(n)} says.`, silent),
      bell((n) => `${hisPick(n)}. You were ${mine(n)}. I did the math before I even hugged my mom.`, all(higher, (n) => !!drafted(n))),
      bell((n) => `${hisPick(n)}. You were ${mine(n)}. I'm gonna think about that till I'm like sixty.`, (n) => hisPick(n) > 0 && !!drafted(n)),
      bell("They read sixty names and I listened to all sixty. I can say 'em. You want me to say 'em?", (n) => hisPick(n) === 0),
      bell("Somebody finally called my name out loud. It sounded like some other guy.")),
  ],
  choices: [
    pick("tag", "\"You left the tag on.\"", [bell("It's going back Monday."), act("He means it. You find out later he really did return it.")], [near(1), rate(1)], talking),
    pick("good", "\"You earned that one.\"", [act("He waits for the joke. It takes him a while to believe there isn't one."), bell("Okay. Don't do that to me.")], [near(2)], talking),
    pick("see", "\"See you in October.\"", [bell("I already know what day.")], [rate(1)], talking),
    pick("clap", "Stand up and clap.", [act((n) => `You're on your feet before most of the room. The camera finds you, and so does ${B(n)}. He nods one time.`)], [near(2), quiet(false), note("said-his-name")], silent),
    pick("sit", "Turn the TV off.", [], [near(-1)], silent),
  ],
};

// ---------------------------------------------------------------- the first time on that floor together

const bigFloor: Moment = {
  id: "nba.bell.the-big-floor", thread: T, kind: "talk", when: "after-game", stage: PRO, place: "tunnel",
  if: all((n) => !!metNow(n) && metNow(n)!.stage === "pro"),
  lines: [
    act((n) => `The first one up here: ${metNow(n)!.his!["pts"]} for him, ${metNow(n)!.pts} for you. Eighteen thousand people are out looking for their cars.`),
    ...first("then",
      act((n) => `${B(n)} shakes hands down the line, and yours takes exactly as long as everybody else's.`, silent),
      bell("Do you know who I am now?", mark("didnt-know-him")),
      act((n) => `He's getting his own rebounds at the far basket while the lights shut off. You walk by, and ${B(n)} nods first.`, mark("nodded")),
      bell("They wrote about both of us today. Nine lines. I counted.", mark("talked-first"))),
    bell("I still got the other one. The first one. It was four.", all(talking, mark("talked-first"))),
    act("Way up in the top row there's two seats nobody bought, and you're both looking at 'em.", all(talking, mark("came-to-watch"))),
  ],
  choices: [
    pick("again", "Rebound for him for ten minutes.", [act("You rebound and he shoots. A guy with a broom waits, and then he quits waiting and just watches.")], [near(2), note("rebounded")], talking),
    pick("count", "\"What's the count? All of them, since school.\"", [act("He doesn't even have to think. He's got it by quarter.")], [rate(1), near(1)], all(talking, metBefore)),
    pick("bus", "Go catch your bus.", [bell("Go on. I got forty more.")], [], talking),
    pick("wait", "Wait for him by the tunnel.", [act((n) => `It takes him half an hour. "You're still here," ${B(n)} says, and it's not a question. "So are you," you tell him.`)], [near(2), quiet(false), note("said-his-name")], silent),
    pick("go", "Go.", [], [near(-1)], silent),
  ],
};

// ---------------------------------------------------------------- stay or go

const boxes: Moment = {
  id: "nba.bell.eleven-boxes", thread: T, kind: "phone", when: "between", stage: PRO,
  if: all(onClub, (n) => moved(n).length > 0 && proYears(n) >= 2, not(together), calm()),
  lines: [
    act((n) => `${B(n)} plays for the ${hisClub(n)} now. You found out the same way everybody did.`),
    ...first("first",
      act("Your phone hasn't said his name in a long time. It doesn't today either.", silent),
      bell("eleven boxes. nine are shoes", talking)),
    ...first("then",
      bell("they told me at breakfast. i finished my eggs. what else do you do", talking)),
    bell((n) => `you said a thing to me one time. "${said(n).toLowerCase().replace(/\.$/, "")}". and then you did it. i think about that when im carrying stuff`, all(talking, mark("kept-the-promise"))),
    bell((n) => `you said a thing to me one time. "${said(n).toLowerCase().replace(/\.$/, "")}". and then i beat you. im not bringing it up. im in a good mood cause of it`, all(talking, mark("broke-the-promise"))),
  ],
  choices: [
    pick("help", "\"I'm good with boxes.\"", [bell("youre not. you taped a box to the floor one time"), bell("saturday")], [near(2), note("carried-boxes")], talking),
    pick("better", "\"They gave up on you. Good for us.\"", [act("It says Read. A lot later:"), bell("i needed one person to say it just like that")], [rate(2)], talking),
    pick("quiet", "\"That's the job.\"", [bell("yeah"), act("He doesn't write for a while.")], [near(-1)], talking),
    pick("send", "Mail him tape, no note.", [act("A box comes back. It's got the same roll of tape in it, half used, and a drawing of a circle.")], [near(2), quiet(false), note("carried-boxes")], silent),
    pick("nothing", "Nothing.", [], [near(-1)], silent),
  ],
};

/** Rare on purpose: he has to be close, rate you, need a team or be ready to leave one, and the drawn chance has to be yours. */
const treatedRight: Test = (n) => talking(n) && close(n) >= 5 && respect(n) >= 3 && !has(n, "said-nothing");
const theAsk: Moment = {
  id: "nba.bell.one-locker", thread: T, kind: "phone", when: "between", stage: PRO,
  if: all(summer, isIn, treatedRight, not(together), (n) => proYears(n) >= 5 && myClub(n) !== "" && lucky(n, "join", 0.2), calm(2)),
  lines: [
    act("The front office asks who you'd want. They ask every summer, only this time there's a short list, and his name's at the bottom in pencil."),
    act((n) => `That same night your phone lights up. It's ${B(n)}.`),
    bell("im not asking"),
    bell("im just saying i looked at a map"),
  ],
  choices: [
    pick("yes", "Call the front office and say his name.", [
      act("They ask are you sure. You tell 'em he's been guarding you since you were eighteen and you're tired of it."),
      bell("the least money there is"), bell("i said yes before he finished. dont tell my agent"),
    ], [near(1), door("bell-joins"), coach(-1)]),
    pick("no", "\"I need you across the floor from me.\"", [act("He takes a long time with that one."), bell("yeah"), bell("me too. i just wanted to see if youd say it")], [rate(2), note("needed-him-there")]),
  ],
};
const nextLocker: Moment = {
  id: "nba.bell.next-locker", thread: T, kind: "talk", when: "between", stage: PRO, place: "locker",
  if: all(together, calm(2)), do: [note("same-side")],
  lines: [
    act((n) => `At the locker next to yours, ${full(n)} is hanging up one shirt, and then moving it over an inch.`),
    ...first("hello",
      act((n) => `You two haven't talked in years. The equipment guy looks back and forth and finds someplace else to be.`, silent),
      bell("I never saw you from this side. You're shorter.", askedFor),
      bell("Don't say anything. They traded for me. I didn't pick it. I'm fine with it. That's all I'm saying.")),
  ],
  choices: [
    pick("ball", "Throw him the ball.", [act("He catches it without looking. He always hated it when people did that.")], [near(1), rate(1), quiet(false)]),
    pick("book", "\"So who's gonna keep the book now?\"", [bell("Me. Yours too. Somebody's got to."), act("He's already got a pencil behind his ear.")], [near(1), quiet(false)]),
    pick("rules", "\"One rule. Don't count my shots.\"", [bell("Four."), act("We've done one drill, man.")], [rate(1), quiet(false)]),
  ],
};

// ---------------------------------------------------------------- the last lap

const lastLap: Moment = {
  id: "nba.bell.whos-first", thread: T, kind: "phone", when: "between", stage: PRO,
  if: all((n) => age(n) >= 33 && has(n, "bell-is-in"), calm()),
  lines: [
    act((n) => `It's ${B(n)} on the phone, for once. There's a ball bouncing in the background, and then it stops.`, talking),
    act((n) => `There's a magazine piece about your class with two photos. In his, ${B(n)} is under a basket by himself, getting his own rebound.`, silent),
    ...first("word",
      act("They asked him who's the best he ever played against. He said he'd have to think. Then he said your name and asked 'em not to use it. They used it.", silent),
      bell("My knee talks when it rains. The other one's started answering it.", all(mark("went-to-the-chair"))),
      bell("I did Sunday by myself today. I kept passing it to nobody.", mark("called-sundays")),
      bell("Remember the guy with the broom? He'd be like a hundred now. I still do the extra ten minutes.", mark("rebounded")),
      bell("I threw out a box last night, the one with your tape on it. I kept the tape.", mark("carried-boxes")),
      bell("I've been doing the count, of how many I got left. I don't like this one.")),
  ],
  choices: [
    pick("same", "\"Whoever quits first buys the fish.\"", [bell("So you're gonna make me play till I'm forty over a fish."), act("He doesn't say no, though.")], [near(1), rate(1), note("fish-bet")], talking),
    pick("tell", "Tell him it scares you too.", [act("The ball doesn't start back up for a while."), bell("Okay. Good. I thought it was just me.")], [near(2), note("said-it-out-loud")], talking),
    pick("write", "Text him about the magazine.", [act("\"You could've just said it to me.\" Three dots, then \"i did just say it\"")], [near(3), quiet(false), note("said-it-out-loud")], silent),
    pick("cut", "Cut out the page and don't tell anybody.", [act("It goes in a drawer with that old piece of the Ledger.")], [rate(1)], silent),
    pick("fine", "\"We got years, man.\"", [bell("Sure we do.")], [near(-1)], talking),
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
    act((n) => `A Sunday, a little before seven, at Coach Amos's old gym. ${seasonWord(seasons(n))} are done, and your key still works.`),
    act((n) => `${B(n)} is down at the far basket, getting his own rebounds.`),
    ...first("say",
      bell("I had my locker next to yours and I still never beat you to the gym. I'm starting today. You're late.", mark("same-side")),
      bell("You sat down on a bench with me one time. I saved you the other end of this one. You're late.", mark("went-to-the-chair")),
      bell("You asked me one time how it really was. Nobody else did. It was bad. Also, you're late.", mark("asked-really")),
      bell("There's carpet on this one now, over by the door. You're late.", mark("halfway-gym")),
      bell("You're late."),
    ),
    act("You're not late. It's six fifty-eight."),
    bell("You owe me a fish.", mark("fish-bet")),
    bell("So they put you in the Hall. I read the whole plaque. It's missing a comma.", hall),
    act("You said it out loud one time, that this part scared you. Turns out it's a gym and a ball.", mark("said-it-out-loud")),
    act("He passes you the ball. You shoot, and he gets the rebound."),
  ]),
  END("nba.bell.end-lines", "nine-lines", rivals, [
    act((n) => `The week after you quit, you get an envelope with no letter in it. It's one newspaper paragraph circled in pen, and a picture of a paper calendar with nothing circled.`),
    ...first("say",
      bell("nine lines about you. im in two of em. ill take it", hall),
      bell("you wrote first. two times i didnt answer. i know how many times", mark("wrote-first")),
      bell("i needed you over there. you know that right", mark("needed-him-there")),
      bell("nine lines about you. im in three of em. the good ones")),
    act("You dig out the first one, from when you were eighteen, and put 'em in the same drawer.", mark("bell-respects-you")),
    act((n) => `You two never did have dinner. You could draw his jump shot from memory, and ${B(n)} could draw yours.`),
  ]),
  END("nba.bell.end-delivered", "still-delivered", (n) => !friends(n) && !rivals(n), [
    act((n) => `At the end they ask who was the toughest. You say ${full(n)}, right into eleven microphones.`),
    act("That night you text it to him too, so he's got it from you."),
    act("You check under it before you go to sleep. Delivered."),
    // (At most two, the heaviest first: his knee, what was in the paper, the year you were busy, then the small ones.)
    ...atMost(2,
      act("You think about a bench under a basket, and a day when you had a game tomorrow.", mark("said-nothing")),
      act("You think about a bulletin board, and a pin that could've had nothing on it.", all(mark("piled-on"), not(mark("said-sorry")))),
      act("You think about a road map with a pencil dot, and a year when you were pretty busy.", mark("too-busy")),
      act("You think about page nine, and who it was for.", mark("page-nine")),
      act("You think about a tunnel, and one word, and how you stopped at one.", mark("said-his-name"))),
    tays((n) => `${b(n)} asked me how you're doing. i said ask him yourself. he said hes asking me`),
  ]),
];

export const RIVAL: Moment[] = [maps, schedule, paper, sorry, again, ...orSilent(seasonBook, ["call", "let"]), ...orSilent(standings, ["mail", "bin"]), knee, ...orSilent(yourNight, ["write", "face-down"]), ...orSilent(hisNight, ["clap", "sit"]), ...orSilent(bigFloor, ["wait", "go"]), ...orSilent(boxes, ["send", "nothing"]), theAsk, nextLocker, ...orSilent(lastLap, ["write", "cut"]), ...ends];
