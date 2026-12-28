/**
 * Career · Football, chapter 3, "Somebody": seasons two to about five. Written from BB Players/STORY-CHAPTER-3-FOOTBALL.md (numbers below are its scenes).
 * Waiting for the game: 27 (no head coach is ever let go in the pro league yet), and Sut's own box line. Pure.
 */
import { all, any, has, not } from "./read";
import type { Moment } from "../../tale/types";
import * as L from "./later";

const { a, byJob, firstOf, iff, see, you } = L;
const { scene, ch, who, town, then } = L.chapter("somebody");
const last = (name: string) => name.slice(name.lastIndexOf(" ") + 1);

export const SOMEBODY: Moment[] = [
  // ---- A. summers and openings
  scene("street.somebody", town("stand", "summer"), () => true, {
    place: "home", title: "Coral Street", end: "told",
    lines: [see("A woman pushing a stroller stops outside Fresh Cuts."), { who: "Woman", t: "Hey, you're one of the football guys, aren't you?" }, L.lou((n) => `He's ${n.save.player.last}! Go on, say it, it's free.`), { who: "Woman", t: "Wait, are you the one my husband keeps yelling at?" }],
    choices: [
      a("probably", "Yeah, that's probably me.", [{ who: "Woman", t: "Well, can you fix it? Whatever it is, he gets real loud." }]),
      a("number", "Depends. What number's he yelling?", [{ who: "Woman", t: "Honestly? Sometimes a big one, sometimes a little one." }]),
      a("cousin", "Nah, that's my cousin.", [{ who: "Woman", t: "Oh! Then tell your cousin to quit it." }]),
    ],
  }),
  scene("caller.first", ch("open"), () => true, {
    place: "office", title: "The new caller",
    lines: [see("There's a guy you've never seen before writing on the board with a dead marker."), { who: "The new caller", t: "Morning, everybody. We're going to keep this really simple." }, see("There are sixty words on that board."), { who: "The new caller", t: "Okay, what did the last guy call this one?" },
      byJob(see, { qb: "He points at a protection.", rb: "He points at a run to the left.", wr: "He points at your own route.", db: "He points at a coverage.", front: "He points at a stunt." })],
    choices: [
      a("old", "Give him the old word.", [{ who: "The new caller", t: "Great, thanks. So from now on that means the exact opposite." }]),
      a("his", "What do you call it?", [{ who: "The new caller", t: "Oh, man. Sit down, there's a whole story to this one." }, see("It takes twenty minutes. He's very happy somebody asked.")]),
      a("quiet", "Say nothing.", [...firstOf("old", L.crandall("He knows what it's called, Coach. He just doesn't want to give it to you.", { if: L.crandallHere }), see("The oldest guy in the room tells him you know it, you're just not saying."))]),
    ],
  }),
  scene("caller.again", ch("open", { years: 1 }), L.seen("nfl.caller.first"), {
    place: "office", title: "Simple", end: "simple",
    lines: [see("Different guy, same dead marker."), { who: "The new caller", t: "Okay, so my whole thing is, we keep it simple." }, see("You say it right along with him. He's thrilled, and he has no idea why the whole room is laughing."), see("By lunch you've taught two rookies the word for his favorite protection. It's the wrong word.")],
  }),
  scene("year.toyear", ch("summer"), (n) => !L.cut(n), {
    place: "home", title: "Year to year", end: "read",
    lines: [L.bad("That big number on page one isn't really yours. The little one under it is."), L.agent("\"Guaranteed\" means you still get it if they cut you. Go find that line, I'll wait.")],
    choices: [
      a("what", "So what do I do?", [L.agent("Play well in September. I wish I had something smarter for you, but that's it.")]),
      a("more", "Get me more money.", [L.agent("From who? What do I tell them, that you asked nicely?"), L.agent("Give me six good games, and then you can come in here and yell at me about it.")]),
      a("nine", "Wait, did you read page nine?", [L.agent("I read it twice. And look at you, asking about page nine! You used to just sign things.")]),
    ],
  }),
  scene("tires.job", who("friend", "summer"), L.friendTires, {
    kind: "phone", title: (n) => n.tale.people["friend"]?.name ?? "A text",
    lines: [L.friend("ok so"), L.friend("there's a tire place like ten minutes from your stadium"), L.friend("and they want somebody for saturdays. every saturday"), L.friend("i know, you play sundays. i worked it out. i worked it out twice")],
    choices: [
      a("take", "Go take it, man.", [L.friend("wow you said that fast"), L.friend("ok. ok i'm gonna do it")]),
      a("work", "Or work for me instead.", [L.friend("doing what. being your friend? i do that for free"), see("An hour goes by."), L.friend("i'm taking the tires")]),
      a("road", "You'd miss the road games.", [L.friend("i can't get to those ANYWAY. now i'll miss them from closer")]),
    ],
  }),
  scene("drafted.camp", ch("summer"), all((n) => !L.cut(n), (n) => !L.vickeryHere(n)), {
    place: "home", title: "The man they drafted", do: [{ world: "league.vickery" }],
    lines: [L.parent("There's a young man on TV, and they put his picture up next to yours. I had it on mute, but I didn't like it one bit.")],
    choices: [
      a("fine", "It's fine.", [L.parent("Are you sure? He looks big. Is he bigger than you?")]),
      a("job", "He wants my job.", [L.parent("Well, did you tell him it's taken?")]),
      a("off", "Just turn it off.", [L.parent("It is off. I turned it off ten minutes ago, and I'm still mad at it.")]),
    ],
  }),
  scene("drafted.firstday", then, L.seen("nfl.drafted.camp"), {
    place: "locker", title: "First day",
    lines: [{ who: "The rookie", t: "Hey, is it true only fifty-three guys get their name printed on a helmet?" }],
    choices: [
      a("tape", "Tell him about the tape.", [L.harold("That's me, I do the tape. You want to see yours? I spelled it right and everything.")]),
      a("ask", "Go ask somebody else.", [{ who: "The rookie", t: "I did ask somebody else. He told me to ask you." }, iff(L.crandallHere, see("Across the room, Crandall waves at you."))]),
    ],
  }),
  // ---- B. the turn, by what his job is that year
  scene("round.you", ch("turn", { role: ["star"], team: ["losing"] }), () => true, {
    place: "office", title: "Seven forty", end: "said",
    lines: [L.hollings("Seven forty. Good, you're on time."), see("He moves some papers around for a while."), L.hollings("The man upstairs wants every play going through you. I'd like to still work here in January, so I'm inclined to agree with him.")],
    choices: [
      a("me", "Then give it to me.", [see("He writes down a time."), L.hollings("Six fifteen tomorrow, then. That means six.")]),
      a("others", "Use the other guys too.", [L.hollings("Which guys? Bring me names by Wednesday, and I'll listen.")]),
      a("want", "What do you want, though?", [see("He takes a really long time with that one."), L.hollings("Nobody's asked me that in years. Practice is at nine.")]),
    ],
  }),
  scene("face.cardboard", ch("turn", { role: ["star"], team: ["winning"] }), () => true, {
    place: "locker", title: "The other you",
    lines: [{ who: "A man from the stadium", t: "Hi! So we just need you to approve the you." }, see("He's carrying a cardboard cutout of you, with somebody else's arms on it.")],
    choices: [
      a("arms", "Those aren't my arms.", [{ who: "A man from the stadium", t: "No, but they're better arms. People really liked them." }]),
      a("where", "So where's that thing going?", [{ who: "A man from the stadium", t: "Everywhere! Banks, mostly. And one dentist, he was really excited." }]),
      a("line", "Can you put my linemen in it?", [{ who: "A man from the stadium", t: "Yeah, so, the linemen don't test well." }, see("Behind you, a lineman slowly sits down.")]),
    ],
  }),
  scene("face.bank", then, all(L.seen("nfl.face.cardboard"), L.friendOk), { kind: "phone", title: "At the bank", end: "flat", lines: [L.friend("i'm standing next to you at the bank. you're so flat")] }),
  scene("sheet.number", ch("turn", { role: ["starter"] }), () => true, {
    place: "office", title: "The number on the sheet", end: "told",
    lines: [L.gm((n) => `You're good, I'll say that. You're also ${n.save.player.age}, and there's a guy on my list who's almost you for a lot less money.`), L.gm("So what's the difference? Quickly, please, I've got a thing at ten.")],
    choices: [
      a("week", "I'm out there every single week.", [see("He checks the sheet."), L.gm("Huh. You really are. That's going to cost me, isn't it?")]),
      a("watch", "Just watch me Sunday.", [L.gm("I watch every Sunday. That's how I know about the other guy.")]),
      a("nearly", "Almost isn't me, though.", [see("He writes down \"almost\" and stares at it."), L.gm("Okay, but almost is a lot cheaper, and we need a new roof.")]),
    ],
  }),
  scene("room.alarm", ch("turn", { role: ["starter"], team: ["losing"] }), L.lostRow(3), {
    place: "tunnel", title: "The players' lot", end: "quiet",
    lines: [see("A car alarm's going off, and nobody's doing anything about it."), { who: "A teammate", t: "Somebody should say something to the guys. I think that's you now, man." }],
    choices: [
      a("meet", "Call a players' meeting.", [see("Nine guys show up, and one brought a sandwich."), iff(L.crandallHere, L.crandall("Quick question, neighbor. Is this a meeting about how we have too many meetings?")), see("It's short, and it actually goes okay.")]),
      a("play", "Nah, I'm just gonna play.", [{ who: "A teammate", t: "Yeah, that's what the last guy said. He played great, too." }]),
      a("alarm", "Go turn off the alarm.", [see("It takes you a while to find the right car."), { who: "A teammate", t: "Oh. That's mine. Thanks, man. See, that's leadership." }]),
    ],
  }),
  scene("second.column", ch("turn", { role: ["bench"] }), (n) => !L.cut(n), {
    place: "office", title: "The second column", end: "told",
    lines: [L.mulgrew("Did we see the new depth chart? We're not on the left side of it anymore, are we?"), see("You're in the second column now."), L.mulgrew("We don't love it either. So what do we want to do on Sundays now?")],
    choices: [
      a("ready", "I'll be ready if you need me.", [L.mulgrew("Good. Can we show that on Wednesday, though? Right now we're only showing it with our face."), iff(L.crandallHere, L.crandall("Welcome to the bench, neighbor. It's a nice view. Just don't start liking it."))]),
      a("special", "Put me on special teams.", [L.mulgrew("Really? We'd run down under kicks? At our age?"), see("He gets a little choked up and writes it down.")]),
      a("why", "I want to know why.", [L.mulgrew("We've been asking ourselves that all night."), see("From his face, he really has.")]),
    ],
  }),
  scene("tuesday.six", ch("summer", { role: ["bench"] }), () => true, {
    place: "home", title: "Tuesday",
    lines: [see("It's cut day. Your phone's been on the table since six, and teams don't call till nine. At seven it rings, and it's home."), L.parent("Is it today? Is that today? I made way too much food, so I think it's today.")],
    choices: [
      a("off", "You have to get off the phone!", [L.parent("Right! Right. In case they call. I'm hanging up."), see("Nobody hangs up.")]),
      a("maybe", "They might not even call me.", [L.parent("Good. Then come over and eat, and we'll celebrate that.")]),
    ],
  }),
  scene("tuesday.after", then, all(L.seen("nfl.tuesday.six"), L.since("nfl.tuesday.six", 1)), {
    place: "locker", title: "Nine o'clock", end: "known",
    lines: [...firstOf("what",
      { who: "A man you have never met", t: "Hey. Coach wants to see you. Go ahead and bring your tablet.", if: L.cut },
      see("Harold walks right past without looking at your locker, and that's how you know.")),
      iff(L.cut, see("He carries the tablet for you, and somehow that's the worst part.")), iff(L.cut, L.sut("I'm sorry, man. Start running tomorrow, okay? Every day. They're going to ask."))],
  }),
  // ---- C. Crandall, Sut, Tull
  scene("roof.still", who("crandall", "summer"), L.crandallHere, {
    place: "home", title: "Half a roof", end: "done",
    lines: [L.crandall("They offered me the small contract again, neighbor. I've got half a roof and half a knee, so guess who's signing. Hold the ladder.")],
    choices: [
      a("small", "How small is it?", [L.crandall("You know what my wife said when she saw it? Nothing. She just went and got the ladder.")]),
      a("camp", "So you're coming to camp?", [L.crandall("Yeah, I'm coming to camp. Somebody's got to explain things to Mulgrew.")]),
      a("hold", "Hold the ladder for him.", [see("This time he actually climbs it.")]),
    ],
  }),
  scene("roof.sofa", who("crandall", "summer"), L.crandallGone, {
    place: "home", title: "The sofa", end: "done",
    lines: [L.crandall("I watch you on TV now, neighbor. You were late off the snap, and I yelled so loud my wife says I'm not allowed to anymore.")],
    choices: [
      a("late", "Was I really late?", [L.crandall("No, you were fine. It just felt good to yell.")]),
      a("camp", "Then come to camp.", [L.crandall("Come to camp and do what? I'm retired."), see("He looks at the roof for a while."), L.crandall("I'm serious, what would I do there? What did they say?")]),
      a("hold", "Hold the ladder for him.", [see("He goes all the way up, and he takes his time coming down.")]),
    ],
  }),
  scene("sofa.sideline", who("crandall", "open"), all(L.chose("nfl.roof.sofa", "camp"), L.crandallGone), {
    place: "tunnel", title: "We", end: "card",
    lines: [see("There's Crandall on the sideline, in a team polo about a size too small."), L.crandall("They hired me! I say \"we\" now, you hear that? I sound just like Mulgrew."), L.crandall("And we are still late off the snap, neighbor.")],
    choices: [
      a("sofa", "You said that from your sofa.", [L.crandall("Sure, but now I get a free shirt for it.")]),
      a("are", "Yeah, we are late.", [see("He gets a little choked up, and hands you a sandwich bag with a card in it so you won't notice.")]),
    ],
  }),
  scene("august.again", who("sut", "summer"), L.sutOn, {
    place: "home", title: "Fifth August",
    lines: [see("Sut's sitting in a car with everything he owns in it."), L.sut("So this is my fifth August. I'm still on the same notebook, I write small."), L.sut("If I'm still on a team in October, I'm getting a real apartment. With a lease. Don't say anything, you'll jinx it.")],
    choices: [
      a("say", "You say it, then.", [L.sut("A lease."), see("He says it one more time, a little louder.")]),
      a("stay", "Stay at my place till October.", [L.sut("Is there parking?"), see("Yeah, there is.")]),
      a("write", "So what'd you write today?", [L.sut("I got forty-one reps and you got sixty. Yeah, I still count yours. Is that weird?")]),
    ],
  }),
  scene("august.lease", who("sut", "turn"), all(L.seen("nfl.august.again"), L.sutOn, (n) => L.week(n) >= 5), {
    place: "home", title: "The key", end: "leased",
    lines: [see("Sut holds up a key, and for a while he doesn't say anything."), L.sut("I got it. It's got one window, and the window looks at a wall. You want to come see the wall?")],
    choices: [
      a("june", "How long's the lease?", [L.sut("Till June. It says so right on the paper. I wish my job came with one of those.")]),
      a("chair", "Bring over a chair.", [see("It's the only one in the place. He offers it to you, and then he kind of wants it back.")]),
    ],
  }),
  scene("van.notebooks", who("sut", "any"), L.sutCut, {
    place: "home", title: "The van with his stuff", end: "left",
    lines: [L.sut("I'm leaving my notebooks here with Lou. There's four of them. Please don't read them."), L.lou("I read one already. What? It was right there. It's mostly about you, anyway.")],
    choices: [
      a("go", "Don't quit yet. Keep going.", [L.sut("For how long, though? If somebody told me one more month, I'd do a month.")]),
      a("stop", "Just stop now.", [see("He blinks for a long second."), L.sut("Yeah. My sister said that too. I don't know how you do that, just stop.")]),
      a("call", "I'll call somebody for you.", [L.sut("That's nice. I already called everybody, though. I made a list.")]),
    ],
  }),
  scene("promoted.phone", who("tull", "open"), all(L.tullOn, (n) => L.tullStarts(n) !== L.iStart(n)), {
    kind: "phone", title: "Emory Tull", end: "called",
    lines: [...firstOf("who",
      L.tull("They've given me the job! I wanted you to hear it from me, and then of course the TV told you first. I'm not upset with the TV.", { if: L.tullStarts }),
      L.tull("I hear you're starting! I've sent you two bottles of the good cider. I kept the receipt, in case it's only for a week. I mean that nicely."))],
    choices: [
      a("well", "Congratulations, man.", [L.tull("Thank you. That's very kind. Can I ask you something? I don't sleep on Saturdays now. Is that normal?")]),
      a("hurt", "Don't go getting hurt.", [L.tull("Oh, I wouldn't dare. You'd pass me.")]),
      a("mail", "Let it go to voicemail.", [L.tull("Hello, it's Emory. You're busy, I understand completely. I'm busy now too! Anyway. Goodbye.")]),
    ],
  }),
  scene("across.before", who("tull", "turn"), all(L.playsTull, L.fit), {
    kind: "faceoff", when: "before-game", place: "tunnel", title: "Across, take two",
    lines: [L.tull("It's the two of us again. I keep a little record of who's ahead. Do you keep one, or is that just me?")],
    choices: [
      a("no", "That's just you, man.", [L.tull("I see. Well, you're probably too busy. It's a very short list.")]),
      a("yes", "Yeah, I've got one too.", [L.tull("You do? Really? Do our numbers match?"), see("You've never seen him this happy.")]),
    ],
  }),
  scene("across.after", then, L.just("nfl.across.before"), {
    must: true, when: "after-game", place: "tunnel", title: "After Tull", end: "shook",
    lines: [...firstOf("how",
      L.tull("It wasn't the same with you on the sideline. I looked over four times.", { if: not(L.played) }),
      L.tull("Congratulations. Now I'm going to go and be sick, very quietly. Please don't tell anyone.", { if: L.won }),
      L.tull("I'm so sorry you lost. No, I'm not. I'm a little bit sorry."))],
  }),
  // ---- D. games that count
  scene("short.before", ch("end"), all(L.sutOn, L.fit, (n) => L.week(n) >= 8), {
    when: "before-game", place: "locker", title: "Fourth and short",
    lines: [see("Sut's retying a shoe that's already tied."), L.sut("So if it's really close at the end, and they put me in, do you think you'd... never mind. It's nothing. It's this shoe."),
      byJob(see, { qb: "The last throw might be yours, and you could give it to him or to whoever's open.", rb: "The goal line might be yours, and you could take it or tell the coach to give it to Sut.", wr: "The last one's drawn up for you. You could say his name instead.", db: "You could come out so he gets the last series.", front: "You could come out so he gets the last series." })],
    choices: [
      a("him", "Let him have it.", [L.sut("I didn't ask you for that! I'm writing down that I didn't ask. Thanks, though. Really.")]),
      a("keep", "Keep it yourself.", [L.sut("No, yeah, of course. I'd keep it too. Look, the shoe's fine now.")]),
    ],
  }),
  scene("short.after", then, L.just("nfl.short.before"), {
    must: true, when: "after-game", place: "locker", title: "On the bus", end: "rode",
    lines: [...firstOf("how",
      L.sut("We won, and I was out there at the end. I already wrote it down. I wrote it down twice.", { if: L.won }),
      L.sut("Don't feel bad. If they'd thrown it to me, I would've dropped it."))],
  }),
  scene("january.first", ch("end", { team: ["winning"] }), all(L.playoffs, L.fit), {
    kind: "phone", when: "before-game", title: "Your parent",
    lines: [L.parent("Okay, explain it to me again. If you win there's another game, and if you lose you come home?")],
    choices: [
      a("yes", "Yep. That's how it works.", [L.parent("Then I'll make the big pot of rice. It's good either way.")]),
      a("sound", "Watch it with the sound on. Just once.", [see("A very long pause."), L.parent("Maybe for the first quarter. I'm not promising the whole thing.")]),
    ],
  }),
  scene("january.after", then, L.just("nfl.january.first"), {
    kind: "phone", must: true, when: "after-game", title: "After", end: "watched",
    lines: [...firstOf("how",
      L.parent("I had the sound on! There's so much yelling. Is it always like that?", { if: all(L.won, L.chose("nfl.january.first", "sound")) }),
      L.parent("I turned it off before the end. I could tell from how you were walking. Are you hungry?", { if: all(not(L.won), L.chose("nfl.january.first", "sound")) }),
      L.parent("You won, so now I've got a whole pot of rice here and nobody to eat it. I'm not complaining.", { if: L.won }),
      L.parent("Come home when they let you. I made the big pot. We don't have to talk about it."))],
  }),
  scene("drafted.film", ch("turn"), all(L.seen("nfl.drafted.camp"), L.vickeryHere, (n) => L.week(n) >= 6), {
    place: "office", title: "Film on the new guy", end: "taught",
    lines: [see("He's up there on the screen, and he's really good."), { who: "The new caller", t: "Whoa, run that back. Who taught him to do that?" }, see("The rookie points right at you.")],
    choices: [
      a("once", "I showed him one time.", [...firstOf("who", L.crandall("One time? Neighbor, next time show him half a time.", { if: L.crandallHere }), L.mulgrew("One time? Should we maybe stop showing him things?"))]),
      a("anyway", "He would've figured it out anyway.", [{ who: "The rookie", t: "No, I wouldn't have." }, see("He means it. Now everybody's looking at you.")]),
    ],
  }),
  scene("body.long", ch("any", { is: ["hurt"] }), L.hurtFor(5), {
    place: "training", title: "Old friend or new", end: "told",
    lines: [L.mari("Good morning, everybody. Who hurts today, an old friend or somebody new?"), L.mari("And don't tell me it's fine. You say fine on Monday, and then I find out on Thursday.")],
    choices: [
      a("worse", "It's worse than I told you.", [see("She sits down next to you. She never sits down."), L.mari("Okay. Thank you for saying it. Now we can do something about it.")]),
      a("back", "Just get me back soon.", [L.mari("I can get you back soon, or I can get you back good. Which one do you want?")]),
      a("upstairs", "Does the man upstairs know?", [L.mari("He knows you've got an injury. He asked me how to spell it.")]),
    ],
  }),
  // ---- E. people, between games
  scene("tires.saturday", who("friend", "turn"), all(L.chose("nfl.tires.job", "take", "road", "work"), L.justNow(3, "game.loss")), {
    kind: "phone", title: "Smelling like rubber",
    lines: [L.friend("i traded my saturday so i could watch. don't ask what i gave the guy"), L.friend("i watched it. you were bad"), L.friend("i'm allowed to say that now, i have a job")],
    choices: [
      a("never", "You've never said that before.", [L.friend("i've THOUGHT it. like a lot")]),
      a("know", "Yeah, I know.", [L.friend("ok good. you want chips? i'm coming over")]),
      a("easy", "Easy for you to say.", [see("Your friend types for a really long time."), L.friend("yeah it kind of is. that's why i like it here")]),
    ],
  }),
  scene("lot.play", town("grounds", "any"), () => true, {
    place: "home", title: "The Lot",
    lines: [see("The Lot has hard dirt and one bent post. Junie's out there with nine kids, all smaller than she is."), L.junie("You can play with us, but you can't be you.")],
    choices: [
      a("who", "Then who am I supposed to be?", [L.junie("You can be a lineman. We don't have one."), see("You're a lineman for an hour. Nobody throws you the ball once.")]),
      a("why", "How come I can't be me?", [L.junie("Because HE'S you."), see("She points at a kid with your number on his shirt in marker."), L.junie("He's been you since Christmas, and he's really good at it.")]),
    ],
  }),
  scene("lot.sign", then, L.seen("nfl.lot.play"), {
    place: "home", title: "Before you go", end: "done",
    lines: [iff(L.chose("nfl.second.column", "special"), L.junie("My uncle says you run down the field on kicks now. Is that real? Can you do the run?")), L.junie("There's a sign on our fence now. My mom read it and didn't say anything, and she always says something."), see("It's a picture of some new apartments, with a family smiling at them.")],
  }),
  scene("board.resting", town("stand", "any", { is: ["benched"] }), L.ever("benched"), {
    place: "home", title: "Lou, take two", end: "chalked",
    lines: [L.lou("I can't sell your sandwich right now, all right? People point at it, they shake their heads, and they get the soup.")],
    choices: [
      a("down", "Just take it down, Lou.", [L.lou("I'm not taking it down! Who said take it down? You're having a rough month, that's all."), see("He gets the chalk and writes \"resting\" under your name.")]),
      a("sut", "Put Sut up there instead.", [L.lou("Sut? You gotta do something twice to get on my board. What's he done twice?"), see("You have to think about it."), L.lou("Well, he shows up. Every day, that kid shows up. Okay, fine. The Show Up, on rye.")]),
    ],
  }),
  scene("money.call", ch("summer"), (n) => !L.cut(n), {
    place: "home", title: "Three of them", end: "done",
    lines: [L.agent("Three teams want you. One pays the most, one plays you the most, and one's the team you're on."), L.agent("Just don't answer today. I only get to tell you \"don't\" once a year, and this is it.")],
    choices: [
      a("money", "The money.", [L.agent("Good. I can work with that. Most guys take an hour to say it."), iff(L.chose("nfl.van.notebooks", "call"), L.agent("And ask them about your friend Sut now, while they still like you."))]),
      a("snaps", "I want the snaps.", [L.agent("Over the money? At your age? No, hold on, I like it. I'll call them.")]),
      a("here", "I want to stay here.", [L.agent("I know you do. They know it too, and that's why it's the lowest one.")]),
      a("today", "I'll sign today.", [see("Your agent puts both hands flat on the table."), ...firstOf("today", L.agent("I'll say the bad one now: they'd love that.", { if: L.boothOne }), L.agent("Please don't. They're sitting over there right now hoping you'll say that."))]),
    ],
  }),
  scene("night.off", who("friend", "turn", { team: ["losing"] }), all(L.friendOk, any(L.lostRow(2), L.hurtFor(3))), {
    place: "home", title: "The night off", end: "done",
    lines: [see("Nobody has any plans. There's food from home on the table, your friend's asleep on the floor, and the TV's on mute. Sut is reading a cereal box."), L.sut("Is this what people do when they're off? It's kind of nice.")],
    choices: [
      a("sound", "Turn the sound on.", [L.parent("What are you watching that for? Is that man fixing a boat?")]),
      a("leave", "Just leave it like that.", [see("You all watch a guy fix a boat for two hours. It might be the best night of the season.")]),
    ],
  }),
  scene("tires.seat", who("friend", "any"), all(L.chose("nfl.tires.job", "take", "road", "work"), L.friendOk, (n) => L.week(n) >= 3), {
    kind: "phone", title: "A better seat", end: "sat",
    lines: [L.friend("i got a better seat. i paid for it in tires"), L.friend("there's a guy next to me in your jersey. he says you're finished"), L.friend("what do i do. i'm so mad")],
    choices: [
      a("nothing", "Nothing.", [L.friend("too late")]),
      a("know", "Tell him you know me.", [L.friend("i did. he says HE knows you. he says he went to our school. he did not")]),
    ],
  }),
  scene("cuts.signature", town("barber", "any"), L.justNow(3, "game.win", "game.big"), {
    place: "home", title: "Fresh Cuts", end: "signed",
    lines: [L.barber("Sit down and hold this for me."), ...firstOf("him", L.two("I always said it! I said it from day one!", { if: has("tape.shop-sheet", "tape.shop-three") }), L.two("Nah, that's still not him. He put the weight on someplace else.")), L.barber("So my nephew wants a signature. He doesn't care whose, but he asked for Tull.")],
    choices: [
      a("tull", "Sign it \"Tull.\"", [L.barber("Ha! He's gonna be so happy. Don't tell Tull.")]),
      a("own", "Sign your own name.", [L.barber("Eh, he'll live. I'll tell him Tull was busy.")]),
    ],
  }),
  // ---- F. the end of a season
  scene("bags.again", ch("end"), L.over, {
    place: "office", title: "Black bags, again", end: "done",
    lines: [L.mulgrew("So that's the season. Do we feel like we did enough?"), see("Harold is peeling the tape off an empty locker. You never learned the guy's first name."), L.harold("It was Kevin. I put the tape up in July and I take it down in January, and I don't like the January part.")],
  }),
  scene("painted.year", town("wall", "summer"), () => true, {
    place: "home", title: "Another panel", end: "done",
    lines: [L.painter("Okay, new year, new spot on the wall. What was the big thing this year?")],
    choices: [
      a("win", "Paint January.", [L.painter("That's a good one. Everybody's gonna want to stand next to it.")], { if: L.ever("title") }),
      a("tull", "Paint me and Tull.", [L.painter("Sure. He came by already, actually. He asked me to get his hair right.")], { if: L.seen("nfl.across.after") }),
      a("tires", "Paint the tire place.", [L.painter("The tire place? Ha. Okay. I hope you like circles.")], { if: L.seen("nfl.tires.job") }),
      a("leave", "Just leave it blank.", [L.painter("Nothing? All right. I'll do a nice clean coat of white, and you think about it.")]),
    ],
  }),
  scene("stool.trunk", ch("end"), L.seen("nfl.drafted.camp"), {
    place: "home", title: "Your trunk", end: "done",
    lines: [{ who: "The rookie", t: "Why do you have a stool in your car?" }],
    choices: [
      a("mans", "A guy I played with left it to me.", [{ who: "The rookie", t: "Left it to you? Oh no. Is he dead?" }, see("Your phone buzzes. It's Crandall, with a picture of a finished roof.")]),
      a("take", "Take it inside.", [see("On Monday it's in front of your own locker. You're the old guy now.")]),
      a("leave", "Leave it in there.", [see("It stays in the trunk, and it rattles on every turn."), you("It's fine. I like the noise.")]),
    ],
  }),
];
