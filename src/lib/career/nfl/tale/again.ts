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
        iff(has("name.drafted-yes"), vick("Come in at five thirty.")),
        iff(has("name.drafted-coach"), vick("I quit asking Mulgrew about it. I'm asking you now.")),
        iff(behind, vick("You told me ask when I wasn't after your job. Well, I'm not after it anymore. I've got it.")),
        vick("You told me ask when I'm not after your job. I'm still after it, but I'm asking anyway.")),
      iff(all(behind, has("turn.stool-by")), see("There's a stool next to his locker. He's been saving it.")),
      iff(all(behind, has("turn.stool-there")), see("He still looks over at where you used to sit.")),
      iff(all(behind, has("turn.stool-mine")), see("He's got your old chair now, and he's set it back exactly the way you had it.")),
    ],
  }),
  scene("level", {
    tag: summer, place: "locker", title: "Level", if: behind,
    lines: [
      see("The equipment room. Harold's moved Vickery's helmet to the end of the shelf where yours was, and moved yours down one."),
      harold("Look, they had me move it."),
      harold("Yours has got a chip in it. I've got a brand new one back here, if you want it."),
    ],
    choices: [
      a("chip", "No, keep the chip.", [harold("Yeah. I'd have kept the chip too."), see("He turns your helmet so the chip faces the wall.")], "again.chip"),
      a("new", "Sure, give me the new one.", [see("He peels your name off real slow, in one piece, and he doesn't throw it away."), harold("That one's going in my drawer.")], "again.drawer"),
      a("his", "Hey, is his on straight?", [harold("It's level."), see("Somebody behind you goes \"it's LEVEL\" in a high voice. You know who started that.")]),
    ],
  }),
  scene("knock", {
    tag: summer, place: "home", title: "A knock",
    lines: [
      see("The team hotel. You've got this year's playbook open on your tablet when somebody knocks."),
      vick("Sir, hey. Page sixty-two. I know what it says, but why does it say that?"),
      see("You know why. Took you three years to figure it out."),
    ],
    choices: [
      a("why", "All right, sit down, here's why.", [vick("Okay, but hold on."), see("A real long pause."), vick("Ohhh. Okay."), see("He writes it on his hand.")], "again.taught"),
      a("ask", "Man, go ask Mulgrew.", [vick("I did! He asked me if we knew.")]),
      a("no", "Not tonight, man.", [see("He sits down on your floor anyway and reads it out loud till you give in.")]),
    ],
  }),
  scene("count", {
    tag: summer, place: "locker", title: "How many they keep",
    lines: [vick("So I counted all of us, and then I counted again. They don't keep everybody. Are you one they keep?")],
    choices: [
      a("yes", "Yeah, I am.", [vick("Okay. Cool."), see("He counts it again with one less.")]),
      a("tuesday", "I don't know. Ask me Tuesday.", [vick("Dude, that's not funny. Wait, is that funny?"), see("It's the first time you've ever heard him sound scared.")]),
      a("never", "Look, I'm not gonna teach you.", [see("You hear how that sounds. So does Crandall, who texts you about it, somehow."), crandall("Hey, that was my line.")], "again.crandalls-line"),
    ],
  }),
  scene("carried", {
    tag: summer, kind: "phone", title: "Did you know",
    lines: [vick("So some guy just carried somebody's tablet down the hall. Did you know? You've seen this a lot, right?")],
    choices: [
      a("no", "No. I didn't.", [vick("Oh. Okay."), see("He stays on the phone a while, not saying much.")]),
      a("run", "Just run. Every single day.", [vick("Why, though?"), see("You catch yourself giving him Sut's answer."), vick("All right. If you say so.")]),
    ],
  }),
  scene("freezer", {
    tag: open, kind: "phone", title: "Six containers",
    lines: [parent("I froze six containers for you. Does the young one even have a freezer?")],
    choices: [
      a("two", "Okay, I'll run him a couple.", [parent("Take him three. That boy looks like he lives on cereal.")]),
      a("has", "You know he's got my job.", [parent("I know, sweetie. I own a television."), see("You hear a lid getting pushed down."), parent("He still has to eat, doesn't he?")], undefined, { if: behind }),
      a("job", "He's trying to take my job.", [parent("Well, then he's gonna need his strength, isn't he, if he's gonna have it.")], undefined, { if: not(behind) }),
      a("sound", "Are you watching with the sound on yet?", [parent("Sometimes. When it's the other team.")]),
    ],
  }),
  scene("whoseroom", {
    tag: open, place: "office", title: "Ours",
    lines: [
      see("The position room. There's a clip up from Wednesday practice, never from a game. It's Vickery."),
      mulgrew("So whose room is this, anyway?"),
      see("He lets it run four seconds and stops it. Vickery turns around and looks at you."),
    ],
    choices: [
      a("mine", "It's mine.", [mulgrew("Yours, huh? So is that what happened out there?"), see("It isn't, and he knows it isn't."), mulgrew("All right, fine. We'll call it ours.")], "again.took-it"),
      a("his", "Tell him it's yours.", [vick("My fault, coach."), mulgrew("Is it, though?"), see("He writes something next to his name. You remember how that feels.")], "again.his-fault"),
      a("quiet", "Don't say anything.", [see("The clip just sits there, stopped on him. He won't forget who let it sit.")]),
    ],
  }),
  scene("legsup", {
    tag: open, place: "locker", title: "The card",
    lines: [see("It's a Wednesday, and you're flat on the floor with your legs up the wall."), vick("Why are your legs up like that?")],
    choices: [
      a("shelf", "Go grab the card off my shelf.", [see("He reads it."), vick("Hold on, this isn't your handwriting."), see("You shake your head. He doesn't ask whose it is. He just copies it, and under it he writes \"yours.\"")], "again.card-on", { if: has("tape.card", "tape.copied") }),
      a("new", "Make up your own.", [see("You write him one line. It takes you forty minutes."), vick("That's it? That's the whole thing?"), see("It's the best thing you know.")], "again.card-new"),
      a("knee", "So it's left knee, then right hip. That's the order they wake up in.", [vick("What are you even talking about?")]),
    ],
  }),
  scene("twoankles", {
    tag: { for: "person", who: "mari" }, place: "locker", title: "Good morning",
    lines: [mari("Good morning, old knee. Good morning, new ankle. The ankle says it's fine. Do ankles lie to people?")],
    choices: [
      a("slow", "Ask it again, real slow.", [see("She does. He yelps."), mari("Yep. There we are.")]),
      a("tell", "He'll tell you if it hurts.", [mari("Will he, now? Who taught him that? Did you start saying sore?")]),
      a("leave", "Ah, leave him alone.", [see("She keeps right on going, and he lets her.")]),
    ],
  }),
  scene("opener", {
    tag: { for: "chapter", at: ["open", "any"] }, place: "tunnel", title: "Say something", if: all(fit, behind),
    lines: [see("In the tunnel, Harold checks Vickery's face mask and doesn't check yours."), vick("Say something to me, man.")],
    choices: [
      a("one", "Pick one guy and do one thing to him.", [vick("Which guy?"), see("You pick. He stares at the guy through the whole anthem.")], "again.one-thing"),
      a("enjoy", "Just go have fun with it.", [vick("Okay, but just so you know, I might throw up.")]),
      a("spot", "Hey, you're in my spot.", [see("He moves real fast."), vick("Sorry, sir."), see("You haven't called me sir in years.")]),
    ],
  }),
  scene("twotrucks", {
    tag: { for: "chapter", at: "any" }, kind: "talk", place: "locker", title: "Lunch",
    lines: [see("Vickery's got his phone face down on the table."), vick("So lunch came. Am I the one who pays now? Nobody told me anything.")],
    choices: [
      a("buy", "Relax, I got it.", [vick("Wait, why?"), see("You think about who used to buy yours.")]),
      a("agent", "Call my agent about it.", [...first("call", iff(boothOne, vick("Your agent said \"I'll say the bad one now,\" and then he kept saying it for an hour.")), vick("I did call! I was on hold for an hour. There's music."))]),
      a("you", "Today it's on you.", [vick("Like, all of it?"), see("He counts the plates on the table twice.")]),
    ],
  }),
  scene("twoboxes", {
    tag: { for: "person", who: "tull", at: "turn" }, kind: "phone", title: "Emory Tull", if: tullPlays,
    lines: [
      emory("So we've got a young man too. He brought me a coffee, and I did not care for how he brought it."),
      emory("Are they replacing you? I ask because they tell me they're replacing me, and I'd like it to be both of us."),
    ],
    choices: [
      a("yes", "Yeah, they are.", [emory("Oh, good!"), see("He takes a breath."), emory("I don't mean good.")], undefined, { if: behind }),
      a("notyet", "Not yet, no.", [emory("No, you'd fight it. I've tried being charming to mine.")], undefined, { if: not(behind) }),
      a("june", "You should come up in June.", [emory("And do what, exactly? Not compete?"), see("He's writing that down.")], "again.june"),
    ],
  }),
  scene("scoutshirt", {
    tag: turn, place: "locker", title: "Red shirt", if: behind,
    lines: [
      see("It's Wednesday and you've got somebody else's number on. On the scout team, you're their best guy."),
      iff(not((n) => n.tale.people["sut"]?.where === "gone"), sut("So you go like this, right?")),
      vick("Run it again."),
    ],
    choices: [
      a("full", "Run it again, full speed this time.", [see("You beat him clean, and everybody acts like they didn't see."), vick("Okay, how'd you do that?")]),
      a("let", "Let him have this one.", [vick("Don't do that, man. I can tell.")]),
    ],
  }),
  scene("whonow", {
    tag: { for: "town", town: "barber" }, place: "home", title: "That's him", if: behind,
    lines: [see("Fresh Cuts. The barber's got the game on with the sound off, and it's Vickery."), chair("Now that's him. So who are you supposed to be?"), barber("Here, hold this.")],
    choices: [
      a("taught", "You know I taught him that.", [chair("Then how come he's better at it?")]),
      a("up", "Turn it up, man.", [chair("For HIM?"), see("He turns it up, though.")]),
      a("sit", "Sit down and watch the kid.", [see("Over on the bench, Vickery's taping his wrist the long way around, just like you do it."), chair("Look at that, that's yours."), see("The barber shuts the clippers off.")]),
    ],
  }),
  scene("smaller", {
    tag: { for: "town", town: "stand" }, place: "home", title: "Sandwich", if: behind,
    lines: [lou("So the kid's done something twice now, and I gotta put him up there. I've only got so much board.")],
    choices: [
      a("down", "Just take mine down, Lou.", [lou("Nah, I'm not doing that. I'll put him under you, a little smaller.")]),
      a("up", "Go ahead, put him up.", [lou("What does he eat, cereal? I can't sell people cereal.")]),
      a("both", "Put us both on the same one.", [lou("Two names on one sandwich? Fine, but that's extra.")]),
    ],
  }),
  scene("ladder", {
    tag: turn, place: "home", title: "The ladder",
    lines: [
      see("Your place. Vickery showed up without asking, and he's holding a ladder for the gutters that you haven't climbed yet."),
      vick("Are you done after this? Everybody's saying you are."),
    ],
    choices: [
      a("more", "Nah, one more.", [vick("Good."), see("He means it, and it costs him something to say.")], "again.one-more"),
      a("maybe", "I don't know. Maybe.", [vick("Then who am I supposed to ask stuff?")], "again.maybe"),
      a("want", "Do you want me to be done?", [vick("No, man."), see("He's quiet a while."), vick("I want your reps. That's not the same thing, is it?")], "again.asked-him"),
    ],
  }),
  scene("hisstool", {
    tag: turn, place: "locker", title: "The stool", if: not(stool),
    lines: [see("You're early, standing by his locker with a stool in your hand.")],
    choices: [
      a("put", "Set it down there and don't say anything.", [see("He sits down on it without looking up. That's how it's done.")], "again.stool-his"),
      a("say", "And don't make a thing about it.", [vick("About what?")], "again.stool-his"),
      a("keep", "Hang on to it.", [see("You sit on it yourself all afternoon. He looks over at it twice.")], "again.stool-mine"),
    ],
  }),
  scene("hecalls", {
    tag: turn, when: "after-game", kind: "phone", title: "Vickery", if: all(played, behind),
    lines: [
      vick("i didnt call. its been three hours. i want credit for that"),
      iff(friendTalks, him("hey thats MY thing")),
    ],
    choices: [
      a("you", "You looked just like yourself out there.", [see("Nothing on the line for a long time."), vick("Wait, is that good?")]),
      a("bed", "Go to bed, man.", [vick("Okay."), see("He stays on another forty minutes.")]),
    ],
  }),
  scene("tellme", {
    tag: { for: "chapter", at: "any" }, place: "locker", title: "Out of ten", if: all(signed, behind),
    lines: [mari("Give it to me out of ten, and don't be nice. He's starting. If he goes down, it's you.")],
    choices: [
      a("true", "All right, the real number.", [mari("Thank you. So, limited.")]),
      a("three", "I'm a three.", [see("She stares at the back of Vickery's head."), mari("So we've got a three, do we.")]),
      a("him", "Ask him. He knows mine.", [vick("Seven. He's about a seven.")]),
    ],
  }),
  scene("lastfive", {
    tag: { for: "chapter", at: ["turn", "end"] }, place: "tunnel", title: "If it gets late", if: all(fit, behind),
    lines: [
      see("It's a late game your side's gotta win, and Vickery's tying his shoe over again."),
      vick("If I'm bad out there today, do you want it back?"),
    ],
    choices: [
      a("his", "Nah. It's yours now.", [vick("Okay."), see("He stands up a little different after that.")], "again.his-game"),
      a("mine", "Yeah, I do.", [vick("Good. Then I'm not gonna be bad."), see("And he jogs out to find out.")], "again.wanted-it"),
      a("ours", "Ask me when you're bad.", [vick("Man, that's a terrible answer."), see("He's still grinning in the huddle, though.")]),
    ],
  }),
  scene("benches", {
    tag: { for: "person", who: "tull", at: ["turn", "end"], day: true }, when: "before-game", place: "tunnel", title: "Both of us", if: all(tullPlays, fit, sits),
    lines: [emory("We're both about at the end of a bench, so I saved you a spot on mine, just in case.")],
    choices: [
      a("shake", "Go shake his hand.", [see("He hangs on to it."), emory("I think I'm gonna quit counting."), see("He won't.")]),
      a("june", "So, June?", [emory("June. I got it written down in two places.")], "again.june-again"),
    ],
  }),
  scene("turned", {
    tag: { for: "person", who: "friend" }, kind: "phone", title: friendName, if: all(friendTalks, behind),
    lines: [
      him("im in the building. same seat"),
      him("theres a kid in front of me wearing HIM"),
      him("i turned all the way around to face you. youre sitting down"),
    ],
    choices: [
      a("look", "Look up at the seats.", [him("DONT LOOK"), him("ok im glad you looked")]),
      a("buy", "You can buy his too, it's fine.", [him("never."), him("ok maybe a hat")]),
    ],
  }),
  scene("waiting", {
    tag: { ...end, day: true }, place: "locker", title: "Exit meetings", if: over,
    lines: [
      see("Everybody's carrying black bags. Vickery's been standing by your locker for twenty minutes with nothing to say."),
      vick("Are you coming back? Don't tell me you don't know."),
    ],
    choices: [
      a("yes", "Yeah, I am.", [vick("Then I'm not taking it easy on you.")], "again.back"),
      a("call", "I'll call you, okay?", [vick("You're not gonna call."), see("Just a second."), vick("So you call me.")]),
      a("stool", "Give him the stool.", [vick("That's not really a present, is it."), see("He knows it is.")], "again.gave-stool", { if: has("again.stool-mine", "turn.stool-mine") }),
    ],
  }),
  scene("hispanel", {
    tag: { for: "town", town: "wall", at: "summer" }, place: "home", title: "The panel", if: any(saw("nfl.level.a"), saw("nfl.knock.a"), saw("nfl.count.a")),
    lines: [painter("I only paint what happened. He's been asking if he can be in yours, real small, holding something.")],
    choices: [
      a("stool", "Holding a stool.", [painter("A stool, yeah. I can do a stool.")], "again.painted"),
      a("nothing", "Holding nothing at all.", [painter("Well, hands are extra work.")], "again.painted"),
      a("no", "No, leave him out.", [painter("All right. He's gonna walk past it every day looking for himself."), junie("I'll just tell him it's real small.")]),
    ],
  }),
];
/** Everything but Tull's two is about the man drafted after him: it waits for him to be on the roster. */
export const AGAIN: Moment[] = SCENES.map((m) => (/\.(twoboxes|benches)\./.test(m.id) ? m : { ...m, if: all(vickeryHere, m.if) }));
/** Marks chapter 7 doesn't ask about yet. */
export const AGAIN_LATER: Record<string, string> = Object.fromEntries(
  ["again.drawer", "again.one-more", "again.maybe", "again.stool-his", "again.back", "again.gave-stool", "again.taught", "again.crandalls-line", "again.took-it", "again.his-fault", "again.card-new", "again.one-thing", "again.asked-him", "again.his-game", "again.wanted-it", "again.june-again"].map((m) => [m, "chapter 7's answers, or a later pass"]),
);
