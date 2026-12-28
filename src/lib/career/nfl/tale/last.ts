/**
 * Career · Football, chapter 7, "The Last One" (BB Players/STORY-CHAPTER-7-FOOTBALL.md): knowing, the people, the last home game, and after. The
 * game has no "this is my last season", so what he says in scene 1 is what opens the last home game. The hall vote waits for a game that has one. Pure.
 */
import type { Moment, TaleNow, Test , TalePack } from "../../tale/types";
import { a, agent, barber, chair, chapter, coach, mulgrew, crandall, friendName, friendTalks, gm, harold, iff, junie, lou, painter, parent, sut, tullPlays, unsigned, vick } from "./late";
import { all, emory, has, him, not, saw, see, W } from "./read";

const scene = chapter("last");
const summer = { for: "chapter", at: "summer" } as const;
const open = { for: "chapter", at: "open" } as const;
const turn = { for: "chapter", at: "turn" } as const;
const end = { for: "chapter", at: "end" } as const;
const told = has("end.told");

/** The day it is over. A retired career takes no more steps, so what comes after is told here, in the two moments that day still has. */
const after = (name: string, s: Omit<Moment, "id" | "thread" | "stage" | "end" | "if" | "when" | "must">): Moment => {
  const retired: Test = (n) => W(n).stage === "retired" && !!W(n).tale?.arcade;
  return { when: "between", ...s, must: true, id: `nfl.${name}.a`, thread: `nfl.${name}`, end: "done", stage: ["retired"], if: retired };
};

