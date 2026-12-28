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
      act((n) => `The week you put your name in. A car you don't know, double parked outside ${school(n)}. The window comes down.`),
      v((n) => `Have I got a minute? I've got a minute. Are you ${myFirst(n)}? You're ${myFirst(n)}. Get in? No, don't get in, that's weird, I'd tell you not to.`),
      v("Has anybody called you? Somebody's called you. Did he say \"family\"? He said family. Did he say it twice?"),
    ],
    choices: [
      pick("three", "\"Three times.\"", [v("Three."), act("She writes it down."), v("I'm going to find out who that is and I'm going to be rude to him."), v("When do I need to know? Friday. Why Friday? Because after Friday I'm somebody else's."), act("She drives off with the window still down.")], [near(1, VANCE)]),
      pick("who", "\"Who are you?\"", [v("Who am I? I'm the one asking before she talks. Am I good? I'm good. Am I nice? Ask me in June."), v("When do I need to know? Friday. Why Friday? Because after Friday I'm somebody else's."), act("She drives off with the window still down.")], [near(1, VANCE)]),
      pick("guy", "\"I've got a guy.\"", [v("Have you. Is he your uncle? He's somebody's uncle. Keep the card anyway."), act("She drives off with the window still down.")], [note("have-a-guy")]),
    ],
  }),
  scene("parent", "phone", all(at("show", "combine"), seen("car")), {
    lines: [
      act("That night. Your phone. It rings until you pick up."),
      par("Did you eat."), me("I put my name in."), act("Water running. It stops."), par("...I asked about food."),
    ],
    choices: [
      pick("hear", "\"I wanted you to hear it from me.\"", [par("I heard it from the man at the pharmacy."), act("A moment."), par("But it's nice. It's nice to hear it again."), par("Is there a, if it doesn't. Is there a way back to the school?"), act("You tell the truth about it."), par("All right."), act("The water starts again."), par("There's rice. When you come. It'll be old.")], [note("called-first")]),
      pick("first", "\"I should've called first.\"", [par("Yes."), act("Nothing else for a long time."), par("You're calling now. Sit down, you sound like you're standing."), par("Is there a, if it doesn't. Is there a way back to the school?"), act("You tell the truth about it."), par("All right. There's rice. When you come. It'll be old.")], [note("called-first")]),
      pick("big", "\"It's not a big deal.\"", [par("Okay."), act("A chair scrapes."), par("Then I'll sit for a thing that isn't a big deal."), par("Is there a, if it doesn't. Is there a way back to the school?"), act("You tell the truth about it."), par("All right. There's rice. When you come. It'll be old.")]),
    ],
  }),
  scene("tay", "phone", all(at("combine", "interview"), seen("parent")), {
    lines: [
      act("2:40 in the morning. Your phone, five times."),
      tay("so i'm not saying don't"),
      ...first("side", tay((n) => `i'm saying you go ${side(n)} every single time you're scared`, sided), tay("i'm saying you never look where you're going when you're scared")),
      tay("and they got film. they got people whose whole job"), tay("who's gonna tell you now"), tay("not me i have work at 6"),
    ],
    choices: [
      pick("tell", "\"You tell me. Same as always.\"", [tay("from where. the bleachers i can't afford."), act("A minute."), tay("ok send me the film")], [near(2, TAY)]),
      pick("come", "\"Come with me to the workouts.\"", [tay("and carry what. your socks."), act("Three dots, gone, three dots."), tay("which days")], [near(2, TAY), note("tay-which-days")]),
      pick("sleep", "\"Go to sleep, Tay.\"", [tay("yeah."), act("Nothing for a full minute."), ...first("go", tay((n) => `you go ${side(n)}.`, sided), tay("look where you're going."))], [near(-1, TAY)]),
    ],
  }),
  scene("gym", "moment", all(at("interview"), seen("car")), {
    place: "gym",
    lines: [
      act((n) => `The showcase gym, after. Everybody in the same gray shirt with a number. You are ${n.save.player.num}. At the next basket, not looking at you: Bell.`),
      // (The night he had the most against him: the real one.)
      bel((n) => `${count(night(n)!.pts)}.`, metHim), me("What?", metHim), bel((n) => `Points you scored the one time. ${count(night(n)!.pts)}. I had ${count(night(n)!.his).toLowerCase()} that night.`, metHim), act("He shoots. It goes in."), bel("Just saying it once.", metHim),
      v("Are those your shoes? Those are your shoes. Okay."),
      act("A man with a lanyard and no name reads off a sheet."),
      ...first("sheet",
        say("The man with the lanyard", "Good. Don't ask me what the circle is.", good),
        say("The man with the lanyard", "We know you can play. We had heard.", poor),
        say("The man with the lanyard", "All right.")),
      ...first("tay-gym", tay((n) => `you went ${side(n)} to pick up every ball. every ball.`, all(tayCame, sided)), tay("you didn't look up once. not once.", tayCame)),
    ],
  }),
  scene("pear", "talk", all(at("interview"), seen("car")), {
    place: "office",
    lines: [
      act((n) => `${team(0)(n)}. A small office. A man eating a pear over a napkin. He does not stop.`),
      od("Sit. I don't have questions. I've got one. They gave me a list and it's got forty."), act("He turns the list over."),
      od("You're in a game. Down one. Your best friend's open and he's been bad all night. What do you do. And don't tell me what I want, I don't know what I want."),
    ],
    choices: [
      pick("pass", "\"Pass it. He's open.\"", [od("He's oh for eight."), act("You wait."), od("Oh for eight and you're passing it. Huh."), act("He takes a bite."), od("My brother would've liked you. Nobody else did like my brother."), od("If we don't take you, it's not the pear.")], [...room(0, 1), note("oduya-pass")]),
      pick("shoot", "\"Shoot it myself.\"", [od("Good."), act("He takes a bite."), od("No, it's not good or bad. It's an answer. Does your friend still talk to you after?"), od("If we don't take you, it's not the pear.")], [...room(0, 0.3), note("oduya-shoot")]),
      pick("depends", "\"Depends which friend.\"", [act("He stops chewing."), od("Which friends have you got?"), act("Before you can say:"), od("Don't. I'm going to write \"depends\". They hate when I write that."), od("If we don't take you, it's not the pear.")], [...room(0, 0.7), note("oduya-depends")]),
    ],
  }),
  scene("uncle", "talk", all(at("pick"), seen("car")), {
    place: "home",
    lines: [
      act("Lou's stand. A man in a very clean jacket is eating and has not paid."),
      ray("There's my player. That's my player. I've had him since he was, what were you? Small."),
      lou("Perch is good today. Perch doesn't tell people it's family. Perch just sits there."),
      ray("All I want is ten. Ten percent and I handle everything. The tickets, the, the people. Vance? Vance doesn't know your birthday."),
    ],
    choices: [
      pick("birthday", "\"What's my birthday?\"", [act("A long time."), ray("Spring."), lou("Perch knew."), lou("That's six dollars."), act("Ray looks at you.")], [note("ray-no")]),
      pick("no", "\"No, Ray.\"", [ray("No."), act("He nods a lot."), ray("No, sure. Can I still say I know you?"), act("He is asking."), lou("That's six dollars."), act("Ray looks at you.")], [note("ray-no")]),
      pick("bag", "\"Carry my bag to the workouts. That's the job.\"", [ray("The bag."), act("He thinks about it."), ray("Is there a title."), lou("Bag."), lou("That's six dollars."), act("Ray looks at you.")], [note("ray-bag"), near(2, RAY)]),
    ],
  }),
  scene("board", "headline", all(at("workout"), seen("car"), (n) => rank(n) !== null), {
    lines: [
      act("A bathroom. You are brushing your teeth. The TV is in the other room, loud."),
      quade((n) => `...and then there's the one everybody has fallen in love with, and I mean fallen, ${myName(n)}, currently ${rank(n)} on my board, and I have to tell you, I have to be the adult here: a tourist. A lovely tourist. Three years and he's home.`),
      ...first("numbers", quade("Yes, I saw the numbers. Numbers are what tourists bring back.", good), quade("And did we see the workouts? We saw the workouts.")),
      v("Are you watching? Don't watch. Are you watching? You're watching. Did he say tourist? He said tourist. Is that bad? It's not bad. He said it about a man who played fifteen years. Did he? No."),
    ],
  }),
  scene("slide", "moment", all(at("workout", "stay", "lottery"), seen("car"), (n) => (pre(n)?.worked ?? 0) >= 1), {
    place: "gym",
    lines: [
      act((n) => { const t = W(n).lg.teams[pre(n)!.work[0]!]!; return `${t.city} ${t.n}. A coach who is not the head coach. He has a whistle and doesn't use it.`; }),
      milo("Keep him out of the paint. I don't care if he scores."), me("You don't care if he scores?"), milo("I care if you're still there when he does."),
      act("After:"),
      ...first("how",
        milo("Sorry. Been holding that.", (n) => (pre(n)?.lastWork ?? 58) >= 74),
        milo("You watched his face. Don't. His face doesn't go anywhere.", (n) => (pre(n)?.lastWork ?? 58) < 50),
        milo("Some of those you were there. Which ones do you think? Mm.")),
      act("In the hall, Bell, coming the other way, sweating."),
      bel("He told me to keep them off my face."), act("He goes."),
    ],
  }),
  scene("porch", "talk", all(at("interview", "pick"), seen("pear")), {
    place: "office",
    lines: [
      act((n) => `${team(1)(n)}. A woman with reading glasses on a cord. A photograph of nine people on a porch behind her.`),
      far("Who's home when you're home?"), me((n) => `${n.tale.people[PARENT]!.name}.`), far("And who calls you at night."),
    ],
    choices: [
      pick("tay", "\"Tay.\"", [far("Is Tay coming with you?"), act("You don't know."), far("No. They usually don't know either."), far("I drafted a boy who was very good and very alone."), act("She moves the photograph an inch."), far("I didn't ask him this. I ask it now.")], [...room(1, 0.8), note("farrell-tay")]),
      pick("away", "\"Nobody. I put the phone away.\"", [act("She looks over the glasses."), far("Since when?"), act("She lets it go."), far("Since when."), far("I drafted a boy who was very good and very alone. I didn't ask him this. I ask it now.")], [...room(1, 0.6)]),
      pick("many", "\"Too many people.\"", [far("Name the one you'd answer."), act("You name one."), far("All right. Keep answering that one."), far("I drafted a boy who was very good and very alone. I didn't ask him this. I ask it now.")], [...room(1, 0.6)]),
    ],
  }),
  scene("pullovers", "talk", all(at("interview", "pick"), seen("porch")), {
    place: "office",
    lines: [
      act((n) => `${team(2)(n)}. Three men in matching pullovers on one side of a long table. The middle one does the talking.`),
      mid("We love you."), lef("Love."), mid("We see you as a piece."), lef("A big piece."),
      mid("If we picked you eleventh, or nineteenth, or in the second, how would you feel about us?"),
    ],
    choices: [
      pick("same", "\"Same about all three.\"", [mid("Same."), act("Left is writing."), lef("\"Same.\"")], [...room(2, 0.7)]),
      pick("eleventh", "\"Honestly? Eleventh.\"", [act("Right, whose name is Dunn, says the first thing he has said."), dunn("Good. They asked me that once and I said thrilled. I wasn't.")], [...room(2, 0.8), near(1, DUNN)]),
      pick("last", "\"What happened to the last man you picked there?\"", [act("The three look at each other."), mid("He's doing very well."), lef("Overseas."), dunn("He sells boats.")], [...room(2, 0.3), note("asked-dunn")]),
    ],
  }),
  scene("iron", "talk", all(at("lottery", "night", "stay"), seen("car")), {
    place: "home",
    lines: [
      act((n) => `The night before. Your room. ${n.tale.people[PARENT]!.name} is ironing something that was already ironed.`),
      par("Who's going to be on the, the sofa."),
    ],
    choices: [
      pick("three", "\"You, me, Tay.\"", [par("Good. That's a sofa."), ...first("told", par("You told me first. I've been telling the man at the pharmacy that.", mark("called-first")), par("If anything happens tomorrow you call me from across the room."))], [note("sofa-tay")]),
      pick("any", "\"Whoever turns up.\"", [par("Then I need more rice."), ...first("told", par("You told me first. I've been telling the man at the pharmacy that.", mark("called-first")), par("If anything happens tomorrow you call me from across the room."))], [note("sofa-any")]),
      pick("alone", "\"I want to watch it alone.\"", [act("The iron stays in one place too long."), par("In my house."), act("The iron lifts."), par("All right. I'll be in the kitchen. The kitchen is not in the room.")], [note("sofa-alone")]),
    ],
  }),

  // ---------------------------------------------------------------- the night, one of four
  scene("night-top", "moment", all(inSummer, topThree, seen("car")), {
    place: "home", date: "June",
    lines: [
      act("The front room. The TV. The phone face up on the table. Your name takes no time at all."),
      v("Am I crying? I'm not. Is it the money? It's a bit the money."),
      par("Is that now? Are we, is it now?"),
      ...first("tay-n", tay((n) => `top three. you go ${side(n).toUpperCase()} and they took you top three.`, all(tayThere, sided)), tay("top three. you don't even look where you're going. top three.", tayThere)),
      ray("I did that.", rayThere),
      act("The phone again. An unknown number."), say(RENNER, "You're. It's us. Don't, we'll talk. Wear something."),
      act((n) => `A message from Bell. A number and nothing else.`),
    ],
  }, ["pro"]),
  scene("night-first", "moment", all(inSummer, firstRound, seen("car")), {
    place: "home", date: "June",
    lines: [
      act((n) => `An hour. ${n.tale.people[PARENT]!.name} has offered food six times. Then your name, and ${n.tale.people[PARENT]!.name} stands up and sits down and stands up.`),
      v((n) => `What did I say? Did I say ${pickNo(n)}? I said something like it. Did I? Say I did.`),
      ...first("tay-n", tay("ok.", tayThere)), act("Tay puts a hand over their eyes.", tayThere), tay("ok.", tayThere),
      act("The phone."), od("It wasn't the pear.", tookMe(0)), far("I'm sending a car for whoever you named.", tookMe(1)), dunn("It's Dunn. I'm the one who's glad.", tookMe(2)),
      act("A message from Bell. A number and nothing else."),
    ],
  }, ["pro"]),
  scene("night-late", "moment", all(inSummer, late, seen("car")), {
    place: "home", date: "June",
    lines: [
      act("It is past midnight. Quade has said \"tourist\" twice more. The rice is cold."),
      tay("they're reading them faster now. why are they reading them faster.", tayThere),
      act("Your name, mispronounced."),
      par("They said it wrong."), act("On their feet."), par("He said it WRONG."), par("Say it again."),
      v("Are you all right? You're all right. It's a chair. Is a chair a job? It's a chair."),
      act("A message from Bell. A number and nothing else."),
    ],
  }, ["pro"]),
  scene("night-none", "moment", all(any(inSummer, unsigned), undrafted, seen("car")), {
    place: "home", date: "June",
    lines: [
      act("The last name is read. It isn't yours. A man starts selling a truck. Nobody turns it off for a while."),
      act((n) => `${n.tale.people[PARENT]!.name} turns it off.`),
      par("There's still food."),
      tay("i didn't get picked for anything since i was nine and look at me.", tayThere), tay("don't look at me.", tayThere),
      act("The phone, ten minutes later."),
      v("Have I got a minute? I've got one. Is it a training camp? It's a training camp. Is it guaranteed?"), act("For once she waits."), v("No."),
      act("A message from Bell. A number and nothing else."),
    ],
  }, ["predraft", "pro"]),

  scene("bus", "talk", all(atCamp, seen("car")), {
    place: "bus",
    lines: [
      act((n) => `The morning you leave for camp. ${n.tale.people[PARENT]!.name} hands you a bag of food that will not be allowed where you are going.`),
      par("You don't have to eat it. You have to take it."),
      tay("i'm not doing a thing. i was passing.", any(tayCame, mark("sofa-tay"))),
      act("It is 5:50. They were not passing.", any(tayCame, mark("sofa-tay"))),
      ...first("tape", tay((n) => `here. a tape of your own ${side(n)}-hand layups.`, all(any(tayCame, mark("sofa-tay")), sided)), tay("here. a tape of you not looking.", any(tayCame, mark("sofa-tay")))),
      act("Nothing from Tay all morning. Then, at 5:52:", not(any(tayCame, mark("sofa-tay")))),
      ...first("late", tay((n) => side(n), all(not(any(tayCame, mark("sofa-tay"))), sided)), tay("look.", not(any(tayCame, mark("sofa-tay"))))),
    ],
    choices: [
      pick("come", "\"Come see me play.\"", [par("With what money."), act("And then:"), par("Which game.")], [note("promised-seat")]),
      pick("sunday", "\"I'll call Sunday.\"", [par("Sunday."), act("As if writing it on the wall.")], [note("promised-sunday")]),
      pick("bus", "Say nothing. Get on the bus.", [act((n) => `Through the window ${n.tale.people[PARENT]!.name} is still holding up one finger, meaning something about socks.`)]),
    ],
  }, ["pro"]),
  scene("door", "talk", all(atCamp, seen("bus")), {
    place: "locker",
    lines: [
      act((n) => `The ${owns(myTeam(n)?.n ?? "team")} gym, the first day of camp. A man in the doorway with a roll of tape and a pen.`),
      pik("Welcome. Thank you for coming. Thank you so much. We're so pleased."), act("He looks at a list."),
      ...first("locker",
        pik("There is a locker, for you. Somebody else had it until this morning. Please don't mention it.", topThree),
        pik("There's a chair, and the chair is until the twelfth. After the twelfth we'll thank you again.", undrafted),
        pik("There isn't a locker. There's a chair. It's a good chair. Thank you.")),
      act("He tears a strip of tape and writes your name on it, over another strip of tape."),
    ],
  }, ["pro"]),
];
