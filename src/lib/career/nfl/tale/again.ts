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
        iff(has("name.drafted-yes"), vick("So, five thirty tomorrow? Same as last time? I'll bring the coffee.")),
        iff(has("name.drafted-coach"), vick("I'm done asking Mulgrew stuff. He just asks me back. Can I ask you instead?")),
        iff(behind, vick("You told me to ask when I wasn't after your job anymore. Well, I'm not after it. I've got it. So can I ask?")),
        vick("You told me to ask when I'm not after your job. I'm still after it, honestly. Can I ask anyway?")),
      iff(all(behind, has("turn.stool-by")), see("Your stool is still next to his locker. He saved it for you.")),
      iff(all(behind, has("turn.stool-there")), see("He keeps looking over at where you sit now.")),
      iff(all(behind, has("turn.stool-mine")), see("He has your old chair. He's put everything back the way you had it.")),
    ],
  }),
  scene("level", {
    tag: summer, place: "locker", title: "Level", if: behind,
    lines: [
      see("The equipment room. Vickery's helmet is at the end of the shelf, where yours always was. Yours is one over."),
      harold("They told me to switch you two. I just want you to know it wasn't my idea."),
      harold("And yours has that chip in it. I've got a brand-new one in the back, if you want it."),
    ],
    choices: [
      a("chip", "Nah, I'll keep the chip.", [harold("Good. I was hoping you'd say that."), see("He turns the helmet so the chip faces the wall.")], "again.chip"),
      a("new", "Sure, give me the new one.", [see("He peels your name off the old one, slowly, all in one piece."), harold("I'm not throwing this out, okay? It's going in my drawer.")], "again.drawer"),
      a("his", "Is his on straight?", [harold("Of course it's level. I checked it twice."), see("Somebody behind you goes \"it's LEVEL\" in a high voice. They're never going to let that go.")]),
    ],
  }),
  scene("knock", {
    tag: summer, place: "home", title: "A knock",
    lines: [
      see("The team hotel, late. You've got this year's playbook open when somebody knocks."),
      vick("Sorry, sir. It's page sixty-two. I know what it says, I can say it in my sleep. I just don't get why we do it."),
      see("You do know why. It took you three years to figure out."),
    ],
    choices: [
      a("why", "Come in, I'll show you why.", [vick("Okay, but what if he doesn't... oh. Oh! That's why he's standing there?"), see("He doesn't have any paper, so he writes it on his hand.")], "again.taught"),
      a("ask", "Did you ask Mulgrew?", [vick("I did! He asked me if we knew. I don't even know who \"we\" is.")]),
      a("no", "Not tonight, man.", [see("He sits down on your floor anyway and reads it out loud until you give up.")]),
    ],
  }),
  scene("count", {
    tag: summer, place: "locker", title: "How many they keep",
    lines: [vick("So I counted all of us who play our spot. Twice. There's no way they keep everybody. Do you know if you're staying?")],
    choices: [
      a("yes", "Yeah, I'm staying.", [vick("Okay. That's great. I mean, great for you. Now I've got to count again.")]),
      a("tuesday", "Ask me after cuts on Tuesday.", [vick("That's not funny. Wait, are you kidding? I can't tell when you're kidding."), see("You've never heard him scared before.")]),
      a("never", "I'm not going to teach you.", [see("Ten minutes later you get a text from Crandall. You have no idea how he heard."), crandall("Neighbor, that's MY line. I said it to you first and I said it better.")], "again.crandalls-line"),
    ],
  }),
  scene("carried", {
    tag: summer, kind: "phone", title: "Did you know",
    lines: [vick("Hey. A guy just walked down our hall carrying somebody else's tablet. Is that how they cut people? You've been here forever, did you know they do that?")],
    choices: [
      a("no", "No, I didn't know that.", [vick("Oh. Okay. Could you maybe just stay on the phone for a bit?"), see("You stay on. Neither of you says much.")]),
      a("run", "Just keep running every day.", [vick("Running? What does that have to do with anything?"), see("You tell him what Sut told you: when a team calls, that's the first thing they ask."), vick("Huh. All right, I'm putting my shoes on.")]),
    ],
  }),
  scene("freezer", {
    tag: open, kind: "phone", title: "Six containers",
    lines: [parent("Hi, it's me. I made you six containers for the freezer. Does that new boy on your team have a freezer?")],
    choices: [
      a("two", "I'll bring him two of them.", [parent("Bring him three. That boy looks like all he eats is cereal.")]),
      a("has", "You know he's got my job, right?", [parent("I know, I have a TV. I was pretty mad about it, too."), see("You can hear lids snapping shut."), parent("But he still has to eat something.")], undefined, { if: behind }),
      a("job", "You know he's after my job, right?", [parent("Well, he won't get it on an empty stomach. And I'm not going to be the reason.")], undefined, { if: not(behind) }),
      a("sound", "Are you watching with the sound on yet?", [parent("Sometimes. When the other team has the ball, I can stand it.")]),
    ],
  }),
  scene("whoseroom", {
    tag: open, place: "office", title: "Ours",
    lines: [
      see("The position room. Mulgrew plays four seconds of Wednesday's practice and stops it on Vickery, in the wrong spot."),
      mulgrew("Okay, what are we doing here? Whose mistake are we looking at?"),
      see("Vickery looks over at you."),
    ],
    choices: [
      a("mine", "That one's on me.", [mulgrew("On you? We're all looking at the same screen, right?"), see("He knows it wasn't you. So does everybody else."), mulgrew("Fine. Let's say it was all of us, and let's fix it.")], "again.took-it"),
      a("his", "That's Vickery's.", [vick("Yeah. That's my fault, Coach."), mulgrew("Do we know why we did it, though?"), see("He writes something down under Vickery's name. He used to do that to you.")], "again.his-fault"),
      a("quiet", "Say nothing.", [see("The picture stays stopped on Vickery for the rest of the meeting. He noticed that you didn't say anything.")]),
    ],
  }),
  scene("legsup", {
    tag: open, place: "locker", title: "The card",
    lines: [see("It's Wednesday, and you're on the floor with your legs up the wall."), vick("Are you okay? Why are your legs up there? Should I be doing that?")],
    choices: [
      a("shelf", "Grab that card off my shelf.", [see("He reads it, front and back."), vick("Hold on, this isn't your handwriting. Somebody gave you this?"), see("You nod. He copies all of it down, and then the line you added at the bottom.")], "again.card-on", { if: has("tape.card", "tape.copied") }),
      a("new", "Hand me a card and a pen.", [see("You write him one line. It takes you forty minutes."), vick("That's it? One line? Okay, no, wait, this is actually really good.")], "again.card-new"),
      a("knee", "Left knee, right hip. That's how they wake up.", [vick("In order? Yours wake up in an ORDER?")]),
    ],
  }),
  scene("twoankles", {
    tag: { for: "person", who: "mari" }, place: "locker", title: "Good morning",
    lines: [mari("Good morning, old knee. And look, a new ankle! Good morning. The ankle's telling me it feels great. Do we believe the ankle?")],
    choices: [
      a("slow", "Ask it again, slower.", [see("She presses again, slower this time. Vickery yelps."), mari("There you go. Thank you for being honest, ankle.")]),
      a("tell", "He'll tell you if it hurts.", [mari("Will he? None of you ever tell me anything. Did you teach him to say \"sore\"? I'm so proud.")]),
      a("leave", "Give the kid a break.", [see("She keeps right on going. Vickery lets her.")]),
    ],
  }),
  scene("opener", {
    tag: { for: "chapter", at: ["open", "any"] }, place: "tunnel", title: "Say something", if: all(fit, behind),
    lines: [see("In the tunnel, Harold checks the screws on Vickery's face mask. He walks right past yours."), vick("Can you say something to me? Anything. It doesn't have to be good.")],
    choices: [
      a("one", "Pick one guy. Do one thing to him.", [vick("One guy. Okay. Which guy?"), see("You point one out. Vickery stares at him for the whole national anthem.")], "again.one-thing"),
      a("enjoy", "Just enjoy it out there.", [vick("I'm trying to! I think I'm going to throw up, though.")]),
      a("spot", "You're standing in my spot.", [vick("Oh! Sorry, sir. Sorry. I didn't know it was a spot."), see("He moves so fast he almost knocks Harold over. You feel kind of bad.")]),
    ],
  }),
  scene("twotrucks", {
    tag: { for: "chapter", at: "any" }, kind: "talk", place: "locker", title: "Lunch",
    lines: [vick("Hey, quick question. Lunch came for the whole room and the guy's looking at me. Am I supposed to pay for that now? Nobody told me!")],
    choices: [
      a("buy", "I got it this time.", [vick("Really? How come?"), see("Somebody bought yours once. You tell him that.")]),
      a("agent", "Call my agent, seriously.", [...first("call", iff(boothOne, vick("I did, last week. I got \"I'll say the bad one now\" and then a whole hour of the bad one.")), vick("I did, last week. I was on hold for an hour. I know that song by heart now."))]),
      a("you", "Yep. It's you now.", [vick("For ALL of them?"), see("He counts the table, and then he counts it again.")]),
    ],
  }),
  scene("twoboxes", {
    tag: { for: "person", who: "tull", at: "turn" }, kind: "phone", title: "Emory Tull", if: tullPlays,
    lines: [
      emory("We've got a young man at my position now. He brought me a coffee this morning. He was awfully nice about it, and I didn't like it one bit."),
      emory("They tell me I'm being replaced. Are you, by any chance? I'd feel a lot better if it was both of us."),
    ],
    choices: [
      a("yes", "Yeah. Me too.", [emory("Oh, wonderful. No, I'm sorry, that's terrible. You know what I mean, don't you?")], undefined, { if: behind }),
      a("notyet", "Not yet, no.", [emory("No, you'd put up a fight. I've been trying to win mine over with charm, and he's better at it than me.")], undefined, { if: not(behind) }),
      a("june", "Come visit me in June.", [emory("Visit? And do what? You mean we wouldn't have to compete at anything?"), see("You can hear him writing it down.")], "again.june"),
    ],
  }),
  scene("scoutshirt", {
    tag: turn, place: "locker", title: "Red shirt", if: behind,
    lines: [
      see("Wednesday practice. You're in a red shirt with somebody else's number on it, playing the other team's star so Vickery can get ready for him."),
      iff(not((n) => n.tale.people["sut"]?.where === "gone"), sut("I watched four games of this guy for you. He drops his shoulder first, like this, and then he goes.")),
      vick("Can we run it again? I almost had you that time."),
    ],
    choices: [
      a("full", "Okay. Full speed this time.", [see("You beat him clean. Everybody on the sideline acts like they didn't see it."), vick("Okay, wow. How'd you do that? No, really, how?")]),
      a("let", "Let him win one.", [vick("Come on, don't do that. I can tell when you do that.")]),
    ],
  }),
  scene("whonow", {
    tag: { for: "town", town: "barber" }, place: "home", title: "That's him", if: behind,
    lines: [see("Fresh Cuts has the game on. They're showing Vickery."), chair("See, now THAT'S him! So who are you supposed to be?"), barber("Don't mind him. Here, hold this cape for me, you're not busy.")],
    choices: [
      a("taught", "I taught him that move.", [chair("You did? Then how come he does it better?")]),
      a("up", "Turn the sound up for me.", [chair("For HIM? Man, you're a better person than I am."), see("The barber turns it up.")]),
      a("sit", "Sit down and watch him.", [see("On the bench, Vickery tapes his wrist the long way around, just like you do."), chair("Hey, hold on. That's your thing he's doing."), see("Even the barber stops cutting to look.")]),
    ],
  }),
  scene("smaller", {
    tag: { for: "town", town: "stand" }, place: "home", title: "Sandwich", if: behind,
    lines: [lou("Don't get mad. The kid's done something twice now, so he's gotta go on the board. That's the rule. And I only got so much board.")],
    choices: [
      a("down", "It's okay, take mine down.", [lou("What? No. I'm not taking you down. He goes under you, and he goes on small.")]),
      a("up", "He earned it. Put him up.", [lou("Yeah, and what do I put in it? I asked what he likes. He said cereal!")]),
      a("both", "Put us both on one sandwich.", [lou("Two names on one sandwich? You know what that does to my prices?")]),
    ],
  }),
  scene("ladder", {
    tag: turn, place: "home", title: "The ladder",
    lines: [
      see("You're about to clean your gutters. Vickery came over without asking, and now he's holding the ladder."),
      vick("So are you retiring? Everybody keeps asking me, like I'd know."),
    ],
    choices: [
      a("more", "I've got one more in me.", [vick("Good. No, I mean it, that's good."), see("He does mean it. You can also see him doing the math.")], "again.one-more"),
      a("maybe", "Maybe. I don't know yet.", [vick("But then who am I supposed to call about stuff? Mulgrew?")], "again.maybe"),
      a("want", "Do you want me to?", [vick("What? No!"), see("He looks at the ladder for a while."), vick("I want your snaps. I don't want you gone. That's two different things, right?")], "again.asked-him"),
    ],
  }),
  scene("hisstool", {
    tag: turn, place: "locker", title: "The stool", if: not(stool),
    lines: [see("It's early, and nobody's in yet. You're standing at Vickery's locker, holding an old stool.")],
    choices: [
      a("put", "Leave it there and don't say a word.", [see("He comes in and sits down on it. He doesn't look over at you, but he knows.")], "again.stool-his"),
      a("say", "That's yours. Don't make it weird.", [vick("Don't make what weird? Wait, is this THE stool?")], "again.stool-his"),
      a("keep", "Keep it for yourself.", [see("You sit on it all afternoon. Vickery looks at it twice and doesn't ask.")], "again.stool-mine"),
    ],
  }),
  scene("hecalls", {
    tag: turn, when: "after-game", kind: "phone", title: "Vickery", if: all(played, behind),
    lines: [
      vick("I just want you to know I waited three whole hours before I called you. I wanted to call at halftime."),
      iff(friendTalks, him("wait who's calling you after games. that's MY thing")),
    ],
    choices: [
      a("you", "You looked like yourself out there.", [see("He doesn't say anything for a long time."), vick("Sorry, is that good? Was that a compliment?")]),
      a("bed", "Go to bed, man.", [vick("Yeah. You're right. Okay, I'm going."), see("He stays on for another forty minutes.")]),
    ],
  }),
  scene("tellme", {
    tag: { for: "chapter", at: "any" }, place: "locker", title: "Out of ten", if: all(signed, behind),
    lines: [mari("How bad is it, one to ten? The real number, please. Vickery's starting, but if he goes down, you're the one going in.")],
    choices: [
      a("true", "Tell her the real number.", [mari("Thank you. That wasn't so hard. I'm writing you down as limited.")]),
      a("three", "It's like a three.", [mari("A three, huh? The knee just moved when you said that. The knee thinks you're funny.")]),
      a("him", "Ask Vickery, he knows.", [vick("He's a seven. He told me five, so he's a seven.")]),
    ],
  }),
  scene("lastfive", {
    tag: { for: "chapter", at: ["turn", "end"] }, place: "tunnel", title: "If it gets late", if: all(fit, behind),
    lines: [
      see("You have to win this one. Vickery is tying the same shoe for the third time."),
      vick("If I'm terrible today, would you want to go in for me? You can say it."),
    ],
    choices: [
      a("his", "It's your game. Go play it.", [vick("Okay. Yeah. Thank you."), see("He leaves the shoe alone after that.")], "again.his-game"),
      a("mine", "Yeah, I would.", [vick("Good. That actually helps. Now I really don't want to be terrible.")], "again.wanted-it"),
      a("ours", "Ask me again when you're terrible.", [vick("That is the worst pep talk I ever got in my life."), see("He's still smiling about it in the huddle.")]),
    ],
  }),
  scene("benches", {
    tag: { for: "person", who: "tull", at: ["turn", "end"], day: true }, when: "before-game", place: "tunnel", title: "Both of us", if: all(tullPlays, fit, sits),
    lines: [emory("So we've both ended up on the bench. I asked if we could at least face each other. I'll wave, if that's all right.")],
    choices: [
      a("shake", "Shake his hand.", [emory("I've decided to stop keeping score between us. I really have, this time."), see("There's a tiny pencil tucked in his glove.")]),
      a("june", "You're still coming in June, right?", [emory("Of course I am. I wrote it down in two places.")], "again.june-again"),
    ],
  }),
  scene("turned", {
    tag: { for: "person", who: "friend" }, kind: "phone", title: friendName, if: all(friendTalks, behind),
    lines: [
      him("ok i'm in my seat. same one as always"),
      him("the kid in front of me is wearing HIS jersey. on MY row"),
      him("so i'm not watching him, i'm just watching you. you're sitting down. you're doing great"),
    ],
    choices: [
      a("look", "Look up at your friend.", [him("DON'T LOOK"), him("ok i'm kind of glad you looked")]),
      a("buy", "You can buy his jersey, it's fine.", [him("i would never"), him("they have a nice hat though")]),
    ],
  }),
  scene("waiting", {
    tag: { ...end, day: true }, place: "locker", title: "Exit meetings", if: over,
    lines: [
      see("Everybody's packing their black bags. Vickery has been hanging around your locker for twenty minutes."),
      vick("Okay, I'm just going to ask. Are you coming back next year? And don't tell me you don't know."),
    ],
    choices: [
      a("yes", "Yeah, I'm coming back.", [vick("Yes! Okay. I'm still going to try to beat you out, though. Just so you know.")], "again.back"),
      a("call", "I'll call you, all right?", [vick("You're not going to call. You never call, I always call you."), see("He gets as far as the door."), vick("But if you did, that'd be cool.")]),
      a("stool", "Here. Take the stool.", [vick("Wait. This isn't just a stool, is it? Are you leaving?"), see("You don't answer, so he picks it up, carefully.")], "again.gave-stool", { if: has("again.stool-mine", "turn.stool-mine") }),
    ],
  }),
  scene("hispanel", {
    tag: { for: "town", town: "wall", at: "summer" }, place: "home", title: "The panel", if: any(saw("nfl.level.a"), saw("nfl.knock.a"), saw("nfl.count.a")),
    lines: [painter("That Vickery came by. He was real polite. Wanted to know if he could be in your picture, just small, holding something. It's your wall, so I'm asking you.")],
    choices: [
      a("stool", "Sure. Have him hold a stool.", [painter("A stool's easy. I'll have that done by lunch.")], "again.painted"),
      a("nothing", "Sure, but holding nothing.", [painter("Then I have to do the hands. Hands take me all day, but okay.")], "again.painted"),
      a("no", "No, not on mine.", [painter("That's fine. He walks by here every morning, though, so he'll see."), junie("I can tell him! I'm really good at telling people bad news.")]),
    ],
  }),
];
/** Everything but Tull's two is about the man drafted after him: it waits for him to be on the roster. */
export const AGAIN: Moment[] = SCENES.map((m) => (/\.(twoboxes|benches)\./.test(m.id) ? m : { ...m, if: all(vickeryHere, m.if) }));
/** Marks chapter 7 doesn't ask about yet. */
export const AGAIN_LATER: Record<string, string> = Object.fromEntries(
  ["again.drawer", "again.one-more", "again.maybe", "again.stool-his", "again.back", "again.gave-stool", "again.taught", "again.crandalls-line", "again.took-it", "again.his-fault", "again.card-new", "again.one-thing", "again.asked-him", "again.his-game", "again.wanted-it", "again.june-again"].map((m) => [m, "chapter 7's answers, or a later pass"]),
);
