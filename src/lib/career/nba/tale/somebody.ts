/**
 * Career story · Basketball, chapter 3, "Somebody": seasons two to about five. The town knows you now, everyone wants a piece, and Sunny Reyes is still trying to be here in October.
 * Written from BB Players/STORY-CHAPTER-3.md, line by line. Every scene says in its tag where in a season it belongs (tale/season.ts), and in its `if` what has to have happened; a
 * fact the game doesn't have keeps its scene waiting (league.ts), it is never made up. Only in a career that began with chapter 2.
 */
import type { CareerSave } from "../../contract";
import { opensNext, seasonOf, type Tag } from "../../tale/season";
import type { Moment, TaleChoice, TaleEffect, TaleLine, TaleNow, TalePack, Test } from "../../tale/types";
import { chair, club, dezNear, hot, just as filed, L, lostRow, phase, rennerHere, sunnyAvg, sunnyHere, sunnyTeam, thisYear, years } from "./league";
import { act as narr, all, any, first, LOU, mark, near, not, note, pick, rate, say, TAY, W } from "./read";
import { bellIn, game, world, worldOf, youIn } from "./world";

const DEZ = "dez", SUNNY = "nickel", RENNER = "renner", VANCE = "vance", PIKE = "pike", QUADE = "quade", PARENT = "parent", BELL = "bell", JUNIE = "junie";
const ORANGES = "Man with oranges", TWO = "Man in chair two", THREE = "Man in chair three", BARBER = "The barber", PERRY = "Perry", TAPE = "Man with a tape", PAINTER = "The painter", VET = "The man beside you";
type Said = Parameters<typeof say>[1];
const by = (who: string) => (t: Said, m?: Test) => say(who, t, m ?? {});
const sunny = by(SUNNY), dez = by(DEZ), renner = by(RENNER), vance = by(VANCE), pike = by(PIKE), quade = by(QUADE), par = by(PARENT), bell = by(BELL), lou = by(LOU), tay = by(TAY), junie = by(JUNIE), me = by("you");

const ours: Test = (n) => !!n.tale.people[DEZ] && !!W(n).tale?.chair && n.stage === "pro";
const season: Test = phase("season"), summer: Test = phase("summer", "camp"), over: Test = phase("review", "deal", "free");
const seen = (id: string): Test => (n) => !!n.tale.seen[`nba.${id}`];
const chose = (id: string, ...p: string[]): Test => (n) => p.includes(n.tale.seen[`nba.${id}`]?.pick ?? "");
/** The game that scene set up is the one just played. */
const just = (id: string): Test => (n) => { const x = n.tale.seen[`nba.${id}`]; return !!x && n.step - x.at <= 1; };
/** At least so many steps after it. */
const since = (id: string, k: number): Test => (n) => { const x = n.tale.seen[`nba.${id}`]; return !!x && n.step - x.at >= k; };
const stat = (n: TaleNow, k: string) => n.last?.stats[k] ?? 0;
const pts = (n: TaleNow) => stat(n, "pts");
const known = (n: TaleNow, k: string) => n.last?.stats[k] !== undefined;
const won: Test = (n) => !!n.last?.won;
const him = (n: TaleNow) => n.last?.other?.["pts"] ?? 0;
const talks: Test = (n) => !n.tale.people[BELL]?.silent;
const vs = (n: TaleNow) => W(n).tale?.vs ?? [0, 0];
const opp = (t: (n: TaleNow) => number | undefined): Test => (n) => { const x = t(n), l = L(n); return x !== undefined && !!l?.next && l.next.opp === x && x !== l.t; };
const oldTeam = (n: TaleNow) => (thisYear("trade")(n) || W(n).tale?.went?.s === W(n).season - 1 ? W(n).tale?.went?.from : undefined);
/** So far this season: more won than lost, by a lot, or the other way round. */
const losing: Test = (n) => { const l = L(n); return !!l && l.w + l.l >= 25 && l.l > l.w; };
const winning: Test = (n) => { const l = L(n); return !!l && l.w + l.l >= 25 && l.w >= (l.w + l.l) * 0.6; };
const hurt = (days: number): Test => (n) => (L(n)?.out ?? 0) >= days;

type Rest = Omit<Moment, "id" | "thread" | "kind" | "when" | "stage" | "if" | "tag">;
const some = (at: Tag["at"], o: Partial<Tag> = {}): Tag => ({ for: "chapter", chapter: "somebody", ...(at ? { at } : {}), ...o });
const person = (who: string, at: Tag["at"], o: Partial<Tag> = {}): Tag => ({ for: "person", who, chapter: "somebody", ...(at ? { at } : {}), ...o });
const town = (t: NonNullable<Tag["town"]>, at: Tag["at"], o: Partial<Tag> = {}): Tag => ({ for: "town", town: t, chapter: "somebody", ...(at ? { at } : {}), ...o });
const THEN: Tag = { for: "chapter", then: true };
const scene = (thread: string, name: string, kind: Moment["kind"], when: Moment["when"], tag: Tag | null, cond: Test, rest: Rest): Moment =>
  ({ id: `nba.${thread}.${name}`, thread: `nba.${thread}`, kind, when, stage: ["pro"], ...(tag ? { tag } : {}), if: all(ours, cond), ...rest });
const door = (w: string): TaleEffect => ({ world: w });
/** A story that ends without a word when what it waited for can't come any more. */
const quietly = (thread: string, end: string, cond: Test): Moment => scene(thread, "over", "moment", "event", THEN, cond, { end, lines: [] });

