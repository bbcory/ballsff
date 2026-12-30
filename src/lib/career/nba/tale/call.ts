/**
 * Career story · Basketball, chapter 1, "The Call": from putting his name in to the door of camp. It hangs on the draft's own steps and plays
 * in the same careers as chapter 2 (its scenes are part of that pack). The three who interview are made-up people under a real team's name.
 * The workouts are the game's own; the scenes only say what came of them.
 */
import type { Moment, TaleNow, Test } from "../../tale/types";
import { suitors } from "../world/draft";
import { byId } from "@/lib/rebuild/nba/save";
import { TAY, act, all, any, first, mark, near, not, note, pick, say, W } from "./read";

/** "Lakers'", but "Thunder's". */
const owns = (name: string) => (name.endsWith("s") ? `${name}'` : `${name}'s`);
const VANCE = "vance", PARENT = "parent", BELL = "bell", RAY = "ray", RENNER = "renner", PIKE = "pike", QUADE = "quade", LOU = "lou";
const ODUYA = "oduya", MILO = "milo", FARRELL = "farrell", MIDDLE = "middle", LEFT = "left", DUNN = "dunn";
/** Who chapter 1 brings, besides chapter 2's. */
export const CALL_PEOPLE: [string, string][] = [[RAY, "Cousin Ray"], [ODUYA, "Mr. Oduya"], [MILO, "Coach Milo"], [FARRELL, "Ms. Farrell"], [MIDDLE, "Middle pullover"], [LEFT, "Left pullover"], [DUNN, "Dunn"]];

