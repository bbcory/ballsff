/**
 * Career story · Basketball, chapter 3, "Somebody": seasons two to about five. The town knows you now, everyone wants a piece, and Sunny Reyes is still trying to be here in October.
 * Written from BB Players/STORY-CHAPTER-3.md, line by line. Every scene says in its tag where in a season it belongs (tale/season.ts), and in its `if` what has to have happened; a
 * fact the game doesn't have keeps its scene waiting (league.ts), it is never made up. Only in a career that began with chapter 2.
 */
import type { CareerSave } from "../../contract";
import { opensNext, seasonOf } from "../../tale/season";
import type { Moment, TaleNow, TalePack, Test } from "../../tale/types";
import { BARBER, bell, chose, dez, DEZ, door, him, hurt, junie, JUNIE, just, known, losing, lou, me, over, PAINTER, par, PARENT, PERRY, pike, PIKE, pts, quade, QUADE, quietly, renner, RENNER, scene, season, seen, since, stat, summer, sunny, SUNNY, tagsOf, talks, TAPE, tay, THEN, THREE, TWO, vance, VANCE, vs, winning, won } from "./kit";
import { chair, club, dezNear, homeClub, hot, just as filed, L, lostRow, phase, rennerHere, sunnyAvg, sunnyHere, sunnyTeam, thisYear, years } from "./league";
import { act as narr, all, any, first, LOU, mark, near, not, note, pick, rate, say, TAY, W } from "./read";
import { BELL, bellIn, game, world, worldOf, youIn } from "./world";

const ORANGES = "Man with oranges", VET = "The man beside you";
const opp = (t: (n: TaleNow) => number | undefined): Test => (n) => { const x = t(n), l = L(n); return x !== undefined && !!l?.next && l.next.opp === x && x !== l.t; };
const oldTeam = (n: TaleNow) => (thisYear("trade")(n) || W(n).tale?.went?.s === W(n).season - 1 ? W(n).tale?.went?.from : undefined);
const { part: some, person, town } = tagsOf("somebody", "name", "turn");