export const SOMEBODY_MOMENTS: Moment[] = [
  // ---- what the summers settle, without a word: where Dez went, whether Sunny is kept, whom Renner still coaches
  ...[1, 2, 3, 4, 5, 6].map((y) => scene("books", `year-${y}`, "moment", "event", null, all(years(y), summer, y > 1 ? seen(`books.year-${y - 1}`) : () => true), { must: true, lines: [], do: [door("league-year")], ...(y === 6 ? { end: "closed" } : {}) })),

  // ================================================================ A. summers and openings
  scene("orange", "somebody", "talk", "between", some(["summer", "open"]), years(1, 1), {
    place: "home", end: "told",
    lines: [
      narr("Coral Street. A man outside Fresh Cuts stops with his bag of oranges. He looks at you for too long."),
      ...first("who", say(ORANGES, "You're HIM.", (n) => !!W(n).tale?.top), say(ORANGES, "You're him. No. Wait. You're the one he passes to.")),
      narr("Lou, without looking:"), lou("He's somebody. Buy an orange off him, he'll sign it."),
    ],
    choices: [
      pick("sign", "Sign the orange.", [say(ORANGES, "I'm not gonna eat that now. That's lunch, gone.")], [note("orange")]),
      pick("which", "\"Which one do you think I am?\"", [narr("He honestly tries."), say(ORANGES, "The tall one. Out of the tall ones.")], [near(1, LOU)]),
      pick("not", "\"Not today.\"", [say(ORANGES, "Oh."), narr("To Lou:"), say(ORANGES, "He's gone funny.")], [note("no-orange")]),
    ],
  }),
  scene("hooks", "elsewhere", "phone", "between", person(SUNNY, ["summer", "open"]), all(years(1, 2), (n) => !!chair(n).cut && sunnyTeam(n) !== undefined && !sunnyHere(n)), {
    end: "told",
    lines: [
      narr("A picture first: a locker with two hooks. On the tape: REYES."),
      sunny("Look. HOOKS. It's a one year thing. Half a year. It's a thing where they can say goodbye whenever, but there's hooks."), sunny("New place. They don't know about the sock."),
    ],
    choices: [
      pick("sock", "\"I still have the sock.\"", [narr("A long pause."), sunny("Why would you."), narr("Another one."), sunny("Which drawer.")], [near(2, SUNNY)]),
      pick("when", "\"When do you play us?\"", [sunny("February. I've been looking at it since August, so, that's normal.")], [near(1, SUNNY)]),
      pick("good", "\"Good for you, Sunny.\"", [sunny("Don't say it like a card from a dentist.")], [rate(1, SUNNY)]),
    ],
  }),
  scene("tayjob", "key", "phone", "between", person(TAY, ["summer", "open"]), any(all(chose("tay.pharmacy", "two", "step"), years(1)), all(chose("payroll.title", "none"), (n) => years(2)(n) && !filedNow(n, "payroll.title"))), {
    end: "taken",
    lines: [tay("so the rec center"), tay("the one with the floor"), tay("they want a person for the afternoons"), tay("a whole person. with a key"), tay("nobody there knows you. i asked. one guy said who")],
    choices: [
      pick("take", "\"Take it.\"", [tay("yeah?"), tay("you said that fast"), tay("ok")], [near(2, TAY), note("tay-key")]),
      pick("me", "\"Come work for me instead.\"", [tay("doing what"), tay("being there?"), narr("An hour."), tay("i'm gonna take the key")], [near(-1, TAY), note("tay-key")]),
      pick("who", "\"Who said who?\"", [tay("a guy named Reuben. he's six"), tay("i love him")], [near(1, TAY), note("tay-key")]),
    ],
  }),
  scene("payroll", "title", "phone", "between", person(TAY, ["summer", "open"]), all(chose("tay.pharmacy", "not"), years(1)), {
    end: "asked",
    lines: [tay("ok so"), tay("if i'm not the friend"), tay("what's the job"), tay("because i can drive. i can do tickets. i can tell your cousin no"), tay("i need it to be a real one. with a title")],
    choices: [
      pick("house", "\"You run my house.\"", [tay("that's a mom"), tay("...fine")], [near(1, TAY), note("hired")]),
      pick("none", "\"There isn't a job, Tay.\"", [tay("ok"), tay("yeah no that's right"), tay("the rec center called anyway")], [rate(1, TAY)]),
      pick("make", "\"Make up the title.\"", [tay("Director"), tay("of"), tay("i'll get back to you")], [near(2, TAY), note("hired"), note("director")]),
    ],
  }),
  scene("rice", "weather", "phone", "between", person(PARENT, ["open", "turn", "end"], { day: true }), filed(3, "contract", "trade", "allstar", "injury"), {
    lines: [par("I had it on for the weather."), par("A man with teeth told me about you. Before you did.")],
    choices: [
      pick("about", "\"I was about to call.\"", [par("You were about to. I made rice for about to.")], [near(-1, PARENT)]),
      pick("eat", "\"Did you eat?\"", [narr("A long silence."), par("Don't you do mine.")], [near(2, PARENT)]),
      pick("ask", "\"Sorry. Ask me anything.\"", [narr("A pot lid."), par("Are they feeding you where you're going.")], [near(1, PARENT)]),
    ],
  }),
  // (The next time the news is faster than you are.)
  scene("rice", "saw", "phone", "between", THEN, all(filed(3, "trade", "allstar", "injury"), since("rice.weather", 12)), { end: "saw", lines: [par("I saw.")], do: [near(-1, PARENT)] }),

  // ================================================================ B. the turn
  scene("building", "booed", "talk", "between", some("turn", { team: ["losing"] }), all(season, losing, rennerHere, (n) => L(n)?.rank === 0), {
    place: "office",
    lines: [
      narr("Renner's office. The lights are off."), renner("They're booing. Not. Not you. Around you."),
      renner("I can give you all of it. Every. Or they learn. If they learn we lose more first. Me, I don't have more first."),
    ],
    choices: [
      pick("ball", "\"Give me the ball.\"", [renner("Yeah."), narr("He writes your name and draws a box round it."), renner("God help me, yeah.")], [rate(1, RENNER), note("the-box")]),
      pick("learn", "\"Let them learn.\"", [narr("He takes a long look at the realtor's card on his desk."), renner("Okay. Okay, we'll, okay.")], [near(2, RENNER)]),
      pick("need", "\"What do you need, coach?\"", [renner("June."), narr("He hears himself."), renner("Go.")], [near(1, RENNER)]),
    ],
  }),
  scene("building", "checked", "talk", "after-game", THEN, all(since("building.booed", 3), rennerHere, any((n) => stat(n, "ast") >= 7, (n) => stat(n, "fga") >= 20)), {
    place: "locker", end: "checked",
    lines: [...first("how",
      narr("He says nothing. He draws the box again.", (n) => stat(n, "fga") >= 20 && stat(n, "ast") < 7),
      renner("That.", (n) => stat(n, "ast") >= 7))],
  }),
  quietly("building", "gone", all(seen("building.booed"), not(rennerHere))),
  scene("corner", "plane", "talk", "between", some("turn", { team: ["winning"] }), all(season, winning, (n) => (L(n)?.rank ?? 0) >= 2), {
    place: "bus", end: "said",
    lines: [
      narr("On the plane, beside a man you have been sitting next to for a month."),
      ...first("who", dez("You're good on this team. That's the trouble with it. Good here.", dezNear), say(VET, () => "You're good on this team. That's the trouble with it. Good here.")),
      dez("Young man, somewhere there's a bad team that would let you be wonderful. I'd think about which one you want to be.", dezNear),
    ],
    choices: [
      pick("win", "\"I want to win.\"", [...first("a", dez("Then learn to like the corner. I'm told it's lovely.", dezNear), say(VET, () => "Then learn to like the corner. I'm told it's lovely."))], [note("wants-win")]),
      pick("ball", "\"I want the ball.\"", [...first("a", dez("Say that to Vance. Not out loud on a plane.", dezNear), say(VET, () => "Say that to Vance. Not out loud on a plane."))], [note("wants-ball")]),
      pick("know", "\"I don't know yet.\"", [...first("a", dez("Good. That's the first sensible thing from your row.", dezNear), say(VET, () => "Good. That's the first sensible thing from your row."))], [rate(1, DEZ)]),
    ],
  }),
  scene("traded", "gift", "talk", "between", some(["open", "turn", "end"], { day: true, is: ["traded"] }), all(filed(4, "trade"), (n) => W(n).tale?.went?.s === W(n).season), {
    place: "office",
    lines: [
      pike("First, I want to say what a gift."),
      pike((n) => `The growth. The punctuality. We've been so lucky, and the ${club(n, W(n).tale?.went?.to)} are about to be so lucky, and it's effective as of nine this morning.`),
    ],
    choices: [
      pick("wrote", "\"You wrote it down, didn't you?\"", [narr("He slides the page over."), pike("In your words. With real appreciation.")], [near(-1, PIKE)], chose("office.deadline", "trade")),
      pick("who", "\"Who did you get for me?\"", [pike("Two very exciting pieces.")], [rate(1, PIKE)]),
      pick("leave", "Get up and leave.", [pike("Take the water. Please. It's yours.")], [near(-2, PIKE)]),
    ],
  }),
  scene("traded", "stool", "talk", "between", THEN, seen("traded.gift"), {
    place: "locker",
    lines: [
      narr("A locker room you don't know. There's no folding chair by the door. There's a stool. A kid is on it."),
      say("A kid", "Are you keeping yours long? Sorry. They said you'd take it off somebody and I'm doing math."),
    ],
    choices: [
      pick("name", "\"What's your name?\"", [say(PERRY, "Perry. Nobody's asked. I've been here since September.")], [note("perry")]),
      pick("sit", "\"Not yours. Sit.\"", [say("A kid", "Cool."), narr("He doesn't believe you. He sits very carefully.")], [note("perry-sat")]),
      pick("carry", "Carry the stool away from the door.", [say("A kid", "That's, you can't, it goes there."), narr("He follows it.")], [note("stool")]),
    ],
  }),
  scene("traded", "tunnel", "faceoff", "before-game", THEN, all(seen("traded.stool"), season, opp(oldTeam)), {
    place: "tunnel", must: true,
    lines: [
      narr("You turn left out of habit. An usher turns you around, gently."),
      sunny("You went the WRONG WAY. I saw it. I'm never telling anyone, I've told two people.", (n) => sunnyTeam(n) === oldTeam(n)),
      sunny("I'm guarding you some of it. Be bad. As a friend.", (n) => sunnyTeam(n) === oldTeam(n)),
    ],
  }),
  scene("traded", "after", "talk", "after-game", THEN, just("traded.tunnel"), {
    place: "locker", end: "back",
    lines: [
      ...first("how",
        narr("A card from Mr. Pike. It says \"So proud.\"", (n) => won(n) && pts(n) >= 20),
        sunny("You were polite. I hate that for us.", (n) => won(n) && sunnyTeam(n) !== undefined && sunnyTeam(n) === oldTeam(n)),
        sunny("I'm not gonna enjoy this in front of you.", (n) => !won(n) && sunnyTeam(n) !== undefined && sunnyTeam(n) === oldTeam(n))),
      narr("He enjoys it very slightly to the side.", (n) => !won(n) && sunnyTeam(n) !== undefined && sunnyTeam(n) === oldTeam(n)),
    ],
  }),
  quietly("traded", "never", all(seen("traded.stool"), not(seen("traded.tunnel")), (n) => W(n).season > (W(n).tale?.went?.s ?? 0) + 1)),
  scene("lawn", "sold", "phone", "between", some(["open", "turn", "end"], { day: true }), all(thisYear("coach.fired"), (n) => chair(n).fired === undefined && rennerHere(n)), {
    end: "called",
    do: [door("renner-fired")],
    lines: [
      narr("Your phone, seven in the morning."), renner("It sold. The. The house."),
      renner("That's not why. I'm calling. Last year you, in the hall.", seen("coach.house")),
      ...first("then",
        renner("You took half. Nobody takes.", chose("coach.house", "me")),
        renner("You asked was I okay. I said lift. Wrong. That was.", chose("coach.house", "ok")),
        renner("You didn't say anything. That was the right. Amount.", chose("coach.house", "quiet"))),
      narr("A truck beeps.", chose("coach.house", "me")), renner("I kept it.", chose("coach.house", "me")),
      renner("Don't call me Coach."), narr("A long pause."), renner("Call me it once."),
    ],
    choices: [
      pick("coach", "\"Coach.\"", [narr("He hangs up.")], [near(3, RENNER), note("coach-once")]),
      pick("kids", "\"What do your kids call you?\"", [narr("It takes him a while."), renner("Dad, when they want."), narr("Then the line is dead.")], [near(2, RENNER)]),
    ],
  }),
  scene("sitting", "tonight", "faceoff", "before-game", some(["turn", "end"], { day: true, is: ["benched"] }), all(season, filed(6, "benched"), rennerHere), {
    place: "tunnel",
    lines: [renner("Not tonight. Start. You're not."), renner("It's not forever. It might. No. It's not tonight, that's what I've got.")],
    choices: [
      pick("tov", "\"Is it the turnovers?\"", [narr("He points at the floor, twice."), renner("Our color. Theirs.")], [rate(1, RENNER)], (n) => stat(n, "tov") >= 4),
      pick("fine", "\"Fine.\"", [renner("Don't fine me."), narr("He waits to see if you mean it.")], [near(-1, RENNER)]),
      pick("who", "\"Who's starting?\"", [...first("a", narr("He looks at Sunny, then anywhere else.", sunnyHere), narr("He looks anywhere else."))], [near(1, RENNER)]),
    ],
  }),
  scene("sitting", "after", "phone", "after-game", THEN, just("sitting.tonight"), {
    must: true,
    lines: [...first("how", dez("You were angry in a useful direction, young man.", (n) => pts(n) >= 12), narr("Your parent sends a picture of a plate. Nothing else."))],
  }),
  scene("sitting", "again", "moment", "between", THEN, all(since("sitting.tonight", 2), (n) => W(n).pro?.starter === true), {
    place: "locker", end: "back", lines: [narr("You start again. The man who had your spot hands you the warmup top without looking at you.")],
  }),
  quietly("sitting", "stayed", all(seen("sitting.tonight"), summer)),
  scene("boats", "leg", "talk", "between", some(["open", "turn", "end"], { day: true, is: ["hurt"] }), all(hurt(30), any(dezNear, sunnyHere)), {
    place: "training",
    lines: [
      ...first("who", dez("Don't watch the screen. Watch your leg do nothing. It's very good at it.", dezNear), sunny("I brought you the worst magazine they had. It's about boats. You're gonna get so into boats.")),
    ],
    choices: [
      pick("who", "\"Who's playing my minutes?\"", [narr((n) => `${stand(n)}.`), ...first("a", dez("He's doing all right. You asked.", dezNear), sunny(() => "He's doing all right. You asked."))], [note("asked-minutes")]),
      pick("stay", "\"Stay a while.\"", [narr("An hour, about nothing, and it's the best hour of the month.")], [near(2, DEZ), near(1, SUNNY)]),
      pick("alone", "\"I want to be alone.\"", [...first("a", narr("He goes, and leaves the door open.", dezNear), narr("The magazine stays."))], [near(-1, SUNNY)]),
    ],
    end: "sat",
  }),

  // ================================================================ C. where Dez went
  scene("suit", "clipboard", "talk", "between", some("open"), all(season, (n) => chair(n).dez === "coach" && dezNear(n)), {
    place: "gym", end: "told",
    lines: [
      narr("First practice. Dez in a suit, holding a clipboard like a hot dish."),
      dez("Good morning, young man. I've been asked to tell you what you're doing wrong. I asked for the job, to be honest."),
    ],
    choices: [
      pick("strange", "\"You look strange.\"", [dez("These shoes have no give. I don't know how you people live.")], [near(1, DEZ)]),
      pick("go", "\"Go on, then.\"", [narr("He flips a page. It's blank."), dez("I'm saving it.")], [rate(1, DEZ)]),
      pick("miss", "\"Do you miss it?\"", [narr("He watches the floor a long while."), dez("Every afternoon at about four.")], [near(2, DEZ)]),
    ],
  }),
  scene("colors", "wave", "faceoff", "before-game", person(DEZ, ["open", "turn", "end"], { day: true }), all(season, (n) => chair(n).dez === "other", opp((n) => chair(n).dt)), {
    place: "tunnel",
    lines: [
      narr("He is in a folding chair again, at the end of their bench. He waves with the hand holding the coffee."),
      dez("They're very bad here. I'm enjoying it enormously."), dez("If I get in, you'll guard me properly. Don't you dare be kind."),
    ],
  }),
  scene("colors", "after", "talk", "after-game", THEN, all(just("colors.wave"), (n) => known(n, "dzOMin")), {
    place: "tunnel", end: "met",
    lines: [...first("how",
      narr("He never got in. He is already taking off his shoes.", (n) => stat(n, "dzOMin") === 0),
      dez("You were kind. I counted two.", (n) => !won(n) && stat(n, "dzOPts") > 0),
      dez("Thank you. That was rude of you, and thank you.", won))],
  }),
  quietly("colors", "missed", all(since("colors.wave", 2), not(seen("colors.after")))),

  // ================================================================ D. games that count
  scene("pages", "big", "talk", "between", some("end", { day: true }), all(phase("deal", "free"), years(2)), {
    place: "home",
    lines: [
      narr("A diner. She has the pages face down."),
      vance("Is it the biggest thing that's happened to you? It's the biggest. Is it the biggest that will? No. Who says no? I say no."),
      vance("You told a man on a plane you want the ball. How do I know? I know.", mark("wants-ball")), vance("You told a man on a plane you want to win. How do I know? I know.", mark("wants-win")),
      vance("Do they want you long? They want you long. Do you want long?"), narr("She stops."), vance("That one I can't do."),
    ],
    choices: [
      pick("long", "\"Long. I'm staying.\"", [vance("Staying? Good. Is Coral Street going to hear it tonight? It is.")], [near(1, VANCE)]),
      pick("short", "\"Short. I'll be worth more.\"", [vance("Will you?"), narr("She looks at your knees."), vance("Probably. Do I like probably? I charge for it.")], [rate(1, VANCE)]),
      pick("go", "\"I want to go.\"", [vance("Go where? Somewhere that wants you to be the thing? I have two. Is one of them awful? One is awful.")], [near(-1, VANCE)]),
      pick("you", "\"What would you do?\"", [vance("What would I?"), narr("A long time."), vance("Don't sign today. Sign nothing today. Eat something.")], [near(2, VANCE), note("said-wait")]),
    ],
  }),
  // (Signed the same day after all: nothing happened then. It comes up when his name does.)
  scene("pages", "today", "phone", "between", THEN, all(mark("said-wait"), signedAtOnce, since("pages.big", 10), filed(4, "trade", "trade.ask")), { end: "warned", lines: [vance("Did I say today?")], do: [rate(-1, VANCE)] }),
  quietly("pages", "signed", all(since("pages.big", 30), season, any(not(mark("said-wait")), not(signedAtOnce), since("pages.big", 160)))),
  scene("train", "can", "talk", "between", town("train", ["open", "turn"]), all(mark("can"), years(2), seen("pages.big"), (n) => (L(n)?.deal ?? 0) >= 3), {
    place: "home", end: "hung",
    lines: [
      narr("Your face goes past on the train, very large, holding a can. Page six."),
      vance("Is it coming off? It is not coming off. Did somebody write forever? Somebody did."), lou("I don't stock him."), me("Lou. It's me."), lou("That's you. I don't stock that one."),
    ],
  }),
  scene("clip", "three-years", "talk", "between", town("stand", ["open", "turn"], { role: ["starter", "star"] }), all(years(3, 3), season, (n) => W(n).pro?.starter === true), {
    place: "home", end: "watched",
    lines: [
      narr("The big screen at Lou's."),
      quade("Did I say three years? I said three years. But a man who says \"three years\" is not saying THREE years, he is saying a season of the soul, and this young man has had at most one of those."),
      narr("They play the old clip. He talks over it."), quade("A lovely front door. I stand by the door."),
      narr("Lou turns the sound down with a fish fork."), lou("He's in year four. Exact."),
    ],
    choices: [
      pick("again", "Watch it again.", [narr("He is smaller than you remember.")], [rate(1, QUADE)]),
      pick("off", "\"Switch it off, Lou.\"", [lou("After the part where he sweats.")], [near(1, LOU)]),
    ],
  }),

  // ---- story night: Twelve
  scene("twelve", "number", "faceoff", "before-game", some("end", { day: true }), all(season, (n) => L(n)?.left === 1 && !L(n)?.next?.po, sunnyHere, (n) => { const a = sunnyAvg(n); return a !== undefined && a >= 2 && a < 11; }), {
    place: "tunnel", must: true, do: [door("note:Sunny: 12 points")],
    lines: [sunny("Okay so don't make it weird."), me("Make what weird?"), sunny("Nothing. Twelve. I need twelve. I'm not asking. I'm telling you a number. People say numbers.")],
  }),
  scene("twelve", "got-it", "talk", "after-game", THEN, all(just("twelve.number"), (n) => stat(n, "nkPts") >= 12), {
    place: "locker", end: "twelve", do: [door("sunny-safe"), near(2, SUNNY)],
    lines: [
      ...first("how",
        sunny("You kept, I kept, you KEPT throwing it.", (n) => stat(n, "nkFed") >= 3),
        sunny("I got it! Weird angles, mostly. Did you see any of them? Say you saw one.")),
      narr("He sits down, and for once stops.", (n) => stat(n, "nkFed") >= 3),
      sunny("I called my mom from the bench. You're not allowed. They took my phone.", (n) => stat(n, "nkFed") >= 3),
    ],
  }),
  scene("twelve", "enough", "talk", "after-game", THEN, all(just("twelve.number"), (n) => known(n, "nkPts") && stat(n, "nkPts") < 12 && stat(n, "nkFed") + stat(n, "nkMissed") >= 4), {
    place: "locker", end: "enough", do: [near(1, SUNNY)],
    lines: [sunny("You gave me enough. Write that down, somewhere it's from you. You gave me enough.")],
  }),
  scene("twelve", "short", "talk", "after-game", THEN, all(just("twelve.number"), (n) => known(n, "nkPts") && stat(n, "nkPts") < 12 && stat(n, "nkFed") + stat(n, "nkMissed") < 4), {
    place: "locker",
    lines: [
      ...first("w", sunny("Good win.", won), sunny("Tough one.")),
      ...first("n", sunny("You good? Ten's a good number. Some number is.", (n) => stat(n, "nkPts") === 10), sunny((n) => `You good? ${words(stat(n, "nkPts"))}'s a good number. Some number is.`)),
    ],
    choices: [
      pick("forgot", "\"I forgot.\"", [sunny("No, I know. I know you did.")], [near(-1, SUNNY), note("forgot-him")]),
      pick("pike", "\"I'll talk to Pike.\"", [sunny("Don't say it if you're not gonna.")], [note("said-pike")]),
    ],
  }),
  scene("twelve", "door", "talk", "between", THEN, all(mark("said-pike"), since("twelve.short", 1)), {
    place: "office", end: "door",
    lines: [narr("The next day. Mr. Pike's door is open.")],
    choices: [
      pick("in", "Go in.", [pike("What a thoughtful question."), narr("He writes a name down.")], [near(3, SUNNY), door("sunny-safe")]),
      pick("past", "Walk past.", [narr("The door stays open behind you all the way down the hall.")], [note("walked-past")]),
    ],
  }),
  quietly("twelve", "played", all(since("twelve.number", 3), not(mark("said-pike")))),

  // ---- story night: Bell, when it counts
  scene("pen", "before", "phone", "before-game", some(["turn", "end"], { day: true }), all(season, talks, (n) => !!L(n)?.meets && vs(n)[0] + vs(n)[1] > 0), {
    must: true,
    lines: [bell((n) => `${vs(n)[0]} to ${vs(n)[1]}. that's us since the first one`), bell("this one i'm writing in pen")],
    choices: [
      pick("in", "\"What were the others in?\"", [bell("pencil. in case")], [near(1, BELL)]),
      pick("ahead", "\"I'm ahead.\"", [bell("yes. i know which nights")], [rate(1, BELL)], (n) => vs(n)[0] > vs(n)[1]),
      pick("luck", "\"Good luck.\"", [bell("no")], [near(1, BELL)]),
    ],
  }),
  scene("pen", "after", "phone", "after-game", THEN, all(just("pen.before"), (n) => !!n.last?.other), {
    must: true,
    end: "written",
    lines: [
      ...first("who",
        bell((n) => `ok. ${pts(n)}, ${him(n)}. pen`, (n) => won(n) && pts(n) > him(n)),
        bell("you got me. my team got you. i only write one of those", (n) => !won(n) && pts(n) > him(n)),
        bell("take it. i have the other one", (n) => won(n) && pts(n) < him(n)),
        bell((n) => `${him(n)}. ${pts(n)}.`)),
      narr("A minute.", (n) => !won(n) && pts(n) < him(n)), bell("are you all right. that was low for you", (n) => !won(n) && pts(n) < him(n)),
    ],
  }),
  quietly("pen", "unwritten", all(since("pen.before", 2), not(seen("pen.after")))),
  scene("sandals", "bus", "talk", "between", some("end", { day: true }), all(talks, (n) => !!L(n)?.series), {
    place: "bus", end: "said",
    lines: [
      narr("No phone. He is waiting by your bus in socks and sandals."), bell("i didn't write the last one yet"),
      ...first("who",
        bell("will you say the number. i don't want to", (n) => (L(n)?.series?.[0] ?? 0) >= 4),
        bell((n) => `${L(n)?.series?.[1]} to ${L(n)?.series?.[0]}. it doesn't feel how i thought. is that normal`)),
    ],
    choices: [
      pick("say", "Say the number.", [narr("He writes, standing up, against the bus.")], [rate(2, BELL)]),
      pick("food", "\"Get food with me.\"", [bell("in this?"), narr("He looks at his sandals."), bell("yes")], [near(3, BELL), note("fed-bell")]),
      pick("next", "\"Next year.\"", [bell("you don't know that there is one."), narr("A moment."), bell("ok. next year")], [near(1, BELL)]),
    ],
  }),

  // ---- story night: the last shot
  scene("address", "corner", "faceoff", "before-game", some("end", { day: true }), all(season, sunnyHere, (n) => { const l = L(n); return !!l?.next && ((l.homeLeft === 1 && l.next.home && !l.next.po) || l.edge); }), {
    place: "tunnel", must: true, do: [door("note:Sunny is in the corner")],
    lines: [
      narr("He is retying a shoe that is tied."),
      sunny("If it's close at the end. If. I'm in the corner. I've been in the corner since I got here, I know where it is."), sunny("You don't have to. I'm just saying where I'll be. Like an address."),
    ],
  }),
  scene("address", "his", "talk", "after-game", THEN, all(just("address.corner"), hisIn), {
    place: "locker", end: "his", do: [near(2, SUNNY), note("his-shot")],
    lines: [narr("He doesn't say anything. He stands there with his hand still up until somebody takes it down."), sunny("Address.")],
  }),
  scene("address", "mine", "talk", "after-game", THEN, all(just("address.corner"), mineIn), {
    place: "locker", end: "mine", do: [near(1, SUNNY), note("my-shot")],
    lines: [sunny("That was yours. That was, yeah. Obviously."), narr("He jumps on you last."), me("I saw you."), sunny(() => "I know you did. That's the part.")],
  }),
  scene("address", "after", "talk", "after-game", THEN, all(just("address.corner"), any(tan, hisOut, mineOut)), {
    place: "locker", end: "sent", do: [near(1, SUNNY)],
    lines: [
      sunny("You sent it.", hisOut), narr("A long time.", hisOut), sunny("It was a good address. I wasn't home.", hisOut),
      sunny("Hey. Good miss. No, I mean it, it looked expensive.", mineOut), me("I saw you.", mineOut), sunny(() => "I know you did. That's the part.", mineOut),
      sunny("I stood in that corner for nothing. I got a tan.", tan),
    ],
  }),
  quietly("address", "unseen", all(since("address.corner", 2), not(any(seen("address.his"), seen("address.mine"), seen("address.after"))))),
  scene("napkin", "guards", "faceoff", "before-game", person(SUNNY, ["open", "turn", "end"]), all(season, (n) => sunnyTeam(n) !== undefined && !sunnyHere(n), opp(sunnyTeam)), {
    place: "tunnel", do: [door("note:Sunny is guarding you")],
    lines: [sunny((n) => `I know your move. I had ${chair(n).cut ? "half a year" : "two years"} of your move. I've got it on a napkin.`)],
  }),
  scene("napkin", "after", "talk", "after-game", THEN, just("napkin.guards"), {
    place: "tunnel", end: "framed", do: [door("sunny-room"), near(1, SUNNY)],
    lines: [...first("how", sunny("The napkin was old.", (n) => pts(n) >= 20), sunny("THE NAPKIN. I'm framing the napkin.")), sunny("Has your bench got room next summer? I'm asking for a napkin.")],
  }),

  // ================================================================ E. people, between games
  scene("director", "kitchen", "talk", "between", person(TAY, ["open", "turn", "end"]), all(mark("hired"), season), {
    place: "bus", end: "said",
    lines: [
      narr("A car, late. Tay talks to the windshield."), tay("The guy from your cousin's thing has been in your kitchen four times this week. You've been there twice."),
      ...first("as", tay("I'm saying it as the Director.", mark("director")), tay("I'm saying it as the person who runs your house.")),
    ],
    choices: [
      pick("go", "\"Tell him to go.\"", [tay("Already did. Tuesday. I wanted you to have wanted it.")], [near(2, TAY)]),
      pick("family", "\"He's family.\"", [tay("He's your cousin's barber.")], [near(-1, TAY), note("said-no")]),
      pick("job", "\"That's not your job.\"", [narr("A long red light."), tay("Which one.")], [near(-2, TAY), note("said-no")]),
    ],
  }),
  scene("whistle", "nine", "talk", "between", person(TAY, ["open", "turn", "end"]), all(mark("tay-key"), season), {
    place: "gym", end: "seen",
    lines: [narr("The rec center, on a day off. Tay is in the middle of the floor with a whistle, losing to nine children."), tay("don't. if they see you it's over. it'll be about you for a week")],
    choices: [
      pick("stay", "Stay behind the door.", [narr("Through the gap: Tay teaching your step-back, and saying whose it is. It isn't you.")], [near(2, TAY), note("behind-door")]),
      pick("in", "Walk in.", [narr("It's about you for a week."), tay("cool. great. reuben cried")], [near(-1, TAY)]),
      pick("ref", "\"Can I ref?\"", [tay("you travel"), tay("you've always traveled")], [near(1, TAY)]),
    ],
  }),
  scene("sentence", "paper", "talk", "between", person(DEZ, ["turn", "end"]), all(season, dezNear, any(hot(3, 82), filed(6, "allstar"))), {
    place: "gym",
    lines: [dez("Well done, young man. Truly. Very nice. Everyone says so."), dez("You've stopped looking before you shoot."), narr("He goes back to his paper. That was the whole thing.")],
    choices: [
      pick("since", "\"Since when?\"", [dez("Since people started telling you that you're wonderful.")], [rate(1, DEZ)]),
      pick("quiet", "Say nothing.", [narr("Next game, he doesn't watch the ball. He watches your head.")], [near(1, DEZ)]),
    ],
  }),
  scene("sentence", "nod", "moment", "after-game", THEN, all(since("sentence.paper", 2), dezNear, (n) => stat(n, "ast") >= 7), { place: "gym", end: "looked", lines: [narr("He folds the paper down and nods, once.")], do: [near(2, DEZ)] }),
  quietly("sentence", "dropped", all(seen("sentence.paper"), any(summer, not(dezNear)))),
  scene("paint", "board", "talk", "between", town("stand", ["turn", "end"]), all(years(2), season, not(lostRow(4)), any(not(mark("off-board")), seen("town.earned-back")), (n) => (L(n)?.w ?? 0) + (L(n)?.l ?? 0) >= 20), {
    place: "home",
    lines: [
      narr("Your sandwich is now painted on the board instead of chalked."), lou("Paint's for fish that isn't going anywhere."), lou("Are you going anywhere?"),
      ...first("deal", me("No.", (n) => (L(n)?.deal ?? 0) >= 3), me("I don't know.")),
      ...first("lou", lou("Good. That was an expensive brush.", (n) => (L(n)?.deal ?? 0) >= 3), narr("Lou looks at the paint for a long time.")),
      lou("Fish doesn't care.", (n) => (L(n)?.deal ?? 0) < 3),
    ],
    do: [note("painted")],
  }),
  scene("paint", "half", "moment", "between", THEN, all(mark("painted"), since("paint.board", 1), filed(4, "trade")), { place: "home", end: "half", lines: [narr("Lou doesn't paint over your name. Lou hangs the price sign over half.")] }),
  quietly("paint", "dry", since("paint.board", 170)),
  scene("shop", "that-week", "talk", "between", town("barber", ["open", "turn", "end"]), all(season, years(1)), {
    place: "home", end: "argued",
    lines: [
      narr("Fresh Cuts."), say(TWO, "That's my boy."), say(THREE, "That's the city's boy now, he don't come in."), say(TWO, "He's in the CHAIR."), say(THREE, "First time since spring."),
      ...first("orange", say(THREE, "Signed a man's orange. Man's had it on the shelf. It's turning.", mark("orange")), say(THREE, "Ask him about the orange man. Go on.", mark("no-orange"))),
    ],
    choices: [
      pick("still", "\"I still come in.\"", [say(TWO, "He still comes in."), say(THREE, "For how long, though.")], [near(1, LOU)]),
      pick("radio", "\"Somebody turn that radio up.\"", [say(BARBER, "It's my radio.")], [rate(1, LOU)]),
      pick("done", "\"What would you have done?\"", [narr("Every man in the shop answers at once, for eleven minutes.")], [near(1, LOU)]),
    ],
  }),
  scene("van", "lamp", "talk", "between", person(SUNNY, "summer"), all(summer, years(2), (n) => chair(n).nt === -1), {
    must: true,
    place: "home",
    lines: [narr("Coral Street, July. A van outside his building. He is loading it alone. A lamp with no shade.")],
    choices: [
      pick("stop", "Stop.", [
        sunny("Don't help. If you help it's a moving day, and it's not a day, it's just some stuff going in a van."),
        sunny("I asked Pike did you come by. He said what a thoughtful question.", mark("walked-past")),
      ], [near(1, SUNNY), note("stopped")]),
      pick("walk", "Walk past.", [narr("Nothing is said, ever.")], [near(-3, SUNNY), note("walked-on")]),
    ],
  }),
  scene("van", "lets-you", "talk", "between", THEN, mark("stopped"), {
    place: "home", end: "loaded",
    lines: [narr("There is still the lamp.")],
    choices: [
      pick("lamp", "Take the lamp.", [narr("He lets you.")], [near(2, SUNNY), note("lamp")]),
      pick("call", "\"I'll call.\"", [sunny("In July or like, next week?")], [rate(-1, SUNNY)]),
    ],
  }),
  quietly("van", "past", mark("walked-on")),
  scene("taller", "left", "talk", "between", town("junie", ["summer", "open"]), years(1), {
    place: "gym", end: "counted",
    lines: [
      narr("The Cage. She is taller."), junie("Do you still go left?"),
      ...first("how", junie("Watch.", mark("junie-1")), junie("It's okay. I learned it off the TV. They show the slow one.")),
      narr("It is your move. The second half of it is not yours, and it's better.", mark("junie-1")),
    ],
    choices: [
      pick("five", "\"One game. To five.\"", [junie("To eleven.")], [near(3, JUNIE), note("junie-2")]),
      pick("next", "\"Next time.\"", [junie("Okay."), narr("She has stopped saying it the old way.")], [near(-1, JUNIE)]),
    ],
  }),
  scene("rectangle", "tape", "talk", "between", town("grounds", ["summer", "open", "turn", "end"]), years(2), {
    place: "gym", end: "begun",
    lines: [
      narr("The fence. There's a sign now with a picture of a parking garage, and a family smiling at it. The man has his tape out again."),
      say(TAPE, "Nothing personal. It's a very good rectangle."), lou("He says I can have a stand on level two."),
    ],
    choices: [
      pick("who", "\"Who do I talk to?\"", [narr("He hands you a card."), say(TAPE, "They love it when somebody calls. Somebody.")], [note("card")]),
      pick("long", "\"How long have we got?\"", [say(TAPE, "Till spring after next."), narr("He lets the tape snap back.")], [near(1, LOU)]),
      pick("just", "\"It's just a court.\"", [narr("Junie is by the fence. She heard.")], [near(-2, JUNIE), note("just-a-court")]),
    ],
  }),
  scene("pot", "area", "talk", "between", person(PARENT, ["open", "turn", "end"]), all(season, any(lostRow(6), hurt(20))), {
    place: "home", end: "ate",
    lines: [
      narr("Your place. A knock. Your parent, with a pot, off a five-hour bus."), par("I was in the area."),
      par("Sit. Don't tell me about it. If you tell me about it I'll have an opinion and you've had those."),
    ],
    choices: [
      pick("eat", "Eat.", [narr("Neither of you speaks. It's the most anyone has said all month.")], [near(3, PARENT)]),
      pick("scared", "\"Are you scared I'm done?\"", [narr("The lid goes on the pot, and off again."), par("You want more of this.")], [near(1, PARENT)]),
      pick("tay", "Call Tay over.", [...first("a", narr("Tay was already on the stairs.", mark("hired")), narr("Tay comes after nine.", mark("tay-key")), narr("Tay comes."))], [near(1, PARENT), near(1, TAY)]),
    ],
  }),

  // ================================================================ F. the end of a season
  scene("wall", "panel", "talk", "between", town("wall", "end", { day: true }), all(over, years(2)), {
    place: "home",
    lines: [
      narr("June, Coral Street. The painter is lower on the ladder now."), say(PAINTER, "What happened this year?"),
      narr("Sunny is already there, holding a photo.", all(mark("his-shot"), sunnyHere)), sunny("I'm just dropping off a reference.", all(mark("his-shot"), sunnyHere)),
    ],
    choices: [
      pick("shot", "The last shot.", [narr("The ladder creaks. A hand, and a ball that has just left it.")], [note("panel-shot")], any(mark("his-shot"), mark("my-shot"))),
      pick("star", "The all-star year.", [narr("Chalk first. Then gold, thin, so it lasts.")], [note("panel-star")], lastYear("allstar")),
      pick("new", "The new colors.", [narr("The old ones stay under them. You can see it in the right light.")], [note("panel-new")], lastYear("trade")),
      pick("grey", "\"Leave it grey.\"", [...first("a", say(PAINTER, "Grey again? Two greys start to look like a choice.", chose("town.wall", "grey")), narr("Grey goes up quickly."))], [near(1, LOU)]),
    ],
  }),
  scene("wall", "bigger", "talk", "between", THEN, all(over, years(5), seen("wall.panel"), bellBetter), {
    place: "home", end: "beside",
    lines: [narr("The fifth year."), say(PAINTER, "Somebody's asked for him next to you. Bigger. I only paint what happened.")],
    choices: [
      pick("paint", "\"Paint him.\"", [narr("By August he is up there, looking past you.")], [near(2, BELL), note("beside-him")]),
      pick("small", "\"Smaller.\"", [say(PAINTER, "I don't do smaller.")], [near(-1, BELL)]),
    ],
  }),
  quietly("wall", "dry", all(years(6), seen("wall.panel"), not(bellBetter))),
  scene("tape", "chair", "talk", "between", some("end", { day: true }), all(over, years(3), lastOfIt), {
    place: "home", end: "kept", must: true,
    lines: [
      narr("Your garage. The chair from year one. The tape on the back is still two names deep."),
      ...first("who", sunny("Are you keeping that?", sunnyHere), junie(() => "Are you keeping that?")),
    ],
    choices: [
      pick("yes", "\"Yes.\"", [narr("It goes back behind the paint cans.")], [note("chair-kept")]),
      pick("take", "\"Take it.\"", [...first("a", narr("Sunny takes it. He sits on it in your drive for a while.", sunnyHere), narr("She takes it. She sits on it in your drive for a while."))], [note("chair-given")]),
      pick("arena", "\"It belongs at the arena.\"", [narr("Next October it is by the door again. Somebody else's knees.")], [note("chair-arena")]),
    ],
  }),
];