const ours: Test = (n) => !!n.tale.people[RAY];
const pre = (n: TaleNow) => W(n).pre;
/** In the run-up to the draft, at one of these steps. */
/** Of all the times they met, the one he scored the most in. */
const night = (n: TaleNow) => [...(W(n).tale?.nights ?? []), ...(W(n).tale?.met ?? [])].flatMap((x) => (x.his?.["pts"] !== undefined && x.pts > 0 ? [{ pts: x.pts, his: x.his["pts"] }] : [])).sort((a, b) => b.pts - a.pts)[0];
const metHim: Test = (n) => !!night(n);
const ONES = ["None", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen"], TENS = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];
const count = (k: number) => ONES[k] ?? `${TENS[Math.floor(k / 10)] ?? k}${k % 10 ? `-${ONES[k % 10]!.toLowerCase()}` : ""}`;
const at = (...steps: string[]): Test => (n) => ours(n) && n.stage === "predraft" && steps.includes(pre(n)?.step ?? "");
const inSummer: Test = (n) => ours(n) && n.stage === "pro" && W(n).pro?.ph === "summer" && W(n).hist.every((h) => h.stage !== "pro");
/** Careers made since the mends: nobody called his name, and he hasn't said yet which club to go to. */
const unsigned: Test = (n) => !!n.save.player.sight && n.stage === "predraft" && ours(n) && n.save.facts.some((f) => f.k === "draft.undrafted");
const atCamp: Test = (n) => {
  if (!ours(n) || n.stage !== "pro" || W(n).hist.some((h) => h.stage === "pro")) return false;
  const ph = W(n).pro?.ph, gp = byId(W(n).lg, W(n).id)?.s.gp ?? 0;
  // (Before camp, not after it: once the summer league is over.)
  return ph === "camp" || (ph === "summer" && W(n).pro?.sl?.left === 0) || (ph === "season" && gp === 0);
};
const seen = (id: string): Test => (n) => !!n.tale.seen[`nba.call.${id}`];

// ---- what is true
const school = (n: TaleNow) => (W(n).col ? "school" : "home");
const myName = (n: TaleNow) => n.save.player.last;
const myFirst = (n: TaleNow) => n.save.player.first;
const rank = (n: TaleNow) => { const m = W(n).mock; return m[m.length - 1]?.pick ?? null; };
const combine = (n: TaleNow) => { const x = Object.values(pre(n)?.ev ?? {}); return x.length ? x.reduce((a, b) => a + b, 0) / x.length : 58; };
const good: Test = (n) => combine(n) >= 74;
const poor: Test = (n) => combine(n) < 55;
/** The side he went to when it was counted; none when it was about even, or nothing was seen. */
const side = (n: TaleNow) => { const l = n.last?.stats["drvL"] ?? 0, r = n.last?.stats["drvR"] ?? 0; return l > r * 1.3 ? "left" : r > l * 1.3 ? "right" : ""; };
const sided: Test = (n) => side(n) !== "";
const team = (i: number) => (n: TaleNow) => {
  const w = W(n), x = suitors(w, n.save.player, 8).filter((y) => !w.pre?.met?.includes(y.t))[i]?.t ?? i, t = w.lg.teams[x]!;
  return `${t.city} ${t.n}`;
};
const myTeam = (n: TaleNow) => { const me = byId(W(n).lg, W(n).id); return me && me.t >= 0 ? W(n).lg.teams[me.t] : undefined; };
const pickNo = (n: TaleNow) => W(n).pro?.drafted?.pick ?? 99;
const topThree: Test = (n) => pickNo(n) <= 3;
const firstRound: Test = (n) => pickNo(n) > 3 && pickNo(n) <= 30;
const late: Test = (n) => pickNo(n) > 30 && pickNo(n) <= 60;
const undrafted: Test = (n) => pickNo(n) > 60;
/** The one of the three rooms (0 the pear, 1 the porch, 2 the pullovers) that took him. */
const tookMe = (i: number): Test => (n) => { const me = byId(W(n).lg, W(n).id); return !!me && W(n).tale?.chair?.rooms?.[i] === me.t; };

const tayCame: Test = mark("tay-which-days");
const tayThere: Test = any(mark("sofa-tay"), all(tayCame, not(mark("sofa-alone"))));
const rayThere: Test = all(mark("ray-bag"), not(mark("sofa-alone")));

const v = (t: Parameters<typeof say>[1], m?: Test) => say(VANCE, t, m ?? {});
const par = (t: Parameters<typeof say>[1], m?: Test) => say(PARENT, t, m ?? {});
const tay = (t: Parameters<typeof say>[1], m?: Test) => say(TAY, t, m ?? {});
const me = (t: Parameters<typeof say>[1], m?: Test) => say("you", t, m ?? {});
const who = (id: string) => (t: Parameters<typeof say>[1], m?: Test) => say(id, t, m ?? {});
const od = who(ODUYA), milo = who(MILO), far = who(FARRELL), mid = who(MIDDLE), lef = who(LEFT), dunn = who(DUNN), ray = who(RAY), lou = who(LOU), bel = who(BELL), pik = who(PIKE), quade = who(QUADE);

const scene = (name: string, kind: Moment["kind"], cond: Test, rest: Omit<Moment, "id" | "thread" | "kind" | "when" | "stage" | "if">, stage: Moment["stage"] = ["predraft"]): Moment =>
  ({ id: `nba.call.${name}`, thread: `nba.call-${name}`, kind, when: "between", stage, if: cond, must: true, turn: true, ...rest });
/** What an interview's answer is worth on that team's board, as the draft's own interviews are. */
const room = (i: number, worth: number) => [{ world: `room:${i}:${worth}` }];

export const CALL_MOMENTS: Moment[] = [
  scene("car", "talk", at("agent"), {
    place: "bus",
    lines: [
      act((n) => `It's the week you put your name in. A car you don't know is double parked outside ${school(n)}, and the window rolls down.`),
      v((n) => `You got a minute? I got a minute. You're ${myFirst(n)}, right? You're ${myFirst(n)}. Wanna get in? No, don't get in, that's weird, I'd tell you not to.`),
      v("Has anybody called you yet? Somebody's called you. Did he say \"family\"? He said family. Did he say it twice?"),
    ],
    choices: [
      pick("three", "\"Three times.\"", [v("Three!"), act("She writes that down."), v("Okay, I'm gonna find out who that is, and I'm gonna be so rude to him."), v("When do I need an answer? Friday. Why Friday? 'Cause after Friday I'm somebody else's."), act("And she drives off with the window still down.")], [near(1, VANCE)]),
      pick("who", "\"Hold on, who are you?\"", [v("Who am I? I'm the one asking you before she talks to you. Am I good? I'm good. Am I nice? Ask me in June."), v("When do I need an answer? Friday. Why Friday? 'Cause after Friday I'm somebody else's."), act("And she drives off with the window still down.")], [near(1, VANCE)]),
      pick("guy", "\"I've already got a guy.\"", [v("Do you, now? Is he your uncle? He's somebody's uncle. Hang on to my card anyway."), act("And she drives off with the window still down.")], [note("have-a-guy")]),
    ],
  }),
  scene("parent", "phone", all(at("show", "combine"), seen("car")), {
    lapses: ["big"],
    lines: [
      act("That night your phone rings, and it keeps ringing till you pick up."),
      par("Hey. You eat yet?"), me("I put my name in."), act("You hear water running, and then it shuts off."), par("...I asked about food."),
    ],
    choices: [
      pick("hear", "\"I wanted you to hear it from me.\"", [par("Too late. I heard it from the man at the pharmacy."), act("A moment."), par("It's nice, though. It's nice to hear it again."), par("So is there a, if it doesn't work out. Can you still go back to school?"), act("You tell the truth about that one."), par("Okay."), act("The water starts running again."), par("There'll be rice when you come. It's gonna be old.")], [note("called-first")]),
      pick("first", "\"I should've called you first.\"", [par("Yes. You should have."), act("Nothing else for a long time."), par("Well, you're calling now. Sit down, you sound like you're standing up."), par("So is there a, if it doesn't work out. Can you still go back to school?"), act("You tell the truth about that one."), par("Okay. There'll be rice when you come. It's gonna be old.")], [note("called-first")]),
      pick("big", "\"It's not a big deal.\"", [par("Okay."), act("You hear a chair scrape."), par("Then I'm gonna sit down for a thing that's not a big deal."), par("So is there a, if it doesn't work out. Can you still go back to school?"), act("You tell the truth about that one."), par("Okay. There'll be rice when you come. It's gonna be old.")]),
    ],
  }),
  scene("tay", "phone", all(at("combine", "interview"), seen("parent")), {
    lines: [
      act("It's 2:40 in the morning, and your phone's buzzed five times."),
      tay("So I'm not saying don't."),
      ...first("side", tay((n) => `I'm saying you go ${side(n)} every single time you're scared.`, sided), tay("I'm saying you never look where you're going when you're scared.")),
      tay("And they got film. They got people whose whole job is that."), tay("Who's gonna tell you now?"), tay("Not me, I got work at 6."),
    ],
    choices: [
      pick("tell", "\"You're gonna tell me. Same as always.\"", [tay("From where? The seats I can't afford?"), act("A minute goes by."), tay("Okay send me the film.")], [near(2, TAY)]),
      pick("come", "\"Come to the workouts with me.\"", [tay("And carry what? Your socks?"), act("Three dots, gone, three dots again."), tay("Which days?")], [near(2, TAY), note("tay-which-days")]),
      pick("sleep", "\"Go to sleep, Tay.\"", [tay("Yeah."), act("Nothing for a whole minute."), ...first("go", tay((n) => `You go ${side(n)}.`, sided), tay("Look where you're going."))], [near(-1, TAY)]),
    ],
  }),
  scene("gym", "moment", all(at("interview"), seen("car")), {
    place: "gym",
    lines: [
      act((n) => `The gym after the showcase, and everybody's in the same gray shirt with a number. You're ${n.save.player.num}. At the next basket, not looking at you, there's Bell.`),
      // (The night he had the most against him: the real one.)
      bel((n) => `${count(night(n)!.pts)}.`, metHim), me("What?", metHim), bel((n) => `That's what you scored that one time. ${count(night(n)!.pts)}. I had ${count(night(n)!.his).toLowerCase()} that night.`, metHim), act("He shoots it, and it goes in."), bel("I'm only saying it one time.", metHim),
      v("Are those your shoes? Those are your shoes. Okay."),
      act("A guy with a badge and no name on it reads off a sheet of paper."),
      ...first("sheet",
        say("The man with the lanyard", "Good. Don't ask me what the circle's for.", good),
        say("The man with the lanyard", "Look, we know you can play. We heard.", poor),
        say("The man with the lanyard", "All right, then.")),
      ...first("tay-gym", tay((n) => `You went ${side(n)} to pick up every ball. Every single ball.`, all(tayCame, sided)), tay("You didn't look up one time. Not one.", tayCame)),
    ],
  }),
  scene("pear", "talk", all(at("interview"), seen("car")), {
    place: "office",
    lines: [
      act((n) => `${team(0)(n)}. A little office, and a guy eating a pear over a napkin. He doesn't quit eating it.`),
      od("Sit down. I don't got questions, I got one. They gave me a list, and it's got forty."), act("He flips the list over."),
      od("You're in a game, down one. Your best friend's open and he's been bad all night. What do you do? And don't tell me what I wanna hear, I don't even know what I wanna hear."),
    ],
    choices: [
      pick("pass", "\"Pass it. He's open.\"", [od("He's oh for eight."), act("You wait him out."), od("He's oh for eight and you're still passing it. Huh."), act("He takes a bite."), od("My brother would've liked you. Nobody else liked my brother."), od("If we don't take you, it's not about the pear.")], [...room(0, 1), note("oduya-pass")]),
      pick("shoot", "\"I'd shoot it myself.\"", [od("Good."), act("He takes a bite."), od("No, it's not good or bad, it's an answer. Is your friend still talking to you after?"), od("If we don't take you, it's not about the pear.")], [...room(0, 0.3), note("oduya-shoot")]),
      pick("depends", "\"Depends which friend.\"", [act("He quits chewing."), od("Well, which friends you got?"), act("Before you can even answer:"), od("Don't. I'm gonna write down \"depends.\" They hate it when I write that."), od("If we don't take you, it's not about the pear.")], [...room(0, 0.7), note("oduya-depends")]),
    ],
  }),
  scene("uncle", "talk", all(at("pick"), seen("car")), {
    lapses: ["no"],
    place: "home",
    lines: [
      act("Lou's stand. There's a guy in a real clean jacket eating, and he hasn't paid for it."),
      ray("There's my player! That's my player. I've had him since he was, what were you? Little."),
      lou("Perch is good today. Perch don't tell people he's family. Perch just sits there."),
      ray("All I want is ten. Ten percent and I handle everything. The tickets, the, the people. Vance? Vance don't even know your birthday."),
    ],
    choices: [
      pick("birthday", "\"Okay, what's my birthday?\"", [act("He thinks for a long time."), ray("Spring."), lou("The perch knew that one."), lou("That's six dollars."), act("Ray looks over at you.")], [note("ray-no")]),
      pick("no", "\"No, Ray.\"", [ray("No."), act("He nods a whole lot."), ray("No, sure. Can I still say I know you?"), act("He really is asking."), lou("That's six dollars."), act("Ray looks over at you.")], [note("ray-no")]),
      pick("bag", "\"Carry my bag to the workouts. That's the job.\"", [ray("The bag."), act("He thinks it over."), ray("Is there a title with that?"), lou("Bag."), lou("That's six dollars."), act("Ray looks over at you.")], [note("ray-bag"), near(2, RAY)]),
    ],
  }),
  scene("board", "headline", all(at("workout"), seen("car"), (n) => rank(n) !== null), {
    lines: [
      act("You're in the bathroom brushing your teeth, and the TV's on loud in the other room."),
      quade((n) => `...and then there's the one everybody's fallen in love with, and I mean fallen, ${myName(n)}, currently ${rank(n)} on my board, and I have to tell you, I have to be the grown-up here: he's a tourist. A lovely tourist. Three years and he goes home.`),
      ...first("numbers", quade("Yes, I saw the numbers. Numbers are what tourists bring back.", good), quade("And did we see the workouts? We saw the workouts.")),
      v("Are you watching? Don't watch. Are you watching? You're watching. Did he say tourist? He said tourist. Is that bad? It's not bad. He said it about a man who played fifteen years. Did he? No."),
    ],
  }),
  scene("slide", "moment", all(at("workout", "stay", "lottery"), seen("car"), (n) => (pre(n)?.worked ?? 0) >= 1), {
    place: "gym",
    lines: [
      act((n) => { const t = W(n).lg.teams[pre(n)!.work[0]!]!; return `${t.city} ${t.n}. One of the coaches, not the head one. He's got a whistle and never blows it.`; }),
      milo("Keep him out of the paint. I don't care if he scores."), me("You don't care if he scores?"), milo("I care if you're still standing there when he does."),
      act("Afterward he catches you by the water cooler."),
      ...first("how",
        milo("Sorry. I've been holding that one in.", (n) => (pre(n)?.lastWork ?? 58) >= 74),
        milo("You were watching his face. Don't. His face never does anything.", (n) => (pre(n)?.lastWork ?? 58) < 50),
        milo("You were out there for those. You tell me which ones were any good.")),
      act("Out in the hall, Bell's coming the other way, all sweaty."),
      bel("He told me keep 'em off my face."), act("And he keeps walking."),
    ],
  }),
  scene("porch", "talk", all(at("interview", "pick"), seen("pear")), {
    place: "office",
    lines: [
      act((n) => `${team(1)(n)}. A lady with reading glasses on a cord, and behind her a photo of nine people on a porch.`),
      far("So who's home when you're home?"), me((n) => `${n.tale.people[PARENT]!.name}.`), far("And who calls you at night?"),
    ],
    choices: [
      pick("tay", "\"Tay does.\"", [far("Is Tay coming with you?"), act("You don't know yet."), far("No. They usually don't know either."), far("I drafted a boy once who was real good and real lonely."), act("She moves the photo about an inch."), far("I didn't ask him this, so I'm asking you.")], [...room(1, 0.8), note("farrell-tay")]),
      pick("away", "\"Nobody. I put my phone away.\"", [act("She looks at you over her glasses."), far("Since when?"), act("She lets it go."), far("Since when?"), far("I drafted a boy once who was real good and real lonely. I didn't ask him this, so I'm asking you.")], [...room(1, 0.6)]),
      pick("many", "\"Too many people call.\"", [far("Then name me the one you'd pick up for."), act("You name one."), far("All right. You keep picking up for that one."), far("I drafted a boy once who was real good and real lonely. I didn't ask him this, so I'm asking you.")], [...room(1, 0.6)]),
    ],
  }),
  scene("pullovers", "talk", all(at("interview", "pick"), seen("porch")), {
    place: "office",
    lines: [
      act((n) => `${team(2)(n)}. Three guys in matching pullovers on one side of a long table, and the one in the middle does the talking.`),
      mid("We love you."), lef("Love."), mid("We see you as a piece."), lef("A big piece."),
      mid("So if we took you eleventh, or nineteenth, or in the second round, how would you feel about us?"),
    ],
    choices: [
      pick("same", "\"Same about all three.\"", [mid("Same."), act("The one on the left is writing."), lef("\"Same.\"")], [...room(2, 0.7)]),
      pick("eleventh", "\"Honestly? Eleventh.\"", [act("The one on the right, his name's Dunn, says his first thing all day."), dunn("Good. They asked me that one time and I said I was thrilled. I wasn't.")], [...room(2, 0.8), near(1, DUNN)]),
      pick("last", "\"What happened to the last guy you took there?\"", [act("The three of them look at each other."), mid("He's doing very well."), lef("Overseas."), dunn("He sells boats.")], [...room(2, 0.3), note("asked-dunn")]),
    ],
  }),
  scene("iron", "talk", all(at("lottery", "night", "stay"), seen("car")), {
    lapses: ["any"],
    place: "home",
    lines: [
      act((n) => `The night before. You're in your room, and ${n.tale.people[PARENT]!.name} is ironing something that's already ironed.`),
      par("So who's gonna be on the, the sofa?"),
    ],
    choices: [
      pick("three", "\"You, me and Tay.\"", [par("Good. That's a sofa."), ...first("told", par("And you told me first. I've been telling the man at the pharmacy that.", mark("called-first")), par("If something happens tomorrow, you call my name from across the room."))], [note("sofa-tay")]),
      pick("any", "\"Whoever shows up.\"", [par("Then I'm gonna need more rice."), ...first("told", par("And you told me first. I've been telling the man at the pharmacy that.", mark("called-first")), par("If something happens tomorrow, you call my name from across the room."))], [note("sofa-any")]),
      pick("alone", "\"I wanna watch it by myself.\"", [act("The iron stays in one spot way too long."), par("In my house?"), act("The iron comes up."), par("Okay. I'll be in the kitchen. The kitchen's not in the room.")], [note("sofa-alone")]),
    ],
  }),

  // ---------------------------------------------------------------- the night, one of four
  scene("night-top", "moment", all(inSummer, topThree, seen("car")), {
    place: "home", date: "June",
    lines: [
      act("The front room, the TV on, your phone face up on the table. Your name doesn't take any time at all."),
      v("Am I crying? I'm not. Is it the money? It's a little bit the money."),
      par("Is that now? Are we, is it now?"),
      ...first("tay-n", tay((n) => `Top three. You go ${side(n).toUpperCase()} and they still took you top three.`, all(tayThere, sided)), tay("Top three. You don't even look where you're going. Top three.", tayThere)),
      ray("I did that.", rayThere),
      act("The phone rings again, from a number you don't know."), say(RENNER, "You're. It's us. Don't, we'll talk. Wear something."),
      act((n) => `Bell sends you a text. It's a number and nothing else.`),
    ],
  }, ["pro"]),
  scene("night-first", "moment", all(inSummer, firstRound, seen("car")), {
    place: "home", date: "June",
    lines: [
      act((n) => `It's been an hour, and ${n.tale.people[PARENT]!.name} has offered food six times. Then they say your name, and ${n.tale.people[PARENT]!.name} stands up, sits down and stands up again.`),
      v((n) => `What did I say? Did I say ${pickNo(n)}? I said something like that. Didn't I? Say I did.`),
      ...first("tay-n", tay("Okay.", tayThere)), act("Tay puts a hand over their eyes.", tayThere), tay("Okay.", tayThere),
      act("Your phone rings."), od("It wasn't about the pear.", tookMe(0)), far("I'm sending a car for whoever you just named.", tookMe(1)), dunn("It's Dunn. I'm the one that's glad.", tookMe(2)),
      act("Bell sends you a text. It's a number and nothing else."),
    ],
  }, ["pro"]),
  scene("night-late", "moment", all(inSummer, late, seen("car")), {
    place: "home", date: "June",
    lines: [
      act("It's past midnight. Quade has said \"tourist\" two more times, and the rice is cold."),
      tay("They're reading them faster now. Why are they reading them faster?", tayThere),
      act("Then your name, and they say it wrong."),
      par("They said it wrong!"), act("Everybody's on their feet."), par("He said it WRONG!"), par("Say it again!"),
      v("Are you okay? You're okay. It's a chair. Is a chair a job? It's a chair."),
      act("Bell sends you a text. It's a number and nothing else."),
    ],
  }, ["pro"]),
  scene("night-none", "moment", all(any(inSummer, unsigned), undrafted, seen("car")), {
    place: "home", date: "June",
    lines: [
      act("They read the last name, and it isn't yours. A guy starts selling a truck, and nobody turns it off for a while."),
      act((n) => `${n.tale.people[PARENT]!.name} turns it off.`),
      par("There's still food, you know."),
      tay("I haven't got picked for anything since I was nine and look at me.", tayThere), tay("Don't look at me.", tayThere),
      act("Your phone rings ten minutes later."),
      v("You got a minute? I got one. Is it a training camp? It's a training camp. Is it guaranteed?"), act("And for once she waits."), v("No."),
      act("Bell sends you a text. It's a number and nothing else."),
    ],
  }, ["predraft", "pro"]),

  scene("bus", "talk", all(atCamp, seen("car")), {
    // (Told once the summer league is over, so it is headed for camp and not for what has just ended.)
    date: "Training camp", place: "bus",
    lines: [
      act((n) => `The morning you leave for camp, ${n.tale.people[PARENT]!.name} hands you a bag of food they're never gonna let you bring in.`),
      par("You don't have to eat it. You do have to take it."),
      tay("I'm not doing anything. I was passing by.", any(tayCame, mark("sofa-tay"))),
      act("It's ten to six in the morning. Nobody was passing by.", any(tayCame, mark("sofa-tay"))),
      ...first("tape", tay((n) => `Here. It's a tape of your ${side(n)} hand layups.`, all(any(tayCame, mark("sofa-tay")), sided)), tay("Here. It's a tape of you not looking.", any(tayCame, mark("sofa-tay")))),
      act("Nothing from Tay all morning. Then, at 5:52:", not(any(tayCame, mark("sofa-tay")))),
      ...first("late", tay((n) => side(n), all(not(any(tayCame, mark("sofa-tay"))), sided)), tay("Look.", not(any(tayCame, mark("sofa-tay"))))),
    ],
    choices: [
      pick("come", "\"Come watch me play.\"", [par("With what money?"), act("And then:"), par("Which game?")], [note("promised-seat")]),
      pick("sunday", "\"I'll call you Sunday.\"", [par("Sunday."), act("Like it just got written on the wall.")], [note("promised-sunday")]),
      pick("bus", "Don't say anything. Get on the bus.", [act((n) => `Through the window ${n.tale.people[PARENT]!.name} is still holding up one finger, and it's something about socks.`)]),
    ],
  }, ["pro"]),
  scene("door", "talk", all(atCamp, seen("bus")), {
    date: "Training camp", place: "locker",
    lines: [
      act((n) => `The ${owns(myTeam(n)?.n ?? "team")} gym, first day of camp. There's a man in the doorway with a roll of tape and a pen.`),
      pik("Welcome. Thank you for coming. Thank you so much. We're so pleased."), act("He checks a list."),
      ...first("locker",
        pik("There's a locker for you. Somebody else had it up until this morning. Please don't bring it up.", topThree),
        pik("There's a chair, and the chair is yours until the twelfth. After the twelfth we'll thank you again.", undrafted),
        pik("There isn't a locker. There's a chair. It's a very nice chair. Thank you.")),
      act("He rips off a piece of tape and writes your name on it, and sticks it over somebody else's."),
    ],
  }, ["pro"]),
];
