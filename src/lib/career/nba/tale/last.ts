/**
 * Career story · Basketball, chapter 7, "The Last One": the last season, and what comes after it. Written from BB Players/STORY-CHAPTER-7.md, line by line. Stopping is always his own
 * button: what is told of a last season comes only when he has said that it is one. What comes after plays when he has really stopped.
 */
import type { CareerSave } from "../../contract";
import type { Moment, TaleNow, TalePack, Test } from "../../tale/types";
import { againDoors } from "./again";
import { BARBER, bell, by, chose, dez, DEZ, door, echo, junie, JUNIE, junieHere, just, known, lou, MANAGER, me, PAINTER, par, PARENT, PERRY, pts, quade, QUADE, quietly, renner, scene, score, season, seen, since, stat, summer, sunny, SUNNY, tagsOf, talks, tay, THREE, THEN, TWO, vance, VANCE, vs, won } from "./kit";
import { chair, homeClub, L, phase, rennerOut } from "./league";
import { act as narr, age, all, any, first, LOU, mark, near, not, note, pick, proYears, rate, say, TAY, W } from "./read";
import { BELL, game, youIn } from "./world";

const { part, person, town } = tagsOf("last", "again");
const manager = by(MANAGER), painter = by(PAINTER);
/** He has said so. */
const said: Test = mark("last-one");
const late: Test = (n) => age(n) >= 33 || proYears(n) >= 12;
const lastHome: Test = (n) => { const l = L(n); return !!l?.next && l.next.home && !l.next.po && l.homeLeft === 1; };
/** So many seasons have ended since. */
const gone = (id: string, k: number): Test => (n) => { const x = n.tale.seen[`nba.${id}`]; return !!x && n.save.facts.filter((f) => f.k === "season.over" && f.at > x.at).length >= k; };
const close10 = (n: TaleNow) => Math.abs(n.last?.margin ?? 99) < 10;
/** After it: no season leads these any more. */
const after = (thread: string, name: string, kind: Moment["kind"], cond: Test, rest: Omit<Moment, "id" | "thread" | "kind" | "when" | "stage" | "if" | "tag">): Moment =>
  ({ id: `nba.${thread}.${name}`, thread: `nba.${thread}`, kind, when: "between", stage: ["retired"], must: true, if: (n) => !!n.tale.people[DEZ] && !!W(n).tale?.chair && proYears(n) >= 3 && cond(n), ...rest });
/** He never said it was the last one, and there was no goodbye. */
const unsaid: Test = (n) => !!n.tale.people[DEZ] && !!W(n).tale?.chair && !n.tale.seen["nba.lastone.speech"];
const stars = (n: TaleNow) => n.save.facts.filter((f) => f.k === "allstar").length, rings: Test = (n) => n.save.facts.some((f) => f.k === "title" && f.v === "pro");
const big: Test = (n) => rings(n) || stars(n) >= 2;
const court: Test = any(mark("tay-key"), mark("cage-stands"));

const LID: Moment = scene("lastone", "lid", "talk", "between", THEN, since("lastone.hair", 1), {
    place: "home", end: "gray",
    lines: [
      narr("That night, late. Your parent's kitchen. The lid comes off the pot, gets looked at, and goes down on the counter. It stays there."), par("You told me you were scared. So.", mark("true-one")),
      par("I was never scared of it ending. I was scared you wouldn't come home when it did."),
    ],
    choices: [
      pick("home", "\"I'm home.\"", [par("You're in my chair.")], [near(3, PARENT)]),
      pick("stay", "Say nothing and stay.", [narr("You both stay until the window goes gray.")], [near(3, PARENT)]),
      pick("too", "\"I was, too.\"", [narr("A hand, briefly, on your head, like when you were small.")], [near(4, PARENT)]),
    ],
  });
