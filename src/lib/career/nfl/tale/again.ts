/**
 * Career · Football, chapter 6, "The Chair Again" (BB Players/STORY-CHAPTER-6-FOOTBALL.md): chapter 2 from the other stool. Vickery, the man drafted
 * at his position, has the job coming. Left out until the game keeps a roster line for Vickery: his being cut and his being hurt. Pure.
 */
import type { Moment  } from "../../tale/types";
import { a, barber, behind, boothOne, byJob, chair, chapter, mulgrew, crandall, first, friendName, over, grown, inChapter, sits, vickeryCould, friendTalks, harold, iff, junie, lou, mari, painter, parent, played, signed, sut, tullPlays, vick, vickeryHere, fit } from "./late";
import { all, any, emory, has, him, not, saw, see } from "./read";

const scene = chapter("again");
const summer = { for: "chapter", at: "summer" } as const;
const open = { for: "chapter", at: "open" } as const;
const turn = { for: "chapter", at: "turn" } as const;
const end = { for: "chapter", at: "end" } as const;
const stool = has("turn.stool-by", "turn.stool-there", "turn.stool-mine");

const SCENES: Moment[] = [
  // (Nothing is said: he sits this year, and it is Vickery he sits behind.)
  { id: "nfl.vickeryup.now", thread: "nfl.vickeryup", kind: "moment", when: "event", stage: ["pro"], if: all(grown, vickeryCould, inChapter("turn", "again")), end: "done", lines: [], do: [{ world: "league.vickery-up" }] },
  scene("fivethirty", {
    tag: summer, place: "locker", title: "The first sentence", if: has("name.drafted-yes", "name.drafted-coach", "name.drafted-not"),
    lines: [
      ...first("said",
        iff(has("name.drafted-yes"), vick("Five thirty.")),
        iff(has("name.drafted-coach"), vick("I quit asking Mulgrew. I'm asking you.")),
        iff(behind, vick("You said ask when I wasn't after your job. I'm not after it. I've got it.")),
        vick("You said ask when I'm not after your job. I'm still after it. I'm asking anyway.")),
      iff(all(behind, has("turn.stool-by")), see("Your stool is beside his locker. He has saved it.")),
      iff(all(behind, has("turn.stool-there")), see("He still looks over to where you sit.")),
      iff(all(behind, has("turn.stool-mine")), see("He has your old chair, and has put it back the way you had it.")),
    ],
  }),
  scene("level", {
    tag: summer, place: "locker", title: "Level", if: behind,
    lines: [
      see("The equipment room. Harold has moved Vickery's helmet to the end of the shelf where yours was, and yours one along."),
      harold("They had me move it."),
      harold("Yours has a chip in it. I've got a new one. Do you want the new one."),
    ],
    choices: [
      a("chip", "Keep the chip.", [harold("I'd have kept the chip."), see("He turns the helmet so the chip faces the wall.")], "again.chip"),
      a("new", "New one.", [see("He peels your name off slowly, in one piece, and doesn't throw it out."), harold("That'll go in the drawer.")], "again.drawer"),
      a("his", "Is his straight?", [harold("It's level."), see("Somebody behind you says it's LEVEL in a high voice. You know who started that.")]),
    ],
  }),
  scene("knock", {
    tag: summer, place: "home", title: "A knock",
    lines: [
      see("The team hotel. Your tablet has this year's play book on it. Somebody is at the door."),
      vick("Sir. Page sixty-two. I know what it says. Why does it say it?"),
      see("You know why. It took you three years."),
    ],
    choices: [
      a("why", "Tell him why.", [vick("Okay, but."), see("A long pause."), vick("Okay."), see("He writes it on his hand.")], "again.taught"),
      a("ask", "Ask Mulgrew.", [vick("I did. He asked me if we knew.")]),
      a("no", "Not tonight.", [see("He sits on the floor anyway and reads it out loud until you give up.")]),
    ],
  }),
  scene("count", {
    tag: summer, place: "locker", title: "How many they keep",
    lines: [vick("I counted us. Then I counted again. They don't keep all of us. Are you one of them?")],
    choices: [
      a("yes", "Yes.", [vick("Okay."), see("He counts again with one fewer.")]),
      a("tuesday", "Ask me Tuesday.", [vick("That's not funny. Is that funny?"), see("It is the first time you've heard him scared.")]),
      a("never", "I'm not going to teach you.", [see("You hear yourself. So does Crandall, by text, somehow."), crandall("That was mine.")], "again.crandalls-line"),
    ],
  }),
  scene("carried", {
    tag: summer, kind: "phone", title: "Did you know",
    lines: [vick("A man carried somebody's tablet down the hall. Did you know? You've done this a lot.")],
    choices: [
      a("no", "No.", [vick("Oh. Okay."), see("He stays on the line a while.")]),
      a("run", "Just run. Every day.", [vick("Why?"), see("You give Sut's answer."), vick("All right.")]),
    ],
  }),
  scene("freezer", {
    tag: open, kind: "phone", title: "Six containers",
    lines: [parent("I froze you six containers. Does the young one have a freezer?")],
    choices: [
      a("two", "I'll take him two.", [parent("Take him three. He looks like cereal.")]),
      a("has", "He's got my job.", [parent("I know. I've got a television."), see("A lid being pressed on."), parent("He'll still need to eat.")], undefined, { if: behind }),
      a("job", "He's after my job.", [parent("Then he'll need his strength, won't he, if he's going to have it.")], undefined, { if: not(behind) }),
      a("sound", "Are you watching with the sound on yet?", [parent("Sometimes. On the other team.")]),
    ],
  }),
  scene("whoseroom", {
    tag: open, place: "office", title: "Ours",
    lines: [
      see("The position room. A clip from Wednesday's practice, never from a game. It is Vickery."),
      mulgrew("Whose room is this?"),
      see("He runs four seconds. Stops. Vickery looks at you."),
    ],
    choices: [
      a("mine", "Mine.", [mulgrew("Yours. Is that what happened?"), see("It isn't, and he knows."), mulgrew("All right. We'll say ours.")], "again.took-it"),
      a("his", "Tell him yours.", [vick("My fault."), mulgrew("Is it?"), see("He writes something under his name. You remember what that's like.")], "again.his-fault"),
      a("quiet", "Say nothing.", [see("The clip stays stopped on him. He doesn't forget who let it.")]),
    ],
  }),
  scene("legsup", {
    tag: open, place: "locker", title: "The card",
    lines: [see("A Wednesday. You are on the floor with your legs up a wall."), vick("Why are your legs up?")],
    choices: [
      a("shelf", "Get the card off my shelf.", [see("He reads it."), vick("This isn't your handwriting."), see("You say no. He doesn't ask whose. He copies it under the first line: yours.")], "again.card-on", { if: has("tape.card", "tape.copied") }),
      a("new", "Make a new one.", [see("You write one line. It takes forty minutes."), vick("That's it?"), see("It is the best thing you know.")], "again.card-new"),
      a("knee", "Left knee, right hip. The order they wake up.", [vick("What are you talking about?")]),
    ],
  }),
  scene("twoankles", {
    tag: { for: "person", who: "mari" }, place: "locker", title: "Good morning",
    lines: [mari("Good morning, old knee. Good morning, new ankle. The ankle tells me it's fine. Does the ankle lie?")],
    choices: [
      a("slow", "Ask it again slowly.", [see("She does. He yelps."), mari("There we are.")]),
      a("tell", "He'll tell you.", [mari("Will he? Who taught him that? Did you start saying sore?")]),
      a("leave", "Leave him be.", [see("She carries on. He lets her.")]),
    ],
  }),
  scene("opener", {
    tag: { for: "chapter", at: ["open", "any"] }, place: "tunnel", title: "Say something", if: all(fit, behind),
    lines: [see("The tunnel. Harold checks Vickery's face mask and not yours."), vick("Say something.")],
    choices: [
      a("one", "Find one man and do one thing to him.", [vick("Which man?"), see("You pick one. He looks at him the whole anthem.")], "again.one-thing"),
      a("enjoy", "Enjoy it.", [vick("Okay, but I'm going to throw up.")]),
      a("spot", "You're in my spot.", [see("He moves fast."), vick("Sorry, sir."), see("You haven't been sir in years.")]),
    ],
  }),
  scene("twotrucks", {
    tag: { for: "chapter", at: "any" }, kind: "talk", place: "locker", title: "Lunch",
    lines: [see("Vickery has his phone face down."), vick("Lunch came. Am I the one that pays? Nobody told me.")],
    choices: [
      a("buy", "I've got it.", [vick("Why?"), see("You think of who bought yours.")]),
      a("agent", "Call my agent.", [...first("call", iff(boothOne, vick("Your agent said I'll say the bad one now, and said it for an hour.")), vick("I did. I was on hold for an hour. There's music."))]),
      a("you", "It's you.", [vick("All of it?"), see("He counts the table twice.")]),
    ],
  }),
  scene("twoboxes", {
    tag: { for: "person", who: "tull", at: "turn" }, kind: "phone", title: "Emory Tull", if: tullPlays,
    lines: [
      emory("We've got a young man too. He brought me a coffee. I didn't care for the way he brought it."),
      emory("Are you being replaced? I ask because they tell me I am, and I'd like it to be both of us."),
    ],
    choices: [
      a("yes", "Yes.", [emory("Oh, good."), see("A breath."), emory("I don't mean good.")], undefined, { if: behind }),
      a("notyet", "Not yet.", [emory("No. You'd fight it. I've tried being charming to mine.")], undefined, { if: not(behind) }),
      a("june", "Come up in June.", [emory("To do what? Not compete?"), see("He is writing it down.")], "again.june"),
    ],
  }),
  scene("scoutshirt", {
    tag: turn, place: "locker", title: "Red shirt", if: behind,
    lines: [
      see("Wednesday. You have somebody else's number on: you are playing their best man for the scout team."),
      iff(not((n) => n.tale.people["sut"]?.where === "gone"), sut("You go like this.")),
      vick("Go again."),
    ],
    choices: [
      a("full", "Go again, full speed.", [see("You beat him. Everyone pretends not to look."), vick("Okay, how.")]),
      a("let", "Let him have it.", [vick("Don't do that. I can tell.")]),
    ],
  }),
  scene("whonow", {
    tag: { for: "town", town: "barber" }, place: "home", title: "That's him", if: behind,
    lines: [see("Fresh Cuts. The barber has the game on, muted. It is Vickery."), chair("That's him. Now who are you?"), barber("Hold that.")],
    choices: [
      a("taught", "I taught him.", [chair("Then why's he better?")]),
      a("up", "Turn it up.", [chair("For HIM?"), see("He turns it up.")]),
      a("sit", "Sit and watch him.", [see("On the bench Vickery tapes his wrist the long way round, the way you do."), chair("That's yours."), see("The barber stops the clippers.")]),
    ],
  }),
  scene("smaller", {
    tag: { for: "town", town: "stand" }, place: "home", title: "Sandwich", if: behind,
    lines: [lou("The kid's done something twice. I have to put him up. I've only got so much board.")],
    choices: [
      a("down", "Take mine down.", [lou("No. I'll put him under you, in smaller.")]),
      a("up", "Put him up.", [lou("What's he eat? Cereal. I can't sell that.")]),
      a("both", "Put us both on one.", [lou("Two names, one sandwich. That's extra.")]),
    ],
  }),
  scene("ladder", {
    tag: turn, place: "home", title: "The ladder",
    lines: [
      see("Your place. The gutters. Vickery has come over without asking, and is holding a ladder you haven't gone up."),
      vick("Are you stopping? Everybody says."),
    ],
    choices: [
      a("more", "One more.", [vick("Good."), see("He means it, which costs him.")], "again.one-more"),
      a("maybe", "Maybe.", [vick("Who do I ask stuff?")], "again.maybe"),
      a("want", "Would you like me to?", [vick("No."), see("A while."), vick("I'd like your reps. That's not the same, is it?")], "again.asked-him"),
    ],
  }),
  scene("hisstool", {
    tag: turn, place: "locker", title: "The stool", if: not(stool),
    lines: [see("His locker, early. You have a stool in your hand.")],
    choices: [
      a("put", "Set it there and say nothing.", [see("He sits on it. He doesn't look up. That's right.")], "again.stool-his"),
      a("say", "Don't say anything about it.", [vick("About what?")], "again.stool-his"),
      a("keep", "Keep it.", [see("You sit on it yourself all afternoon. He looks at it twice.")], "again.stool-mine"),
    ],
  }),
  scene("hecalls", {
    tag: turn, when: "after-game", kind: "phone", title: "Vickery", if: all(played, behind),
    lines: [
      vick("I didn't call. It's been three hours. I want it noted."),
      iff(friendTalks, him("that's MY thing")),
    ],
    choices: [
      a("you", "You looked like you.", [see("Nothing, for a long time."), vick("Is that good?")]),
      a("bed", "Go to bed.", [vick("Okay."), see("He stays on for forty minutes.")]),
    ],
  }),
  scene("tellme", {
    tag: { for: "chapter", at: "any" }, place: "locker", title: "Out of ten", if: all(signed, behind),
    lines: [mari("Out of ten, the true one. He's starting. If he goes down it's you.")],
    choices: [
      a("true", "The true number.", [mari("Thank you. Limited.")]),
      a("three", "Three.", [see("She looks at the back of Vickery's head."), mari("We have a three, do we.")]),
      a("him", "Ask him. He knows mine.", [vick("Seven. He's a seven.")]),
    ],
  }),
  scene("lastfive", {
    tag: { for: "chapter", at: ["turn", "end"] }, place: "tunnel", title: "If it gets late", if: all(fit, behind),
    lines: [
      see("Before a late game your side has to win. Vickery is retying a shoe."),
      vick("If I'm bad today. Do you want it?"),
    ],
    choices: [
      a("his", "It's yours.", [vick("Okay."), see("He stands a bit differently after that.")], "again.his-game"),
      a("mine", "Yes.", [vick("Good. Then I won't be bad."), see("He goes out to check.")], "again.wanted-it"),
      a("ours", "Ask me when you're bad.", [vick("That's a terrible answer."), see("He is still smiling in the huddle.")]),
    ],
  }),
  scene("benches", {
    tag: { for: "person", who: "tull", at: ["turn", "end"], day: true }, when: "before-game", place: "tunnel", title: "Both of us", if: all(tullPlays, fit, sits),
    lines: [emory("We're both near the end of a bench. I've saved you a spot on mine, in case.")],
    choices: [
      a("shake", "Shake his hand.", [see("He holds it."), emory("I'm going to stop counting."), see("He doesn't.")]),
      a("june", "June.", [emory("June. I've got it in two places.")], "again.june-again"),
    ],
  }),
  scene("turned", {
    tag: { for: "person", who: "friend" }, kind: "phone", title: friendName, if: all(friendTalks, behind),
    lines: [
      him("i'm in it. same seat"),
      him("there's a kid in front of me wearing HIM"),
      him("i've turned my whole body to you. you're sitting down"),
    ],
    choices: [
      a("look", "Look up.", [him("DON'T LOOK"), him("ok i'm glad you looked")]),
      a("buy", "Buy his too. It's fine.", [him("never."), him("maybe a hat")]),
    ],
  }),
  scene("waiting", {
    tag: { ...end, day: true }, place: "locker", title: "Exit meetings", if: over,
    lines: [
      see("Black bags. Vickery has been waiting by your locker with nothing to say for twenty minutes."),
      vick("Are you coming back? Don't say you don't know."),
    ],
    choices: [
      a("yes", "Yes.", [vick("Then I'm not starting you out easy.")], "again.back"),
      a("call", "I'll call you.", [vick("You won't call."), see("A second."), vick("Call.")]),
      a("stool", "Give him the stool.", [vick("It's not a present, is it."), see("He knows.")], "again.gave-stool", { if: has("again.stool-mine", "turn.stool-mine") }),
    ],
  }),
  scene("hispanel", {
    tag: { for: "town", town: "wall", at: "summer" }, place: "home", title: "The panel", if: any(saw("nfl.level.a"), saw("nfl.knock.a"), saw("nfl.count.a")),
    lines: [painter("I only paint what happened. He's asked me if he can be in yours. Small. Holding something.")],
    choices: [
      a("stool", "A stool.", [painter("I can do a stool.")], "again.painted"),
      a("nothing", "Holding nothing.", [painter("Hands are extra.")], "again.painted"),
      a("no", "No.", [painter("All right. He'll walk past it every day looking."), junie("I'll tell him it's small.")]),
    ],
  }),
];
/** Everything but Tull's two is about the man drafted after him: it waits for him to be on the roster. */
export const AGAIN: Moment[] = SCENES.map((m) => (/\.(twoboxes|benches)\./.test(m.id) ? m : { ...m, if: all(vickeryHere, m.if) }));
/** Marks chapter 7 doesn't ask about yet. */
export const AGAIN_LATER: Record<string, string> = Object.fromEntries(
  ["again.drawer", "again.one-more", "again.maybe", "again.stool-his", "again.back", "again.gave-stool", "again.taught", "again.crandalls-line", "again.took-it", "again.his-fault", "again.card-new", "again.one-thing", "again.asked-him", "again.his-game", "again.wanted-it", "again.june-again"].map((m) => [m, "chapter 7's answers, or a later pass"]),
);