export const SOMEBODY_MOMENTS: Moment[] = [
  // ---- what the summers settle, without a word: where Dez went, whether Sunny is kept, whom Renner still coaches
  ...[1, 2, 3, 4, 5, 6].map((y) => scene("books", `year-${y}`, "moment", "event", null, all(years(y), summer, y > 1 ? seen(`books.year-${y - 1}`) : () => true), { must: true, lines: [], do: [door("league-year")], ...(y === 6 ? { end: "closed" } : {}) })),

  // ================================================================ A. summers and openings
  scene("orange", "somebody", "talk", "between", some(["summer", "open"]), years(1, 1), {
    place: "home", end: "told",
    lines: [
      narr("Coral Street. A guy stops outside Fresh Cuts holding a bag of oranges, and stares at you way too long."),
      ...first("who", say(ORANGES, "Hey, you're HIM!", (n) => !!W(n).tale?.top), say(ORANGES, "You're him, right? No, wait, hold on. You're the guy he passes to.")),
      narr("Lou, not even looking up:"), lou("He's somebody, all right. Buy an orange off him and he'll sign it."),
    ],
    choices: [
      pick("sign", "Sign the guy's orange.", [say(ORANGES, "Well, now I can't eat it. There goes my lunch.")], [note("orange")]),
      pick("which", "\"Which guy do you think I am?\"", [narr("He gives it an honest try."), say(ORANGES, "The tall one. You know, out of all the tall ones.")], [near(1, LOU)]),
      pick("not", "\"Not today, man.\"", [say(ORANGES, "Oh. Okay."), narr("He turns to Lou."), say(ORANGES, "He's gotten all weird.")], [note("no-orange")]),
    ],
  }),
  scene("hooks", "elsewhere", "phone", "between", person(SUNNY, ["summer", "open"]), all(years(1, 2), (n) => !!chair(n).cut && sunnyTeam(n) !== undefined && !sunnyHere(n)), {
    end: "told",
    lines: [
      narr("Your phone buzzes with a picture, a locker with two hooks. The tape on top says REYES."),
      sunny("Look at that, HOOKS! It's a one year deal, well, half a year. They can cut me whenever, but I got hooks!"), sunny("And listen, new place. Nobody here knows about the sock."),
    ],
    choices: [
      pick("sock", "\"Man, I still got the sock.\"", [narr("A long pause on his end."), sunny("Why would you keep that?"), narr("Then another one."), sunny("Wait, what drawer is it in?")], [near(2, SUNNY)]),
      pick("when", "\"So when do you play us?\"", [sunny("February. I've been staring at that date since August, which is totally normal.")], [near(1, SUNNY)]),
      pick("good", "\"I'm happy for you, Sunny.\"", [sunny("Aw, don't say it like a card from your dentist.")], [rate(1, SUNNY)]),
    ],
  }),
  scene("tayjob", "key", "phone", "between", person(TAY, ["summer", "open"]), any(all(chose("tay.pharmacy", "two", "step"), years(1)), all(chose("payroll.title", "none"), (n) => years(2)(n) && !filedNow(n, "payroll.title"))), {
    end: "taken",
    lines: [tay("hey so the rec center"), tay("the one with the good floor"), tay("theyre looking for somebody for afternoons"), tay("like a whole person. you get a key"), tay("nobody there knows about you. i asked. one guy said who")],
    choices: [
      pick("take", "\"You should take it.\"", [tay("yeah?"), tay("wow you said that fast"), tay("ok")], [near(2, TAY), note("tay-key")]),
      pick("me", "\"Or come work for me instead.\"", [tay("doing what tho"), tay("just being around?"), narr("An hour goes by."), tay("ok im gonna take the key")], [near(-1, TAY), note("tay-key")]),
      pick("who", "\"Wait, who said who?\"", [tay("a kid named reuben. hes six"), tay("i love him so much")], [near(1, TAY), note("tay-key")]),
    ],
  }),
  scene("payroll", "title", "phone", "between", person(TAY, ["summer", "open"]), all(chose("tay.pharmacy", "not"), years(1)), {
    end: "asked",
    lines: [tay("ok so"), tay("if im not just the friend"), tay("whats the job"), tay("cause i can drive. i can handle tickets. i can tell your cousin no"), tay("but it has to be a real one. with a title")],
    choices: [
      pick("house", "\"You run my whole house.\"", [tay("dude thats a mom"), tay("...fine")], [near(1, TAY), note("hired")]),
      pick("none", "\"There isn't really a job, Tay.\"", [tay("ok"), tay("yeah no youre right"), tay("rec center called back anyway")], [rate(1, TAY)]),
      pick("make", "\"Make up whatever title you want.\"", [tay("Director"), tay("of"), tay("ok ill get back to you on that")], [near(2, TAY), note("hired"), note("director")]),
    ],
  }),
  scene("rice", "weather", "phone", "between", person(PARENT, ["open", "turn", "end"], { day: true }), filed(3, "contract", "trade", "allstar", "injury"), {
    lines: [par("I only had it on for the weather."), par("Some man with a lot of teeth told me about you, before you did.")],
    choices: [
      pick("about", "\"I was just about to call.\"", [par("You were about to. I made a whole pot of rice for about to.")], [near(-1, PARENT)]),
      pick("eat", "\"Hey, did you eat?\"", [narr("Nothing for a long time."), par("Don't you go doing mine.")], [near(2, PARENT)]),
      pick("ask", "\"I'm sorry. Ask me whatever you want.\"", [narr("A pot lid rattles."), par("Are they gonna feed you over there?")], [near(1, PARENT)]),
    ],
  }),
  // (The next time the news is faster than you are.)
  scene("rice", "saw", "phone", "between", THEN, all(filed(3, "trade", "allstar", "injury"), since("rice.weather", 12)), { end: "saw", lines: [par("Yeah, I saw.")], do: [near(-1, PARENT)] }),

  // ================================================================ B. the turn
  scene("building", "booed", "talk", "between", some("turn", { team: ["losing"] }), all(season, losing, rennerHere, (n) => L(n)?.rank === 0), {
    place: "office",
    lines: [
      narr("Renner's office. He's sitting with the lights off."), renner("They're booing out there. Not. Not at you. More like around you."),
      renner("So I can give you the ball, all of it. Every time. Or they learn. If they learn, we lose more first. And me, I don't got more first."),
    ],
    choices: [
      pick("ball", "\"Then give me the ball.\"", [renner("Yeah. Okay."), narr("He writes your name down and draws a box around it."), renner("God help me, yeah.")], [rate(1, RENNER), note("the-box")]),
      pick("learn", "\"Nah, let 'em learn.\"", [narr("He stares a long time at a real estate card sitting on his desk."), renner("Okay. Okay, we'll, yeah, okay.")], [near(2, RENNER)]),
      pick("need", "\"What do you need from me, coach?\"", [renner("I need it to be June."), narr("He hears how that sounded."), renner("Go on, get out of here.")], [near(1, RENNER)]),
    ],
  }),
  scene("building", "checked", "talk", "after-game", THEN, all(since("building.booed", 3), rennerHere, any((n) => stat(n, "ast") >= 7, (n) => stat(n, "fga") >= 20)), {
    place: "locker", end: "checked",
    lines: [...first("how",
      narr("He doesn't say anything. He just goes over the box again.", (n) => stat(n, "fga") >= 20 && stat(n, "ast") < 7),
      renner("That right there.", (n) => stat(n, "ast") >= 7))],
  }),
  quietly("building", "gone", all(seen("building.booed"), not(rennerHere))),
  scene("corner", "plane", "talk", "between", some("turn", { team: ["winning"] }), all(season, winning, (n) => (L(n)?.rank ?? 0) >= 2), {
    place: "bus", end: "said",
    lines: [
      narr("You're on the plane, next to a guy you've been sitting beside for a whole month."),
      ...first("who", dez("You know what your problem is? You're good on this team. Good here, you know?", dezNear), say(VET, () => "You know what your problem is? You're good on this team. Good here, you know?")),
      dez("Young man, there's a bad team out there somewhere that would let you be just wonderful. You might think about which one you want to be.", dezNear),
    ],
    choices: [
      pick("win", "\"Honestly? I wanna win.\"", [...first("a", dez("Then you'd better learn to love the corner. I hear it's lovely this time of year.", dezNear), say(VET, () => "Then you'd better learn to love the corner. I hear it's lovely this time of year."))], [note("wants-win")]),
      pick("ball", "\"I want the ball, man.\"", [...first("a", dez("So tell that to Vance. Just maybe not out loud on an airplane.", dezNear), say(VET, () => "So tell that to Vance. Just maybe not out loud on an airplane."))], [note("wants-ball")]),
      pick("know", "\"I really don't know yet.\"", [...first("a", dez("Good. That's the first sensible thing I've heard out of your row all month.", dezNear), say(VET, () => "Good. That's the first sensible thing I've heard out of your row all month."))], [rate(1, DEZ)]),
    ],
  }),
  scene("traded", "gift", "talk", "between", some(["open", "turn", "end"], { day: true, is: ["traded"] }), all(filed(1, "trade"), (n) => W(n).tale?.went?.s === W(n).season && W(n).tale?.went?.from === homeClub(n) && chair(n).pf === undefined), {
    place: "office", must: true, hush: ["all.pro.trade"],
    lines: [
      pike("First off, I just want to say what a gift you've been."),
      pike((n) => `The growth, the punctuality, we've been so lucky. And now the ${club(n, W(n).tale?.went?.to)} get to be so lucky, effective as of nine o'clock this morning.`),
    ],
    choices: [
      pick("wrote", "\"You had that written down, didn't you?\"", [narr("He slides the paper over to you."), pike("I want it in your words, though. With real appreciation.")], [near(-1, PIKE)], chose("office.deadline", "trade")),
      pick("who", "\"So who'd you get for me?\"", [pike("Oh, two very exciting pieces.")], [rate(1, PIKE)]),
      pick("leave", "Just get up and leave.", [pike("Take the water with you. Please. It's yours.")], [near(-2, PIKE)]),
    ],
  }),
  scene("traded", "stool", "talk", "between", THEN, seen("traded.gift"), {
    place: "locker",
    lines: [
      narr("New locker room, and you don't know anybody. No folding chair by the door, just a stool with some kid on it."),
      say("A kid", "Are you gonna keep yours long? Sorry, they said you'd take it off somebody, and I'm doing the math."),
    ],
    choices: [
      pick("name", "\"Hey, what's your name?\"", [say(PERRY, "Perry. Wow, nobody's asked. I've been here since September.")], [note("perry")]),
      pick("sit", "\"Nah, it's not yours. Sit down.\"", [say("A kid", "Cool. Cool, cool."), narr("He doesn't believe you for a second, and he sits down real carefully.")], [note("perry-sat")]),
      pick("carry", "Pick up the stool and move it away from the door.", [say("A kid", "Wait, you can't do that, it goes right there."), narr("He follows the stool.")], [note("stool")]),
    ],
  }),
  scene("traded", "tunnel", "faceoff", "before-game", THEN, all(seen("traded.stool"), season, opp(oldTeam)), {
    place: "tunnel", must: true,
    lines: [
      narr("You turn left just out of habit, and an usher gently turns you back around."),
      sunny("You went the WRONG WAY! I saw it! I'm never telling anybody, I already told two people.", (n) => sunnyTeam(n) === oldTeam(n)),
      sunny("I got you for some of it tonight. Play bad, okay? As a friend.", (n) => sunnyTeam(n) === oldTeam(n)),
    ],
  }),
  scene("traded", "after", "talk", "after-game", THEN, just("traded.tunnel"), {
    place: "locker", end: "back",
    lines: [
      ...first("how",
        narr("There's a card from Mr. Pike. It says \"So proud.\"", (n) => won(n) && pts(n) >= 20),
        sunny("You were being polite out there. Man, I hate that for us.", (n) => won(n) && sunnyTeam(n) !== undefined && sunnyTeam(n) === oldTeam(n)),
        sunny("I'm not gonna enjoy this in front of you.", (n) => !won(n) && sunnyTeam(n) !== undefined && sunnyTeam(n) === oldTeam(n))),
      narr("And he enjoys it just a little off to the side.", (n) => !won(n) && sunnyTeam(n) !== undefined && sunnyTeam(n) === oldTeam(n)),
    ],
  }),
  quietly("traded", "never", all(seen("traded.stool"), not(seen("traded.tunnel")), (n) => W(n).season > (W(n).tale?.went?.s ?? 0) + 1)),
  scene("lawn", "sold", "phone", "between", some(["open", "turn", "end"], { day: true, chapter: ["somebody", "name", "turn"] }), all((n) => chair(n).fired === undefined && chair(n).let === W(n).season && (chair(n).rt === undefined || chair(n).rt === L(n)?.t)), {
    end: "called",
    do: [door("renner-fired")],
    lines: [
      narr("Your phone rings at seven in the morning."), renner("It sold. The. My house."),
      renner("That's not why. I'm calling. Last year, you, in the hallway.", seen("coach.house")),
      ...first("then",
        renner("You took half a step back. Nobody ever does that.", chose("coach.house", "me")),
        renner("You asked was I okay, and I told you go lift. That was. Wrong.", chose("coach.house", "ok")),
        renner("You didn't say nothing after. That was the right. Amount.", chose("coach.house", "quiet"))),
      narr("A truck backs up somewhere, beeping.", chose("coach.house", "me")), renner("Anyway, I kept it.", chose("coach.house", "me")),
      renner("And don't call me Coach."), narr("A long pause."), renner("...All right, call me it one time."),
    ],
    choices: [
      pick("coach", "\"Coach.\"", [narr("He hangs up.")], [near(3, RENNER), note("coach-once")]),
      pick("kids", "\"So what do your new kids call you?\"", [narr("It takes him a while."), renner("Dad, sometimes. When they feel like it."), narr("Then the line's dead.")], [near(2, RENNER)]),
    ],
  }),
  scene("sitting", "tonight", "faceoff", "before-game", some(["turn", "end"], { day: true, is: ["benched"] }), all(season, filed(6, "benched"), rennerHere), {
    place: "tunnel",
    lines: [renner("Not tonight. You're not. You're not starting."), renner("It's not forever. It might. No. It's not tonight, that's all I got.")],
    choices: [
      pick("tov", "\"Is this about the turnovers?\"", [narr("He points at the floor, then points again."), renner("Our color. That's theirs.")], [rate(1, RENNER)], (n) => stat(n, "tov") >= 4),
      pick("fine", "\"Fine. Whatever.\"", [renner("Hey, don't fine me."), narr("He waits to see if you mean it.")], [near(-1, RENNER)]),
      pick("who", "\"So who's starting?\"", [...first("a", narr("He looks over at Sunny, then anywhere else he can find.", sunnyHere), narr("He looks anywhere but at you."))], [near(1, RENNER)]),
    ],
  }),
  scene("sitting", "after", "phone", "after-game", THEN, just("sitting.tonight"), {
    must: true,
    lines: [...first("how", dez("I'll say this, you were angry in a very useful direction, young man.", (n) => pts(n) >= 12), par("(A picture of a plate. Nothing else.)"))],
  }),
  scene("sitting", "again", "moment", "between", THEN, all(since("sitting.tonight", 2), (n) => W(n).pro?.starter === true), {
    place: "locker", end: "back", lines: [narr("You're starting again. The guy who had your spot hands you your warmup top without looking at you.")],
  }),
  quietly("sitting", "stayed", all(seen("sitting.tonight"), summer)),
  scene("boats", "leg", "talk", "between", some(["open", "turn", "end"], { day: true, is: ["hurt"] }), all(hurt(30), any(dezNear, sunnyHere)), {
    place: "training",
    lines: [
      ...first("who", dez("Don't watch the screen. Watch your leg do nothing, it's real good at it.", dezNear), sunny("So I brought you the worst magazine they had. It's about boats, man. You're gonna get so into boats.")),
    ],
    choices: [
      pick("who", "\"Who's getting my minutes?\"", [narr((n) => `${stand(n)}.`), ...first("a", dez("He's doing okay, man. You're the one that asked.", dezNear), sunny(() => "He's doing okay, man. You're the one that asked."))], [note("asked-minutes")]),
      pick("stay", "\"Stick around a while, would you?\"", [narr("You two talk for an hour about nothing at all, and it's the best hour you've had all month.")], [near(2, DEZ), near(1, SUNNY)]),
      pick("alone", "\"I kinda wanna be alone.\"", [...first("a", narr("He heads out, and leaves the door open behind him.", dezNear), narr("He leaves the boat magazine, too."))], [near(-1, SUNNY)]),
    ],
    end: "sat",
  }),

  // ================================================================ C. where Dez went
  scene("suit", "clipboard", "talk", "between", some("open"), all(season, (n) => chair(n).dez === "coach" && dezNear(n)), {
    place: "gym", end: "told",
    lines: [
      narr("First practice. There's Dez in a suit, holding a clipboard like it's a hot dish."),
      dez("Good morning, young man. I've been asked to tell you what you're doing wrong. To be honest, I asked for the job."),
    ],
    choices: [
      pick("strange", "\"Man, you look weird like that.\"", [dez("These shoes don't give at all. I don't know how you people live.")], [near(1, DEZ)]),
      pick("go", "\"All right, go ahead. Tell me.\"", [narr("He flips to a page, and it's blank."), dez("I'm saving it up.")], [rate(1, DEZ)]),
      pick("miss", "\"You ever miss playing?\"", [narr("He stares at the floor a long while."), dez("Every single afternoon, right about four o'clock.")], [near(2, DEZ)]),
    ],
  }),
  scene("colors", "wave", "faceoff", "before-game", person(DEZ, ["open", "turn", "end"], { day: true }), all(season, (n) => chair(n).dez === "other", opp((n) => chair(n).dt)), {
    place: "tunnel",
    lines: [
      narr("There he is in a folding chair again, down at the end of their bench. He waves with his coffee hand."),
      dez("Oh, they're very bad over here. I'm enjoying it enormously."), dez("Now if I get in, you guard me for real. Don't you dare be nice to me."),
    ],
  }),
  scene("colors", "after", "talk", "after-game", THEN, all(just("colors.wave"), (n) => known(n, "dzOMin")), {
    place: "tunnel", end: "met",
    lines: [...first("how",
      narr("He never got in. He's already got his shoes off.", (n) => stat(n, "dzOMin") === 0),
      dez("You were being kind out there. I counted two times.", (n) => !won(n) && stat(n, "dzOPts") > 0),
      dez("Thank you. That was very rude of you, and thank you.", won))],
  }),
  quietly("colors", "missed", all(since("colors.wave", 2), not(seen("colors.after")))),

  // ================================================================ D. games that count
  scene("pages", "big", "talk", "between", some("end", { day: true }), all(phase("deal", "free"), years(2)), {
    place: "home",
    lines: [
      narr("You're in a diner with her, and she's got the pages face down."),
      vance("Is this the biggest thing that's ever happened to you? Of course it is. Is it the biggest that ever will? No. Who says no? I do."),
      vance("You told a guy on a plane you want the ball. How do I know? Honey, I know.", mark("wants-ball")), vance("You told a guy on a plane you want to win. How do I know? Honey, I know.", mark("wants-win")),
      vance("Now, do they want you long term? Yes, they do. Do you want long term?"), narr("And she actually stops."), vance("See, that one I can't do for you."),
    ],
    choices: [
      pick("long", "\"Yeah, long. I'm staying.\"", [vance("You're staying? Good. Should Coral Street hear about it tonight? Oh, they should.")], [near(1, VANCE)]),
      pick("short", "\"Short. I'll be worth more later.\"", [vance("Will you, though?"), narr("She takes a look at your knees."), vance("Probably. Do I like probably? Not for free, I don't.")], [rate(1, VANCE)]),
      pick("go", "\"I wanna get out of here.\"", [vance("And go where? Someplace that wants you to be the guy? I've got two of those. Is one of them awful? One is very awful.")], [near(-1, VANCE)]),
      pick("you", "\"What would you do?\"", [vance("What would I do?"), narr("It takes her a long time."), vance("I wouldn't sign today. Don't sign anything today. Go eat something.")], [near(2, VANCE), note("said-wait")]),
    ],
  }),
  // (Signed the same day after all: nothing happened then. It comes up when his name does.)
  scene("pages", "today", "phone", "between", THEN, all(mark("said-wait"), signedAtOnce, since("pages.big", 10), filed(4, "trade", "trade.ask")), { end: "warned", lines: [vance("Wait, did I say today?")], do: [rate(-1, VANCE)] }),
  quietly("pages", "signed", all(since("pages.big", 30), season, any(not(mark("said-wait")), not(signedAtOnce), since("pages.big", 160)))),
  scene("train", "can", "talk", "between", town("train", ["open", "turn"]), all(mark("can"), years(2), seen("pages.big"), (n) => (L(n)?.deal ?? 0) >= 3), {
    place: "home", end: "hung",
    lines: [
      narr("A train goes by with your face on it, real big, holding a can. It's on page six, too."),
      vance("Can they take it down? They cannot take it down. Did somebody write \"forever\" in there? Somebody sure did."), lou("I don't stock that guy."), me("Lou. Come on, it's me."), lou("Oh, that's you? Yeah, I still don't stock him."),
    ],
  }),
  scene("clip", "three-years", "talk", "between", town("stand", ["open", "turn"], { role: ["starter", "star"] }), all(years(3, 3), season, (n) => W(n).pro?.starter === true), {
    place: "home", end: "watched",
    lines: [
      narr("The big screen at Lou's."),
      quade("Did I say three years? I said three years. But when a man says \"three years\" he does not mean THREE years, he means a season of the soul, and this young man has had one of those at most."),
      narr("They play the old clip, and he just talks right over it."), quade("A lovely front door. I just want to stand there by that door."),
      narr("Lou turns the sound down with a fish fork."), lou("He's been in the league four years, exactly."),
    ],
    choices: [
      pick("again", "Play it one more time.", [narr("You're a lot smaller up there than you remember.")], [rate(1, QUADE)]),
      pick("off", "\"Turn it off, Lou.\"", [lou("He will, right after the part where the guy starts sweating.")], [near(1, LOU)]),
    ],
  }),

  // ---- story night: Twelve
  scene("twelve", "number", "faceoff", "before-game", some("end", { day: true }), all(season, (n) => L(n)?.left === 1 && !L(n)?.next?.po, sunnyHere, (n) => { const a = sunnyAvg(n); return a !== undefined && a >= 2 && a < 11; }), {
    place: "tunnel", must: true, do: [door("note:Sunny: 12 points")],
    lines: [sunny("Okay, so don't make this weird."), me("Make what weird?"), sunny("Nothing! It's just, twelve. I need twelve. I'm not asking you for anything, I'm saying a number. People say numbers.")],
  }),
  scene("twelve", "got-it", "talk", "after-game", THEN, all(just("twelve.number"), (n) => stat(n, "nkPts") >= 12), {
    place: "locker", end: "twelve", do: [door("sunny-safe"), near(2, SUNNY)],
    lines: [
      ...first("how",
        sunny("Man, you kept, I kept, you KEPT throwing it to me!", (n) => stat(n, "nkFed") >= 3),
        sunny("I got it! Real weird angles, mostly. Did you see any of 'em? Just say you saw one.")),
      narr("He sits down, and for once in his life he stops talking.", (n) => stat(n, "nkFed") >= 3),
      sunny("So I called my mom from the bench. You're not allowed to do that. They took my phone.", (n) => stat(n, "nkFed") >= 3),
    ],
  }),
  scene("twelve", "enough", "talk", "after-game", THEN, all(just("twelve.number"), (n) => known(n, "nkPts") && stat(n, "nkPts") < 12 && stat(n, "nkFed") + stat(n, "nkMissed") >= 4), {
    place: "locker", end: "enough", do: [near(1, SUNNY)],
    lines: [sunny("You got me enough. Write that down someplace, that it came from you. You got me enough.")],
  }),
  scene("twelve", "short", "talk", "after-game", THEN, all(just("twelve.number"), (n) => known(n, "nkPts") && stat(n, "nkPts") < 12 && stat(n, "nkFed") + stat(n, "nkMissed") < 4), {
    place: "locker",
    lines: [
      ...first("w", sunny("Hey, good win.", won), sunny("Tough one, man.")),
      ...first("n", sunny("You good? Hey, ten's a good number. Some number's always good.", (n) => stat(n, "nkPts") === 10), sunny((n) => `You good? ${words(stat(n, "nkPts"))}'s a good number. Some number's always good.`)),
    ],
    choices: [
      pick("forgot", "\"Oh man, I forgot.\"", [sunny("Nah, I know. I know you did.")], [near(-1, SUNNY), note("forgot-him")]),
      pick("pike", "\"I'll go talk to Pike.\"", [sunny("Don't say it if you're not gonna do it.")], [note("said-pike")]),
    ],
  }),
  scene("twelve", "door", "talk", "between", THEN, all(mark("said-pike"), since("twelve.short", 1)), {
    place: "office", end: "door",
    lines: [narr("Next day. Mr. Pike's door is wide open.")],
    choices: [
      pick("in", "Go on in.", [pike("Now that is such a thoughtful question."), narr("He writes down a name.")], [near(3, SUNNY), door("sunny-safe")]),
      pick("past", "Just walk on by.", [narr("You can feel that open door behind you the whole way down the hall.")], [note("walked-past")]),
    ],
  }),
  quietly("twelve", "played", all(since("twelve.number", 3), not(mark("said-pike")))),

  // ---- story night: Bell, when it counts
  scene("pen", "before", "phone", "before-game", some(["turn", "end"], { day: true }), all(season, talks, (n) => !!L(n)?.meets && vs(n)[0] + vs(n)[1] > 0), {
    must: true,
    lines: [bell((n) => `${vs(n)[0]} to ${vs(n)[1]}. thats us since the first one`), bell("im writing this one in pen")],
    choices: [
      pick("in", "\"What'd you write the other ones in?\"", [bell("pencil. just in case")], [near(1, BELL)]),
      pick("ahead", "\"Looks like I'm ahead.\"", [bell("yeah. i know exactly which nights")], [rate(1, BELL)], (n) => vs(n)[0] > vs(n)[1]),
      pick("luck", "\"Good luck out there.\"", [bell("no")], [near(1, BELL)]),
    ],
  }),
  scene("pen", "after", "phone", "after-game", THEN, all(just("pen.before"), (n) => !!n.last?.other), {
    must: true,
    end: "written",
    lines: [
      ...first("who",
        bell((n) => `ok. ${pts(n)} for you, ${him(n)} for me. pen`, (n) => won(n) && pts(n) > him(n)),
        bell("you beat me. my team beat you. i only write down one of those", (n) => !won(n) && pts(n) > him(n)),
        bell("here take it. i got the other one", (n) => won(n) && pts(n) < him(n)),
        bell((n) => `${him(n)} me. ${pts(n)} you.`)),
      narr("A minute later:", (n) => !won(n) && pts(n) < him(n)), bell("hey are you ok. that was low for you", (n) => !won(n) && pts(n) < him(n)),
    ],
  }),
  quietly("pen", "unwritten", all(since("pen.before", 2), not(seen("pen.after")))),
  scene("sandals", "bus", "talk", "between", some("end", { day: true }), all(talks, (n) => !!L(n)?.series), {
    place: "bus", end: "said",
    lines: [
      narr("No phone this time. He's waiting by your bus in socks and sandals."), bell("i didnt write the last one down yet"),
      ...first("who",
        bell("can you say the number. i dont want to", (n) => (L(n)?.series?.[0] ?? 0) >= 4),
        bell((n) => `${L(n)?.series?.[1]} to ${L(n)?.series?.[0]}. it doesnt feel how i thought it would. is that normal`)),
    ],
    choices: [
      pick("say", "Tell him the number.", [narr("He writes it standing up, using the side of the bus.")], [rate(2, BELL)]),
      pick("food", "\"Come get some food with me.\"", [bell("wearing this?"), narr("He looks down at his sandals."), bell("yes")], [near(3, BELL), note("fed-bell")]),
      pick("next", "\"Next year, then.\"", [bell("you dont know theres gonna be one."), narr("A moment."), bell("ok. next year")], [near(1, BELL)]),
    ],
  }),

  // ---- story night: the last shot
  scene("address", "corner", "faceoff", "before-game", some("end", { day: true, chapter: ["somebody", "name"] }), all(season, sunnyHere, (n) => { const l = L(n); return !!l?.next && ((l.homeLeft === 1 && l.next.home && !l.next.po) || l.edge); }), {
    place: "tunnel", must: true, do: [door("note:Sunny is in the corner")],
    lines: [
      narr("He's tying a shoe that's already tied."),
      sunny("So if it's close at the end. If. I'm gonna be in the corner. I've been in that corner since I got here, I know right where it is."), sunny("You don't gotta throw it. I'm just telling you where I'm at. Like an address."),
    ],
  }),
  scene("address", "his", "talk", "after-game", THEN, all(just("address.corner"), hisIn), {
    place: "locker", end: "his", do: [near(2, SUNNY), note("his-shot")],
    lines: [narr("He stands there with his hand still up, not saying a word, till somebody pulls it down for him."), sunny("Address!")],
  }),
  scene("address", "mine", "talk", "after-game", THEN, all(just("address.corner"), mineIn), {
    place: "locker", end: "mine", do: [near(1, SUNNY), note("my-shot")],
    lines: [sunny("That was all you. That was, yeah, obviously."), narr("He's the last one to jump on you."), me("I saw you over there."), sunny(() => "Yeah, I know you did. That's the bad part.")],
  }),
  scene("address", "after", "talk", "after-game", THEN, all(just("address.corner"), any(tan, hisOut, mineOut)), {
    place: "locker", end: "sent", do: [near(1, SUNNY)],
    lines: [
      sunny("Man, you sent it!", hisOut), narr("A long time goes by.", hisOut), sunny("That was a good address, too. I just wasn't home.", hisOut),
      sunny("Hey, good miss. No, I mean it, that looked real expensive.", mineOut), me("Yeah, I saw you over there.", mineOut), sunny(() => "I know you did. That's the bad part.", mineOut),
      sunny("I stood in that corner for nothing. I got a tan out there.", tan),
    ],
  }),
  quietly("address", "unseen", all(since("address.corner", 2), not(any(seen("address.his"), seen("address.mine"), seen("address.after"))))),
  scene("napkin", "guards", "faceoff", "before-game", person(SUNNY, ["open", "turn", "end"]), all(season, (n) => sunnyTeam(n) !== undefined && !sunnyHere(n), opp(sunnyTeam)), {
    place: "tunnel", do: [door("note:Sunny is guarding you")],
    lines: [sunny((n) => `I know your move. I had ${chair(n).cut ? "half a year" : "two years"} of looking at your move. I drew it on a napkin.`)],
  }),
  scene("napkin", "after", "talk", "after-game", THEN, just("napkin.guards"), {
    place: "tunnel", end: "framed", do: [door("sunny-room"), near(1, SUNNY)],
    lines: [...first("how", sunny("Okay, the napkin was old.", (n) => pts(n) >= 20), sunny("THE NAPKIN! Oh, I'm getting that thing framed!")), sunny("Hey, you got room on your bench next summer? I'm just asking for a napkin.")],
  }),

  // ================================================================ E. people, between games
  scene("director", "kitchen", "talk", "between", person(TAY, ["open", "turn", "end"]), all(mark("hired"), season), {
    place: "bus", end: "said",
    lines: [
      narr("Late night, sitting in the car. Tay's talking to the windshield."), tay("So that guy from your cousin's thing has been in your kitchen four times this week. You've been in it twice."),
      ...first("as", tay("And I'm saying that as the Director.", mark("director")), tay("And I'm saying that as the person who runs your house.")),
    ],
    choices: [
      pick("go", "\"Tell him to go home.\"", [tay("Did it Tuesday already. I just wanted you to have wanted me to.")], [near(2, TAY)]),
      pick("family", "\"He's family, though.\"", [tay("Dude, he's your cousin's barber.")], [near(-1, TAY), note("said-no")]),
      pick("job", "\"That's really not your job.\"", [narr("A real long red light."), tay("Okay, which one is my job, then?")], [near(-2, TAY), note("said-no")]),
    ],
  }),
  scene("whistle", "nine", "talk", "between", person(TAY, ["open", "turn", "end"]), all(mark("tay-key"), season), {
    place: "gym", end: "seen",
    lines: [narr("The rec center on a day off. Tay's in the middle of the floor with a whistle, losing to nine little kids."), tay("dont. if they see you its over. itll be about you for a week")],
    choices: [
      pick("stay", "Stay back behind the door.", [narr("Through the crack you watch Tay teaching your step-back and telling 'em whose it is. It's not you.")], [near(2, TAY), note("behind-door")]),
      pick("in", "Walk on in.", [narr("For a week, it's all about you."), tay("cool. great. reuben cried")], [near(-1, TAY)]),
      pick("ref", "\"Hey, can I ref?\"", [tay("you travel"), tay("youve always traveled")], [near(1, TAY)]),
    ],
  }),
  scene("sentence", "paper", "talk", "between", person(DEZ, ["turn", "end"]), all(season, dezNear, any(hot(3, 82), filed(6, "allstar"))), {
    place: "gym",
    lines: [dez("Well done, young man. Truly, very nice. Everybody says so."), dez("And you've quit looking before you shoot."), narr("Then he goes back to his newspaper, and that's the whole conversation.")],
    choices: [
      pick("since", "\"Since when?\"", [dez("Since people started telling you how wonderful you are.")], [rate(1, DEZ)]),
      pick("quiet", "Don't say anything.", [narr("Next game, he doesn't watch the ball at all. He watches where your head goes.")], [near(1, DEZ)]),
    ],
  }),
  scene("sentence", "nod", "moment", "after-game", THEN, all(since("sentence.paper", 2), dezNear, (n) => stat(n, "ast") >= 7), { place: "gym", end: "looked", lines: [narr("He folds the paper down and gives you one nod.")], do: [near(2, DEZ)] }),
  quietly("sentence", "dropped", all(seen("sentence.paper"), any(summer, not(dezNear)))),
  scene("paint", "board", "talk", "between", town("stand", ["turn", "end"]), all(years(2), season, not(lostRow(4)), any(not(mark("off-board")), seen("town.earned-back")), (n) => (L(n)?.w ?? 0) + (L(n)?.l ?? 0) >= 20), {
    place: "home",
    lines: [
      narr("Your sandwich is painted on Lou's board now, not just chalked."), lou("I only use paint on a fish that's not going anywhere."), lou("You going somewhere?"),
      ...first("deal", me("No, I'm not.", (n) => (L(n)?.deal ?? 0) >= 3), me("I don't know, Lou.")),
      ...first("lou", lou("Good, 'cause that was an expensive brush.", (n) => (L(n)?.deal ?? 0) >= 3), narr("Lou stares at that paint for a long time.")),
      lou("Well, the fish don't care.", (n) => (L(n)?.deal ?? 0) < 3),
    ],
    do: [note("painted")],
  }),
  scene("paint", "half", "moment", "between", THEN, all(mark("painted"), since("paint.board", 1), filed(4, "trade")), { place: "home", end: "half", lines: [narr("Lou's not gonna paint over your name. He just hangs the price sign over half of it.")] }),
  quietly("paint", "dry", since("paint.board", 170)),
  scene("shop", "that-week", "talk", "between", town("barber", ["open", "turn", "end"]), all(season, years(1)), {
    place: "home", end: "argued",
    lines: [
      narr("Back at Fresh Cuts."), say(TWO, "That's my boy right there!"), say(THREE, "Nah, that's the whole city's boy now, he don't come in no more."), say(TWO, "He's sitting in the CHAIR."), say(THREE, "First time since spring."),
      ...first("orange", say(THREE, "He signed some man's orange. Man's had it up on a shelf, and it's turning.", mark("orange")), say(THREE, "Ask him about the orange man. Go ahead.", mark("no-orange"))),
    ],
    choices: [
      pick("still", "\"Man, I still come in here.\"", [say(TWO, "See? He still comes in."), say(THREE, "Yeah, but for how long, though?")], [near(1, LOU)]),
      pick("radio", "\"Can somebody turn that radio up?\"", [say(BARBER, "That's my radio.")], [rate(1, LOU)]),
      pick("done", "\"What would y'all have done?\"", [narr("The whole shop answers at once and doesn't quit for eleven minutes.")], [near(1, LOU)]),
    ],
  }),
  scene("van", "lamp", "talk", "between", person(SUNNY, "summer"), all(summer, years(2), (n) => chair(n).nt === -1), {
    must: true,
    place: "home",
    lines: [narr("Coral Street, July. There's a van outside his building, and he's loading it all by himself. He's carrying a lamp with no shade.")],
    choices: [
      pick("stop", "Hey, stop.", [
        sunny("Don't help me. If you help, then it's a moving day, and it's not a day. It's just some stuff going in a van."),
        sunny("I asked Pike did you ever come by. He said that's a thoughtful question.", mark("walked-past")),
      ], [near(1, SUNNY), note("stopped")]),
      pick("walk", "Just walk past.", [narr("Neither one of you ever brings it up.")], [near(-3, SUNNY), note("walked-on")]),
    ],
  }),
  scene("van", "lets-you", "talk", "between", THEN, mark("stopped"), {
    place: "home", end: "loaded",
    lines: [narr("There's still that lamp.")],
    choices: [
      pick("lamp", "Grab the lamp.", [narr("And he lets you.")], [near(2, SUNNY), note("lamp")]),
      pick("call", "\"I'll call you.\"", [sunny("Like in July, or like next week?")], [rate(-1, SUNNY)]),
    ],
  }),
  quietly("van", "past", mark("walked-on")),
  scene("taller", "left", "talk", "between", town("junie", ["summer", "open"]), all(years(1), not(seen("letter.camp"))), {
    place: "gym", end: "counted",
    lines: [
      narr("The Cage. She's gotten taller."), junie("So do you still go left?"),
      ...first("how", junie("Watch this.", mark("junie-1")), junie("It's okay, I learned it off the TV. They show it in slow motion.")),
      narr("That's your move. The second half of it isn't yours, though, and it's better.", mark("junie-1")),
    ],
    choices: [
      pick("five", "\"One game. First to five.\"", [junie("Nah, to eleven.")], [near(3, JUNIE), note("junie-2")]),
      pick("next", "\"Next time, June.\"", [junie("Okay."), narr("She doesn't say it the old way anymore.")], [near(-1, JUNIE)]),
    ],
  }),
  scene("rectangle", "tape", "talk", "between", town("grounds", ["summer", "open", "turn", "end"]), all(years(2), not(seen("rect.sign"))), {
    place: "gym", end: "begun",
    lines: [
      narr("The fence. There's a sign up with a picture of a parking garage and a family smiling at it, and the man's got his tape measure out again."),
      say(TAPE, "Nothing personal, okay? It's a very good rectangle."), lou("He says I can put my stand up on level two."),
    ],
    choices: [
      pick("who", "\"So who do I talk to about this?\"", [narr("He hands you a card."), say(TAPE, "Oh, they love it when somebody calls. I mean, somebody will pick up.")], [note("card")]),
      pick("long", "\"How long do we have?\"", [say(TAPE, "Till the spring after next."), narr("He lets the tape snap back in.")], [near(1, LOU)]),
      pick("just", "\"Eh, it's just a court.\"", [narr("Junie's standing right by the fence, and she heard that.")], [near(-2, JUNIE), note("just-a-court")]),
    ],
  }),
  scene("pot", "area", "talk", "between", person(PARENT, ["open", "turn", "end"]), all(season, any(lostRow(6), hurt(20))), {
    place: "home", end: "ate",
    lines: [
      narr("There's a knock at your place. It's your parent with a pot, straight off a five-hour bus."), par("I was in the neighborhood."),
      par("Sit down and don't tell me about it. If you tell me, I'm gonna have an opinion, and you've had plenty of those."),
    ],
    choices: [
      pick("eat", "Now eat.", [narr("Neither one of you talks, and it's the most anybody's said all month.")], [near(3, PARENT)]),
      pick("scared", "\"Are you worried I'm done?\"", [narr("The lid goes on the pot, and then it comes off again."), par("You want some more of this.")], [near(1, PARENT)]),
      pick("tay", "Call Tay to come over.", [...first("a", narr("Tay was already coming up the stairs.", mark("hired")), narr("Tay shows up after nine.", mark("tay-key")), narr("Tay comes over."))], [near(1, PARENT), near(1, TAY)]),
    ],
  }),

  // ================================================================ F. the end of a season
  scene("wall", "panel", "talk", "between", town("wall", "end", { day: true }), all(over, years(2), not(seen("ladder.happened"))), {
    place: "home",
    lines: [
      narr("June on Coral Street. The painter doesn't climb so high on the ladder anymore."), say(PAINTER, "So what happened this year?"),
      narr("Sunny's there already, holding up a photo.", all(mark("his-shot"), sunnyHere)), sunny("Don't mind me, I'm just dropping off a reference picture.", all(mark("his-shot"), sunnyHere)),
    ],
    choices: [
      pick("shot", "The last shot.", [narr("The ladder creaks. Up goes a hand, and a ball that's just leaving it.")], [note("panel-shot")], any(mark("his-shot"), mark("my-shot"))),
      pick("star", "The All-Star year.", [narr("Chalk goes on first, then gold, real thin, so it lasts.")], [note("panel-star")], lastYear("allstar")),
      pick("new", "The new colors.", [narr("The old ones stay under there. You can see 'em if the light's right.")], [note("panel-new")], lastYear("trade")),
      pick("grey", "\"Just leave it gray.\"", [...first("a", say(PAINTER, "Gray again? Two grays in a row starts to look like you meant it.", chose("town.wall", "grey")), narr("Well, gray goes up fast."))], [near(1, LOU)]),
    ],
  }),
  scene("wall", "bigger", "talk", "between", THEN, all(over, years(5), seen("wall.panel"), bellBetter), {
    place: "home", end: "beside",
    lines: [narr("The fifth year."), say(PAINTER, "Somebody's been asking if he can be up there next to you, and bigger. I only paint what happened.")],
    choices: [
      pick("paint", "\"Go ahead and paint him.\"", [narr("By August he's up there, looking right past you.")], [near(2, BELL), note("beside-him")]),
      pick("small", "\"Okay, but make him smaller.\"", [say(PAINTER, "I don't do smaller.")], [near(-1, BELL)]),
    ],
  }),
  quietly("wall", "dry", all(years(6), seen("wall.panel"), not(bellBetter))),
  scene("tape", "chair", "talk", "between", some("end", { day: true }), all(over, years(3), lastOfIt), {
    place: "home", end: "kept",
    lines: [
      narr("You're in your garage with the chair from year one. The tape on the back still has two names on it."),
      ...first("who", sunny("Are you gonna keep that?", sunnyHere), junie(() => "Are you gonna keep that?")),
    ],
    choices: [
      pick("yes", "\"Yeah, I am.\"", [narr("So it goes back behind the paint cans.")], [note("chair-kept")]),
      pick("take", "\"Nah, you take it.\"", [...first("a", narr("Sunny takes it, and sits on it in your driveway for a while.", sunnyHere), narr("She takes it, and sits on it in your driveway for a while."))], [note("chair-given")]),
      pick("arena", "\"That belongs at the arena.\"", [narr("Come October it's back by the door, under somebody else's knees.")], [note("chair-arena")]),
    ],
  }),
];

