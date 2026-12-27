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
      see((n) => `Wednesday. The scout team pretends to be Saturday's opponent so the starters have somebody to practice on. ${names(n).first} has on a red mesh jersey with a stranger's number on it.`),
      him((n) => `This week I'm their best ${job(n)}. I've been doing research. He's from Tulsa. He hates me.`, { mood: "easy" }),
      echo("friend.bags", him("I also carried nine bags this morning. One of them was yours. What's in it? Is it rocks? It's rocks.")),
      ...first("dunn",
        echo("friend.named", him("You told a man my name once, on a field. It took you two seconds. Look at me now. I'm a stranger from Tulsa.")),
        echo("friend.took-credit", him("You told a man you make everybody look good. I'm right here. Any time you're ready.")),
        him("You told a man to watch the tape. I think about that. I think he might still be watching it.", { if: has("friend.unsaid", "friend.kept-out") }),
      ),
    ],
    choices: [
      { id: "extra", t: "Run with me after. Every night.", lines: [him("Every night? I have a social life."), see("He doesn't."), him("What time.")], do: [...nearer(1), mark("friend.every-night")] },
      { id: "ask", t: "Ask them for a real look.", lines: [him("If I ask, they answer. That's the trouble with asking.")], do: [mark("friend.asked-for-a-look")] },
      { id: "good", t: "You're good at being other people.", lines: [him("That's the worst nice thing anybody's ever said to me.")], do: [...nearer(-1), mark("friend.other-people")] },
    ],
  },
  {
    id: "nfl.friend.across", thread: "friend.college", kind: "talk", when: "before-game", stage: ["college"], place: "field", title: "The wrong color",
    if: all(playing, road("away"), nextIs, talks),
    lines: [
      see((n) => `Warm-ups. ${names(n).first} is on the other sideline in the wrong color. He has seen you. He is pretending, with his whole body, that he hasn't.`),
      him("Don't look at me. I've got a game face. It took me all week."),
      him("My mom's wearing half of each. She cut up two shirts. She ruined two shirts.", { mood: "easy" }),
      ...first("saturday",
        echo("friend.stayed", him("No cones today. I checked.")),
        echo("friend.went", him("That school got you for a whole Saturday once. I only get you for three hours. I'm going to use them.")),
      ),
    ],
    choices: [
      { id: "luck", t: "Good luck. I mean it.", lines: [him("Don't you dare. That's how they get you.")], do: [...nearer(1), mark("friend.wished-luck")] },
      { id: "ruin", t: "I'm going to ruin your afternoon.", lines: [him("THERE he is.", { mood: "easy" })], do: [...nearer(1), mark("friend.ruin")] },
      { id: "nod", t: "Say nothing. Nod.", lines: [see("He nods back. It's the shortest conversation the two of you have ever had, and he looks pleased with it for about a second.")] },
    ],
  },
  {
    id: "nfl.friend.across-after", thread: "friend.college", kind: "talk", when: "after-game", stage: ["college"], place: "field", title: "After, in the middle",
    if: all(saw("nfl.friend.across"), (n) => last(n)?.vs === f(n)?.at.team && n.step - n.tale.seen["nfl.friend.across"]!.at <= 6),
    lines: [
      see("The middle of the field, helmets off, both teams going the other way around you."),
      ...first("how",
        him((n) => `${lineWords(last(n)?.other)}. And I lost. So that's what numbers are for.`, { if: (n) => !!last(n)?.won && !!lineWords(last(n)?.other), mood: "hurt" }),
        him("Nothing. I did nothing. I had a speech ready for this. It was for the other way round.", { if: (n) => !!last(n)?.won, mood: "hurt" }),
        him("Say it. Say who won. I've had it on my wrist since August.", { mood: "proud" }),
      ),
      ...first("echo",
        echo("friend.wished-luck", him("You wished me luck. I heard it the whole game. That was very well done.")),
        echo("friend.ruin", him("You said you'd ruin my afternoon. I've had worse afternoons. I've had one with half a coach in it.")),
        him("You nodded at me. I had nothing to work with. I had to be angry at a nod."),
      ),
    ],
    choices: [
      { id: "good", t: "You were good today.", lines: [him("I know. I narrated it.", { mood: "proud" })], do: [...nearer(1)] },
      { id: "wrist", t: "Let me see the wrist.", lines: [see("Five things, in marker. The last one is your number, with a small box beside it. The box isn't ticked. He puts the hand in his pocket.")], do: [...nearer(1), mark("friend.saw-the-wrist")] },
      { id: "bus", t: "I've got a bus.", lines: [him("Everybody's got a bus.")], do: [...nearer(-1)] },
    ],
  },
  {
    id: "nfl.friend.brakes", thread: "friend.college", kind: "phone", when: "between", stage: ["college"], title: (n) => names(n).mom,
    if: all(silent, saw("nfl.friend.read", 8), has("friend.left", "friend.stopped"), calm()),
    lines: [
      ...first("news",
        echo("friend.left", mom("HE FIXES BRAKES NOW. HE IS GOOD AT IT. HE DOES NOT TALK WHILE HE DOES IT")),
        mom("HE ASKED ME WHAT TIME YOU PLAY. I SAID ASK HIM YOURSELF. HE SAID HE WAS ONLY ASKING THE TIME"),
      ),
      ...first("why",
        echo("friend.took-credit", mom("HE TOLD ME WHAT YOU SAID TO THAT COACH. I AM NOT ANGRY. I AM TELLING YOU I KNOW")),
        echo("friend.made-it-yours", mom("HE TOLD ME WHAT YOU SAID ON THE BENCH THAT NIGHT. HE SAID YOU WERE RIGHT. I SAID SO WHAT")),
        echo("friend.new-kid", mom((n) => `WHO IS ${names(n).tre.first.toUpperCase()}. HE SAYS ${names(n).tre.first.toUpperCase()} IS FAST. HE SAYS IT TO THE DOG`)),
        echo("friend.went", mom("THERE IS A CONE IN MY YARD. ONE CONE. I AM NOT ALLOWED TO MOVE IT")),
      ),
      mom("I MAKE TOO MUCH FOOD ON SUNDAYS. I AM ONLY SAYING"),
    ],
    choices: [
      { id: "letter", t: "Write him a letter. On paper.", lines: [see("You write it four times. You send the second one."), mom("IT CAME. HE TOOK IT OUTSIDE. HE HAS BEEN OUTSIDE FOR AN HOUR")], do: [...nearer(2), { silent: "friend", is: false }, mark("friend.letter")] },
      { id: "drive", t: "Drive there. Miss a practice.", lines: [see("You leave before it's light. You don't tell anybody where you're going.")], do: [...nearer(3), { trust: -3 }, { silent: "friend", is: false }, mark("friend.drove")] },
      { id: "wait", t: "Tell him I'm here when he wants.", lines: [mom("HE HEARD. HE IS PRETENDING HE DID NOT")], do: [mark("friend.left-it")] },
    ],
  },
  {
    id: "nfl.friend.the-shop", thread: "friend.college", kind: "talk", when: "event", stage: ["college"], place: "training", title: "Four hours",
    if: has("friend.drove"),
    lines: [
      see("The shop door is up. There's a truck, and two shoes sticking out from under it. You know the shoes."),
      him("We're closed."),
      see("Nothing, for a while."),
      him("Hand me the nine-sixteenths."),
    ],
  },
  {
    id: "nfl.friend.reply", thread: "friend.college", kind: "phone", when: "between", stage: ["college", "predraft", "pro"], title: (n) => names(n).first,
    if: all(talks, any(all(has("friend.letter"), saw("nfl.friend.brakes", 5)), all(has("friend.drove"), saw("nfl.friend.brakes", 5)))),
    lines: [
      ...first("which",
        echo("friend.letter", him("got your letter")),
        him("you left your jacket here"),
      ),
      ...first("which2",
        echo("friend.letter", him("you spelled receive wrong. my mom framed the envelope. not the letter. the envelope")),
        him("i'm wearing it. it's mine. i'm just letting you know it's safe"),
      ),
      him("anyway. i had some things saved up to say. it's about nine months of things. do you have a minute", { mood: "easy" }),
    ],
  },
  {
    id: "nfl.friend.benched", thread: "friend.setback", kind: "phone", when: "between", stage: ["college", "pro"], title: (n) => names(n).first,
    if: all(talks, fact("benched", 5), saw("nfl.friend.the-table")),
    lines: [
      him("heard"),
      ...first("echo",
        echo("friend.went-to-bat", him("you walked into coach's office for me once. i can't walk into yours. they have a gate")),
        echo("friend.stayed-late", him("which field are you on. i'll come and stand there till they turn the lights off")),
        echo("friend.new-kid", him("he's fast though")),
        him("i've never been benched so i don't have any advice. that's a lie. i have so much advice"),
      ),
      see("It takes you a second to remember who said that first.", { if: has("friend.new-kid") }),
    ],
    choices: [
      { id: "come", t: "Come up this weekend.", lines: [him("i'm already in the car. i've been in the car since it happened")], do: [...nearer(1)] },
      { id: "fine", t: "I'm fine.", lines: [him("ok. have a very full day of it")] },
      { id: "sorry", t: "I shouldn't have said that. Back then.", if: has("friend.new-kid"), lines: [him("it was true. that was the trouble with it"), him("thanks though. that took you a while. i counted")], do: [...nearer(3)] },
    ],
  },
  {
    id: "nfl.friend.the-box", thread: "friend.stops", kind: "talk", when: "between", stage: ["college"], place: "locker", title: "Turn in your stuff",
    if: all(playing, talks, road("came", "bags", "away"), (n) => year(n) >= 2 && (f(n)!.ovr ?? 50) < 60 && (week(n) >= 6 || W(n).col?.phase !== "season"), calm()),
    do: [{ world: "friend.done", value: "Turned in his stuff before his last season was over" }],
    lines: [
      see((n) => `${names(n).first} has a cardboard box. In it: cleats, a towel he was supposed to give back, and eleven rolls of white tape.`, { if: beside }),
      see((n) => `${names(n).first} has driven four hours to show you a cardboard box. In it: cleats, a towel he was supposed to give back, and eleven rolls of white tape.`, { if: not(beside) }),
      him("They were nice about it. They did the nice voice. There's a nice voice."),
      ...first("echo",
        echo("friend.every-night", him("You ran with me every night. Nobody gets to say I didn't get my reps.")),
        echo("friend.asked-for-a-look", him("I asked them for a real look. I got one. They looked.")),
        echo("friend.other-people", him("You said I was good at being other people. So I'm going to go and be some.")),
        echo("friend.saw-the-wrist", him("I never ticked the box. You saw it. The one next to your number.")),
      ),
      him("One of us had to stop first. I'd rather it was the one who talks.", { mood: "hurt" }),
    ],
    choices: [
      { id: "tape", t: "Keep a roll for me.", lines: [see((n) => `He tears off a strip, puts it round your wrist and writes one word on it. ${names(n).last}. He does the ${names(n).key} twice, so it's darker.`)], do: [...nearer(2), mark("friend.tape")] },
      { id: "side", t: "I'm going to need somebody on my side of it.", lines: [him("Doing what? I've carried the bags. I've seen the bags.")], do: [...nearer(1), mark("friend.my-side")] },
      { id: "smaller", t: "You could still play. Somewhere smaller.", lines: [him("That's what people say when they get to keep going.")], do: [...nearer(-1)] },
    ],
  },
  {
    id: "nfl.friend.draft-call", thread: "friend.pro", kind: "phone", when: "event", stage: ["pro"], title: (n) => names(n).first,
    if: all(pro, talks, (n) => pros(n) === 0, any(fact("draft.pick", 6), fact("draft.undrafted", 6))),
    lines: [
      him((n) => `ROUND ${n.save.facts.find((x) => x.k === "draft.round")?.v}. PICK ${n.save.facts.find((x) => x.k === "draft.pick")?.v}. i did the voice. i stood on the couch and did the voice`, { if: fact("draft.pick", 6), group: "pick", mood: "proud" }),
      him("it's only names on a card. people get in without a card. i got into a whole college without one", { if: has("friend.bags"), group: "pick" }),
      him("it's only names on a card. people get in without a card", { group: "pick" }),
      ...first("echo",
        echo("friend.glad", him("go and tell your dad. tell him first, then call me. somebody told me that once")),
        echo("friend.saw-it-coming", him("slow plan. i told you it was a plan. i didn't say whose")),
        echo("friend.made-it-yours", him("you told me once they only saw me because they came for you. so who did they come for tonight. i'm asking. i'm happy. i'm also asking")),
        him("you were number one on my board. my board is a pizza box"),
      ),
      ...first("his",
        him((n) => `also. in case anybody asks. the ${f(n)!.at.team}${f(n)!.draft?.round ? `, round ${f(n)!.draft!.round}` : ""}. me. they said it right and everything`, { if: (n) => playing(n) && f(n)!.at.stage === "pro", mood: "proud" }),
        him("nobody called here. it's ok. i had it on loud the whole time so i'd be sure", { if: undrafted, mood: "hurt" }),
      ),
    ],
    choices: [
      { id: "first", t: "You're the first person I've talked to.", lines: [him("i called YOU")], do: [...nearer(1)] },
      { id: "come", t: "Come out there with me.", lines: [him("i don't have any furniture. do you have any furniture")], do: [...nearer(2), mark("friend.came-out")] },
      { id: "sleep", t: "Go to sleep.", lines: [him("i'm on the couch. i mean i'm standing on it")] },
    ],
  },
  {
    id: "nfl.friend.the-trunk", thread: "friend.stops", kind: "phone", when: "between", stage: ["pro"], title: (n) => names(n).first,
    if: all(pro, onTeam, talks, (n) => pros(n) >= 1 && f(n)?.at.stage === "pro" && (!!f(n)!.done || f(n)!.line === "Out of the league"), calm()),
    lines: [
      see("He's calling from a parking lot. You can hear a trunk close, and then not quite close."),
      him("they took the playbook back. i'd drawn in mine. good drawings"),
      him("four lockers down there's a guy with my number on already. he said sorry. he didn't do anything", { mood: "hurt" }),
      him("you've still got yours. right? look after it. draw in it a bit"),
    ],
    choices: [
      { id: "stay", t: "Stay at mine. As long as you like.", lines: [him("i'm going to talk the whole time"), him("i'm telling you now so it's fair")], do: [...nearer(2), mark("friend.stayed-at-yours")] },
      { id: "call", t: "Somebody will call.", lines: [him("yeah. my mom. she's called four times")] },
      { id: "guy", t: "What's the guy like? The one with your number.", lines: [him("he's good. he's really good. that's a mean question"), him("that's the only one i wanted though. everybody else asked if i was ok")], do: [...nearer(1), mark("friend.asked-the-question")] },
    ],
  },
  {
    id: "nfl.friend.delivered", thread: "friend.quiet", kind: "phone", when: "between", stage: ["pro"], title: (n) => names(n).first,
    if: all(pro, onTeam, talks, (n) => pros(n) >= 2, calm(5)),
    do: [{ silent: "friend", is: true }],
    lines: [
      see("Three messages from you, one under the other. A score. A picture of a sandwich. A question mark."),
      see("Under the last one: Delivered. It doesn't say Read. It has said Delivered for nine days."),
      see((n) => `${names(n).mom} writes on Sundays. There have been two Sundays.`),
      see((n) => `${names(n).first} hasn't been quiet this long since you've known him, and you've known him since you were nine.`, { if: not(has("friend.stopped", "friend.left")), group: "since" }),
      see("The last time he was quiet, it was about you. You go through everything you've said since the summer.", { group: "since" }),
    ],
    choices: [
      { id: "go", t: "Get on a plane. Tonight.", lines: [see("There's one seat left. It's in the middle, at the back. You take it.")], do: [...nearer(2), { trust: -4 }, mark("friend.got-on-a-plane")] },
      { id: "write", t: "Keep writing. Every day. Don't ask anything.", lines: [see("Scores. Weather. A dog you saw. Under every one of them: Delivered.")], do: [...nearer(1), mark("friend.kept-writing")] },
      { id: "fine", t: "Fine. Be like that.", lines: [see("Read.")], do: [...nearer(-2), mark("friend.be-like-that")] },
    ],
  },
  {
    id: "nfl.friend.the-back-door", thread: "friend.quiet", kind: "talk", when: "event", stage: ["pro"], place: "home", title: "The back door",
    if: has("friend.got-on-a-plane"),
    lines: [
      see("Nobody comes to the door, so you go round the back. The kitchen light is on. He looks at you as if you're late."),
      him("She's asleep. Don't ring the bell."),
      see("He pushes a chair out with his foot. That's all either of you says until it gets light."),
    ],
  },
  {
    id: "nfl.friend.gerald", thread: "friend.quiet", kind: "talk", when: "between", stage: ["pro", "retired"], place: "home", title: "Sunday",
    if: all(saw("nfl.friend.delivered", 4), has("friend.got-on-a-plane", "friend.kept-writing", "friend.be-like-that")),
    do: [{ silent: "friend", is: false }],
    lines: [
      see((n) => `The ${names(n).last} kitchen. There are pill boxes on the counter with the days on them, and somebody has drawn a face on every day.`),
      him("She was sick. She's all right. She's shouting again."),
      him("She made me swear not to tell you. She said you'd come home. She said you had a game."),
      ...first("echo",
        echo("friend.got-on-a-plane", him("And you came home. And you had a game. She was so angry she ate.", { mood: "proud" })),
        echo("friend.kept-writing", him("I read them. All of them. I read them to her. She thinks the dog's name is Gerald. We took a vote.", { mood: "easy" })),
        him("I saw the last one. I'd have sent it too.", { mood: "hurt" }),
      ),
      him("I'm no good at telling people things late. I've had practice, and I'm still no good at it.", { if: has("friend.stopped", "friend.left") }),
      mom("IS HE EATING"),
      see("That was from two rooms away."),
    ],
    choices: [
      { id: "tell", t: "You should have told me.", lines: [him("I know. I wrote it. It said Not Sent, and I left it there.")], do: [...nearer(1)] },
      { id: "well", t: "Is she really all right?", lines: [him("She told the doctor where to park.")], do: [...nearer(1)] },
      { id: "sorry", t: "I'm sorry about the last one.", if: has("friend.be-like-that"), lines: [him("It's all right. I read that one to her too. She said you were a good boy with a big mouth. She said I should talk.")], do: [...nearer(3)] },
    ],
  },
  {
    id: "nfl.friend.cones", thread: "friend.coach", kind: "talk", when: "between", stage: ["pro"], place: "field", title: "The old field",
    if: all(pro, onTeam, (n) => !!f(n)?.done && pros(n) >= 3, any(talks, (n) => pros(n) >= 5), not(all(saw("nfl.friend.delivered"), not(saw("nfl.friend.gerald")))), calm(4)),
    do: [{ silent: "friend", is: false }, { world: "friend.done", value: "Coaches at your old high school" }],
    lines: [
      see((n) => `Your old high school field, in the off week. New lights. A whistle, and under the whistle a voice that hasn't stopped since you turned off the road. ${names(n).first} coaches here now.`),
      him("I talk for a living. They pay me to talk. Somebody finally had a look at the market.", { mood: "easy" }),
      him("All that time I didn't answer you. I had an answer. It got longer and longer, and then it was too long to send.", { if: all(has("friend.left-it"), not(has("friend.letter", "friend.drove"))) }),
      ...first("cones",
        echo("friend.stayed", him("Those are the cones. From that Saturday. The man left them behind. I still don't talk to them.")),
        echo("friend.went", him("There's a kid an hour from anywhere. I drove out. I brought cones. I stayed till he was done. All of him, not half.")),
      ),
      ...first("rule",
        echo("friend.named", him("I've got one rule. A coach asks you who else, you say a name. Somebody did it for me once.")),
        echo("friend.took-credit", him("I've got one rule. A coach asks you who else, you say a name. I had to learn that one from the other side.", { mood: "hurt" })),
        him("I've got one rule. A coach asks you who else, you say a name. You don't say watch the tape. The tape doesn't talk."),
      ),
      him((n) => `My assistant's ${names(n).tre.first}. He's not that fast anymore. I tell him every day.`, { if: has("friend.went-to-bat", "friend.stayed-late", "friend.new-kid"), mood: "easy" }),
      him("They've got a workout Saturday. You don't have to do anything. Stand there. They'll run faster if you stand there."),
      office("Saturday's optional. I'm only telling you who else will be here."),
    ],
    choices: [
      { id: "stay", t: "I'll be there Saturday.", lines: [see("You stand there. They run faster. One of them asks you to sign a cone, and he tells the kid to finish the set first.")], do: [...nearer(2), { trust: -2 }, mark("friend.saturday-again")] },
      { id: "shoes", t: "I'll send them all shoes.", lines: [him("They've got shoes.")], do: [{ followers: 2 }, mark("friend.shoes")] },
      { id: "thing", t: "I can't. I've got a thing.", lines: [him("You've got a thing. That's all right. People do.")], do: [...nearer(-2), mark("friend.had-a-thing")] },
    ],
  },
  {
    id: "nfl.friend.the-question", thread: "friend.name", kind: "talk", when: "between", stage: ["pro"], place: "press", title: "The question",
    if: all(pro, onTeam, (n) => pros(n) >= 1, any(fact("allstar", 12), fact("allpro", 12), fact("title", 12), fact("award", 12), (n) => pros(n) >= 4), calm(4)),
    lines: [
      see("A reporter, a small room, a recorder with a cracked corner. The last question isn't on her list."),
      says("The reporter")("Who did you like playing with? Not here. Ever."),
      see("Third row. Polo shirts. A strip of white tape."),
    ],
    choices: [
      {
        id: "name", t: "Say his name. Spell it.",
        lines: [
          { who: "you", t: (n) => `${names(n).last}. ${names(n).spell}.` },
          see("She writes it down. She writes it down right."),
          see("Your phone, before you're out of the room:"),
          mom("HE SAW IT. HE IS IN THE YARD. HE IS TELLING THE NEIGHBOR", { if: silent, group: "back" }),
          him("you said it. that's twice. you only owed me once", { if: all(talks, promised(), has("friend.named")), group: "back", mood: "proud" }),
          him("you said you'd say it. you were a bit late. i'd have waited", { if: all(talks, promised()), group: "back", mood: "proud" }),
          him("make them ask you. that's what you said. look. they asked YOU", { if: all(talks, has("friend.told-to-earn")), group: "back", mood: "proud" }),
          him("you never answered me that day. on the helmet. you did the bathroom thing. i noticed. this is the answer, right", { if: all(talks, has("friend.joked")), group: "back", mood: "proud" }),
        ],
        do: [...nearer(2), mark("friend.said-it")],
      },
      { id: "everyone", t: "I had good teammates everywhere.", lines: [him("good answer. that's the professional answer", { if: talks }), see("She closes the notebook.", { if: silent })], do: [...nearer(-1)] },
      { id: "backwards", t: "I used to say I made people look good. It was the other way round.", if: has("friend.took-credit"), lines: [see("She asks who you mean. You tell her. It takes a while, and she lets it."), him("i'm fine. i'm in the yard. i'm telling the neighbor", { if: talks })], do: [...nearer(4), mark("friend.other-way-round")] },
    ],
  },

  // ---- the end: one of three
  {
    id: "nfl.friend.end-beside", thread: "friend.end", kind: "moment", when: "event", stage: ["retired"], place: "home", title: "Alphabetical", end: "beside",
    if: all((n) => close(n) >= 7, talks),
    lines: [
      see("The first morning with nothing in it. He's on your porch before you're up. You can hear him telling somebody about it, and there's nobody there."),
      him("Five things we're going to do now. Alphabetical."),
      ...first("tape",
        echo("friend.tape", see("He writes them on white tape. It's the last of eleven rolls. He has been saving it.")),
        see("He writes them on white tape, on your wrist, not his."),
      ),
      ...first("last",
        echo("friend.my-side", see('The third one is "Get paid for carrying bags".')),
        echo("friend.other-way-round", see('The third one is "Make somebody look good".')),
        echo("friend.came-out", see('The third one is "Give back the furniture".')),
        echo("friend.saturday-again", see('The third one is "Saturday".')),
        see('The third one is "Sleep in". It\'s already crossed off.'),
      ),
      him("I kept track. Of all of it. Somebody should have. It was me.", { mood: "proud" }),
      mom("BOTH OF YOU EAT HERE SUNDAY"),
    ],
  },
  {
    id: "nfl.friend.end-sundays", thread: "friend.end", kind: "phone", when: "event", stage: ["retired"], title: (n) => names(n).first, end: "sundays",
    if: all((n) => close(n) >= 3 && close(n) < 7, talks),
    lines: [
      him("so that's that then"),
      him((n) => `${pros(n)} season${pros(n) === 1 ? "" : "s"}. i've got them all written down. it's a lot of tape`),
      ...first("last",
        echo("friend.said-it", him("a kid asked me if you were the guy who spelled my name in the paper. i said that's him. i said he can spell")),
        echo("friend.had-a-thing", him("have you still got a thing on saturdays")),
        echo("friend.stayed-at-yours", him("my chair's still at yours. i'm not asking for it back. i'm asking if you sit in it")),
        echo("friend.asked-the-question", him("that guy with my number. he retired too. i sent him a card. he didn't know who i was. good card though")),
        echo("friend.shoes", him("the shoes fit by the way. most of them. i never said")),
        him("what does a person do on a saturday. i can help with that. i know a lot of saturdays"),
      ),
      mom("SUNDAY. TWO OCLOCK. BRING NOTHING"),
    ],
  },
  {
    id: "nfl.friend.end-read", thread: "friend.end", kind: "phone", when: "event", stage: ["retired"], title: (n) => names(n).first, end: "read",
    if: any((n) => close(n) < 3, silent),
    lines: [
      { who: "you", t: "that was the last one" },
      // ("Under it, a little later: Read." is said once in a career: he may have had it on the first college game day.)
      ...first("under", see("It says he has seen it.", { if: saw("nfl.friend.read") }), see("Under it, a little later: Read.")),
      see("A little after that, three dots. They go away. They come back. You put the phone face down and make coffee, and when you look again they've gone."),
      ...first("last",
        echo("friend.took-credit", see("You make everybody look good. You said that once, and somebody wrote it down.")),
        echo("friend.went", see("In a drawer there's a picture of you in a school's colors, on their field, on a Saturday. You never played there.", { if: (n) => W(n).tale?.sat !== W(n).col?.ab && !W(n).hist.some((h) => h.ab === W(n).tale?.sat) })),
        see("There's a strip of white tape on the inside of your old locker door. You left it there."),
      ),
      mom("HE STILL HAS THE NUMBER WRITTEN DOWN. I THOUGHT SOMEBODY SHOULD TELL YOU"),
    ],
  },
];

function promised(): Test {
  return has("friend.promised");
}