/** The same evening for who had no day left for it. (Its words are said once in a career, whichever comes.) */
const LATE_LID: Moment = {
  ...LID, id: "nba.lidstays.late", thread: "nba.lidstays", stage: ["retired"], must: true, if: (n) => !!n.tale.seen["nba.lastone.speech"] && !n.tale.seen["nba.lastone.lid"],
  lines: LID.lines.map((l) => ({ ...l, t: typeof l.t === "string" ? echo(l.t) : l.t })), choices: LID.choices!.map((c) => ({ ...c, lines: c.lines!.map((l) => ({ ...l, t: typeof l.t === "string" ? echo(l.t) : l.t })) })),
};
delete LATE_LID.tag;

export const LAST_MOMENTS: Moment[] = [
  scene("fridge", "hums", "talk", "between", part(["summer", "open"], { chapter: ["last", "again"] }), late, {
    place: "home",
    lines: [narr("Your own kitchen. Nothing happens. It is very quiet. The fridge hums.")],
    choices: [
      pick("last", "\"This is the last one.\"", [narr("Saying it to the fridge is easy.")], [note("last-one"), door("bye")]),
      pick("more", "\"One more, then see.\"", [narr("The fridge has no view on it.")], [note("then-see")]),
      pick("not", "\"I'm not deciding.\"", [narr("Your knee has an opinion on the stairs.")], [note("then-see")]),
    ],
  }),
  // (Asked once more in January.)
  scene("fridge", "january", "talk", "between", THEN, all(seen("fridge.hums"), not(said), season, (n) => (L(n)?.w ?? 0) + (L(n)?.l ?? 0) >= 40), {
    place: "home",
    lines: [narr("January. The same kitchen, the same fridge.")],
    choices: [
      pick("last", "\"Okay. This is the last one.\"", [narr("It is harder the second time you say it.")], [note("last-one"), door("bye")]),
      pick("not", "\"Not yet.\"", [narr("The light goes off when you shut the door. You check.")]),
    ],
  }),
  // (And every summer he goes on.)
  scene("fridge", "higher", "talk", "between", THEN, all(not(said), any(summer, season), gone("fridge.hums", 1)), {
    place: "home",
    lines: [narr("Another summer. There is a new fridge. It hums higher.")],
    choices: [
      pick("last", "\"This one. Then I'm done.\"", [narr("The new one takes it well.")], [note("last-one"), door("bye")]),
      pick("not", "\"I'm still good.\"", [narr("You say it standing on one leg, to be fair to the other.")]),
    ],
  }),
  scene("fridge", "morning", "talk", "between", THEN, all(not(said), any(summer, season), gone("fridge.higher", 1)), {
    place: "home",
    lines: [narr("You have started saying good morning to the fridge.")],
    choices: [
      pick("last", "\"Morning. Last year.\"", [narr("You both leave it there.")], [note("last-one"), door("bye")]),
      pick("not", "\"Morning.\"", [narr("That is all you had for it.")]),
    ],
  }),
  scene("fridge", "asks", "phone", "between", THEN, all(not(said), any(summer, season), gone("fridge.morning", 1)), {
    end: "asked",
    lines: [par("Are you doing it again."), par("I'm not saying anything. I'm asking so I know about the bus.")],
    choices: [
      pick("last", "\"One more. The last one.\"", [par("I'll get the good seat, then.")], [note("last-one"), door("bye")]),
      pick("not", "\"I don't know yet.\"", [par("Eat, then.")]),
    ],
  }),
  quietly("fridge", "said", all(seen("fridge.hums"), said)),
  scene("cake", "office", "talk", "between", part(["open", "turn"]), all(season, (n) => W(n).pro?.starter === false), {
    place: "office", end: "eaten",
    lines: [narr("The manager's office. A cake."), manager("We want to celebrate you, early and often, starting now, so there's no confusion about when it ends.")],
    choices: [
      pick("eat", "Eat the cake.", [narr("With relief:"), manager("He's eating it.")], [near(1, LOU)]),
      pick("not", "\"I haven't said.\"", [manager("And what a journey not saying has been.")], [near(1, JUNIE)]),
      pick("straight", "\"Say it straight.\"", [narr("A long time."), manager("We can't pay for you to sit."), narr("He looks surprised he did it.")], [rate(1, LOU)]),
    ],
  }),
  scene("knewit", "spring", "phone", "between", person(VANCE, ["open", "turn", "end"], { day: true }), all(season, said), {
    end: "told",
    lines: [
      vance("Are you calling to tell me? You're not calling to tell me. Did I know in the spring? I knew in the spring."),
      vance("Do I have something for after? I have three things. Do you want any? Not today."),
    ],
    choices: [
      pick("you", "\"What would you do?\"", [vance("Me? I'd miss it."), narr("For once she doesn't ask why.")], [near(2, VANCE)]),
      pick("wrong", "\"Did I sign anything wrong?\"", [vance("One. Maybe two. Are you all right? That's the only page.")], [near(2, VANCE)]),
    ],
  }),
  scene("practiced", "rings", "phone", "between", person(SUNNY, ["open", "turn", "end"], { day: true }), all(season, said), {
    end: "there",
    lines: [
      ...first("ring", narr("He picks up on the first ring.", any(mark("good-to-him"), mark("goose"))), narr("He picks up on the fourth try.")),
      sunny("Is this the one? This is the one. I practiced. I'm not doing the practiced one."), sunny("Also did you get the goose.", mark("goose")),
    ],
    choices: [
      pick("be", "\"Be there.\"", [sunny("Where else. Where do you think I'd be.")], [near(3, SUNNY), note("sunny-there")]),
      pick("goose", "\"I got the goose.\"", [narr("Very quietly:"), sunny("Okay.")], [near(3, SUNNY), note("sunny-there")], mark("goose")),
      pick("hear", "\"Say the practiced one.\"", [narr("It is about four minutes long. There is a goose in it.")], [near(2, SUNNY), note("sunny-there")]),
    ],
  }),
  scene("suits", "terrible", "talk", "between", person(DEZ, ["open", "turn"]), season, {
    place: "home", end: "dinner",
    lines: [dez("Good morning, young man. You look terrible. It suits you."), dez("Do you still have my cup?")],
    choices: [
      pick("how", "\"How did you stop?\"", [dez("Badly. Over several days.")], [near(2, DEZ)]),
      pick("stay", "\"Stay for dinner.\"", [dez(echo("I'd like that."))], [near(2, DEZ)]),
      pick("cup", "\"I washed it.\"", [narr("A long silence."), dez("Why would you do that.")], [near(1, DEZ)]),
    ],
  }),
  scene("findings", "once", "talk", "between", person(QUADE, ["turn", "end"], { day: true }), all(season, said), {
    place: "home", end: "wrong",
    lines: [
      narr("The screen at Lou's."), quade("I have been asked for a tribute. I don't do tributes. I do findings."), narr("A very long pause."),
      quade("I said three years. I was wrong. I would like it noted that I am only saying it once."), narr("He says it again on Thursday. Lou turns it up."),
    ],
  }),
  scene("wednesdays", "table", "talk", "between", person(BELL, ["turn", "end"], { day: true }), all(season, talks, said, (n) => vs(n)[0] + vs(n)[1] > 0), {
    place: "home", end: "closed",
    lines: [narr("Your kitchen table, at night. Bell sets the notebook down between you. Two pages are left."), bell((n) => score(n)), bell("i don't know what i do on wednesdays after")],
    choices: [
      pick("you", "\"You won.\"", [bell("yes. it's smaller than i thought")], [near(3, BELL)], (n) => vs(n)[1] > vs(n)[0]),
      pick("come", "\"Come to breakfast anyway.\"", [bell("without the book?"), narr("A long time."), bell("ok")], [near(3, BELL)]),
      pick("pen", "Take the pen and write on the last page.", [narr("He reads it, closes it, and sits there.")], [near(3, BELL), note("last-page")]),
    ],
  }),

  // ---- story night: the last home game
  scene("lastone", "tunnel", "faceoff", "before-game", part("end", { day: true, chapter: ["last", "again"] }), all(season, said, lastHome), {
    place: "tunnel", must: true, do: [door("note:The last one")],
    lines: [
      narr("The tunnel. Everyone who is still here."),
      narr("A man you nearly don't know, very tall now, carrying a stool.", any(mark("perry"), mark("stool"))), say(PERRY, "You moved it. So.", mark("stool")),
      narr("Your phone.", rennerOut), renner("Don't. Play it. Just. Don't.", rennerOut),
      narr("Lou, with the awning over one arm. It was in the freezer. It smokes a little in the warm.", mark("awning")),
      narr("Your cousin Trey, holding a folder, then thinking better of it.", seen("trey.partner")),
      tay("i'm in the building"), tay("don't look"), junie(echo("Where do you want me?"), junieHere),
    ],
    choices: [
      pick("corner", "\"Corner.\"", [junie(echo("Okay."))], [near(2, JUNIE)], junieHere),
      pick("open", "\"Wherever you're open.\"", [junie("That's not how you play.")], [near(2, JUNIE)], junieHere),
      pick("go", "Go.", [narr("Left. You don't need anybody to turn you around.")]),
      pick("look", "Look.", [narr("Section twelve. Both arms up. Tay said don't.")], [near(2, TAY)]),
    ],
  }),
  scene("lastone", "shot", "talk", "after-game", THEN, just("lastone.tunnel"), {
    place: "field", must: true,
    lines: [
      ...first("how",
        narr("You don't hear it. You see your parent stand up.", (n) => close10(n) && stat(n, "lastMine") === 1 && n.last?.stats["lastIn"] === 1),
        bell("i'm not writing that one", (n) => talks(n) && close10(n) && stat(n, "lastMine") === 1 && n.last?.stats["lastIn"] === 0),
        junie("You could've.", (n) => close10(n) && stat(n, "jnLast") === 1 && n.last?.stats["lastIn"] === 1),
        junie("I'm sorry.", (n) => close10(n) && stat(n, "jnLast") === 1 && n.last?.stats["lastIn"] === 0),
        sunny((n) => `${pts(n)} points! In the last one! Where's the drama.`, (n) => won(n) && pts(n) >= 20),
        narr("Then it is over, and nobody goes home.")),
      me("I know.", (n) => close10(n) && stat(n, "jnLast") === 1 && n.last?.stats["lastIn"] === 1), me("Don't be. Go left next time.", (n) => close10(n) && stat(n, "jnLast") === 1 && n.last?.stats["lastIn"] === 0),
    ],
  }),
  scene("lastone", "speech", "talk", "after-game", THEN, seen("lastone.shot"), {
    place: "field", must: true,
    lines: [narr("At center, a microphone that whines. You have a card. You don't need to read it.")],
    choices: [
      pick("lou", "\"Lou. I owe you for two sandwiches.\"", [narr("From row four:"), lou("Three.")], [near(3, LOU)]),
      pick("sit", "\"Sit down, you're making me tired.\"", [narr("Your parent does not sit down.")], [near(3, PARENT)]),
      pick("better", "\"She's better than me.\"", [narr("Junie looks at the floor the whole time.")], [near(3, JUNIE)], junieHere),
      pick("thanks", "\"Thank you.\"", [narr("That is all. It is a long, good quiet.")], [near(2, LOU)]),
    ],
  }),
  quietly("lastone", "unplayed", all(since("lastone.tunnel", 3), not(seen("lastone.shot")))),
  scene("lastone", "hair", "talk", "between", THEN, seen("lastone.speech"), {
    place: "home",
    lines: [narr("Fresh Cuts, after. The light is on, long after nine."), say(THREE, "I never liked him."), say(TWO, "You cried."), say(THREE, "There was hair in my eye."), narr("Then, to you:"), say(THREE, "Sit. You need it. You looked bad up there.")],
    choices: [
      pick("sit", "Sit.", [narr("The barber takes a very long time, and takes nothing off.")], [near(2, LOU)]),
      pick("stand", "Stand a while first.", [say(BARBER, "Take your time. I'm closed.")], [near(2, LOU)]),
    ],
  }),
  LID,

  // (He stopped, and then he didn't.)
  scene("goodbye", "bus", "phone", "between", part(["summer", "open"], { day: true }), all(any(summer, season), seen("lastone.speech"), gone("lastone.speech", 1)), {
    end: "back", must: true,
    lines: [par("I already cried. What do I do with that.")],
    choices: [
      pick("keep", "\"Keep it. I'll need it.\"", [par("It keeps.")], [near(2, PARENT)]),
      pick("sorry", "\"I wasn't done.\"", [par("No. You never told me you were. You told a fridge.")], [near(1, PARENT)]),
    ],
  }),

  // ================================================================ after it
  // (The night of the farewell went by without your parent's kitchen: it comes now.)
  LATE_LID,
  // (He stopped without having said it to anybody: the short goodbye.)
  { ...after("walkout", "call", "phone", unsaid, {
    lines: [par("You're home early this year."), narr("The pot lid."), par("Are you home, or are you home home.")],
    choices: [
      pick("home", "\"Home home.\"", [par("All right. I'll make the big one.")], [near(3, PARENT)]),
      pick("think", "\"I think so.\"", [par("Think at the table.")], [near(2, PARENT)]),
    ],
  }), if: unsaid },
  { ...after("walkout", "card", "talk", unsaid, {
    place: "locker",
    lines: [narr("Your stall. A card from the club leans on the shelf. It says \"So proud\", printed. Somebody has put the folding chair in front of it, with its back to you.")],
    choices: [
      pick("tape", "Put your tape back on the chair.", [narr("Over everybody else's. It holds.")], [near(1, LOU)]),
      pick("leave", "Leave it.", [narr("Yours is in there somewhere. Somebody will peel down to it.")], [near(1, LOU)]),
    ],
  }), if: unsaid },
  { ...after("walkout", "tunnel", "moment", unsaid, {
    place: "tunnel", end: "walked",
    lines: [narr("The tunnel, half the lights off. You turn left without thinking about it. The floor is covered for a concert, and you walk across it anyway, all the way to the other basket.")],
  }), if: unsaid },
  after("vote", "call", "phone", (n) => !!W(n).hof, {
    end: "read",
    lines: first("how",
      say("A writer", "You're in. First try.", (n) => !!W(n).hof?.in), say("A writer", "Not this year. Next year, I'd think.", (n) => (W(n).hof?.pct ?? 0) >= 45), narr("Nobody calls. You find it on page nine.")),
    choices: [
      pick("parent", "Call home.", [par("A man with teeth already told me.")], [near(1, PARENT)]),
      pick("saw", "\"I saw.\"", [narr("Then the phone is down, and the kettle is on.")], [], seen("rice.saw")),
      pick("lou", "Call Lou.", [lou("Fish still costs.")], [near(1, LOU)]),
    ],
  }),
  // (What she had for after, and wouldn't say.)
  after("vance", "three", "phone", seen("knewit.spring"), {
    end: "asked",
    lines: [
      vance("It's today."), narr("You had forgotten. She hadn't."), vance("One. A desk on TV. You'd be good at it. You'd hate the shoes."), vance("Two. A chair upstairs. Nobody up there has ever been tired."),
      vance("Three is mine. A kid, nineteen. Talks over me. I need somebody in the room who has been nineteen."),
    ],
    choices: [
      pick("desk", "\"The desk.\"", [vance("I'll tell them no shoes.")], [note("after-desk")]),
      pick("chair", "\"The chair.\"", [vance("Bring a tie. They like it when you own one.")], [note("after-chair")]),
      pick("kid", "\"What do I tell the kid?\"", [vance("Nothing. That's why it has to be you.")], [near(2, VANCE), note("after-kid")]),
      pick("not", "\"Not today.\"", [vance("That's what I said. It's a good answer.")], [near(1, VANCE)]),
    ],
  }),
  after("lastsquare", "ladder", "talk", () => true, {
    place: "home", end: "finished",
    lines: [narr("Coral Street. The painter is down off the ladder. Under the last square Reuben, grown, is counting the others out loud."), painter("That's all of it. Anything I got wrong, you did.")],
    choices: [
      pick("read", "Read it left to right.", [narr("The grays are in it. So is the count with Bell, small, in one corner.")], [near(1, LOU)]),
      pick("who", "\"Who's that beside me?\"", [painter("Who you said.")], [near(1, LOU)], any(mark("beside-sunny"), mark("beside-bell"), mark("beside-dez"), mark("beside-him"))),
      pick("not", "Don't look yet.", [painter("It'll be here.")], [near(1, LOU)]),
    ],
  }),
  after("clipboard", "wing", "talk", all(any(mark("gave-corner"), mark("gave-move"), mark("gave-dell"), mark("dell-yes")), not((n) => big(n) && court(n))), {
    place: "gym", end: "bench",
    lines: [narr("A suit. A clipboard. The shoes have no give."), say("A rookie", "Why do you point at the wing?")],
    choices: [
      pick("corner", "\"Go to the corner.\"", [narr("The rookie goes. You hear yourself.")], [near(1, DEZ)]),
      pick("show", "\"Good question. Show me yours.\"", [narr("It is not a bad one.")], [near(1, DEZ)]),
    ],
  }),
  after("drawer", "whistle", "talk", court, {
    place: "gym", end: "thursday",
    lines: [narr("The rec center.", mark("tay-key")), narr("The Cage.", not(mark("tay-key"))), tay("your whistle is in the drawer"), tay("it's not yours it's a whistle. don't name it"), narr("Nine children. You are losing to them."), tay(echo("thursday"), mark("thursdays"))],
  }),
  after("colleague", "month", "talk", all(big, seen("press.finished")), {
    place: "press", end: "chair",
    lines: [narr("The chair is warm. Quade is in the next one, not retired, never retired."), quade("And what does our new colleague say of this young man?")],
    choices: [
      pick("month", "\"Give him a month.\"", [quade("A MONTH. He wants a month!")], [near(1, QUADE)]),
      pick("door", "\"Lovely front door.\"", [narr("He puts his pen down and cannot speak for some seconds.")], [near(3, QUADE)]),
    ],
  }),
  after("apron", "one-day", "talk", () => true, {
    place: "home", end: "hung",
    lines: [
      narr("A weekday, at Lou's."), lou("One day. Don't talk to them about basketball. Don't round up."), narr("A man orders the sandwich with your name. He doesn't look at you."), me("Exact change."),
      say("The man", "All I've got is bills."), me("Then come back."), narr("Lou doesn't say anything. There is a second apron on the nail."),
    ],
  }),
  after("knees", "october", "moment", () => true, {
    place: "tunnel", end: "october",
    lines: [
      narr("The arena, October. You are in the seats. A kid you've never seen sits down by the door. The door hits their knees."), narr("You don't go over."),
      narr("Somebody on the bench does: Junie, in her socks.", (n) => !!chair(n).jn), narr("Somebody on the bench does.", (n) => !chair(n).jn),
    ],
  }),
  after("itson", "eat", "phone", () => true, {
    end: "home",
    lines: [narr("A weeknight, some year after. No game on. Your phone."), par("Did you eat."), me("Not yet."), narr("A long pause."), par("Well."), par("It's on."), narr("You get your keys.")],
  }),
];

export const LAST: TalePack = { people: () => [], moments: LAST_MOMENTS, quiet: [], world: (s: CareerSave, d: string) => againDoors(s, d), game, later: { "after-desk": "only what he does now", "after-chair": "only what he does now", "after-kid": "only what he does now", "then-see": "only that he was asked", "sunny-there": "only that he will be there", "last-page": "only that it was written" } };
void [town, summer, known, homeClub, phase, youIn, pts, chose, TAY];
