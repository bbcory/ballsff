/**
 * Career · Football, the new story: the friend after high school. Whichever way he went, he comes back into it, and what was said in the five
 * games is said again by somebody: every mark from `five.ts` is read here.
 */
import type { Moment, TaleLine, TaleNow, Test } from "../../tale/types";
import { friendIn } from "./friend";
import { all, any, calm, close, fact, has, him, lineWords, mark, mom, names, near, nearer, not, onTeam, pros, road, saw, says, see, silent, W, week, year } from "./read";

const office = says("Your coach");
const college: Test = (n) => W(n).stage === "college";
const pro: Test = (n) => W(n).stage === "pro";
const f = (n: TaleNow) => friendIn(W(n));
const playing: Test = (n) => !!f(n) && !f(n)!.done;
const talks = not(silent);
const beside: Test = (n) => college(n) && playing(n) && !!f(n)!.at.with;
/** The words for what he does on the field. */
const JOB: Record<string, string> = { QB: "quarterback", WR: "receiver", LB: "linebacker", S: "safety" };
const job = (n: TaleNow) => JOB[f(n)?.pos ?? ""] ?? "man";
const last = (n: TaleNow) => W(n).tale?.last;
const nextIs: Test = (n) => {
  const w = W(n), g = w.col?.run.games.find((x) => !x.res);
  return !!g && g.vs.ab === f(n)?.at.ab && !f(n)!.at.with && !w.col!.redshirt && w.col!.run.hurt <= 0;
};
/** The first of these that is true is said. */
const first = (group: string, ...lines: TaleLine[]) => lines.map((l) => ({ ...l, group }));
const echo = (m: string, l: TaleLine): TaleLine => ({ ...l, if: l.if ? all(has(m), l.if) : has(m) });
const undrafted: Test = (n) => W(n).stage === "pro" && !!f(n)?.draft && f(n)!.draft!.round === null;