export const LAST: Moment[] = [
  scene("knowing", {
    tag: summer, place: "home", title: "When",
    lines: [parent("You're looking at that knee like it owes you money.")],
    choices: [
      a("last", "This is the last one.", [see("Your parent sits."), parent("All right. Who else knows? Am I first?")], "end.told"),
      a("more", "One more, then we'll see.", [parent("You said we'll see about a paper route. You were nine years on it."), see("You were not.")], "end.told"),
      a("dunno", "I don't know.", [parent("Then eat something while you don't.")]),
    ],
  }),
  scene("cake", {
    tag: summer, place: "office", title: "A cake",
    lines: [
      see("The general manager's office. A cake with no writing on it."),
      gm("We got a cake. We didn't know what to put."),
      gm("If you stop now it's a retirement. If you stop in September it's a number."),
    ],
    choices: [
      a("retire", "Put retirement.", [see("He sends for somebody with icing."), gm("Two t's?")], "end.told"),
      a("sept", "Put see you in September.", [gm("That won't fit."), see("He looks at the cake a long time.")], "end.cake"),
      a("eat", "Eat some first.", [gm("Nobody ever has."), see("He gets two plates.")], "end.cake"),
    ],
  }),
  scene("nobody", {
    tag: { for: "chapter", at: ["summer", "any"] }, kind: "phone", title: "Your agent", if: unsigned,
    lines: [
      see("It is August. No team has signed you."),
      agent("I'll say the bad one now. I don't have a new one. It's the same one."),
      iff(has("name.asked-back"), agent("You asked me once what they could take back. I left this one out.")),
    ],
    choices: [
      a("keep", "Keep trying.", [agent("Until when? Name a date. I'll call every one until then.")]),
      a("done", "That's it, then.", [see("A napkin, folded twice."), agent("Keep that. Don't read it now.")], "end.told"),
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
    tag: { for: "person", who: "agent", at: "open" }, place: "home", title: "The same booth", if: told,
    lines: [
      see("Two receipts. No folder."),
      agent("I'll say the bad one now. Three percent of nothing is nothing, and I came anyway."),
      see("A napkin from the first day, gone soft. It says: Don't tell the others."),
    ],
    choices: [
      a("kept", "You kept it.", [agent("I keep the ones who turn out to be people.")]),
      a("right", "Were you right?", [agent("About you? I never said anything. That was the point of me.")]),
    ],
  }),
  scene("finished", {
    tag: { for: "person", who: "crandall" }, place: "home", title: "Crandall's roof",
    lines: [see("Crandall is on the roof, finished."), crandall("Come up. You've got nothing to protect."), iff(has("again.card-on"), crandall("Where's my card?"))],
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
    tag: { for: "person", who: "tull", at: "turn" }, place: "home", title: "Emory",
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
      a("sunday", "What will you do on Sundays?", [him("i was gonna ask you that")]),
      a("sit", "Sit with me.", [him("at the game? as PEOPLE?")]),
    ],
  }),
  scene("hinge", {
    tag: turn, place: "office", title: "The hinge",
    lines: [see("The college. The coach, older, on the floor with a screwdriver."), coach("Hold the top of this."), see("It is the same door.")],
    choices: [
      a("done", "I'm done, Coach.", [see("The screwdriver stops, then goes on."), coach("Huh. You were a year early. Looks all right from here.")], "end.told"),
      a("hold", "Just hold the door.", [see("He fixes it. It takes an hour. It closes.")]),
    ],
  }),
  // ---- the last home game
  scene("nightbefore", {
    tag: end, place: "home", title: "The night before", if: told,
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
  scene("tape", {
    tag: end, when: "before-game", place: "tunnel", title: "The tunnel", if: told,
    lines: [
      harold("Printed."),
      iff(has("again.chip"), see("It still has its chip. He touches it with his thumb.")),
      see("From his apron he takes a strip of white tape, gone yellow, with your name in marker."),
      harold("I've got your first one. People keep it."),
    ],
    choices: [
      a("on", "Put it on.", [see("He lays it over the printed name, level."), harold("That's two things.")], "end.tape-on"),
      a("keep", "You keep it.", [see("A long time."), harold("I only do the tape.")]),
    ],
  }),
  scene("youorme", {
    tag: end, when: "before-game", place: "tunnel", title: "You or me", if: told,
    lines: [vick("If it's close at the end. Is it you or me?")],
    choices: [
      a("me", "Me.", [vick("Good. I wouldn't have given it up either.")], "end.me"),
      a("you", "You.", [see("He turns round and looks at you for a long time."), vick("You shouldn't. Thank you.")], "end.him"),
      a("huddle", "Ask me in the huddle.", [see("In the huddle he looks at you. He knows.")]),
    ],
  }),
  scene("secondthing", {
    tag: end, when: "after-game", place: "locker", title: "After", if: all(told, saw("nfl.youorme.a")),
    lines: [
      see("Nobody leaves the field for a while. Then the lockers."),
      iff(tullPlays, emory("I've had a wonderful view.")),
      vick("Can I ask one thing. And then a second thing."),
    ],
    choices: [
      a("stool", "Give him the stool.", [vick("It's not a present, is it. I know that one.")]),
      a("helmet", "Give him your helmet.", [vick("It's got your name on."), see("A while."), vick("Okay. Okay.")]),
      a("second", "Ask him the second thing first.", [vick("Who do I ask now?"), see("You point at yourself. You give him your number.")]),
    ],
  }),
  // ---- the town
  scene("nothim", {
    tag: { for: "town", town: "barber", at: "end" }, place: "home", title: "Fresh Cuts", if: told,
    lines: [barber("Sit. You know the drill."), chair("That's him. Nobody else has it wrong."), see("A long while."), chair("Who am I going to say isn't him?")],
    choices: [
      a("kid", "Try the kid.", [see("He looks at the screen and narrows his eyes."), chair("That's not him."), see("He is so happy.")]),
      a("me", "Say it to me, once more.", [chair("That's not you.")]),
    ],
  }),
  scene("yourbags", {
    tag: end, place: "locker", title: "Black bags, yours", if: told,
    lines: [see("You have the bag. It is smaller than you thought."), mulgrew("Was it enough, what we did?"), iff(has("end.cake"), see("Somebody has kept the middle of the cake in the office freezer."))],
    choices: [
      a("did", "We did.", [see("He writes it down, and does not add a question mark.")]),
      a("some", "Some of us.", [mulgrew("Which of us?"), see("A long look."), mulgrew("Not today.")]),
      a("you", "You tell me.", [see("It takes him a long time."), mulgrew("We'd take you again.")]),
    ],
  }),
  scene("lastpanel", {
    tag: { for: "town", town: "wall", at: "summer" }, place: "home", title: "The wall, finished", if: told,
    lines: [painter("Last one. After this I do a dentist."), iff(has("again.painted"), see("Vickery is already up there, small, holding something."))],
    choices: [
      a("tape", "The tape.", [painter("People like the tape.")]),
      a("else", "Somebody else.", [painter("On your wall? All right. Who?")]),
      a("choose", "You choose.", [painter("I only paint what happened."), see("She paints a helmet on a shelf.")]),
    ],
  }),
  // ---- after
  after("later", {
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
    kind: "phone", title: "Did you eat",
    lines: [see("Sunday, one o'clock. You have the game on with the sound off."), parent("Who's this?"), see("It knows who it is."), parent("Did you eat?")],
    choices: [
      a("ate", "I ate.", [parent("What.")]),
      a("notyet", "Not yet.", [parent("Then come on. Where does your mail go now?")]),
      a("you", "Did you?", [see("A long silence."), parent("Don't you do mine."), see("A longer one."), parent("Yes.")]),
    ],
  }),
];
/** Marks nothing asks about yet. */
export const LAST_LATER: Record<string, string> = Object.fromEntries(
  ["end.final", "end.even", "end.yard", "end.tape-on", "end.me", "end.him"].map((m) => [m, "the last panel's own offers, once the wall reads them"]),
);
/** Its own pack, loaded only in the arcade game (tale/packs.ts). Its speakers go by plain names or are people other packs hand over. */
export const LAST_PACK: TalePack = { people: () => [], moments: LAST, quiet: [], later: LAST_LATER };