// ---------------------------------------------------------------- what those ask

function filedNow(n: TaleNow, id: string) { const x = n.tale.seen[`nba.${id}`]; return !!x && n.step - x.at < 40; }
/** The man who has his minutes: the best other one at his spot. */
function stand(n: TaleNow): string {
  const w = W(n), m = youIn(w);
  return w.lg.players.filter((p) => m && p.t === m.t && p !== m && p.p === m.p).sort((a, b) => b.ovr - a.ovr)[0]?.n ?? "The kid from the end of the bench";
}
/** A new deal the very day she said not to. */
function signedAtOnce(n: TaleNow) { const x = n.tale.seen["nba.pages.big"]; return !!x && n.save.facts.some((f) => f.k === "contract" && f.at >= x.at && f.at - x.at <= 1); }
function lastYear(k: string): Test { return (n) => n.save.facts.some((f) => f.k === k && f.s === W(n).season); }
/** More points a game than you over both your careers. */
function bellBetter(n: TaleNow) {
  const w = W(n), a = bellIn(w), b = youIn(w), avg = (p: typeof a) => (p && p.cs.gp + p.s.gp > 40 ? (p.cs.pts + p.s.pts) / (p.cs.gp + p.s.gp) : undefined), [x, y] = [avg(a), avg(b)];
  return x !== undefined && y !== undefined && x > y;
}
/** This was the chapter's last season. */
function lastOfIt(n: TaleNow) { const d = seasonOf(n.tale); return !!d && d.ch === "somebody" && opensNext(n.save, d); }
/** The last shot, as far as it was seen. (`lastIn` is only known where you were on the floor for it.) */
const near10 = (n: TaleNow) => Math.abs(n.last?.margin ?? 99) < 10;
function tan(n: TaleNow) { return !near10(n); }
function hisIn(n: TaleNow) { return near10(n) && won(n) && stat(n, "nkLast") === 1 && n.last?.stats["lastIn"] === 1; }
function hisOut(n: TaleNow) { return near10(n) && stat(n, "nkLast") === 1 && n.last?.stats["lastIn"] === 0; }
function mineIn(n: TaleNow) { return near10(n) && won(n) && stat(n, "lastMine") === 1 && n.last?.stats["lastIn"] === 1; }
function mineOut(n: TaleNow) { return near10(n) && stat(n, "lastMine") === 1 && n.last?.stats["lastIn"] === 0; }
const WORDS = ["None", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven"];
function words(k: number) { return WORDS[k] ?? String(k); }

// ---------------------------------------------------------------- the doors

/** Fewer than this a night, and nobody spoke for him: he isn't kept. */
const KEEPS = 6;
/**
 *   league-year   a summer: where Dez goes (once), and whether Sunny is kept, by what he did in your games.
 *   sunny-safe    his spot next year is his.   sunny-room   he asked, and your bench has room next summer.
 *   renner-fired  he isn't your coach any more.
 */
function doors(save: CareerSave, name: string): CareerSave {
  const w = worldOf(save), t = w.tale, c = t?.chair;
  if (!t || !c || !["league-year", "sunny-safe", "sunny-room", "renner-fired"].includes(name)) return world(save, name);
  const mine = youIn(w)?.t ?? -1, put = (x: typeof c): CareerSave => ({ ...save, world: { ...w, tale: { ...t, chair: x } } });
  if (name === "sunny-safe") return put({ ...c, safe: w.season });
  if (name === "sunny-room") return put({ ...c, room: w.season });
  if (name === "renner-fired") return put({ ...c, fired: w.season });
  if (mine < 0) return save;
  const teams = w.lg.teams.length, other = (k: number) => (mine + 1 + ((w.seed + w.season * 7 + k) % (teams - 1))) % teams;
  // The first summer: what you said to him, and what they told him.
  if (c.rt === undefined) {
    const m = save.tale?.marks ?? {}, stays = !!m["spoke-up"], away = !!m["one-more"] || !!m["letter"];
    return put({ ...c, rt: t.went ? t.went.from : mine, ...(stays ? {} : away ? { dez: "other" as const, dt: other(3) } : { dez: "coach" as const }), nt: c.cut ? other(11) : t.went ? t.went.from : mine });
  }
  // (One more year is one year.)
  const next = { ...c, ...(c.dez === undefined ? { dez: "coach" as const } : c.dez === "other" ? { dt: -1 } : {}) };
  const y = c.ny, last = w.season - 1, kept = c.nt !== mine || (c.safe ?? 0) >= last || !y || y.s < last || y.gp < 10 || y.pts / y.gp >= KEEPS;
  if (!kept) return put({ ...next, nt: -1 });
  if (c.nt === -1) return put({ ...next, nt: other(17) });
  return put((c.room ?? 0) >= last && c.nt !== mine ? { ...next, nt: mine } : next);
}

const who = (id: string, name: string) => ({ id, name, close: 0, respect: 0, where: "team" as const, memory: [] });
export const SOMEBODY: TalePack = {
  // (Chapter 2 brings them all; whoever is there already stays as he is.)
  people: (save) => [who(DEZ, "Dez Hollis"), who(SUNNY, "Sunny Reyes"), who(RENNER, "Coach Renner"), who(VANCE, "Vance"), who(PIKE, "Mr. Pike"), who(QUADE, "Quade"), who(PARENT, save.story.cast.parent ?? "Mom"), who(TAY, (save.story.cast.friend ?? "Tay").split(" ")[0]!), who(LOU, "Lou"), who(JUNIE, "Junie"), who(BELL, "")],
  moments: SOMEBODY_MOMENTS,
  /** Today's scenes that would tell the same thing a second time. */
  quiet: [],
  world: doors,
  game,
  later: {
    "fed-bell": "chapter 4: he already knows where you live", "the-box": "chapter 5: what Renner remembers", "coach-once": "chapter 5: he calls from a smaller job", "perry": "the last game in that town", "perry-sat": "the last game in that town", "stool": "the last game in that town",
    "asked-minutes": "chapter 5", "forgot-him": "chapter 5: who answers", "said-no": "chapter 4: Tay asks to stop being paid", "behind-door": "chapter 6: a kid from this floor", "lamp": "chapter 5: who answers", "junie-2": "chapter 6: every summer counted",
    "card": "chapter 5: the ground", "just-a-court": "chapter 5: the ground", "panel-shot": "chapter 4: the wall", "panel-star": "chapter 4: the wall", "panel-new": "chapter 4: the wall", "beside-him": "chapter 7: the wall",
    "chair-kept": "chapter 6: the chair", "chair-given": "chapter 6: the chair", "chair-arena": "chapter 6: the chair",
  },
};