export const FRIEND_LATER: Moment[] = [
  {
    id: "nfl.friend.scout-team", thread: "friend.college", kind: "talk", when: "between", stage: ["college"], place: "field", title: "Scout team",
    if: all(beside, (n) => year(n) === 0 && week(n) >= 2, saw("nfl.friend.same-bus"), calm()),
    lines: [
      see((n) => `Wednesday. The scout team dresses up as Saturday's opponent so the starters can practice on somebody. ${names(n).first} is wearing a red mesh jersey with some other guy's number on it.`),
      him((n) => `So this week I'm their best ${job(n)}. I looked him up. He's from Tulsa, and he really doesn't like you. I'm trying to get into it.`, { mood: "easy" }),
      echo("friend.bags", him("Oh, and I carried nine bags in this morning, and one was yours. What do you keep in there, rocks? It felt like rocks.")),
      ...first("dunn",
        echo("friend.named", him("You remember when you gave that coach my name? He must be so proud. I'm a guy from Tulsa now.")),
        echo("friend.took-credit", him("Hey, didn't you tell that coach you make everybody look good? Because I'm standing right here in a mesh shirt.")),
        him("You remember you told that coach to watch the tape? You think he's still watching it? It's been a while.", { if: has("friend.unsaid", "friend.kept-out") }),
      ),
    ],
    choices: [
      { id: "extra", t: "Run with me after practice. Every night.", lines: [him("Every night? I can't, man, I've got plans. I've got people to see."), see("He thinks about who that would be."), him("...Okay, what time?")], do: [...nearer(1), mark("friend.every-night")] },
      { id: "ask", t: "Go ask them for a real look.", lines: [him("What if they say no, though? Right now nobody's said no. I kind of like it here.")], do: [mark("friend.asked-for-a-look")] },
      { id: "good", t: "You're really good at being other people.", lines: [him("Wow. Okay. That's the meanest nice thing anybody's ever said to me.")], do: [...nearer(-1), mark("friend.other-people")] },
    ],
  },
  {
    id: "nfl.friend.across", thread: "friend.college", kind: "talk", when: "before-game", stage: ["college"], place: "field", title: "The wrong color",
    if: all(playing, road("away"), nextIs, talks),
    lines: [
      see((n) => `Warm-ups. ${names(n).first} is on the other sideline, in the wrong color. He saw you as soon as you came out, and now he's acting like he didn't.`),
      him("Don't talk to me, I'm doing my game face! I've been practicing it all week. Is it working?"),
      him("My mom made a shirt that's half you and half me. She cut up two perfectly good shirts. It looks terrible, don't tell her.", { mood: "easy" }),
      ...first("saturday",
        echo("friend.stayed", him("I looked for cones when I got here. No cones. I think we're safe.")),
        echo("friend.went", him("You gave that school a whole Saturday once, and I only get you for three hours. So I'm going to be really annoying.")),
      ),
    ],
    choices: [
      { id: "luck", t: "Good luck today. I mean it.", lines: [him("No, don't be nice to me! I can't hit anybody if you're nice to me!")], do: [...nearer(1), mark("friend.wished-luck")] },
      { id: "ruin", t: "I'm going to ruin your whole afternoon.", lines: [him("THERE he is! Okay, good. I was getting worried about you.", { mood: "easy" })], do: [...nearer(1), mark("friend.ruin")] },
      { id: "nod", t: "Just nod at him.", lines: [see("He nods back. He's never been quiet around you for that long, and he can only do it for about a second before he grins.")] },
    ],
  },
  {
    id: "nfl.friend.across-after", thread: "friend.college", kind: "talk", when: "after-game", stage: ["college"], place: "field", title: "After, in the middle",
    if: all(saw("nfl.friend.across"), (n) => last(n)?.vs === f(n)?.at.team && n.step - n.tale.seen["nfl.friend.across"]!.at <= 6),
    lines: [
      see("After the game, in the middle of the field. Both teams are shaking hands around you."),
      ...first("how",
        him((n) => `${lineWords(last(n)?.other)}! That was the best game I ever played, and we lost. Who do I even complain to?`, { if: (n) => !!last(n)?.won && !!lineWords(last(n)?.other), mood: "hurt" }),
        him("I did nothing out there. Nothing! And I had this whole speech ready for when we won. It was so good, too.", { if: (n) => !!last(n)?.won, mood: "hurt" }),
        him("So who won? No, I want to hear you say it. Say it slow. I've been waiting since August.", { mood: "proud" }),
      ),
      ...first("echo",
        echo("friend.wished-luck", him("You know I heard \"good luck\" in my head the whole game? I think you did that on purpose.")),
        echo("friend.ruin", him("You said you'd ruin my afternoon. It was okay, honestly. I've had worse ones, and you were there for most of them.")),
        him("And what was that nod? I had a whole thing planned for whatever you'd say, and you nodded!"),
      ),
    ],
    choices: [
      { id: "good", t: "You were good today, man.", lines: [him("I know! I was telling everybody while I was doing it. The ref asked me to stop.", { mood: "proud" })], do: [...nearer(1)] },
      { id: "wrist", t: "What did you write on your wrist?", lines: [see("He shows you. There are five things in marker, and the last one is your number with an empty box next to it. Then he puts the hand in his pocket.")], do: [...nearer(1), mark("friend.saw-the-wrist")] },
      { id: "bus", t: "I've got to catch my bus.", lines: [him("Yeah. No, go. I've got a bus too.")], do: [...nearer(-1)] },
    ],
  },
  {
    id: "nfl.friend.brakes", thread: "friend.college", kind: "phone", when: "between", stage: ["college"], title: (n) => names(n).mom,
    if: all(silent, saw("nfl.friend.read", 8), has("friend.left", "friend.stopped"), calm()),
    lines: [
      ...first("news",
        echo("friend.left", mom("HE FIXES BRAKES NOW. HE IS VERY GOOD. HE DOES NOT TALK THE WHOLE TIME. IT SCARES ME")),
        mom("HE ASKED ME WHAT TIME YOUR GAME IS. I SAID CALL HIM AND ASK. HE SAID NEVER MIND"),
      ),
      ...first("why",
        echo("friend.took-credit", mom("HE TOLD ME WHAT YOU SAID TO THAT COACH. I AM NOT ANGRY WITH YOU. I WAS FOR A WEEK")),
        echo("friend.made-it-yours", mom("HE TOLD ME WHAT YOU SAID ON THE BENCH THAT NIGHT. HE SAYS YOU WERE RIGHT. I SAID THAT DOES NOT MAKE IT NICE")),
        echo("friend.new-kid", mom((n) => `WHO IS ${names(n).tre.first.toUpperCase()}. HE KEEPS TELLING THE DOG HOW FAST ${names(n).tre.first.toUpperCase()} IS`)),
        echo("friend.went", mom("THERE IS AN ORANGE CONE IN MY YARD AND HE WILL NOT LET ME MOVE IT. DO YOU KNOW WHY")),
      ),
      mom("I ALWAYS COOK TOO MUCH ON SUNDAYS. YOU KNOW WHERE WE LIVE"),
    ],
    choices: [
      { id: "letter", t: "Write him a real letter. On paper.", lines: [see("You write it four times, and then you mail the second one."), mom("YOUR LETTER CAME. HE TOOK IT OUTSIDE AN HOUR AGO AND HE IS STILL OUT THERE")], do: [...nearer(2), { silent: "friend", is: false }, mark("friend.letter")] },
      { id: "drive", t: "Drive there tomorrow. Miss a practice.", lines: [see("You leave before it's light out and don't tell anybody where you're going.")], do: [...nearer(3), { trust: -3 }, { silent: "friend", is: false }, mark("friend.drove")] },
      { id: "wait", t: "Tell him I'm here when he wants to talk.", lines: [mom("I READ IT TO HIM. HE SAID OK. THEN HE WENT AND WASHED THE CAR. IT WAS CLEAN")], do: [mark("friend.left-it")] },
    ],
  },
  {
    id: "nfl.friend.the-shop", thread: "friend.college", kind: "talk", when: "event", stage: ["college"], place: "training", title: "Four hours",
    if: has("friend.drove"),
    lines: [
      see("The door of the shop is open. There's a truck, and two shoes sticking out from under it. You'd know those shoes anywhere."),
      him("Sorry, we're closed!"),
      see("You don't say anything. He looks at your shoes for a while."),
      him("...Can you hand me the nine-sixteenths? It's the one by your foot."),
    ],
  },
  {
    id: "nfl.friend.reply", thread: "friend.college", kind: "phone", when: "between", stage: ["college", "predraft", "pro"], title: (n) => names(n).first,
    if: all(talks, any(all(has("friend.letter"), saw("nfl.friend.brakes", 5)), all(has("friend.drove"), saw("nfl.friend.brakes", 5)))),
    lines: [
      ...first("which",
        echo("friend.letter", him("hey. i got your letter")),
        him("hey. you left your jacket here"),
      ),
      ...first("which2",
        echo("friend.letter", him("you spelled receive wrong. my mom framed the envelope. i don't know why the envelope")),
        him("i'm wearing it right now. i think it's mine now. but i wanted you to know it's ok"),
      ),
      him("anyway i have like nine months of stuff i didn't tell you. are you busy?? it's kind of a lot", { mood: "easy" }),
    ],
  },
  {
    id: "nfl.friend.benched", thread: "friend.setback", kind: "phone", when: "between", stage: ["college", "pro"], title: (n) => names(n).first,
    if: all(talks, fact("benched", 5), saw("nfl.friend.the-table")),
    lines: [
      him("hey i heard. that's so dumb. are you ok"),
      ...first("echo",
        echo("friend.went-to-bat", him("you went into coach's office for me that one time. i'd do it for you but your place has a gate and a guy")),
        echo("friend.stayed-late", him("are you out there throwing by yourself? tell me which field. i'll come stand there till they turn the lights off")),
        echo("friend.new-kid", him("well. the new guy is fast though")),
        him("i've never been benched so i have no advice. ok that's a lie i've been benched so much. i have SO much advice"),
      ),
      see("It takes you a second to remember that you once said that to him.", { if: has("friend.new-kid") }),
    ],
    choices: [
      { id: "come", t: "Can you come up this weekend?", lines: [him("i'm already in the car. i left when i heard")], do: [...nearer(1)] },
      { id: "fine", t: "I'm fine.", lines: [him("ok. you don't sound fine but ok. i'm up late if you want")] },
      { id: "sorry", t: "I shouldn't have said that to you back then.", if: has("friend.new-kid"), lines: [him("it was true though. that's why it bugged me so much"), him("thank you. you know that took you like two years. i was counting")], do: [...nearer(3)] },
    ],
  },
  {
    id: "nfl.friend.the-box", thread: "friend.stops", kind: "talk", when: "between", stage: ["college"], place: "locker", title: "Turn in your stuff",
    if: all(playing, talks, road("came", "bags", "away"), (n) => year(n) >= 2 && (f(n)!.ovr ?? 50) < 60 && (week(n) >= 6 || W(n).col?.phase !== "season"), calm()),
    do: [{ world: "friend.done", value: "Turned in his stuff before his last season was over" }],
    lines: [
      see((n) => `${names(n).first} has a cardboard box with him. There are cleats in it, a towel he was supposed to give back, and eleven rolls of white tape.`, { if: beside }),
      see((n) => `${names(n).first} drove four hours to show you a cardboard box. There are cleats in it, a towel he was supposed to give back, and eleven rolls of white tape.`, { if: not(beside) }),
      him("So I turned in my stuff today. They were really nice about it. They did that voice, you know? Like at the dentist."),
      ...first("echo",
        echo("friend.every-night", him("At least we ran every night. Nobody can say I didn't try. My legs still hurt from it, actually.")),
        echo("friend.asked-for-a-look", him("I did what you said, I asked them for a real look. And they gave me one! It just wasn't... yeah. They looked.")),
        echo("friend.other-people", him("You said I was good at being other people. So I guess I'll go find out who else I can be. I hope there's a guy with a dental plan.")),
        echo("friend.saw-the-wrist", him("You saw that box on my wrist, next to your number. I was going to check it off when I beat you. I never got to.")),
      ),
      him("One of us was going to have to stop first. I'm glad it was me, I'd be so bad at watching you do this.", { mood: "hurt" }),
    ],
    choices: [
      { id: "tape", t: "Leave me a roll of that tape.", lines: [see((n) => `He tears off a strip, puts it around your wrist and writes ${names(n).last} on it. He goes over the ${names(n).key} twice so it's darker.`)], do: [...nearer(2), mark("friend.tape")] },
      { id: "side", t: "I still need somebody on my side.", lines: [him("To do what, carry your bag? I've carried your bag. I'm asking for a raise.")], do: [...nearer(1), mark("friend.my-side")] },
      { id: "smaller", t: "You could still play somewhere smaller.", lines: [him("Yeah, maybe. You know who says that, though? Guys who still have a locker.")], do: [...nearer(-1)] },
    ],
  },
  {
    id: "nfl.friend.draft-call", thread: "friend.pro", kind: "phone", when: "event", stage: ["pro"], title: (n) => names(n).first,
    if: all(pro, talks, (n) => pros(n) === 0, any(fact("draft.pick", 6), fact("draft.undrafted", 6))),
    lines: [
      him((n) => `ROUND ${n.save.facts.find((x) => x.k === "draft.round")?.v}! PICK ${n.save.facts.find((x) => x.k === "draft.pick")?.v}! i did the announcer voice! i got up on the couch and did the whole voice`, { if: fact("draft.pick", 6), group: "pick", mood: "proud" }),
      him("ok so they didn't call your name. so what. they didn't call mine for college either and i just showed up with your bags", { if: has("friend.bags"), group: "pick" }),
      him("ok so they didn't call your name. so what. you're going to walk in there and they'll feel so stupid", { group: "pick" }),
      ...first("echo",
        echo("friend.glad", him("ok go tell your family first, then call me back. you told me to do that once and it was good advice")),
        echo("friend.saw-it-coming", him("i TOLD you it was a slow plan. i never said it was a plan for me")),
        echo("friend.made-it-yours", him("you said those coaches only saw me because they came for you. so who'd they come for tonight?? i'm so happy for you. i'm still a little mad")),
        him("you were number one on my draft board. my draft board is a pizza box but still"),
      ),
      ...first("his",
        him((n) => `also, um. in case anybody asks. the ${f(n)!.at.team}${f(n)!.draft?.round ? `, round ${f(n)!.draft!.round}` : ""}. ME. they even said my name right!!`, { if: (n) => playing(n) && f(n)!.at.stage === "pro", mood: "proud" }),
        him("nobody called over here. it's ok. i had the ringer all the way up so at least i know i didn't miss it", { if: undrafted, mood: "hurt" }),
      ),
    ],
    choices: [
      { id: "first", t: "You're the first person I've talked to.", lines: [him("well yeah. i called YOU. i've been calling for ten minutes")], do: [...nearer(1)] },
      { id: "come", t: "Come out there with me.", lines: [him("are you serious?? do you have furniture? i don't have any furniture")], do: [...nearer(2), mark("friend.came-out")] },
      { id: "sleep", t: "Go to sleep, man.", lines: [him("i can't. i'm still standing on the couch")] },
    ],
  },
  {
    id: "nfl.friend.the-trunk", thread: "friend.stops", kind: "phone", when: "between", stage: ["pro"], title: (n) => names(n).first,
    if: all(pro, onTeam, talks, (n) => pros(n) >= 1 && f(n)?.at.stage === "pro" && (!!f(n)!.done || f(n)!.line === "Out of the league"), calm()),
    lines: [
      see("He's calling from a parking lot. You can hear him slam a trunk, and then slam it again."),
      him("so they let me go. they took the playbook back and i'd drawn all over mine. there was a really good horse in there"),
      him("and there's already a guy with my number. he was four lockers down when i was packing. he said sorry! it's not even his fault, i felt bad for him", { mood: "hurt" }),
      him("you've still got your playbook though, right? draw a horse in it for me"),
    ],
    choices: [
      { id: "stay", t: "Come stay at my place. As long as you want.", lines: [him("i'm going to talk the entire time, you know that"), him("like at breakfast. through movies. i just want to be fair to you")], do: [...nearer(2), mark("friend.stayed-at-yours")] },
      { id: "call", t: "Somebody will call you.", lines: [him("somebody did. it was my mom. it was four times")] },
      { id: "guy", t: "What's he like? The guy with your number?", lines: [him("he's really good. ugh. why would you ask me that"), him("no i'm glad you asked. everybody else just says are you ok in that voice")], do: [...nearer(1), mark("friend.asked-the-question")] },
    ],
  },
  {
    id: "nfl.friend.delivered", thread: "friend.quiet", kind: "phone", when: "between", stage: ["pro"], title: (n) => names(n).first,
    if: all(pro, onTeam, talks, (n) => pros(n) >= 2, calm(5)),
    do: [{ silent: "friend", is: true }],
    lines: [
      see("You've sent him three messages in a row. A score, a picture of a sandwich, and a question mark."),
      see("They all say Delivered. None of them say Read. It's been nine days."),
      see((n) => `${names(n).mom} always writes you on Sundays. She has missed two of them.`),
      see((n) => `You've known ${names(n).first} since you were nine, and he's never been quiet this long.`, { if: not(has("friend.stopped", "friend.left")), group: "since" }),
      see("The last time he went quiet, it was because of you. You try to think of what you've said to him since the summer.", { group: "since" }),
    ],
    choices: [
      { id: "go", t: "Get on a plane tonight.", lines: [see("There's one seat left, in the middle, all the way in the back. You take it.")], do: [...nearer(2), { trust: -4 }, mark("friend.got-on-a-plane")] },
      { id: "write", t: "Keep writing him every day.", lines: [see("You send him scores, the weather, a dog you saw. They all say Delivered.")], do: [...nearer(1), mark("friend.kept-writing")] },
      { id: "fine", t: "\"Fine. Be like that.\"", lines: [see("A minute later it says Read.")], do: [...nearer(-2), mark("friend.be-like-that")] },
    ],
  },
  {
    id: "nfl.friend.the-back-door", thread: "friend.quiet", kind: "talk", when: "event", stage: ["pro"], place: "home", title: "The back door",
    if: has("friend.got-on-a-plane"),
    lines: [
      see("Nobody comes to the front door, so you go around back. He's sitting in the kitchen with the light on."),
      him("Hey. You came. Don't ring the bell, okay? She finally fell asleep."),
      see("He pushes a chair out for you with his foot. You sit there with him until it gets light."),
    ],
  },
  {
    id: "nfl.friend.gerald", thread: "friend.quiet", kind: "talk", when: "between", stage: ["pro", "retired"], place: "home", title: "Sunday",
    if: all(saw("nfl.friend.delivered", 4), has("friend.got-on-a-plane", "friend.kept-writing", "friend.be-like-that")),
    do: [{ silent: "friend", is: false }],
    lines: [
      see((n) => `The ${names(n).last} kitchen. There are pill boxes on the counter, one for each day, and somebody has drawn a face on every one.`),
      him("So my mom was sick. She's okay now. She yelled at me twice this morning, so she's okay."),
      him("She made me swear I wouldn't tell you. She said you'd drop everything and come, and you had a game."),
      ...first("echo",
        echo("friend.got-on-a-plane", him("And then you dropped everything and came, and you had a game! She was so mad at you that she finally ate something.", { mood: "proud" })),
        echo("friend.kept-writing", him("I read all your messages. I read them to her, too. She likes the dog. She says his name's Gerald, and I'm not allowed to argue.", { mood: "easy" })),
        him("I saw that last one you sent. I'd have been mad at me too.", { mood: "hurt" }),
      ),
      him("I always do this. I wait too long to tell you something, and then it's too weird to tell you. I did it to you before.", { if: has("friend.stopped", "friend.left") }),
      mom("IS HE EATING?"),
      see("That came from two rooms away."),
    ],
    choices: [
      { id: "tell", t: "You should have told me.", lines: [him("I know. I wrote it all out, and it said Not Sent, and I just... looked at it. For a week.")], do: [...nearer(1)] },
      { id: "well", t: "Is she really okay?", lines: [him("She told the doctor he parked badly. And then she made him go move it.")], do: [...nearer(1)] },
      { id: "sorry", t: "I'm sorry about that last one.", if: has("friend.be-like-that"), lines: [him("It's okay. I read it to her too, sorry. She said you're a good boy with a big mouth, and I'm one to talk.")], do: [...nearer(3)] },
    ],
  },
  {
    id: "nfl.friend.cones", thread: "friend.coach", kind: "talk", when: "between", stage: ["pro"], place: "field", title: "The old field",
    if: all(pro, onTeam, (n) => !!f(n)?.done && pros(n) >= 3, any(talks, (n) => pros(n) >= 5), not(all(saw("nfl.friend.delivered"), not(saw("nfl.friend.gerald")))), calm(4)),
    do: [{ silent: "friend", is: false }, { world: "friend.done", value: "Coaches at your old high school" }],
    lines: [
      see((n) => `Your old high school field, on your week off. There are new lights. You could hear ${names(n).first} from the road, and he hasn't stopped talking since. He coaches here now.`),
      him("They pay me to talk! For real, that's the job! I'd have done it for free, don't tell them.", { mood: "easy" }),
      him("You know all that time I didn't answer you? I kept writing you one. It got so long that I was too embarrassed to send it.", { if: all(has("friend.left-it"), not(has("friend.letter", "friend.drove"))) }),
      ...first("cones",
        echo("friend.stayed", him("See those cones? They're the ones from that Saturday, the guy left them here. I use them every day. I still don't like them.")),
        echo("friend.went", him("There's a kid who lives an hour from anything, and nobody goes to see him. So I drove out there with my own cones, and I stayed for his whole workout.")),
      ),
      ...first("rule",
        echo("friend.named", him("I tell them one thing. If a coach asks who else is good, you give him a name. You did that for me once, and I never forgot it.")),
        echo("friend.took-credit", him("I tell them one thing. If a coach asks who else is good, you give him a name. I didn't get that when it was my turn, so I'm kind of loud about it.", { mood: "hurt" })),
        him("I tell them one thing. If a coach asks who else is good, you give him a name. Don't tell him to go watch the tape. Nobody watches the tape."),
      ),
      him((n) => `You remember ${names(n).tre.first}? He's my assistant! He's gotten so slow. I tell him that every day, it makes me really happy.`, { if: has("friend.went-to-bat", "friend.stayed-late", "friend.new-kid"), mood: "easy" }),
      him("They've got a workout on Saturday. You wouldn't have to do anything, just stand there. They'll all run faster if you're standing there."),
      office("We have an optional practice Saturday, by the way. You don't have to come. I'm just telling you everybody else is."),
    ],
    choices: [
      { id: "stay", t: "I'll be there Saturday.", lines: [see("You stand there, and they do run faster. One kid asks you to sign a cone. \"Finish your set first!\" your friend yells.")], do: [...nearer(2), { trust: -2 }, mark("friend.saturday-again")] },
      { id: "shoes", t: "I'll send them all new shoes.", lines: [him("Oh. Yeah, okay. They've got shoes. But thanks, they'll like that.")], do: [{ followers: 2 }, mark("friend.shoes")] },
      { id: "thing", t: "I can't, I've got a thing.", lines: [him("Okay. No, that's okay, you're busy. I'll tell them you said hi.")], do: [...nearer(-2), mark("friend.had-a-thing")] },
    ],
  },
  {
    id: "nfl.friend.the-question", thread: "friend.name", kind: "talk", when: "between", stage: ["pro"], place: "press", title: "The question",
    if: all(pro, onTeam, (n) => pros(n) >= 1, any(fact("allstar", 12), fact("allpro", 12), fact("title", 12), fact("award", 12), (n) => pros(n) >= 4), calm(4)),
    lines: [
      see("A small press room. The reporter has asked everything on her list, and then she thinks of one more."),
      says("The reporter")("This isn't for the game story. Who was your favorite person to play with? Not just here. Ever."),
      see("You think of high school, and a guy with white tape on his wrist."),
    ],
    choices: [
      {
        id: "name", t: "Say his name, and spell it for her.",
        lines: [
          { who: "you", t: (n) => `${names(n).last}. ${names(n).spell}. People always get it wrong.` },
          see("She writes it down, and she gets it right."),
          see("Your phone goes off before you're even out of the room."),
          mom("HE SAW IT. HE RAN OUT IN THE YARD. HE IS TELLING THE NEIGHBOR AND THE NEIGHBOR HAS TO GO TO WORK", { if: silent, group: "back" }),
          him("you said it AGAIN. you only owed me one! that's two!", { if: all(talks, promised(), has("friend.named")), group: "back", mood: "proud" }),
          him("you said it!! you told me you would and then you didn't and i figured you forgot. you're so late. i don't even care", { if: all(talks, promised()), group: "back", mood: "proud" }),
          him("you told me to make them ask. and they asked!! they asked YOU, but still", { if: all(talks, has("friend.told-to-earn")), group: "back", mood: "proud" }),
          him("you never gave me a real answer that day, you made the bathroom joke. was that the answer? just now?", { if: all(talks, has("friend.joked")), group: "back", mood: "proud" }),
        ],
        do: [...nearer(2), mark("friend.said-it")],
      },
      { id: "everyone", t: "I've had good teammates everywhere.", lines: [him("good answer. very professional. i was watching, that's all", { if: talks }), see("She waits a second, in case there's more. Then she closes her notebook.", { if: silent })], do: [...nearer(-1)] },
      { id: "backwards", t: "I used to say I made people look good. It was him.", if: has("friend.took-credit"), lines: [see("She asks who you mean, so you tell her. It takes a while."), him("i'm fine. i'm in the yard. i'm not crying, i'm telling the neighbor about it", { if: talks })], do: [...nearer(4), mark("friend.other-way-round")] },
    ],
  },

  // ---- the end: one of three
  {
    id: "nfl.friend.end-beside", thread: "friend.end", kind: "moment", when: "event", stage: ["retired"], place: "home", title: "Alphabetical", end: "beside",
    if: all((n) => close(n) >= 7, talks),
    lines: [
      see("Your first morning with nothing to do. He's already on your porch, and you can hear him talking. There's nobody else out there."),
      him("Finally, you're up! I made a list. Five things we're doing now that you're free. It's alphabetical."),
      ...first("tape",
        echo("friend.tape", see("He writes it out on white tape. It's the last of those eleven rolls, he's been saving it.")),
        see("He writes it out on white tape, and he sticks it on your wrist."),
      ),
      ...first("last",
        echo("friend.my-side", see("Number three on the list is \"Get paid for carrying bags.\"")),
        echo("friend.other-way-round", see("Number three on the list is \"Make somebody look good.\"")),
        echo("friend.came-out", see("Number three on the list is \"Give back the furniture.\"")),
        echo("friend.saturday-again", see("Number three on the list is \"Saturday.\"")),
        see("Number three on the list is \"Sleep in.\" He has already crossed it off."),
      ),
      him("I kept everything, you know. Every score, since we were nine. I figured one of us should, and you were busy.", { mood: "proud" }),
      mom("YOU ARE BOTH EATING HERE SUNDAY. BRING THE LIST"),
    ],
  },
  {
    id: "nfl.friend.end-sundays", thread: "friend.end", kind: "phone", when: "event", stage: ["retired"], title: (n) => names(n).first, end: "sundays",
    if: all((n) => close(n) >= 3 && close(n) < 7, talks),
    lines: [
      him("so that's it huh. you're done done"),
      him((n) => `${pros(n)} season${pros(n) === 1 ? "" : "s"}! i wrote them all down on tape. i have so much tape`),
      ...first("last",
        echo("friend.said-it", him("a kid at the store asked if you're the guy who spelled my name in the paper. i said yep. i said he's a great speller")),
        echo("friend.had-a-thing", him("so do you still have a thing on saturdays or are you free now")),
        echo("friend.stayed-at-yours", him("is my chair still at your place? i don't need it back. i just want to know if you ever sit in it")),
        echo("friend.asked-the-question", him("remember the guy who got my number? he retired too. i sent him a card. he had no idea who i was but he wrote back!")),
        echo("friend.shoes", him("the kids wore those shoes out by the way. i never said thank you. so thank you")),
        him("what are you going to do on saturdays? i can help. i'm really good at saturdays"),
      ),
      mom("COME SUNDAY AT TWO. DO NOT BRING ANYTHING. I MEAN IT"),
    ],
  },
  {
    id: "nfl.friend.end-read", thread: "friend.end", kind: "phone", when: "event", stage: ["retired"], title: (n) => names(n).first, end: "read",
    if: any((n) => close(n) < 3, silent),
    lines: [
      { who: "you", t: "hey. that was my last one" },
      // ("Under it, a little later: Read." is said once in a career: he may have had it on the first college game day.)
      ...first("under", see("It says he has seen it.", { if: saw("nfl.friend.read") }), see("Under it, a little later: Read.")),
      see("Then the three dots come up. They go away and come back. You put the phone down and make coffee, and when you look again they're gone."),
      ...first("last",
        echo("friend.took-credit", see("You think about what you told that coach in high school, that you make everybody look good.")),
        echo("friend.went", see("There's an old picture of you in a drawer, in some school's colors, on their field. It's from the Saturday you went there. You never played for them.", { if: (n) => W(n).tale?.sat !== W(n).col?.ab && !W(n).hist.some((h) => h.ab === W(n).tale?.sat) })),
        see("There's still a strip of white tape inside your old locker door. You leave it there."),
      ),
      mom("HE STILL HAS YOUR NUMBER WRITTEN DOWN BY THE PHONE. I THOUGHT SOMEBODY SHOULD TELL YOU"),
    ],
  },
];

function promised(): Test {
  return has("friend.promised");
}
