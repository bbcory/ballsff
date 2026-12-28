/**
 * Career story · Basketball, chapter 6, "The Chair Again": the rookie season from the other chair. Junie is the first-year player at his spot, and he is Dez. Written from
 * BB Players/STORY-CHAPTER-6.md, line by line; what she says goes by what he did in chapter 2, 4 and 5. Which Junie comes goes only by how many seasons he has behind him.
 */
import type { CareerSave } from "../../contract";
import type { Moment, TaleNow, TalePack, Test } from "../../tale/types";
import { BARBER, bell, by, chose, dez, door, echo, hurt, junie, JUNIE, junieHere, just, known, lou, MANAGER, me, over, par, PARENT, pts, quade, QUADE, quietly, REUBEN, scene, season, seen, since, stat, summer, tagsOf, talks, tay, THEN, THREE, TWO, vance, VANCE, vs, won } from "./kit";
import { atHome, chair, chapterIs, L, lostRow, sunnyHere } from "./league";
import { act as narr, all, any, first, LOU, lucky, mark, near, not, note, pick, proYears, rate, say, TAY, W } from "./read";
import { turnDoors } from "./turn";
import { BELL, bellIn, game, worldOf, youIn } from "./world";

const { part, person, town } = tagsOf("again", "last");
const CHILD = "A child you don't know", WRITER = "A writer", HERS = "A woman at a car window";
const manager = by(MANAGER);
const nth = (n: TaleNow) => proYears(n) + 1;
/** Her first season on your team. */
const fresh: Test = (n) => junieHere(n) && chair(n).jn?.s === W(n).season;
const here: Test = junieHere, benched: Test = (n) => W(n).pro?.starter === false;
const hers = (n: TaleNow) => stat(n, "jnPts");
/** What she has had a night, in his games. */
const herAvg = (n: TaleNow) => { const y = chair(n).jn?.y; return y && y.s === W(n).season && y.gp >= 6 ? y.pts / y.gp : undefined; };
/** Bell in the league still, or beside somebody's coach by now. */
const plays: Test = (n) => (bellIn(W(n))?.t ?? -3) >= 0;
const meets: Test = (n) => { const l = L(n), at = plays(n) ? l?.bell : chair(n).bt; return !!l?.next && at !== undefined && l.next.opp === at && at !== l.t; };
/** Points to the next round number, when one night could do it. */
const ROUND = [1000, 5000, 10_000, 15_000, 20_000, 25_000, 30_000];
const total = (n: TaleNow) => { const m = youIn(W(n)); return m ? (m.cs?.pts ?? 0) + (m.s?.pts ?? 0) : 0; };
const short = (n: TaleNow) => { const t = total(n), r = ROUND.find((x) => x > t); return r === undefined ? 999 : r - t; };
const WORDS = ["", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"];
const word = (k: number) => WORDS[k] ?? String(k);
const reached: Test = (n) => { const t = total(n); return ROUND.some((r) => t >= r && t - pts(n) < r); };

export const AGAIN_MOMENTS: Moment[] = [
  scene("june", "comes", "moment", "event", null, all(any(summer, season), chapterIs("again", "last"), (n) => !chair(n).jn), { must: true, end: "came", lines: [], do: [door("junie-comes")] }),
  scene("whosebench", "bell", "moment", "event", null, all(chapterIs("again", "last"), (n) => !!W(n).tale?.bell.lg && (bellIn(W(n))?.t ?? -3) === -3 && chair(n).bt === undefined), { must: true, end: "coach", lines: [], do: [door("bell-coaches")] }),

  // ================================================================ she comes
  scene("weird", "call", "phone", "between", part(["summer", "open"], { day: true }), fresh, {
    lines: [
      junie("Dell says you came early for him.", mark("dell-yes")), junie("Dell says you told him it was coach's business.", mark("dell-no")),
      junie("They picked me. Yours. Your team. Is that going to be weird for you?"),
    ],
    choices: [
      pick("yes", "\"Yes.\"", [junie("Okay."), narr("A long breath."), junie("Thank you.")], [near(2, JUNIE), note("said-weird")]),
      pick("no", "\"No.\"", [junie("You said that fast.")], [near(-1, JUNIE), note("not-weird")]),
      pick("who", "\"Who wrote your camp letter?\"", [junie("Some guy. He didn't say I was nice.")], [near(2, JUNIE)], mark("camp-letter")),
    ],
  }),
  scene("weird", "coat", "moment", "between", THEN, all(seen("weird.call"), mark("dell-yes"), since("weird.call", 1)), { place: "home", end: "card", lines: [narr("A card in the mail, that week. A green coat, drawn in pen.")] }),
  quietly("weird", "said", all(seen("weird.call"), not(mark("dell-yes")))),
  scene("stripes", "tape", "talk", "between", part("open", { day: true }), all(season, fresh), {
    place: "locker", end: "sat",
    lines: [
      narr("Her first day. The folding chair is by the door. There are many strips of tape on it now."), junie("Is this the one?"), narr("She peels down through them. Yours is near the bottom, under it Kettering's."),
      ...first("age", junie("I'm the oldest rookie they've had. Don't.", (n) => nth(n) >= 14), narr("Out in the hall her phone rings. It's home. She takes it standing up.", (n) => nth(n) <= 9)),
    ],
    choices: [
      pick("knees", "\"It hits your knees.\"", [narr("She sits, waits for the door, and takes it."), junie("Okay.")], [near(2, JUNIE)]),
      pick("had", "\"I had it.\"", [junie("I know. There's a picture.")], [near(1, JUNIE)]),
      pick("take", "\"Take my stall. I'll take that.\"", [junie("No. That's you being old at me.")], [near(1, JUNIE), note("took-chair")]),
    ],
  }),
  scene("socks", "light", "talk", "between", part(["open", "turn"]), all(season, here, seen("stripes.tape")), {
    place: "gym", end: "given",
    lines: [narr("The practice gym, one light. This time you got there first."), junie("You're in your socks."), narr("She shoots. Three. Four.")],
    choices: [
      pick("corner", "\"Coach will point at the wing. Go to the corner.\"", [junie("Why?")], [near(1, JUNIE), note("gave-corner")]),
      pick("move", "Show her the move.", [narr("You are in the corner before she sees you go."), junie("Again. I was looking at your knees.")], [near(3, JUNIE), note("gave-move")], mark("dez-showed")),
      pick("year", "\"I've got one more year in me.\"", [narr("She holds the ball a long time."), junie("Am I the thing that's in it?")], [near(1, JUNIE)]),
    ],
  }),
  scene("plates", "two", "phone", "between", person(JUNIE, ["open", "turn"]), all(season, here), {
    end: "fed",
    lines: [par("Did you feed that child.")],
    choices: [
      pick("not", "\"She's not a child.\"", [par("Did you feed her."), narr("She eats two plates. Your parent talks to her for an hour and to you for none of it.")], [near(1, JUNIE), near(1, PARENT)]),
      pick("cereal", "\"She had cereal.\"", [narr("A very long silence."), par("Bring her.")], [near(2, JUNIE), near(1, PARENT)]),
      pick("your", "\"I'm your child.\"", [par("You're fine. Bring her."), narr("Two plates. She gets the big one.")], [near(2, JUNIE)]),
    ],
  }),
  scene("herfirst", "tunnel", "faceoff", "before-game", part(["open", "turn"], { day: true }), all(season, fresh), {
    place: "tunnel", must: true, do: [door("note:Junie's first night")],
    lines: [junie("What do I do with my first one?")],
    choices: [
      pick("wait", "\"Wait for the open one.\"", [junie(echo("Okay."))], [near(1, JUNIE)]),
      pick("dream", "\"Shoot the one you dreamed.\"", [junie("Really?"), narr("She doesn't believe you.")], [near(1, JUNIE)]),
      pick("top", "\"Don't look up top.\"", [junie("I've been up top. That's where we sat.")], [near(2, JUNIE)]),
    ],
  }),
  scene("herfirst", "after", "talk", "after-game", THEN, all(just("herfirst.tunnel"), (n) => known(n, "jnMin")), {
    place: "locker", must: true, end: "played",
    lines: [
      ...first("how",
        junie("You threw it early. You knew I'd be there.", (n) => stat(n, "jnFed") > 0),
        junie("Did you see? You were looking at your shoe.", (n) => hers(n) > 0),
        junie(echo("Okay."))),
      narr("She waits, exactly as she did by the fence, for you to do it.", (n) => stat(n, "jnFed") === 0 && hers(n) === 0),
    ],
  }),
  quietly("herfirst", "missed", all(since("herfirst.tunnel", 2), not(seen("herfirst.after")))),
  scene("oldchairs", "training", "talk", "between", town("barber", ["open", "turn", "end"]), all(season, here), {
    place: "home", end: "argued",
    lines: [narr("Fresh Cuts. Chair two and chair three have got old."), say(TWO, "He's teaching her. That's a man."), say(THREE, "That's a man training the one who fires him."), say(BARBER, "Ask him.")],
    choices: [
      pick("good", "\"She's good.\"", [narr("Three, to the mirror:"), say(THREE, "He said it. Write it under the other one.")], [near(1, JUNIE)]),
      pick("not", "\"She's not that good.\"", [say(TWO, "Now you're lying in my barber's chair.")], [rate(1, LOU)]),
      pick("eyes", "Close your eyes.", [narr("The clippers go on. Nobody stops arguing.")], [near(1, LOU)]),
    ],
  }),

  // ================================================================ the season
  scene("funeral", "bag", "talk", "between", part(["open", "turn", "end"]), all(season, here, seen("herfirst.tunnel"), (n) => lucky(n, "junie-knee", 0.6)), {
    place: "training", end: "sat", do: [door("junie-hurt")],
    lines: [narr("The training room. She went down in practice, on nobody's foot. Three weeks."), junie("Don't sit there like it's a funeral."), narr("You know what Dez asked you for. You remember if you did it.", mark("knee"))],
    choices: [
      pick("bag", "Carry her bag without being asked.", [junie("Who told you to do that?")], [near(3, JUNIE)], chose("chair.knee", "need")),
      pick("stay", "Stay.", [narr("She talks for an hour about a dog. At the door:"), junie(echo("Ten more minutes."))], [near(3, JUNIE)]),
      pick("fine", "\"You'll be fine.\"", [junie("You don't know that. Say something you know.")], [near(-1, JUNIE)]),
    ],
  }),
  scene("january", "day", "talk", "between", person(JUNIE, ["open", "turn", "end"], { day: true }), all(season, fresh, (n) => (herAvg(n) ?? 99) < 9), {
    place: "bus",
    lines: [junie("There's a day in January. You know about it."), junie("Don't tell me Sunny's thing. He already told me Sunny's thing. Twice.")],
    choices: [
      pick("find", "\"I'll find you in the corner.\"", [junie("I'll be there.")], [near(3, JUNIE), door("note:Junie is in the corner")]),
      pick("help", "\"Do you want help?\"", [junie("From a veteran?"), narr("A long pause."), junie("Yes.")], [near(2, JUNIE), door("note:Junie is in the corner")]),
      pick("make", "\"You'll make it.\"", [junie("Sunny said somebody said that.")], [near(1, JUNIE)]),
    ],
  }),
  scene("january", "stays", "phone", "between", THEN, all(seen("january.day"), any(over, since("january.day", 8)), here, (n) => (herAvg(n) ?? 0) >= 5), {
    end: "june-e", lines: [narr("Morning. A picture: a parking space, with a name on it, spelled JUNE E."), junie("Sunny ordered it.")], do: [near(1, JUNIE), door("junie-stays")],
  }),
  scene("january", "fountain", "talk", "between", THEN, all(seen("january.day"), any(over, since("january.day", 8)), here, (n) => (herAvg(n) ?? 9) < 5), {
    place: "locker", end: "down", do: [door("junie-down")],
    lines: [narr("Morning."), junie("They told me by the fountain.")],
    choices: [
      pick("last", "\"That's not your last one.\"", [junie("How do you know?"), me("I knew a man with one sock.")], [near(2, JUNIE)]),
      pick("lou", "\"Come to Lou's.\"", [junie("Is that all you've got?"), narr("She comes.")], [near(2, JUNIE)]),
    ],
  }),
  quietly("january", "gone", all(seen("january.day"), any(not(here), summer))),
  scene("besideyou", "seat", "talk", "between", part(["open", "turn"]), all(season, fresh), {
    place: "bus",
    lines: [narr("The first long flight. Your bag is on the seat beside you.")],
    choices: [
      pick("move", "Move your bag.", [narr("She sits."), junie("Are you going to tell me about the one ahead of you?")], [near(3, JUNIE)]),
      pick("leave", "Leave your bag there.", [...first("a", junie("Okay. I'll sit with Sunny.", sunnyHere), narr("She sits by herself."))], [near(-2, JUNIE)]),
    ],
  }),
  scene("besideyou", "later", "talk", "between", THEN, chose("besideyou.seat", "move"), {
    place: "bus", end: "told",
    lines: [narr("Later, over some state or other. He showed you..."), narr("You have to finish it with what is true.")],
    choices: [
      pick("all", "\"He showed me everything.\"", [narr("She was asleep for the first half.")], [near(1, JUNIE)], mark("dez-showed")),
      pick("one", "\"He showed me one thing.\"", [junie("Which?"), narr("She is asleep before you have picked.")], [near(1, JUNIE)]),
      pick("chair", "\"He showed me where to sit.\"", [narr("That one she writes down.")], [near(2, JUNIE)]),
    ],
  }),
  quietly("besideyou", "alone", chose("besideyou.seat", "leave")),
  scene("twoseats", "reuben", "talk", "between", person(JUNIE, ["turn", "end"]), all(season, here), {
    place: "bus", end: "answered",
    lines: [junie("A kid at home keeps calling himself my friend on TV."), junie("Reuben. From the rec floor. He counts your wall out loud.")],
    choices: [
      pick("two", "\"Give him two seats.\"", [junie("He'll want four.")], [near(1, JUNIE)]),
      pick("call", "\"Call him back yourself.\"", [junie("Now?")], [near(1, JUNIE)]),
      pick("tay", "\"Ask Tay. Tay did that job.\"", [tay("don't say the friend to him"), tay("trust me")], [near(2, TAY), near(1, JUNIE)]),
    ],
  }),
  scene("under", "laundry", "talk", "between", part(["open", "turn", "end"]), all(season, here, seen("stripes.tape")), {
    place: "locker",
    lines: [narr("The laundry room."), junie("Who's under you on the tape?")],
    choices: [
      pick("tell", "Tell her.", [narr("Everything Sunny told you, including the dog."), junie("Did you ever meet him?"), me("No.")], [near(2, JUNIE)]),
      pick("good", "\"A man who was good.\"", [junie("Better than me?"), me("Ask me in April."), junie("That's horrible. Who does that?")], [near(1, JUNIE)]),
      pick("sunny", "\"Sunny's the one to ask.\"", [narr("She does. It takes the whole afternoon.")], [near(1, JUNIE)]),
    ],
    end: "told",
  }),
  scene("newpage", "kid", "phone", "before-game", person(BELL, ["open", "turn", "end"], { day: true }), all(season, talks, here, meets), {
    must: true,
    lines: [bell("who is the kid"), bell("i've started a new page for her. it's short"), bell("i'm going to run everything at you. not her. you're slower", not(plays))],
    choices: [
      pick("keep", "\"Keep her page out of it.\"", [bell("ok. then you get two")], [near(1, BELL)]),
      pick("big", "\"Write big. She'll need it.\"", [bell("i don't write big")], [near(1, BELL)]),
    ],
  }),
  scene("newpage", "after", "phone", "after-game", THEN, all(just("newpage.kid"), any((n) => !!n.last?.other, (n) => hers(n) > pts(n))), {
    must: true, end: "page",
    lines: [...first("how", bell((n) => `she had ${hers(n)}. you had ${pts(n)}. are you all right`, (n) => hers(n) > pts(n)), bell((n) => `${vs(n)[0]}, ${vs(n)[1]}. still counting`))],
  }),
  quietly("newpage", "blank", all(since("newpage.kid", 2), not(seen("newpage.after")))),
  scene("window", "drink", "talk", "between", part(["open", "turn", "end"]), all(season, here), {
    place: "tunnel", end: "read",
    lines: [narr("A car outside practice, the window down. It is not Vance's. A younger one."), junie("She says it's a drink company. Do I?")],
    choices: [
      pick("six", "\"Read page six.\"", [narr("She reads all of it. It takes until dark.")], [near(1, JUNIE)]),
      pick("vance", "\"Call Vance.\"", [vance("Is she yours? Is she? Then does she say forever? Over my body.")], [near(1, VANCE), near(1, JUNIE)]),
      pick("signed", "\"I signed one.\"", [junie("I know. You're on the train. You look thirsty.")], [near(1, JUNIE)], mark("can")),
    ],
  }),
  scene("lostfour", "film", "talk", "between", part(["turn", "end"], { day: true }), all(season, here, lostRow(4)), {
    place: "office",
    lines: [narr("The film room. The coach stops the tape on her, lost, in the middle of the floor.")],
    choices: [
      pick("mine", "\"That's mine. I sent her there.\"", [narr("You didn't. Junie looks at you the whole way out.")], [near(3, JUNIE)]),
      pick("nothing", "Say nothing.", [narr("Later:"), junie("You could've helped."), me("That was you helping.")], [near(-1, JUNIE)]),
      pick("fix", "\"She'll fix it.\"", [narr("Junie, in the hall:"), junie("Don't promise things for me.")], [near(1, JUNIE)]),
    ],
    end: "shown",
  }),
  scene("carried", "chair", "faceoff", "before-game", part(["open", "turn", "end"], { day: true, role: ["bench"] }), all(season, here, benched), {
    place: "tunnel", must: true, do: [door("junie-starts")],
    lines: [narr("She starts tonight, and you don't."), narr("If you were ever nice to Dez about this, or weren't, you know how it sounds.", mark("took-it")), junie("I didn't ask for it.")],
    choices: [
      pick("carry", "Carry the folding chair to the door yourself.", [junie("Don't."), narr("She can't look at it.")], [near(2, JUNIE)]),
      pick("nice", "\"No. Don't make me be nice about it.\"", [narr("She almost smiles."), junie("Who says that?")], [near(2, JUNIE)]),
      pick("three", "\"First three minutes, nothing interesting.\"", [junie(echo("Okay."))], [near(2, JUNIE)]),
    ],
  }),
  scene("carried", "after", "talk", "after-game", THEN, all(just("carried.chair"), (n) => known(n, "jnMin")), {
    place: "locker", must: true,
    lines: [
      ...first("how", narr("Her shoes are on the floor.", (n) => hers(n) >= 12), me("Again Saturday.")),
      junie("Will you tell them that?", (n) => hers(n) < 12),
    ],
    choices: [
      pick("shelf", "Put them on the shelf.", [narr("Somebody did it for you once. You never found out who.")], [near(2, JUNIE)], (n) => hers(n) >= 12),
      pick("dont", "Don't.", [narr("She picks them up herself, on the way out.")], [near(-1, JUNIE)], (n) => hers(n) >= 12),
      pick("yes", "\"Yes.\"", [narr("You do, too.")], [near(2, JUNIE)], (n) => hers(n) < 12),
      pick("if", "\"If they ask.\"", [narr("Nobody asks.")], [near(-1, JUNIE)], (n) => hers(n) < 12),
    ],
  }),
  scene("carried", "writers", "talk", "after-game", THEN, all(since("carried.chair", 2), here), {
    place: "press", end: "asked",
    lines: [
      say(WRITER, (n) => `Is ${n.save.player.last} finished?`),
      ...first("she",
        junie(echo("Ask him."), chose("press.finished", "him")), junie("He's why I can do this.", chose("press.finished", "why")), narr("She looks over at you. You know this one.", chose("press.finished", "time")), junie("Ask him. He's right there.")),
      junie("It's time.", chose("press.finished", "time")),
    ],
    choices: [
      pick("laugh", "Laugh.", [narr("It is the first time all week.")], [near(2, JUNIE)]),
      pick("sock", "Pull on a sock and finish.", [narr("She waits until you have the other one on.")], [near(1, JUNIE)]),
      pick("morning", "\"Good morning, young woman.\"", [narr("And nothing else for a month.")], [near(-2, JUNIE)], chose("press.finished", "time")),
    ],
  }),
  quietly("carried", "over", all(seen("carried.chair"), any(summer, not(here)))),
  scene("daughter", "door", "talk", "between", person(QUADE, ["turn", "end"]), all(season, here), {
    place: "home", end: "one-door",
    lines: [
      narr("The screen at Lou's."), quade("I said it of the father and I say it of the daughter, and I am told she is not the daughter, and I say the PRINCIPLE: a lovely front door."),
      narr("Lou, to nobody:"), lou("All these years, one door."),
    ],
    choices: [
      pick("text", "Text her: \"It's a compliment.\"", [junie("It isn't.")], [near(1, JUNIE)]),
      pick("off", "\"Turn it off before she sees.\"", [lou("She's at the counter.")], [near(1, LOU)]),
    ],
  }),
  scene("oneboard", "half", "talk", "between", town("stand", ["turn", "end"]), all(season, here, atHome, (n) => (herAvg(n) ?? 0) >= 9), {
    place: "home", end: "wiped",
    lines: [lou("One board."), lou("I can do a half and half. Nobody orders a half and half. It's indecisive.")],
    choices: [
      pick("give", "\"Give her the board.\"", [narr("Lou wipes yours with the flat of the cloth, slowly.")], [near(3, JUNIE), near(1, LOU)]),
      pick("over", "\"Over my career.\"", [lou("That's the one I'm using.")], [rate(1, LOU)]),
      pick("ask", "\"Ask her.\"", [junie("I want the fish without the name.")], [near(1, JUNIE)]),
    ],
  }),
  scene("leftold", "child", "talk", "between", town("junie", ["summer", "open"]), all(any(summer, season), here), {
    place: "gym", end: "shown",
    lines: [
      ...first("where", narr("The sidewalk, by the garage.", mark("cage-gone")), narr("The Cage.")), say(CHILD, "Can you go left when you're old?"), narr("Before you can:"), junie(echo("Show me.")),
    ],
    choices: [
      pick("show", "Show.", [narr("It takes a while. Then you are there.")], [near(2, JUNIE)]),
      pick("ask", "\"Ask her. She takes my minutes.\"", [junie("Don't say it to a kid.")], [near(1, JUNIE)], here),
      pick("later", "\"When I've sat down first.\"", [narr("The child waits. They always wait.")], [near(1, LOU)]),
    ],
  }),
  scene("anyway", "up", "phone", "between", person(JUNIE, ["open", "turn", "end"], { day: true, is: ["hurt"] }), all(season, here, hurt(5)), {
    end: "slept",
    lines: [narr("Twenty to two, at night."), junie("I'm up anyway."), narr("You have heard this before, from somebody holding a pot lid.")],
    choices: [
      pick("fine", "\"I'm fine.\"", [junie("You said that about your knee in front of me in June.")], [near(-1, JUNIE)]),
      pick("scared", "\"Are you scared?\"", [narr("A long pause, and then:"), junie("What did you have for dinner.")], [near(3, JUNIE)]),
      pick("sleep", "\"Go to sleep, June.\"", [junie("You first.")], [near(2, JUNIE)]),
    ],
  }),
  scene("advice", "about-you", "talk", "between", part(["turn", "end"]), all(season, here), {
    place: "office", end: "agreed",
    lines: [manager("We value you so much that we'd like your advice about you."), manager("She says there's no problem at all. You agree?", mark("not-weird"))],
    choices: [
      pick("agree", "\"I agree.\"", [manager("Wonderful."), narr("A long time, writing.")], [near(1, JUNIE)]),
      pick("face", "\"Ask me to my face what you mean.\"", [manager("Minutes. Hers up. Yours.")], [near(1, JUNIE)]),
      pick("trade", "\"Trade me.\"", [manager("Nobody has asked for you."), narr("A small cough."), manager("Yet.")], [near(-1, JUNIE)]),
    ],
  }),

  // ---- story night: your number
  scene("tenshort", "number", "faceoff", "before-game", part(["open", "turn", "end"], { day: true }), all(season, here, (n) => !!L(n)?.next?.home, (n) => short(n) <= 25), {
    place: "tunnel", must: true, do: [door("note:You are near a milestone")],
    lines: [junie((n) => `Sunny says you're ${word(short(n))} short.`), me("Play your own game."), junie("The second half of it could be near you.")],
  }),
  scene("tenshort", "after", "talk", "after-game", THEN, all(just("tenshort.number"), any(reached, (n) => pts(n) > 0)), {
    place: "locker", must: true, end: "number",
    lines: [
      ...first("how",
        narr("They stop the game. You hold the ball, look up, and look for one person.", (n) => reached(n) && stat(n, "jnTo") > 0), junie("Nice ball. Where are you putting it?", reached), junie("Next time.")),
      me("I'd have preferred somebody I liked less.", (n) => reached(n) && stat(n, "jnTo") > 0), junie("No you wouldn't.", (n) => reached(n) && stat(n, "jnTo") > 0),
      narr("You both know about next time.", not(reached)),
      narr("Dez is by the door that night with a ball under his arm. He leaves it on your stall and says nothing about why.", (n) => reached(n) && seen("night.number-after")(n)),
    ],
    do: [near(1, JUNIE)],
  }),
  quietly("tenshort", "missed", all(since("tenshort.number", 2), not(seen("tenshort.after")))),

  // ================================================================ the end of it
  scene("tradition", "exit", "talk", "between", part("end", { day: true }), all(over, here, (n) => (W(n).season - (chair(n).jn?.s ?? 9999)) >= 1), {
    place: "office", must: true,
    lines: [manager("About yourself. We'd love it to feel like your decision."), manager("We understand she listens to you. We've asked her to have a word.")],
    choices: [
      pick("sent", "\"You sent the rookie?\"", [manager("We thought you'd appreciate the tradition.")], [near(1, JUNIE)]),
      pick("find", "Get up and go find her.", [narr("The water is still in the glass.")], [near(2, JUNIE)]),
    ],
  }),
  scene("tradition", "how", "talk", "between", THEN, seen("tradition.exit"), {
    place: "gym", end: "heard", must: true,
    lines: [
      narr("The practice gym, one light, the same folding chair. This time you're in it. She has a face on."), me("Sit down, you're making me tired."),
      ...first("how",
        junie("They want you to stop.", chose("chair.how", "retire")), junie("They want to know what you want. They don't. I do.", chose("chair.how", "want")), narr("She talks about anything else. At the door:")),
      junie(echo("When you do get around to it, I already know."), not(chose("chair.how", "retire", "want"))),
    ],
    choices: [
      pick("pretty", "\"Thank you for not making it pretty.\"", [narr("She nods for a long time.")], [near(3, JUNIE), note("last-soon")], chose("chair.how", "retire")),
      pick("year", "\"One more year. I want to be bad at it.\"", [junie("You'll hate that."), narr("She is already lacing up.")], [near(2, JUNIE), note("last-more")]),
      pick("you", "\"What would you do?\"", [junie("I'm the wrong one to ask. I want your minutes and I don't want you gone.")], [near(3, JUNIE), note("last-open")]),
    ],
  }),
];

/**
 *   junie-comes   the first-year player at your spot is on your team.   junie-starts  in your place, whenever you don't.   junie-hurt  three weeks.
 *   junie-down    the end of her first try: she is not on your team for the rest of the season; next autumn she is.   junie-stays  nothing more to settle.
 *   bell-coaches  he has stopped playing: whose bench he is on now.
 */
export function againDoors(save: CareerSave, name: string): CareerSave {
  const w = worldOf(save), t = w.tale, c = t?.chair, mine = youIn(w)?.t ?? -1;
  if (!t || !c || !["junie-comes", "junie-starts", "junie-hurt", "junie-down", "junie-stays", "bell-coaches"].includes(name)) return turnDoors(save, name);
  if (mine < 0) return save;
  const put = (x: typeof c): CareerSave => ({ ...save, world: { ...w, tale: { ...t, chair: x } } });
  if (name === "junie-comes") return put({ ...c, jn: { t: mine, s: w.season } });
  if (name === "bell-coaches") return put({ ...c, bt: (mine + 1 + ((w.seed + 29) % (w.lg.teams.length - 1))) % w.lg.teams.length });
  if (!c.jn) return save;
  if (name === "junie-starts") return put({ ...c, jn: { ...c.jn, st: true } });
  if (name === "junie-hurt") return put({ ...c, jn: { ...c.jn, out: w.lg.day + 21, os: w.season } });
  if (name === "junie-down") return put({ ...c, jn: { ...c.jn, out: 9999, os: w.season } });
  return save;
}

export const AGAIN: TalePack = {
  people: () => [],
  moments: AGAIN_MOMENTS,
  quiet: [],
  world: againDoors,
  game,
  later: {
    "said-weird": "chapter 7", "took-chair": "chapter 7", "gave-corner": "chapter 7: the last game", "gave-move": "chapter 7: the last game", "last-soon": "chapter 7: the kitchen", "last-more": "chapter 7: the kitchen", "last-open": "chapter 7: the kitchen",
  },
};
void [dez, HERS, REUBEN];
