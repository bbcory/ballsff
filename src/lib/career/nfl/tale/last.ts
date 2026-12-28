/**
 * Career · Football, chapter 7, "The Last One" (BB Players/STORY-CHAPTER-7-FOOTBALL.md): knowing, the people, the last home game, and after. Once he has
 * said it, that season is his last: the world holds him to it (the door "last"), with one single "One more year?" when it is over. Everything that says
 * goodbye asks for that; whoever stops without having said so gets a goodbye of his own. The hall vote waits for a game that has one. Pure.
 */
import type { Moment, TaleChoice, TaleNow, Test } from "../../tale/types";
import { a, agent, agentName, bad, boothOne, first, lastHome, oneMore, over, sameClub, signed, summers, told, week, barber, chair, chapter, coach, mulgrew, crandall, friendName, friendTalks, gm, harold, iff, junie, lou, painter, parent, sut, tullPlays, unsigned, vick, fit, vickeryHere } from "./late";
import { all, emory, has, him, not, saw, see, W } from "./read";

const scene = chapter("last");
const summer = { for: "chapter", at: "summer" } as const;
const open = { for: "chapter", at: "open" } as const;
const turn = { for: "chapter", at: "turn" } as const;
const end = { for: "chapter", at: "end" } as const;
/** Saying it settles it. */
const says = (c: TaleChoice): TaleChoice => ({ ...c, do: [...(c.do ?? []), { world: "last" }] });
const unsaid = not(told);
/** Late in the season, and there is a game to play. */
const from = (k: number): Test => all(told, fit, not(over), (n) => week(n) >= k && week(n) <= 18);
/** One of the season's best, by the league's own awards, this year or last. */
const honored: Test = (n) => n.save.facts.some((f) => ["mvp", "allpro"].includes(f.k) && (f.s ?? 0) >= W(n).pro!.league.season - 1);

/**
 * The day it is over. A retired career takes no more steps, so what comes after is told here, in the three moments that day has: the goodbye, the town (or, in every
 * other career, how it ended with the friend, with Tull or with the kid: those are asked for by nobody else), and the phone.
 */
/** He has stood at the painter's wall before: it is finished for him too, said or not. */
const PAINTER = ["nfl.sidewalk.wall", "nfl.ladder.wall", "nfl.painted.year", "nfl.square.last", "nfl.hispanel.a"];
const painted: Test = (n) => PAINTER.some((id) => !!n.tale.seen[id]);
const chosen: Test = (n) => !(painted(n) && !W(n).tale?.bye) && n.save.seed % 2 === 0 && !n.save.facts.some((f) => f.k === "hof" && f.v === "in");
const after = (name: string, { if: cond, ...s }: Omit<Moment, "id" | "thread" | "stage" | "end" | "if" | "when" | "must"> & { if?: Test }): Moment => {
  const retired: Test = (n) => W(n).stage === "retired" && !!W(n).tale?.arcade;
  return { when: "between", ...s, must: true, id: `nfl.${name}.a`, thread: `nfl.${name}`, end: "done", stage: ["retired"], if: cond ? all(retired, cond) : retired };
};

