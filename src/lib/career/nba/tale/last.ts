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
    lines: [narr("You're standing in your own kitchen. Nothing's going on, just the fridge humming.")],
    choices: [
      pick("last", "\"This is my last one.\"", [narr("Saying it to a fridge is pretty easy.")], [note("last-one"), door("bye")]),
      pick("more", "\"One more, then I'll see.\"", [narr("The fridge doesn't care either way.")], [note("then-see")]),
      pick("not", "\"I'm not deciding yet.\"", [narr("Your knee lets you know what it thinks on the stairs.")], [note("then-see")]),
    ],
  }),
  // (Asked once more in January.)
  scene("fridge", "january", "talk", "between", THEN, all(seen("fridge.hums"), not(said), season, (n) => (L(n)?.w ?? 0) + (L(n)?.l ?? 0) >= 40), {
    place: "home",
    lines: [narr("It's January. Same kitchen, same fridge.")],
    choices: [
      pick("last", "\"Okay. This is it. Last one.\"", [narr("It's harder the second time.")], [note("last-one"), door("bye")]),
      pick("not", "\"Not yet.\"", [narr("You shut the fridge. You open it again to check the light.")]),
    ],
  }),
  // (And every summer he goes on.)
  scene("fridge", "higher", "talk", "between", THEN, all(not(said), any(summer, season), gone("fridge.hums", 1)), {
    place: "home",
    lines: [narr("Another summer, and a new fridge. This one hums louder.")],
    choices: [
      pick("last", "\"This one, and then I'm done.\"", [narr("The new one takes it pretty well.")], [note("last-one"), door("bye")]),
      pick("not", "\"Nah, I'm still good.\"", [narr("You say it standing on one leg, to give the other one a break.")]),
    ],
  }),
  scene("fridge", "morning", "talk", "between", THEN, all(not(said), any(summer, season), gone("fridge.higher", 1)), {
    place: "home",
    lines: [narr("You've started telling the fridge good morning.")],
    choices: [
      pick("last", "\"Morning. Last year, huh.\"", [narr("You both leave it at that.")], [note("last-one"), door("bye")]),
      pick("not", "\"Morning.\"", [narr("That's all you've got for it today.")]),
    ],
  }),
  scene("fridge", "asks", "phone", "between", THEN, all(not(said), any(summer, season), gone("fridge.morning", 1)), {
    end: "asked",
    lines: [par("Are you doing it again?"), par("I'm not saying anything. I'm just asking so I know about the bus.")],
    choices: [
      pick("last", "\"One more. Last one, I swear.\"", [par("Then I'm getting the good seat.")], [note("last-one"), door("bye")]),
      pick("not", "\"I don't know yet.\"", [par("Then eat something.")]),
    ],
  }),
  quietly("fridge", "said", all(seen("fridge.hums"), said)),
  scene("cake", "office", "talk", "between", part(["open", "turn"]), all(season, (n) => W(n).pro?.starter === false), {
    place: "office", end: "eaten",
    lines: [narr("The manager's office, and there's a cake."), manager("We want to celebrate you, early and often, starting now, so nobody's confused about when it ends.")],
    choices: [
      pick("eat", "Eat the cake.", [narr("He's so relieved:"), manager("Oh, good, he's eating it.")], [near(1, LOU)]),
      pick("not", "\"I haven't said I'm done.\"", [manager("And what a journey you not saying it has been.")], [near(1, JUNIE)]),
      pick("straight", "\"Just say it to me straight.\"", [narr("He takes a long time."), manager("We can't pay you to sit."), narr("He looks surprised he got it out.")], [rate(1, LOU)]),
    ],
  }),
  scene("knewit", "spring", "phone", "between", person(VANCE, ["open", "turn", "end"], { day: true }), all(season, said), {
    end: "told",
    lines: [
      vance("Are you calling to tell me? No, you're not calling to tell me. Did I know back in the spring? Honey, I knew."),
      vance("Do I have something for you after? I've got three things. Do you want any? Not today, you don't."),
    ],
    choices: [
      pick("you", "\"What would you do?\"", [vance("Me? I'd miss it like crazy."), narr("And for once she doesn't ask you why.")], [near(2, VANCE)]),
      pick("wrong", "\"Did I ever sign something I shouldn't have?\"", [vance("One. Maybe two. Are you okay? That's the only page I care about.")], [near(2, VANCE)]),
    ],
  }),
  scene("practiced", "rings", "phone", "between", person(SUNNY, ["open", "turn", "end"], { day: true }), all(season, said), {
    end: "there",
    lines: [
      ...first("ring", narr("He picks up on the first ring.", any(mark("good-to-him"), mark("goose"))), narr("He picks up on the fourth try.")),
      sunny("Is this it? This is it. I practiced something. I'm not gonna do the practiced one."), sunny("Also did you get the goose?", mark("goose")),
    ],
    choices: [
      pick("be", "\"Just be there.\"", [sunny("Where else would I be, man? Seriously.")], [near(3, SUNNY), note("sunny-there")]),
      pick("goose", "\"I got the goose.\"", [narr("Real quiet:"), sunny("Okay.")], [near(3, SUNNY), note("sunny-there")], mark("goose")),
      pick("hear", "\"All right, do the practiced one.\"", [narr("It's about four minutes long, and there's a goose in it.")], [near(2, SUNNY), note("sunny-there")]),
    ],
  }),
  scene("suits", "terrible", "talk", "between", person(DEZ, ["open", "turn"]), season, {
    place: "home", end: "dinner",
    lines: [dez("Good morning, young man. You look terrible. It suits you."), dez("Do you still have my cup?")],
    choices: [
      pick("how", "\"How did you quit?\"", [dez("Badly. It took me several days.")], [near(2, DEZ)]),
      pick("stay", "\"Stay for dinner.\"", [dez(echo("I'd really like that."))], [near(2, DEZ)]),
      pick("cup", "\"Yeah, I washed it.\"", [narr("A long silence."), dez("Why on earth would you do that?")], [near(1, DEZ)]),
    ],
  }),
  scene("findings", "once", "talk", "between", person(QUADE, ["turn", "end"], { day: true }), all(season, said), {
    place: "home", end: "wrong",
    lines: [
      narr("The screen at Lou's."), quade("I've been asked to do a tribute. I don't do tributes, I do findings."), narr("A very long pause."),
      quade("I said three years. I was wrong. And I want it noted that I'm only saying that one time."), narr("He says it again on Thursday, and Lou turns it up."),
    ],
  }),
  scene("wednesdays", "table", "talk", "between", person(BELL, ["turn", "end"], { day: true }), all(season, talks, said, (n) => vs(n)[0] + vs(n)[1] > 0), {
    place: "home", end: "closed",
    lines: [narr("Your kitchen table, late. Bell sets the notebook down between you. There's two pages left."), bell((n) => score(n)), bell("i dont know what i do on wednesdays after")],
    choices: [
      pick("you", "\"Hey. You won, man.\"", [bell("yes. it is smaller than i thought")], [near(3, BELL)], (n) => vs(n)[1] > vs(n)[0]),
      pick("come", "\"Come over for breakfast anyway.\"", [bell("without the book?"), narr("It takes him a long time."), bell("ok")], [near(3, BELL)]),
      pick("pen", "Take the pen and write on the last page.", [narr("He reads it, closes the book, and just sits there.")], [near(3, BELL), note("last-page")]),
    ],
  }),

  // ---- story night: the last home game
  scene("lastone", "tunnel", "faceoff", "before-game", part("end", { day: true, chapter: ["last", "again"] }), all(season, said, lastHome), {
    place: "tunnel", must: true, do: [door("note:The last one")],
    lines: [
      narr("The tunnel, and everybody who's still around is in it."),
      narr("A guy you barely recognize, real tall now, is carrying a stool.", any(mark("perry"), mark("stool"))), say(PERRY, "You moved it that time. So.", mark("stool")),
      narr("Your phone rings.", rennerOut), renner("Don't. Just go play it. Just, don't.", rennerOut),
      narr("Lou's got the awning over one arm. It's been in the freezer, and it's smoking a little.", mark("awning")),
      narr("Your cousin Trey is holding a folder, and then he thinks better of it.", seen("trey.partner")),
      tay("I'm in the building."), tay("Don't look up here."), junie(echo("So where do you want me?"), junieHere),
    ],
    choices: [
      pick("corner", "\"In the corner.\"", [junie(echo("Okay."))], [near(2, JUNIE)], junieHere),
      pick("open", "\"Wherever you're open.\"", [junie("That's not how you're supposed to play!")], [near(2, JUNIE)], junieHere),
      pick("go", "Get going.", [narr("Turn left. You don't need anybody to turn you around.")]),
      pick("look", "Look up.", [narr("Section twelve, both arms up in the air. Tay said don't.")], [near(2, TAY)]),
    ],
  }),
  scene("lastone", "shot", "talk", "after-game", THEN, just("lastone.tunnel"), {
    place: "field", must: true,
    lines: [
      ...first("how",
        narr("You can't hear anything, but you see your parent stand up.", (n) => close10(n) && stat(n, "lastMine") === 1 && n.last?.stats["lastIn"] === 1),
        bell("i am not writing that one down", (n) => talks(n) && close10(n) && stat(n, "lastMine") === 1 && n.last?.stats["lastIn"] === 0),
        junie("You could've had it.", (n) => close10(n) && stat(n, "jnLast") === 1 && n.last?.stats["lastIn"] === 1),
        junie("I'm sorry.", (n) => close10(n) && stat(n, "jnLast") === 1 && n.last?.stats["lastIn"] === 0),
        sunny((n) => `${pts(n)} points in your last one! Where's the drama, man?`, (n) => won(n) && pts(n) >= 20),
        narr("And then it's over, and nobody goes home.")),
      me("I know.", (n) => close10(n) && stat(n, "jnLast") === 1 && n.last?.stats["lastIn"] === 1), me("Don't be sorry. Just go left next time.", (n) => close10(n) && stat(n, "jnLast") === 1 && n.last?.stats["lastIn"] === 0),
    ],
  }),
  scene("lastone", "speech", "talk", "after-game", THEN, seen("lastone.shot"), {
    place: "field", must: true, do: [door("farewell")],
    lines: [narr("There's a mic at center court that whines. You've got a card, and you don't need it.")],
    choices: [
      pick("lou", "\"Lou. I still owe you for two sandwiches.\"", [narr("From row four:"), lou("Three!")], [near(3, LOU)]),
      pick("sit", "\"Sit down, you're making me tired.\"", [narr("Your parent does not sit down.")], [near(3, PARENT)]),
      pick("better", "\"She's better than me.\"", [narr("Junie stares at the floor the whole time.")], [near(3, JUNIE)], junieHere),
      pick("thanks", "\"Thank you.\"", [narr("That's all you say. It stays quiet a long time, in a good way.")], [near(2, LOU)]),
    ],
  }),
  quietly("lastone", "unplayed", all(since("lastone.tunnel", 3), not(seen("lastone.shot")))),
  scene("lastone", "hair", "talk", "between", THEN, seen("lastone.speech"), {
    place: "home",
    lines: [narr("Fresh Cuts, after. It's way past nine and the light's still on."), say(THREE, "I never even liked him."), say(TWO, "Man, you cried."), say(THREE, "I had hair in my eye."), narr("Then he turns to you:"), say(THREE, "Sit, sit. You looked rough out there on that microphone.")],
    choices: [
      pick("sit", "Sit down.", [narr("The barber takes a really long time and doesn't cut a thing.")], [near(2, LOU)]),
      pick("stand", "All right, stand there a while first.", [say(BARBER, "Take your time. I'm closed anyway.")], [near(2, LOU)]),
    ],
  }),
  LID,

  // (He stopped, and then he didn't.)
  scene("goodbye", "bus", "phone", "between", part(["summer", "open"], { day: true }), all(any(summer, season), seen("lastone.speech"), gone("lastone.speech", 1)), {
    end: "back", must: true,
    lines: [par("I already cried. What am I supposed to do with that?")],
    choices: [
      pick("keep", "\"Hang on to it. I'm gonna need it.\"", [par("All right, it'll keep.")], [near(2, PARENT)]),
      pick("sorry", "\"Hey, I wasn't done talking.\"", [par("No, you never told me you were done. You told a refrigerator.")], [near(1, PARENT)]),
    ],
  }),

  // ================================================================ after it
  // (The night of the farewell went by without your parent's kitchen: it comes now.)
  LATE_LID,
  // (He stopped without having said it to anybody: the short goodbye.)
  { ...after("walkout", "call", "phone", unsaid, {
    lines: [par("You're home early this year."), narr("The pot lid clanks."), par("Are you home, or are you home home?")],
    choices: [
      pick("home", "\"Home home.\"", [par("Okay. I'll make the big pot.")], [near(3, PARENT)]),
      pick("think", "\"Yeah, I think so.\"", [par("Then come think at the table.")], [near(2, PARENT)]),
    ],
  }), if: unsaid },
  { ...after("walkout", "card", "talk", unsaid, {
    place: "locker",
    lines: [narr("There's a card from the club on your stall that says \"So proud,\" printed. Somebody set the folding chair right in front of it, facing away from you.")],
    choices: [
      pick("tape", "Put your tape back on the chair.", [narr("You stick it over everybody else's, and it holds.")], [near(1, LOU)]),
      pick("leave", "Leave it how it is.", [narr("Yours is in there someplace. Somebody's gonna peel down to it one day.")], [near(1, LOU)]),
    ],
  }), if: unsaid },
  { ...after("walkout", "tunnel", "moment", unsaid, {
    place: "tunnel", end: "walked",
    lines: [narr("The tunnel, half the lights off. You turn left without even thinking. The floor's covered up for a concert, and you walk across it anyway, all the way down to the other basket.")],
  }), if: unsaid },
  after("vote", "call", "phone", (n) => !!W(n).hof, {
    end: "read",
    lines: first("how",
      say("A writer", "You're in, on the first try.", (n) => !!W(n).hof?.in), say("A writer", "Not this year. Next year, I'd guess.", (n) => (W(n).hof?.pct ?? 0) >= 45), narr("Nobody calls you. You find out on page nine.")),
    choices: [
      pick("parent", "Call home.", [par("Some man with a lot of teeth already told me.")], [near(1, PARENT)]),
      pick("saw", "\"Yeah, I saw.\"", [narr("Then you hear the phone go down and the kettle go on.")], [], seen("rice.saw")),
      pick("lou", "Call Lou.", [lou("Fish still costs money.")], [near(1, LOU)]),
    ],
  }),
  // (What she had for after, and wouldn't say.)
  after("vance", "three", "phone", seen("knewit.spring"), {
    end: "asked",
    lines: [
      vance("It's today."), narr("You forgot all about it. She didn't."), vance("One, a desk on TV. You'd be good at it, and you'd hate the shoes."), vance("Two, a chair upstairs. Nobody up there has ever been tired in their life."),
      vance("Three is mine. There's a kid, nineteen, talks right over me. I need somebody in the room who's been nineteen."),
    ],
    choices: [
      pick("desk", "\"I'll take the desk.\"", [vance("I'll tell 'em you don't wear the shoes.")], [note("after-desk")]),
      pick("chair", "\"I'll take the chair.\"", [vance("Bring a tie. They like it when you own one.")], [note("after-chair")]),
      pick("kid", "\"So what do I tell the kid?\"", [vance("Nothing. That's why it's gotta be you.")], [near(2, VANCE), note("after-kid")]),
      pick("not", "\"Not today.\"", [vance("Yeah, that's what I said. It's a good answer.")], [near(1, VANCE)]),
    ],
  }),
  after("lastsquare", "ladder", "talk", () => true, {
    place: "home", end: "finished",
    lines: [narr("Coral Street. The painter's down off the ladder. Reuben's all grown up, standing under the last square, counting the others out loud."), painter("That's all of 'em. If I got something wrong, you're the one who did it.")],
    choices: [
      pick("read", "Go ahead, read it left to right.", [narr("The gray ones are in there. So is that count with Bell, real small, down in a corner.")], [near(1, LOU)]),
      pick("who", "\"Who's that standing next to me?\"", [painter("Who you told me.")], [near(1, LOU)], any(mark("beside-sunny"), mark("beside-bell"), mark("beside-dez"), mark("beside-him"))),
      pick("not", "Don't look just yet.", [painter("It'll still be here.")], [near(1, LOU)]),
    ],
  }),
  after("clipboard", "wing", "talk", all(any(mark("gave-corner"), mark("gave-move"), mark("gave-dell"), mark("dell-yes")), not((n) => big(n) && court(n))), {
    place: "gym", end: "bench",
    lines: [narr("You've got a suit and a clipboard, and these shoes don't give at all."), say("A rookie", "Hey, how come you point at the wing?")],
    choices: [
      pick("corner", "\"Just go to the corner.\"", [narr("The rookie goes, and then you hear yourself.")], [near(1, DEZ)]),
      pick("show", "\"Good question. Show me how you'd do it.\"", [narr("What the rookie shows you isn't bad.")], [near(1, DEZ)]),
    ],
  }),
  after("drawer", "whistle", "talk", court, {
    place: "gym", end: "thursday",
    lines: [narr("Over at the rec center.", mark("tay-key")), narr("Out at the Cage.", not(mark("tay-key"))), tay("your whistles in the drawer"), tay("its not yours its a whistle. dont name it"), narr("There's nine little kids, and you're losing to them."), tay(echo("thursday"), mark("thursdays"))],
  }),
  after("colleague", "month", "talk", all(big, seen("press.finished")), {
    place: "press", end: "chair",
    lines: [narr("The chair on the set's still warm. Quade's in the next one over, not retired, never gonna retire."), quade("And what does our new colleague have to say about this young man?")],
    choices: [
      pick("month", "\"Give him a month.\"", [quade("A MONTH. Listen to this, he wants a month!")], [near(1, QUADE)]),
      pick("door", "\"He's got a lovely front door.\"", [narr("He puts his pen down and can't get a word out for a few seconds.")], [near(3, QUADE)]),
    ],
  }),
  after("apron", "one-day", "talk", () => true, {
    place: "home", end: "hung",
    lines: [
      narr("A weekday, over at Lou's."), lou("One day, that's all. Don't talk basketball at 'em, and don't round up."), narr("A guy orders the sandwich with your name on it and doesn't even look at you."), me("Exact change."),
      say("The man", "All I got is big bills."), me("Then come back later."), narr("Lou doesn't say a word. There's a second apron hanging on the nail."),
    ],
  }),
  after("knees", "october", "moment", () => true, {
    place: "tunnel", end: "october",
    lines: [
      narr("The arena, October. You're sitting in the seats. Some kid you've never seen sits down by the door, and it hits the kid's knees."), narr("Stay in your seat."),
      narr("Somebody on the bench goes over, though. It's Junie, in her socks.", (n) => !!chair(n).jn), narr("Somebody on the bench goes over.", (n) => !chair(n).jn),
    ],
  }),
  after("itson", "eat", "phone", () => true, {
    end: "home",
    lines: [narr("A weeknight, a few years later. There's no game on, and your phone rings."), par("Hey. You eat yet?"), me("Not yet."), narr("A long pause."), par("Well."), par("It's on the stove."), narr("You grab your keys.")],
  }),
];

export const LAST: TalePack = { people: () => [], moments: LAST_MOMENTS, quiet: [], world: (s: CareerSave, d: string) => againDoors(s, d), game, later: { "after-desk": "only what he does now", "after-chair": "only what he does now", "after-kid": "only what he does now", "then-see": "only that he was asked", "sunny-there": "only that he will be there", "last-page": "only that it was written" } };
void [town, summer, known, homeClub, phase, youIn, pts, chose, TAY];
