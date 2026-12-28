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
    lines: [see("There's a guy you've never seen before writing on the board with a dead marker."), { who: "The new caller", t: "All right, we're gonna keep this simple." }, see("There are sixty words on that board."), { who: "The new caller", t: "What'd the last guy call this one?" },
      byJob(see, { qb: "He points at a protection.", rb: "He points at a run to the left.", wr: "He points at your own route.", db: "He points at a coverage.", front: "He points at a stunt." })],
    choices: [
      a("old", "Give him the old word.", [{ who: "The new caller", t: "Great, thanks. So now that means the opposite." }]),
      a("his", "Well, what do you wanna call it?", [{ who: "The new caller", t: "Oh, sit down, this one's got a history." }, see("He's way too happy somebody asked.")]),
      a("quiet", "Don't say anything.", [...firstOf("old", L.crandall("He knows the word. He's just sitting on it.", { if: L.crandallHere }), see("The oldest guy in the room says you know it too, and you're sitting on it."))]),
    ],
  }),
  scene("caller.again", ch("open", { years: 1 }), L.seen("nfl.caller.first"), {
    place: "office", title: "Simple", end: "simple",
    lines: [see("Different guy, same dead marker."), { who: "The new caller", t: "So we're gonna keep this real simple." }, see("You say it right along with him. He's thrilled, and he can't figure out why the whole room's looking at you."), see("You've already taught two rookies the word for that protection of his, and it's the wrong word.")],
  }),
  scene("year.toyear", ch("summer"), (n) => !L.cut(n), {
    place: "home", title: "Year to year", end: "read",
    lines: [L.bad("Look, the big number on page one isn't really yours. The little one is."), L.agent("\"Guaranteed\" means you still get it if they cut you. Go find that line, I'll wait.")],
    choices: [
      a("what", "So what do I do?", [L.agent("Play in September. That's the only trick anybody's ever found.")]),
      a("more", "Get me more money.", [L.agent("From who? And with what?"), see("She hands you a napkin."), L.agent("Give me six good games, and then ask me rudely.")]),
      a("nine", "Wait, did you read page nine?", [L.agent("Twice. Look at you learning. I don't care for it.")]),
    ],
  }),
  scene("tires.job", who("friend", "summer"), L.friendTires, {
    kind: "phone", title: (n) => n.tale.people["friend"]?.name ?? "A text",
    lines: [L.friend("ok so"), L.friend("theres a tire place like ten minutes from your stadium"), L.friend("and they want somebody for saturdays. every saturday"), L.friend("i know, you play sundays. i worked it out. i worked it out twice")],
    choices: [
      a("take", "Go take it, man.", [L.friend("wow you said that fast"), L.friend("ok")]),
      a("work", "Or work for me instead.", [L.friend("doing what tho. just being around?"), see("An hour goes by."), L.friend("ok im taking the tires")]),
      a("road", "You'd miss the road games.", [L.friend("id miss those ANYWAY. from closer up")]),
    ],
  }),
  scene("drafted.camp", ch("summer"), all((n) => !L.cut(n), (n) => !L.vickeryHere(n)), {
    place: "home", title: "The man they drafted", do: [{ world: "league.vickery" }],
    lines: [L.parent("There's some young guy on TV, and they've got him up there right next to your name. I had it on mute. I could still tell.")],
    choices: [
      a("fine", "It's fine.", [L.parent("Is it, though? Is he bigger than you?")]),
      a("job", "He wants my job.", [L.parent("Well, have you told him it's taken?")]),
      a("off", "Just turn it off.", [L.parent("It's off. It's been off. I'm sitting here looking at it off.")]),
    ],
  }),
  scene("drafted.firstday", then, L.seen("nfl.drafted.camp"), {
    place: "locker", title: "First day",
    lines: [{ who: "The rookie", t: "Is it true there's only fifty-three names on the doors?" }],
    choices: [
      a("tape", "Tell him about the tape.", [L.harold("That's my job. I do the tape.")]),
      a("ask", "Go ask somebody else.", [{ who: "The rookie", t: "I did. He said go ask you." }, iff(L.crandallHere, see("Across the room, Crandall waves at you."))]),
    ],
  }),
  // ---- B. the turn, by what his job is that year
  scene("round.you", ch("turn", { role: ["star"], team: ["losing"] }), () => true, {
    place: "office", title: "Seven forty", end: "said",
    lines: [L.hollings("Get here at seven forty."), see("Then there's nothing for a long while."), L.hollings("So the man upstairs wants it going through you, every down. And I wanna still be here in January. January might as well be December to him.")],
    choices: [
      a("me", "Then give it to me.", [see("He writes down a time."), L.hollings("All right, then.")]),
      a("others", "Use the other guys too.", [L.hollings("Which ones? You give me names by Wednesday.")]),
      a("want", "What do you want, though?", [see("He looks at you for a real long time."), L.hollings("Nobody's ever, look, practice is at nine.")]),
    ],
  }),
  scene("face.cardboard", ch("turn", { role: ["star"], team: ["winning"] }), () => true, {
    place: "locker", title: "The other you",
    lines: [{ who: "A man from the stadium", t: "So we just need you to sign off on the you." }, see("He's carrying a cardboard cutout of you, with somebody else's arms on it.")],
    choices: [
      a("arms", "Those aren't my arms.", [{ who: "A man from the stadium", t: "No, but they're better arms. People really liked them." }]),
      a("where", "So where's that thing going?", [{ who: "A man from the stadium", t: "Everywhere! Banks. One dentist." }]),
      a("line", "Can you put my linemen in it?", [{ who: "A man from the stadium", t: "Yeah, so, the linemen don't test well." }, see("Behind you, a lineman slowly sits down.")]),
    ],
  }),
  scene("face.bank", then, all(L.seen("nfl.face.cardboard"), L.friendOk), { kind: "phone", title: "At the bank", end: "flat", lines: [L.friend("im standing next to you at the bank. youre so flat")] }),
  scene("sheet.number", ch("turn", { role: ["starter"] }), () => true, {
    place: "office", title: "The number on the sheet", end: "told",
    lines: [L.gm((n) => `Look, you're good. You're also ${n.save.player.age}. There's a guy on my list who's cheaper and almost you.`), L.gm("So tell me the difference, and make it quick.")],
    choices: [
      a("week", "I'm here every single week.", [see("He checks the sheet."), L.gm("Huh. You are. That's annoying.")]),
      a("watch", "Just watch me Sunday.", [L.gm("I watch all of 'em. That's my whole problem.")]),
      a("nearly", "Almost isn't me, though.", [see("He writes down \"almost\" and stares at it."), L.gm("Well, almost is how we pay for the roof.")]),
    ],
  }),
  scene("room.alarm", ch("turn", { role: ["starter"], team: ["losing"] }), L.lostRow(3), {
    place: "tunnel", title: "The players' lot", end: "quiet",
    lines: [see("A car alarm's going off, and nobody's doing anything about it."), { who: "A teammate", t: "Somebody oughta say something, man. You're somebody now." }],
    choices: [
      a("meet", "Call a players' meeting.", [see("Nine guys show up, and one brought a sandwich."), iff(L.crandallHere, L.crandall("Is this the meeting about all the meetings?")), see("It's short, and honestly it goes all right.")]),
      a("play", "Nah, I'm just gonna play.", [{ who: "A teammate", t: "Yeah, that's what the last guy said. He played great, too." }]),
      a("alarm", "Go turn off the alarm.", [see("It turns out it was his car."), { who: "A teammate", t: "Look at that. Leadership." }]),
    ],
  }),
  scene("second.column", ch("turn", { role: ["bench"] }), (n) => !L.cut(n), {
    place: "office", title: "The second column", end: "told",
    lines: [L.mulgrew("Hang on, have we dropped?"), see("Oh, you've dropped."), L.mulgrew("Yeah, we have, and we don't love it. So what are we supposed to do on Sundays?")],
    choices: [
      a("ready", "Be ready anyway.", [L.mulgrew("Ready how? Show us on Wednesday, and don't just show us with your face."), iff(L.crandallHere, L.crandall("Hey, neighbor! It's not a bad view from down here. Don't get used to it."))]),
      a("special", "Go play special teams.", [L.mulgrew("You want us running down under a kick?"), see("He actually gets a little emotional, and writes it down.")]),
      a("why", "I wanna know why.", [L.mulgrew("Yeah, so do we."), see("He really does, too.")]),
    ],
  }),
  scene("tuesday.six", ch("summer", { role: ["bench"] }), () => true, {
    place: "home", title: "Tuesday",
    lines: [see("Your phone's sitting on the table at six in the morning. Nobody's gonna call till nine. Your parent calls at seven."), L.parent("Is it today? Because I've been cooking like it's today.")],
    choices: [
      a("off", "You gotta get off the line.", [L.parent("Okay. Okay, yes."), see("The line stays open.")]),
      a("maybe", "It might not even be for me.", [L.parent("Well, then I cooked for somebody.")]),
    ],
  }),
  scene("tuesday.after", then, all(L.seen("nfl.tuesday.six"), L.since("nfl.tuesday.six", 1)), {
    place: "locker", title: "Nine o'clock", end: "known",
    lines: [...firstOf("what",
      { who: "A man you have never met", t: "Hey. Coach wants to see you. Go ahead and bring your tablet.", if: L.cut },
      see("Harold walks right past without looking at your locker, and that's how you know.")),
      iff(L.cut, see("He carries the tablet for you, and somehow that's the worst part.")), iff(L.cut, L.sut("Just run. Every day."))],
  }),
  // ---- C. Crandall, Sut, Tull
  scene("roof.still", who("crandall", "summer"), L.crandallHere, {
    place: "home", title: "Half a roof", end: "done",
    lines: [L.crandall("So they offered me the little number again. I got half a roof done and half a knee. Come hold the ladder.")],
    choices: [
      a("small", "Was it real little?", [L.crandall("You could read it from where you're standing, and I'm not opening it to show you.")]),
      a("camp", "Come on to camp.", [L.crandall("I'm coming to camp, man. That's the little number. That's what it's for.")]),
      a("hold", "Just hold the ladder.", [see("And this time he actually climbs it.")]),
    ],
  }),
  scene("roof.sofa", who("crandall", "summer"), L.crandallGone, {
    place: "home", title: "The sofa", end: "done",
    lines: [L.crandall("So I watch you on TV now. You were late off the snap. I yelled. My wife says I'm not allowed to yell anymore.")],
    choices: [
      a("late", "Was I really late?", [L.crandall("Nah. I just wanted to yell.")]),
      a("camp", "Then come to camp.", [L.crandall("As what, though?"), see("He's quiet a long time."), L.crandall("No, seriously. As what?")]),
      a("hold", "Just hold the ladder.", [see("He climbs up it, for once.")]),
    ],
  }),
  scene("sofa.sideline", who("crandall", "open"), all(L.chose("nfl.roof.sofa", "camp"), L.crandallGone), {
    place: "tunnel", title: "We", end: "card",
    lines: [see("There's Crandall on the sideline, in a team polo about a size too small."), L.crandall("I get to say \"we\" now, you hear that? Mulgrew's catching."), L.crandall("We are late off the snap, neighbor.")],
    choices: [
      a("sofa", "You said that from your sofa.", [L.crandall("Yeah, and nobody paid me on the sofa.")]),
      a("are", "Yeah, we are late.", [see("He gets all choked up, and hides it behind a sandwich bag with a card in it.")]),
    ],
  }),
  scene("august.again", who("sut", "summer"), L.sutOn, {
    place: "home", title: "Fifth August",
    lines: [see("Sut's sitting in a car with everything he owns in it."), L.sut("So this is August number five. Same notebook."), L.sut("If I'm still on a team in October, I'm gonna rent a real place. With a lease and everything. Don't say anything.")],
    choices: [
      a("say", "Go ahead and say it, then.", [L.sut("A lease."), see("He says it again, just to hear it.")]),
      a("stay", "Stay at my place till October.", [L.sut("Is there parking?"), see("Yeah, there is.")]),
      a("write", "So what'd you write today?", [L.sut("Forty-one. That's forty-one of mine and sixty of yours. Yeah, I still count yours.")]),
    ],
  }),
  scene("august.lease", who("sut", "turn"), all(L.seen("nfl.august.again"), L.sutOn, (n) => L.week(n) >= 5), {
    place: "home", title: "The key", end: "leased",
    lines: [see("Sut holds up a key, and for a while he doesn't say anything."), L.sut("There's one window, and it looks at a wall. That's my wall till June.")],
    choices: [
      a("june", "Why just till June?", [L.sut("'Cause it's a lease, man. Leases end. Everything tells you when it ends except my job.")]),
      a("chair", "Bring over a chair.", [see("He sits in it, offers it to you, and then takes it back.")]),
    ],
  }),
  scene("van.notebooks", who("sut", "any"), L.sutCut, {
    place: "home", title: "The van with his stuff", end: "left",
    lines: [L.sut("I'm leaving my notebooks with Lou. All four. Don't you read 'em."), L.lou("I already read one. It's mostly about you.")],
    choices: [
      a("go", "Don't quit yet. Keep going.", [L.sut("Till when, man? Give me a month and I'll do it.")]),
      a("stop", "Just stop now.", [see("He blinks for a long second."), L.sut("You'd know how to say it, would you?")]),
      a("call", "I'll call somebody for you.", [L.sut("Call who, though?")]),
    ],
  }),
  scene("promoted.phone", who("tull", "open"), all(L.tullOn, (n) => L.tullStarts(n) !== L.iStart(n)), {
    kind: "phone", title: "Emory Tull", end: "called",
    lines: [...firstOf("who",
      L.tull("Hey, so they gave me the job. I wanted to tell you before the TV did. The TV already told you. I mean that in a nice way, about the TV.", { if: L.tullStarts }),
      L.tull("I hear you're starting, so I sent over two bottles. One's for you to break."))],
    choices: [
      a("well", "Hey, well done.", [L.tull("Thank you."), see("It gets quiet, so he fills it."), L.tull("I don't sleep on Saturdays anymore. Is that normal?")]),
      a("hurt", "Don't go getting hurt.", [L.tull("Oh, I wouldn't. Not while you're watching.")]),
      a("mail", "Let it go to voicemail.", [L.tull("Understood. You're very busy. So am I, as it turns out.")]),
    ],
  }),
  scene("across.before", who("tull", "turn"), all(L.playsTull, L.fit), {
    kind: "faceoff", when: "before-game", place: "tunnel", title: "Across, take two",
    lines: [L.tull("It's on again, you and me. I got it written down. Do you keep track of that?")],
    choices: [
      a("no", "Nah, I don't keep it.", [L.tull("No, you'd have people for that.")]),
      a("yes", "Yeah, I keep it.", [L.tull("Wait, you really do keep it."), see("He is very, very happy.")]),
    ],
  }),
  scene("across.after", then, L.just("nfl.across.before"), {
    must: true, when: "after-game", place: "tunnel", title: "After Tull", end: "shook",
    lines: [...firstOf("how",
      L.tull("I feel like one of us should've been out there.", { if: not(L.played) }),
      L.tull("I'm gonna go throw up, real quietly.", { if: L.won }),
      L.tull("I'm sorry. No, I'm not. Okay, I'm a little sorry."))],
  }),
  // ---- D. games that count
  scene("short.before", ch("end"), all(L.sutOn, L.fit, (n) => L.week(n) >= 8), {
    when: "before-game", place: "locker", title: "Fourth and short",
    lines: [see("Sut's retying a shoe that's already tied."), L.sut("So if it comes down to the end. If they put me in at the end."), see("He stops."), L.sut("Nothing, man. Shoe."),
      byJob(see, { qb: "The last throw might be yours, and you could give it to him or to whoever's open.", rb: "The goal line might be yours, and you could take it or tell the coach to give it to Sut.", wr: "The last one's drawn up for you. You could say his name instead.", db: "You could come out so he gets the last series.", front: "You could come out so he gets the last series." })],
    choices: [
      a("him", "Let him have it.", [L.sut("I didn't ask for that. I want it written down that I didn't ask. Fine, I'll write it.")]),
      a("keep", "Keep it yourself.", [L.sut("Yeah, course. I'd keep it too. Shoe's fine now.")]),
    ],
  }),
  scene("short.after", then, L.just("nfl.short.before"), {
    must: true, when: "after-game", place: "locker", title: "On the bus", end: "rode",
    lines: [...firstOf("how",
      L.sut("I was there. It's in the book. I was there at the end.", { if: L.won }),
      L.sut("Man, I'd have dropped it."))],
  }),
  scene("january.first", ch("end", { team: ["winning"] }), all(L.playoffs, L.fit), {
    kind: "phone", when: "before-game", title: "Your parent",
    lines: [L.parent("So if you win, is there another one? And if you lose, are you coming home?")],
    choices: [
      a("yes", "Yes and yes.", [L.parent("Then I'll make the big pot of rice, and it'll keep.")]),
      a("sound", "Watch it with the sound on. Just once.", [see("A very long pause."), L.parent("I'll leave it on for the first part.")]),
    ],
  }),
  scene("january.after", then, L.just("nfl.january.first"), {
    kind: "phone", must: true, when: "after-game", title: "After", end: "watched",
    lines: [...firstOf("how",
      L.parent("I had the sound on. Oh my goodness, it's a lot of shouting.", { if: all(L.won, L.chose("nfl.january.first", "sound")) }),
      L.parent("I turned it off before the end. I could tell by how you walked.", { if: all(not(L.won), L.chose("nfl.january.first", "sound")) }),
      L.parent("The big rice kept. That's all I'm saying.", { if: L.won }),
      L.parent("Come home when they let you. There's rice."))],
  }),
  scene("drafted.film", ch("turn"), all(L.seen("nfl.drafted.camp"), L.vickeryHere, (n) => L.week(n) >= 6), {
    place: "office", title: "Film on the new guy", end: "taught",
    lines: [see("He's up there on the screen, and he's really good."), { who: "The new caller", t: "Do we know who taught him that?" }, see("The rookie points right at you.")],
    choices: [
      a("once", "I showed him one time.", [...firstOf("who", L.crandall("One time, huh? Maybe show him a little less.", { if: L.crandallHere }), L.mulgrew("One time. Want me to show him less?"))]),
      a("anyway", "He'd have figured it out anyway.", [{ who: "The rookie", t: "No, I wouldn't have." }, see("And he means it, which is the whole problem.")]),
    ],
  }),
  scene("body.long", ch("any", { is: ["hurt"] }), L.hurtFor(5), {
    place: "training", title: "Old friend or new", end: "told",
    lines: [L.mari("Good morning. So, old friend or new one?"), L.mari("Okay, you're gonna tell me it's better than it is. I'm saying that now to save us both on Thursday.")],
    choices: [
      a("worse", "It's worse than what I said, isn't it?", [see("And she sits down, which she never does."), L.mari("Right. Thank you. Okay.")]),
      a("back", "Just get me back soon.", [L.mari("Get you back as what, though?")]),
      a("upstairs", "Does the man upstairs know?", [L.mari("He knows you've got a knee. He doesn't know your knee.")]),
    ],
  }),
  // ---- E. people, between games
  scene("tires.saturday", who("friend", "turn"), all(L.chose("nfl.tires.job", "take", "road", "work"), L.justNow(3, "game.loss")), {
    kind: "phone", title: "Smelling like rubber",
    lines: [L.friend("i swapped a saturday. dont ask what i gave the guy"), L.friend("i watched it. you were bad"), L.friend("im allowed to say that, ive got a job")],
    choices: [
      a("never", "You've never said that before.", [L.friend("ive thought it. loads of times")]),
      a("know", "Yeah, I know.", [L.friend("ok good. want chips?")]),
      a("easy", "Easy for you to say.", [see("He's typing for a real long time."), L.friend("yeah. it kinda is. thats why i got it")]),
    ],
  }),
  scene("lot.play", town("grounds", "any"), () => true, {
    place: "home", title: "The Lot",
    lines: [see("Hard dirt, one bent post, Junie and nine kids littler than her."), L.junie("You can play, but you can't be you.")],
    choices: [
      a("who", "Then who am I supposed to be?", [L.junie("A lineman."), see("And you're a lineman for a whole hour.")]),
      a("why", "How come I can't be me?", [L.junie("'Cause he's already you."), see("She points at a kid with your number on in felt pen."), L.junie("He's been you since Christmas.")]),
    ],
  }),
  scene("lot.sign", then, L.seen("nfl.lot.play"), {
    place: "home", title: "Just one thing before you go.", end: "done",
    lines: [iff(L.chose("nfl.second.column", "special"), L.junie("My uncle says you run down under kicks. Is that for real? Do the run!")), L.junie("There's a sign on the fence now. My mom read it and got real quiet."), see("It's got a picture of apartments with a family smiling at them.")],
  }),
  scene("board.resting", town("stand", "any", { is: ["benched"] }), L.ever("benched"), {
    place: "home", title: "Lou, take two", end: "chalked",
    lines: [L.lou("I can't sell you right now. People point at it and then they order the soup.")],
    choices: [
      a("down", "Just take it down, Lou.", [L.lou("I don't take things down. I'll put a line under it."), see("He chalks in one word: resting.")]),
      a("sut", "Put Sut up there instead.", [L.lou("What's Sut ever done two times in a row?"), see("You have to think about it."), L.lou("Well, he does turn up, I'll give him that. Fine. The Turned Up, on rye.")]),
    ],
  }),
  scene("money.call", ch("summer"), (n) => !L.cut(n), {
    place: "home", title: "Three of them", end: "done",
    lines: [L.agent("So there's three of them. One pays the most, one plays you the most, and one's right here."), L.agent("Don't answer today. That's my one \"don't.\" Have I used it up?")],
    choices: [
      a("money", "The money.", [L.agent("Good. That's honest."), iff(L.chose("nfl.van.notebooks", "call"), L.agent("And tell 'em about your friend while they still like you."))]),
      a("snaps", "I want the snaps.", [L.agent("At your age?"), see("A pause."), L.agent("All right. At your age.")]),
      a("here", "I wanna stay here.", [L.agent("Oh, they know you wanna stay. It's on page nine, right next to the price.")]),
      a("today", "I'll sign today.", [see("Your agent puts both hands flat on the table."), ...firstOf("today", L.agent("Okay, I'll say the bad one now.", { if: L.boothOne }), L.agent("Today is exactly the day they're hoping you say that."))]),
    ],
  }),
  scene("night.off", who("friend", "turn", { team: ["losing"] }), all(L.friendOk, any(L.lostRow(2), L.hurtFor(3))), {
    place: "home", title: "The night off", end: "done",
    lines: [see("Nobody can think of anything to do. There's your parent's containers, your friend asleep on the floor, Sut reading the back of a cereal box, and the TV on mute."), L.sut("So is this what people do?")],
    choices: [
      a("sound", "Turn the sound on.", [L.parent("What are you watching that for?")]),
      a("leave", "Just leave it like that.", [see("You all watch a guy fix a boat for two hours. It's the best night of the whole season.")]),
    ],
  }),
  scene("tires.seat", who("friend", "any"), all(L.chose("nfl.tires.job", "take", "road", "work"), L.friendOk, (n) => L.week(n) >= 3), {
    kind: "phone", title: "A better seat", end: "sat",
    lines: [L.friend("i moved. way better seat. i paid for it in tires"), L.friend("theres a guy next to me wearing you. he says youre finished"), L.friend("what do i do")],
    choices: [
      a("nothing", "Nothing.", [L.friend("too late")]),
      a("know", "Tell him you know me.", [L.friend("i did. he says HE knows you. he was at your school. he was not")]),
    ],
  }),
  scene("cuts.signature", town("barber", "any"), L.justNow(3, "game.win", "game.big"), {
    place: "home", title: "Fresh Cuts", end: "signed",
    lines: [L.barber("Sit down and hold this for me."), ...firstOf("him", L.two("I always said it! I said it from day one!", { if: has("tape.shop-sheet", "tape.shop-three") }), L.two("Nah, that's still not him. He put the weight on someplace else.")), L.barber("So my nephew wants a signature. He doesn't care whose, but he asked for Tull.")],
    choices: [
      a("tull", "Sign it \"Tull.\"", [L.barber("Aw, see, that's real nice of you.")]),
      a("own", "Sign your own name.", [L.barber("Eh, he'll live.")]),
    ],
  }),
  // ---- F. the end of a season
  scene("bags.again", ch("end"), L.over, {
    place: "office", title: "Black bags, again", end: "done",
    lines: [L.mulgrew("Did we do enough, though?"), see("Somebody's locker is empty. It's a guy whose first name you never learned, and Harold's pulling off the tape."), L.harold("I just do the tape."), see("It's quiet a long while."), L.harold("I do both ends of it.")],
  }),
  scene("painted.year", town("wall", "summer"), () => true, {
    place: "home", title: "Another panel", end: "done",
    lines: [L.painter("I only paint what happened, so you tell me what happened.")],
    choices: [
      a("win", "Paint January.", [L.painter("One January, yeah. I can do one of those.")], { if: L.ever("title") }),
      a("tull", "Paint me and Tull.", [L.painter("Two of you up there? Then he's gonna want to look neater.")], { if: L.seen("nfl.across.after") }),
      a("tires", "Paint the tire place.", [L.painter("Tires are all circles, man. That's extra work.")], { if: L.seen("nfl.tires.job") }),
      a("leave", "Just leave it blank.", [L.painter("Blank's fine. Just know it's still gonna be a wall.")]),
    ],
  }),
  scene("stool.trunk", ch("end"), L.seen("nfl.drafted.camp"), {
    place: "home", title: "Your trunk", end: "done",
    lines: [{ who: "The rookie", t: "Why do you have a stool in your car?" }],
    choices: [
      a("mans", "It was some guy's.", [{ who: "The rookie", t: "Wait, is he dead?" }, see("Your phone buzzes. Crandall sent a picture of a finished roof.")]),
      a("take", "Take it inside.", [see("Monday it's sitting in front of your own locker. You know what that means.")]),
      a("leave", "Leave it in there.", [see("So it stays in the trunk, and it rattles on every turn."), you("It's fine where it is.")]),
    ],
  }),
];