// ---------------------------------------------------------------- what those ask

function filedNow(n: TaleNow, id: string) { const x = n.tale.seen[`nba.${id}`]; return !!x && n.step - x.at < 40; }
/** The man who has his minutes: the best other one at his spot. */
function stand(n: TaleNow): string {
  const w = W(n), m = youIn(w);
  return w.lg.players.filter((p) => m && p.t === m.t && p !== m && p.p === m.p).sort((a, b) => b.ovr - a.ovr)[0]?.n ?? "The kid from the end of the bench";
}
/** A new deal the very day she said not to. */
function signedAtOnce(n: TaleNow) { const x = n.tale.seen["nba.pages.big"]; return !!x && n.save.facts.some((f) => f.k === "contract" && f.at >= x.at && f.at - x.at <= 1); }
function lastYear(k: string): Test { return (n) => n.save.facts.some((f) => f.k === k && f.s === W(n).season); }
/** More points a game than you over both your careers. */
function bellBetter(n: TaleNow) {
  const w = W(n), a = bellIn(w), b = youIn(w), avg = (p: typeof a) => (p && p.cs.gp + p.s.gp > 40 ? (p.cs.pts + p.s.pts) / (p.cs.gp + p.s.gp) : undefined), [x, y] = [avg(a), avg(b)];
  return x !== undefined && y !== undefined && x > y;
}
/** This was the chapter's last season. */
function lastOfIt(n: TaleNow) { const d = seasonOf(n.tale); return !!d && d.ch === "somebody" && opensNext(n.save, d); }
/** The last shot, as far as it was seen. (`lastIn` is only known where you were on the floor for it.) */
const near10 = (n: TaleNow) => Math.abs(n.last?.margin ?? 99) < 10;
function tan(n: TaleNow) { return !near10(n); }
function hisIn(n: TaleNow) { return near10(n) && won(n) && stat(n, "nkLast") === 1 && n.last?.stats["lastIn"] === 1; }
function hisOut(n: TaleNow) { return near10(n) && stat(n, "nkLast") === 1 && n.last?.stats["lastIn"] === 0; }
function mineIn(n: TaleNow) { return near10(n) && won(n) && stat(n, "lastMine") === 1 && n.last?.stats["lastIn"] === 1; }
function mineOut(n: TaleNow) { return near10(n) && stat(n, "lastMine") === 1 && n.last?.stats["lastIn"] === 0; }
const WORDS = ["None", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven"];
function words(k: number) { return WORDS[k] ?? String(k); }

// ---------------------------------------------------------------- the doors

/** Fewer than this a night, and nobody spoke for him: he isn't kept. */
const KEEPS = 6;
/**
 *   league-year   a summer: where Dez goes (once), and whether Sunny is kept, by what he did in your games.
 *   sunny-safe    his spot next year is his.   sunny-room   he asked, and your bench has room next summer.
 *   renner-fired  he isn't your coach any more.
 */
export function doors(save: CareerSave, name: string): CareerSave {
  const w = worldOf(save), t = w.tale, c = t?.chair;
  if (!t || !c || !["league-year", "sunny-safe", "sunny-room", "renner-fired"].includes(name)) return world(save, name);
  const mine = youIn(w)?.t ?? -1, put = (x: typeof c): CareerSave => ({ ...save, world: { ...w, tale: { ...t, chair: x } } });
  if (name === "sunny-safe") return put({ ...c, safe: w.season });
  if (name === "sunny-room") return put({ ...c, room: w.season });
  if (name === "renner-fired") return put({ ...c, fired: w.season });
  if (mine < 0) return save;
  const teams = w.lg.teams.length, other = (k: number) => (mine + 1 + ((w.seed + w.season * 7 + k) % (teams - 1))) % teams;
  // The first summer: what you said to him, and what they told him.
  if (c.rt === undefined) {
    const m = save.tale?.marks ?? {}, stays = !!m["spoke-up"], away = !!m["one-more"] || !!m["letter"];
    return put({ ...c, rt: t.went ? t.went.from : mine, ...(stays ? {} : away ? { dez: "other" as const, dt: other(3) } : { dez: "coach" as const }), nt: c.cut ? other(11) : t.went ? t.went.from : mine });
  }
  // (One more year is one year.)
  const next = { ...c, ...(c.dez === undefined ? { dez: "coach" as const } : c.dez === "other" ? { dt: -1 } : {}) };
  const y = c.ny, last = w.season - 1, kept = c.nt !== mine || (c.safe ?? 0) >= last || !y || y.s < last || y.gp < 10 || y.pts / y.gp >= KEEPS;
  if (!kept) return put({ ...next, nt: -1 });
  if (c.nt === -1) return put({ ...next, nt: other(17) });
  return put((c.room ?? 0) >= last && c.nt !== mine ? { ...next, nt: mine } : next);
}

const who = (id: string, name: string) => ({ id, name, close: 0, respect: 0, where: "team" as const, memory: [] });
export const SOMEBODY: TalePack = {
  // (Chapter 2 brings them all; whoever is there already stays as he is.)
  people: (save) => [who(DEZ, "Dez Hollis"), who(SUNNY, "Sunny Reyes"), who(RENNER, "Coach Renner"), who(VANCE, "Vance"), who(PIKE, "Mr. Pike"), who(QUADE, "Quade"), who(PARENT, save.story.cast.parent ?? "Mom"), who(TAY, (save.story.cast.friend ?? "Tay").split(" ")[0]!), who(LOU, "Lou"), who(JUNIE, "Junie"), who(BELL, "")],
  moments: SOMEBODY_MOMENTS,
  /** Told by the new story itself, or by an old hand he has never met here, or before a pen that has already been used. */
  quiet: ["nba.pro.traded", "nba.pro.hurt", "all.pro.injury-mentor", "all.pro.crosswords", "all.pro.contract"],
  /** By his team's games: a season goes on while he is hurt. */
  part: (save) => {
    const w = worldOf(save), t = youIn(w)?.t ?? -1;
    if (w.stage !== "pro" || w.pro?.ph !== "season" || t < 0) return undefined;
    let [n, all] = [0, 0];
    for (const g of w.lg.games ?? []) if ((g.h === t || g.a === t) && (g.k ?? "reg") === "reg") (all++, (n += +(g.hs !== undefined)));
    return all ? n / all : undefined;
  },
  world: doors,
  game,
  later: {
    "fed-bell": "chapter 4: he already knows where you live", "the-box": "chapter 5: what Renner remembers", "coach-once": "chapter 5: he calls from a smaller job", "perry": "the last game in that town", "perry-sat": "the last game in that town", "stool": "the last game in that town",
    "asked-minutes": "chapter 5", "forgot-him": "chapter 5: who answers", "said-no": "chapter 4: Tay asks to stop being paid", "behind-door": "chapter 6: a kid from this floor", "lamp": "chapter 5: who answers", "junie-2": "chapter 6: every summer counted",
    "card": "chapter 5: the ground", "just-a-court": "chapter 5: the ground", "panel-shot": "chapter 4: the wall", "panel-star": "chapter 4: the wall", "panel-new": "chapter 4: the wall", "beside-him": "chapter 7: the wall",
    "chair-kept": "chapter 6: the chair", "chair-given": "chapter 6: the chair", "chair-arena": "chapter 6: the chair",
  },
};