export const LAST: Moment[] = [
  scene("knowing", {
    tag: summer, place: "home", title: "When", if: unsaid,
    lines: [parent("You're looking at that knee like it owes you money.")],
    choices: [
      says(a("last", "This is the last one.", [see("Your parent sits."), parent("All right. Who else knows? Am I first?")])),
      a("more", "One more, then we'll see.", [parent("You said we'll see about a paper route. You were nine years on it."), see("You were not.")]),
      a("dunno", "I don't know.", [parent("Then eat something while you don't.")]),
    ],
  }),
  // (Asked again every summer he goes on.)
  scene("stillknowing", {
    tag: { ...summer, day: true }, place: "home", title: "Another summer", if: all(unsaid, summers("nfl.knowing.a", 1)),
    lines: [parent("Are you doing it again? I'm not saying anything. I'm asking so I know about the rice.")],
    choices: [
      says(a("last", "This year. Then I'm done.", [see("A long while."), parent("Then I'll do the big one. All year.")])),
      a("not", "I'm doing it again.", [parent("All right. Small rice.")]),
    ],
  }),
  scene("thirdsummer", {
    tag: { ...summer, day: true }, place: "home", title: "The stairs", if: all(unsaid, summers("nfl.stillknowing.a", 1)),
    lines: [see("You come down the stairs one at a time. Your parent listens to all of them."), parent("I've stopped asking. This is me not asking.")],
    choices: [
      says(a("last", "It's the last one.", [parent("I didn't ask."), see("A hand on your head, on the way past.")])),
      a("not", "Good.", [parent("Good."), see("The kettle goes on, louder than it has to.")]),
    ],
  }),
  scene("cake", {
    tag: summer, place: "office", title: "A cake", if: all(unsaid, signed, not(honored), sameClub),
    lines: [
      see("The general manager's office. A cake with no writing on it."),
      gm("We got a cake. We didn't know what to put."),
      gm("If you say it now, it's a farewell season. If we say it in September it's a number."),
    ],
    choices: [
      says(a("retire", "Put farewell season.", [see("He sends for somebody with icing."), gm("One word or two?")])),
      a("sept", "Put see you in September.", [gm("That won't fit."), see("He looks at the cake a long time.")], "end.cake"),
      a("eat", "Eat some first.", [gm("Nobody ever has."), see("He gets two plates.")], "end.cake"),
    ],
  }),
  scene("nobody", {
    tag: { for: "chapter", at: ["summer", "any"] }, kind: "phone", title: agentName, if: all(unsigned, unsaid),
    lines: [
      see("It is August. No team has signed you."),
      ...first("none", iff(boothOne, agent("I'll say the bad one now. I don't have a new one. It's the same one.")), agent("I've called everybody. I called one of them twice, by accident. He was nice about it.")),
      iff(has("name.asked-back"), agent("You asked me once what they could take back. I left this one out.")),
    ],
    choices: [
      a("keep", "Keep trying.", [agent("Until when? Name a date. I'll call every one until then.")]),
      says(a("done", "If one calls, it's the last one.", [...first("kept", iff(boothOne, see("A napkin comes in the mail, folded twice. Keep this, it says on the outside.")), agent("All right. I'll say so when they do. It helps, sometimes."))])),
      a("quiet", "Say nothing.", [see("They stay on the line for eleven minutes. So do you.")]),
    ],
  }),
  scene("alreadyknew", {
    tag: open, kind: "phone", title: "Who already knew", if: all(told, tullPlays),
    lines: [
      emory("I knew in April. I had you walking on film. I mean that nicely."),
      sut("I had it from your snaps. I didn't want to be the one."),
      crandall("Neighbor. I knew when you bought a chair you liked."),
    ],
    choices: [
      a("obvious", "Was it that obvious?", [see("All three, on different days:"), crandall("Yes.")]),
      a("quiet", "Don't tell anyone.", [crandall("Who would I tell?"), see("He has told the barber.")]),
    ],
  }),
  scene("lastcoffee", {
    tag: { for: "person", who: "agent", at: "open" }, place: "home", title: "The last coffee", if: told,
    lines: [
      see("Two receipts. No folder."),
      bad("Three percent of nothing is nothing, and I came anyway."),
      ...first("napkin",
        iff(all(boothOne, saw("nfl.call.booth"), has("call.first-round")), see("A napkin from the first day, gone soft. It says: First round.")),
        iff(all(boothOne, saw("nfl.call.booth")), see("A napkin from the first day, gone soft. There is only your name on it.")),
        see("Your first contract, gone soft at the folds.")),
    ],
    choices: [
      a("kept", "You kept it.", [agent("I keep the ones who turn out to be people.")]),
      a("right", "Were you right?", [agent("About you? I never said anything. That was the point of me.")]),
    ],
  }),
  scene("finished", {
    tag: { for: "person", who: "crandall" }, place: "home", title: "Crandall's roof",
    lines: [see("Crandall is on the roof, finished."), ...first("up", iff(told, crandall("Come up. You've got nothing to protect.")), crandall("Come up. I won't tell your trainer.")), iff(has("again.card-on"), crandall("Where's my card?"))],
    choices: [
      a("bag", "In the bag.", [crandall("Then it's fine.")], undefined, { if: has("again.card-on") }),
      a("up", "Climb up.", [see("You both sit. Nobody mentions the knee.")]),
      a("down", "Hold the ladder instead.", [crandall("You'd say that. You'd hold it well.")]),
    ],
  }),
  scene("lastpage", {
    tag: { for: "person", who: "sut", at: "turn" }, place: "home", title: "Sut's last page",
    lines: [sut("I added it up. Mine, then yours."), see("Yours is a big number. Under it, in the same careful writing, the last time he counted his own.")],
    choices: [
      a("yours", "Read me yours.", [see("He reads it."), sut("Nobody's asked for that one.")]),
      a("all", "You counted mine all this time?", [sut("You were a good one to count.")]),
    ],
  }),
  scene("emorysum", {
    tag: { for: "person", who: "tull", at: "turn" }, place: "home", title: "Emory", if: told,
    lines: [
      see("Tull, on your porch."),
      emory("I've brought a pen. Is the score final?"),
      iff(has("again.june"), emory("You said come up in June. I've been. There was nothing to beat.")),
    ],
    choices: [
      a("final", "It's final.", [see("He writes it, underlines it, and looks at it."), emory("I thought I'd feel something. Do you?")], "end.final"),
      a("even", "Call it even.", [emory("It isn't even."), see("A long pause."), emory("All right."), see("He writes even and puts it away fast.")], "end.even"),
      a("yard", "One more, in the yard.", [see("He is already taking off the tie."), emory("I brought two balls.")], "end.yard"),
    ],
  }),
  scene("alotofdays", {
    tag: { for: "person", who: "friend", at: "turn" }, kind: "phone", title: friendName, if: friendTalks,
    lines: [him("ok so"), him("i've been to every one i could get to. i counted. don't make it a thing")],
    choices: [
      a("sunday", "What will you do on Sundays?", [him("i was gonna ask you that")], undefined, { if: told }),
      a("many", "How many?", [him("i said don't make it a thing"), him("a lot")]),
      a("sit", "Sit with me.", [him("at the game? as PEOPLE?")]),
    ],
  }),
  scene("hinge", {
    tag: turn, place: "office", title: "The hinge",
    lines: [see("The college. The coach, older, on the floor with a screwdriver."), coach("Hold the top of this."), see("It is the same door.")],
    choices: [
      says(a("done", "I'm done after this one, Coach.", [see("The screwdriver stops, then goes on."), coach("Huh. You were a year early. Looks all right from here.")])),
      a("hold", "Just hold the door.", [see("He fixes it. It takes an hour. It closes.")]),
    ],
  }),
  // ---- the last home game
  scene("onemore", {
    place: "home", title: "One more", if: all(oneMore, not(over)),
    lines: [harold("I'd put your tape away. I had to go and find it."), see("He has found it. It is in his apron.")],
    choices: [
      a("sorry", "Sorry, Harold.", [harold("It's tape."), see("He is humming when you leave. You've never heard him hum.")]),
      a("last", "This is really it.", [harold("I'll leave it in the apron, then.")]),
    ],
  }),
  scene("nightbefore", {
    place: "home", title: "The night before", if: all(told, lastHome, fit),
    lines: [
      parent("Who's coming?"),
      parent("I'm coming inside. With the sound on."),
      iff(has("turn.scared"), parent("Are you scared? Now? You can say. I've still got the radio off.")),
    ],
    choices: [
      a("bit", "A bit.", [parent("Good. So am I. Is that what that is?")]),
      a("no", "No.", [see("A long look."), parent("All right.")]),
      a("stay", "Stay after.", [parent("Where do you think I'm going?")]),
    ],
  }),
  // (Today's "nfl.pro.last-home-game", on the day it belongs to. In a career of the league story that one stays quiet: aside.ts.)
  scene("sign", {
    when: "before-game", place: "tunnel", title: "The last one at home", if: all(told, lastHome, fit),
    lines: [
      see("Nobody has said anything, but the crowd knows. During warmups they're quieter than usual, and they're all looking at the same end of the field."),
      parent("I brought the sign. The one from your first game. I never held it up. I'm going to hold it up today."),
    ],
    choices: [
      a("hold", "Hold it up high.", [see("During the national anthem you find it in the stands. The letters are faded. The heart is still there.")]),
      a("keep", "Keep it for the next one.", [parent("There's no next one. This is the next one. I'm holding it up.")], undefined, { if: not(oneMore) }),
      a("arms", "Your arms will get tired.", [parent("I've been carrying this since your first game. They're tired.")]),
    ],
  }),
  scene("tape", {
    when: "before-game", place: "tunnel", title: "The tunnel", if: all(from(15), not(lastHome)),
    lines: [
      harold("Printed."),
      iff(has("again.chip"), see("It still has its chip. He touches it with his thumb.")),
      see("From his apron he takes a strip of white tape, gone yellow, with your name in marker."),
      harold("I've got your first one. People keep it."),
    ],
    choices: [
      a("on", "Put it on.", [see("He lays it over the printed name, level."), harold("That's two things.")], "end.tape-on"),
      a("keep", "You keep it.", [see("A long time."), harold("Then it stays in the apron.")]),
    ],
  }),
  scene("youorme", {
    when: "before-game", place: "tunnel", title: "You or me", if: all(from(17), vickeryHere, not(lastHome), (n) => week(n) === 18 || lastHome(n, 18)),
    lines: [vick("If it's close at the end. Is it you or me?")],
    choices: [
      a("me", "Me.", [vick("Good. I wouldn't have given it up either.")], "end.me"),
      a("you", "You.", [see("He turns round and looks at you for a long time."), vick("You shouldn't. Thank you.")], "end.him"),
      a("huddle", "Ask me in the huddle.", [see("In the huddle he looks at you. He knows.")]),
    ],
  }),
  scene("secondthing", {
    when: "after-game", place: "locker", title: "After", must: true, if: all(told, vickeryHere, saw("nfl.youorme.a"), (n) => week(n) > 18),
    lines: [
      see("Nobody leaves the field for a while. Then the lockers."),
      iff(tullPlays, emory("I've had a wonderful view.")),
      vick("One thing. Then there's a second one."),
    ],
    choices: [
      a("stool", "Give him the stool.", [vick("It's not a present, is it. I know that one.")]),
      a("helmet", "Give him your helmet.", [vick("It's got your name on."), see("A while."), vick("Okay. Okay.")]),
      a("second", "Ask him the second thing first.", [vick("Who do I ask now?"), see("You point at yourself. You give him your number.")]),
    ],
  }),
  // ---- the town
  scene("nothim", {
    place: "home", title: "Fresh Cuts", if: from(11),
    lines: [barber("Sit. You know the drill."), chair("That's him. Nobody else has it wrong."), see("A long while."), chair("Who am I going to say isn't him?")],
    choices: [
      a("kid", "Try the kid.", [see("He looks at the screen and narrows his eyes."), chair("Nope. Not him either."), see("He is so happy.")]),
      a("me", "Say it to me, once more.", [chair("That's not you.")]),
    ],
  }),
  scene("yourbags", {
    place: "locker", title: "Black bags, yours", if: all(told, over),
    lines: [see("You have the bag. It is smaller than you thought."), mulgrew("Was it enough, what we did?"), iff(has("end.cake"), see("Somebody has kept the middle of the cake in the office freezer."))],
    choices: [
      a("did", "We did.", [see("He writes it down, and does not add a question mark.")]),
      a("some", "Some of us.", [mulgrew("Which of us?"), see("A long look."), mulgrew("Not today.")]),
      a("you", "You tell me.", [see("It takes him a long time."), mulgrew("We'd take you again.")]),
    ],
  }),
  // ---- after
  after("untold", {
    kind: "talk", place: "locker", title: "Nobody said", if: unsaid,
    lines: [
      see("The locker room in the off-season. The lights come on one row at a time."),
      harold("You didn't say."),
      see("He has your helmet under one arm, and a strip of white tape, gone yellow, with your name in marker."),
      harold("I'd have made you a new one."),
    ],
    choices: [
      a("didnt", "I didn't know.", [harold("No. They don't."), see("He puts the tape in your hand and folds your fingers over it.")]),
      a("fuss", "I didn't want a fuss.", [harold("It's not a fuss. It's tape.")]),
    ],
  }),
  after("lastpanel", {
    kind: "talk", place: "home", title: "The wall, finished", if: (n) => told(n) || painted(n),
    lines: [painter("Last one. After this I do a dentist."), iff(has("again.painted"), see("Vickery is already up there, small, holding something."))],
    choices: [
      a("tape", "The tape.", [painter("People like the tape.")]),
      a("else", "Somebody else.", [painter("On your wall? All right. Who?")]),
      a("choose", "You choose.", [painter("Then I pick what happened."), see("A helmet on a shelf.")]),
    ],
  }),
  after("later", {
    if: chosen,
    kind: "talk", place: "home", title: "After",
    lines: [
      lou("The board's full. Something has to come down."),
      see("It is your sandwich, the chalk gone brown. He wets the rag, stands there, and doesn't."),
      iff(has("turn.lot-gone"), see("Junie, grown, between two painted lines behind the apartments.")),
      iff(not(has("turn.lot-gone")), see("Junie, grown, with a whistle.")),
      junie("You're with the little ones. You're still not ready."),
      iff(has("name.girl"), see("Junie looks at the small girl on your wall panel and doesn't say anything, for once.")),
      iff(has("turn.sit-in"), see("Mulgrew kept you a chair. A new man asks about page sixty-two, and you hear yourself: do we know why?")),
      iff(friendTalks, him("you're late. it's saturday")),
      iff(friendTalks, him("you're still bad at it. it's fine. i've got all day, i've got a lot of days")),
    ],
    choices: [
      a("me", "Can I be me now?", [see("A child with your old number in felt pen considers it."), see("The child asks who that is.")]),
      a("who", "Who am I?", [junie("A lineman.")]),
    ],
  }),
  after("didyoueat", {
    kind: "phone", title: "Did you eat", closes: true,
    lines: [see("Sunday, one o'clock. You have the game on with the sound off."), parent("Hello? Who's this?"), see("It knows who it is."), parent("So. Did you eat?")],
    choices: [
      a("ate", "Yeah, I ate.", [parent("...You did?")]),
      a("notyet", "Not yet, actually.", [parent("Well, come on over, then. And where does your mail even go now?")]),
      a("you", "Did YOU eat?", [see("Nothing on the line for a while."), parent("Hey, don't you go doing my lines."), see("A longer one."), parent("...Yeah. I did.")]),
    ],
  }),
];
/** Marks nothing asks about yet. */
export const LAST_LATER: Record<string, string> = Object.fromEntries(
  ["end.final", "end.even", "end.yard", "end.tape-on", "end.me", "end.him"].map((m) => [m, "the last panel's own offers, once the wall reads them"]),
);
