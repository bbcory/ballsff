/**
 * Career, the new story: the four people both sports share. The parent who can't sit down after a game, the coach who promised, the two
 * reporters, and the kid by the fence. Each thread starts from something that happened, and each later moment remembers what he said before.
 * How it should sound: docs/career/STORY.md. Marks are "<thread>.<what he did>".
 */
import type { CareerSave } from "../contract";
import type { Moment, TaleChoice, TaleEffect, TaleLine, TaleNow, TalePack, Test } from "./types";

// ---------------------------------------------------------------- careers made since the mends

/** His club's place in the league's list; under 0 or missing: unsigned. */
const teamOf = (save: CareerSave) => (save.world as { pro?: { t?: number } }).pro?.t;
type Night = { h: number; a: number; hs?: number; as?: number; po?: unknown; k?: string };
/** His club has won under four in ten of this season's games, ten or more in. */
export function badYear(save: CareerSave): boolean {
  const w = save.world as { pro?: { league?: { schedule?: Night[] } }; lg?: { games?: Night[] } }, t = teamOf(save);
  if (t === undefined || t < 0) return false;
  let won = 0, played = 0;
  for (const g of (save.sport === "nfl" ? w.pro?.league?.schedule : w.lg?.games) ?? []) {
    if (g.po || (g.k ?? "reg") !== "reg" || g.hs === undefined || g.as === undefined || (g.h !== t && g.a !== t)) continue;
    played++;
    if (g.h === t ? g.hs > g.as : g.as > g.hs) won++;
  }
  return played >= 10 && won < played * 0.4;
}

// ---------------------------------------------------------------- small words

const mark = (...ks: string[]): Test => (n) => ks.some((k) => !!n.tale.marks[k]);
const not = (t: Test): Test => (n) => !t(n);
const all = (...ts: Test[]): Test => (n) => ts.every((t) => t(n));
/** That moment has played at least so many steps ago. */
const after = (id: string, gap: number): Test => (n) => !!n.tale.seen[id] && n.step - n.tale.seen[id]!.at >= gap;
const games = (at: number): Test => (n) => n.games >= at;
/** (A short school's senior year is two games: what waits for the third comes with the first.) */
const third: Test = (n) => n.games >= (n.stage === "hs" && (n.save.world as { short?: true } | undefined)?.short ? 1 : 3);
const age = (at: number): Test => (n) => n.save.player.age >= at;
/** It has happened in his career, at most `within` steps ago. */
const fact = (k: string, within = Infinity): Test => (n) => n.save.facts.some((f) => f.k === k && n.step - f.at <= within);
const won: Test = (n) => !!n.last?.won;
const lost: Test = (n) => !!n.last && !n.last.won;
const sat: Test = (n) => !!n.last && !n.last.started;
/** What these four ask of football's world, in a career whose league story is told with the later chapters (NflWorld.tale.mended). */
type League = { tale?: { mended?: true }; pro?: { role?: { now: string }; lines?: Record<string, { gp: number; gs: number }>; league?: { season: number; players: { id: string; t: number }[] } } };
const league = (n: TaleNow): League["pro"] | null => { const w = n.save.world as League | undefined; return n.save.sport === "nfl" && w?.tale?.mended ? w.pro : null; };
/**
 * Football's league story: the kid only has the job when it is really gone (told so for two weeks, and most of the season's games not started), and when it isn't the story's
 * own drafted man who is there for it. Everywhere else, as it always was.
 */
const gone: Test = (n) => {
  const pro = league(n), l = pro?.league;
  if (pro === null) return true;
  const me = l?.players.find((x) => x.id.startsWith("me-")), book = l ? pro?.lines?.[String(l.season)] : undefined;
  return pro?.role?.now === "backup" && !!me && !!book && book.gs * 2 < book.gp && !l!.players.some((x) => x.id === "g-story-vickery" && x.t === me.t);
};
/** Football's league story: he had it to the end. */
const kept: Test = (n) => league(n)?.role?.now !== "backup";
const started: Test = (n) => !!n.last?.started;
const called = (id: string) => (n: TaleNow) => n.tale.people[id]!.name;
const parent = called("parent"), writer = called("writer");
/** A line; a line only when; and one of several, where the first that is true is said. */
const l = (who: string, t: TaleLine["t"], o: Omit<TaleLine, "who" | "t"> = {}): TaleLine => ({ who, t, ...o });
const one = (group: string, ...ls: [string, TaleLine["t"], Test?][]): TaleLine[] => ls.map(([who, t, when]) => ({ who, t, group, ...(when ? { if: when } : {}) }));
const c = (id: string, t: string, lines: TaleLine[], ...does: TaleEffect[]): TaleChoice => ({ id, t, lines, do: does });
const close = (id: string, by: number): TaleEffect => ({ close: id, by });
const respect = (id: string, by: number): TaleEffect => ({ respect: id, by });
const did = (k: string): TaleEffect => ({ mark: k });
const m = (thread: string, id: string, x: Omit<Moment, "id" | "thread">): Moment => ({ id: `all.${thread}.${id}`, thread: `all.${thread}`, ...x });
/**
 * A sport whose own story has a reporter and a kid of its own in high school (basketball: Dale Pruitt and Junie). There the two reporters and the
 * kid by the fence stay quiet in high school and are met in college instead, so nobody has two of each at once.
 */
const OWN_IN_HS: Partial<Record<CareerSave["sport"], true>> = { nba: true };
/** Where these two threads begin: in high school, or in college for a sport with its own. */
const met: Test = (n) => (n.stage === "hs") !== !!OWN_IN_HS[n.save.sport];
const MEET: Moment["stage"] = ["hs", "college"];

// ---------------------------------------------------------------- 1. the parent

const PARENT: Moment[] = [
  m("parent", "gutters", {
    kind: "talk", when: "after-game", stage: ["hs"], place: "home", if: games(2),
    lines: [
      l("narrator", (n) => `It's ten at night and there are legs in the kitchen window. ${parent(n)} is out there on a ladder, in good shoes, cleaning the gutters with a flashlight.`),
      ...one("game",
        ["parent", "I watched the whole thing back already. You waved at somebody in the second half. Was that me?", won],
        ["parent", "I wasn't going to say anything about tonight. I'm not saying anything. I'm doing the gutters."]),
      l("parent", "I can't sit down after these. I tried. I sat down, and then I was up here."),
      l("narrator", "A handful of wet leaves comes in through the window and lands in the sink."),
    ],
    choices: [
      c("hold", "Hold the ladder", [l("narrator", "You go out in your socks. It wobbles less. That isn't why you're holding it."), l("parent", "Left a little. No. Your other left.", { mood: "easy" })], close("parent", 10), did("parent.ladder")),
      c("film", "\"I've got film to watch\"", [l("parent", "Go. Go on. There's a plate in the oven."), l("narrator", "You hear the ladder scrape from one side of the house to the other until past eleven.")], close("parent", -6), respect("parent", 5), did("parent.film")),
      c("pay", "\"We could pay a man to do that\"", [l("parent", "With what?"), l("narrator", "It's quiet up there for a second. \"When you're rich,\" the voice on the ladder says. \"Then we'll have a man.\"")], close("parent", 3), did("parent.a-man")),
    ],
  }),
  m("parent", "chairs", {
    kind: "phone", when: "between", stage: ["college"], if: all(games(3), after("all.parent.gutters", 4)),
    lines: [
      l("parent", "Are you coming Sunday. I'm only asking because of chairs"),
      l("parent", "There's eight of us and I have seven. If you come it's nine and I have to borrow two"),
      ...one("before",
        ["parent", "Also somebody has to hold the ladder. I'm not saying who", mark("parent.ladder")],
        ["parent", "You can bring your film. There's an outlet by the couch", mark("parent.film")],
        ["parent", "The gutters are fine. We still don't have a man", mark("parent.a-man")]),
    ],
    choices: [
      c("come", "I'll be there. I'll bring a chair", [l("parent", "Bring two"), l("narrator", "You drive four hours with folding chairs in the back seat, and miss a workout that was optional, meaning it wasn't.")], close("parent", 12), { trust: -3 }, did("parent.came")),
      c("try", "I'll try", [l("parent", "I'll tell the chairs")], close("parent", -5), did("parent.missed")),
      c("work", "I can't. We've got a workout", [l("parent", "Of course. Work is work"), l("parent", "I'll freeze you a plate")], close("parent", -9), { trust: 2 }, did("parent.missed")),
    ],
  }),
  m("parent", "bucket", {
    kind: "talk", when: "between", stage: ["pro"], place: "home", if: all(after("all.parent.gutters", 6), (n) => n.games >= 1),
    lines: [
      l("narrator", "There's a bucket under the kitchen sink. There's a second, smaller bucket under the bucket."),
      l("parent", "So they're paying you now. I looked up how much and then I closed the computer."),
      ...one("before",
        ["parent", "You came home for that dinner with two chairs. I still have the chairs. I'm just mentioning them.", mark("parent.came")],
        ["parent", "Your plate from that Sunday's still in the freezer. I'm not making a point. It's a good plate.", mark("parent.missed")]),
      l("parent", "You were going to pay a man for the gutters. I remember that. I'm not bringing it up.", { if: mark("parent.a-man") }),
      l("parent", "Anyway, I don't need anything. You can put that in writing. Nothing."),
      l("narrator", "The bucket drips."),
    ],
    choices: [
      c("house", "\"I'm buying you a house\"", [l("parent", "I have a house."), l("narrator", "There's a long argument about closets. There's a new house by summer, and the first thing carried into it is the bucket.")], close("parent", -3), respect("parent", 6), did("parent.house")),
      c("fix", "Get under the sink yourself", [l("narrator", "It takes you four hours and two trips to the store. It still drips when you're done, but slower."), l("parent", "That's the best anybody's ever done it.", { mood: "proud" })], close("parent", 12), did("parent.fixed")),
      c("send", "Send money every month and don't discuss it", [l("parent", "Something came into my account with your name on it. I called the bank to ask if it was a mistake.")], close("parent", 3), respect("parent", 3), did("parent.money")),
    ],
  }),
  m("parent", "one-night", {
    kind: "talk", when: "between", stage: ["pro"], place: "home", if: all(age(24), after("all.parent.bucket", 20)),
    lines: [
      ...one("house",
        ["narrator", "The new house is perfect. Nothing in it has moved since the day they took the pictures. The bucket's on the mantel, dusted.", mark("parent.house")],
        ["narrator", "The sink still drips. There's a card taped over it, in marker: DO NOT FIX. MY KID DID THIS.", mark("parent.fixed")],
        ["narrator", "The kitchen's the same as ever, except for a sheet of paper on the fridge. Every payment you ever sent is written on it by hand.", mark("parent.money")]),
      l("parent", "None of it's spent. I want you to know it's there, if this stops.", { if: mark("parent.money") }),
      l("parent", "I walk around in here at night. It takes so long to get to the kitchen.", { if: mark("parent.house") }),
      l("parent", "You said you were only driving through. I made up the bed. You don't have to use it. I was making beds."),
      l("parent", "How long do you have?"),
    ],
    choices: [
      c("night", "\"All night\"", [l("narrator", "The bed's a foot too short. At six in the morning there's hammering. It isn't about anything."), l("parent", "You're up. Good. Hold this.", { mood: "easy" })], close("parent", 12), did("parent.stayed")),
      c("hour", "\"About an hour\"", [l("parent", "An hour's plenty. I'll talk fast."), l("narrator", "At the first red light you find a bag on the passenger seat: four sandwiches and a battery for a smoke alarm.")], close("parent", -7), { trust: 1 }, did("parent.hour")),
      c("pack", "\"Pack a bag. Come see how I live\"", [l("parent", "And who's going to do the..."), l("narrator", "It's a long list. It gets said out loud, in order, while the suitcase fills up.")], close("parent", 9), respect("parent", 4), did("parent.stayed")),
    ],
  }),
  m("parent", "end-list", {
    kind: "talk", when: "between", stage: ["pro"], place: "home", end: "the list", if: all(age(28), after("all.parent.one-night", 25), mark("parent.stayed")),
    lines: [
      l("narrator", "There's a list on the fridge. Gate, gutters, the good lamp. It's in two kinds of handwriting now, and one of them's yours."),
      l("parent", "I did all this so I wouldn't have to sit still at your games. Did you know that?"),
      l("you", "Everybody knew that."),
      l("parent", "Well, nobody told me.", { mood: "easy" }),
      ...one("remember",
        ["parent", "You were seventeen. You'd just played a whole game and you stood there and held the ladder.", mark("parent.ladder")],
        ["parent", "You drove four hours with a chair. I tell people that before I tell them what you do for a living.", mark("parent.came")],
        ["parent", "You don't owe me for any of it. I wrote it all down and it comes out even."]),
      l("narrator", (n) => `${parent(n)} crosses out the lamp, sits down, and stays sitting.`),
    ],
  }),
  m("parent", "end-the-man", {
    kind: "phone", when: "between", stage: ["pro"], end: "the man who came", if: all(age(28), after("all.parent.one-night", 25), mark("parent.hour")),
    lines: [
      l("parent", "The man came about the gutters today. He was very fast"),
      l("parent", "Now it's two o'clock and it's all done"),
      ...one("remember",
        ["parent", "This is a big house to have nothing to do in", mark("parent.house")],
        ["parent", "I left the sink alone. That one's yours", mark("parent.fixed")],
        ["parent", "I paid him with what you send. It's the first time I used it", mark("parent.money")]),
      l("parent", "You don't need to write back. I can see that you read it"),
    ],
    choices: [
      c("call", "Call, right now", [l("parent", "Is something wrong"), l("narrator", "It takes an hour. Most of it's about the man, and how fast he was.")], close("parent", 18)),
      c("sunday", "Ask how many chairs there are Sunday", [l("parent", "Enough. There are always enough, I only used to say that")], close("parent", 14), { trust: -1 }),
      c("later", "Put the phone away", [l("narrator", "You mean to answer it on the plane. On the plane you mean to answer it at the hotel.")], close("parent", -12)),
    ],
  }),
];

// ---------------------------------------------------------------- 2. the coach who promised

const PROMISE: Moment[] = [
  // (Who he is gets settled the day he has a college coach. Nothing is shown.)
  m("promise", "who", { kind: "moment", when: "event", stage: ["college"], if: (n) => n.games === 0, lines: [], do: [{ world: "promiser" }] }),
  m("promise", "move-in", {
    kind: "talk", when: "event", stage: ["college"], place: "campus", if: all((n) => n.games === 0, after("all.promise.who", 0)),
    lines: [
      l("narrator", "Move-in day. The coach who recruited you is in the hallway, carrying somebody else's lamp."),
      l("promiser", "What I told you when I came for you, I'll say again here. You're going to start for me. This year."),
      l("promiser", "I don't tell everybody that."),
      l("narrator", "Down the hall there's another freshman, about your size. He gives the same coach a thumbs up, like the two of them have a secret."),
    ],
    choices: [
      c("write", "\"Would you write that down?\"", [l("promiser", "On what?"), l("narrator", "On the side of a moving box. START, and his initials. You cut that side off and keep it.")], respect("promiser", 8), did("promise.box")),
      c("word", "\"Your word's good with me\"", [l("promiser", "That's the nicest way anybody ever scared me.")], close("promiser", 9), did("promise.word")),
      c("watch", "\"Don't promise. Just watch me\"", [l("narrator", "He puts the lamp down. He looks at you for longer than he needs to."), l("promiser", "All right. I'm watching.", { mood: "easy" })], respect("promiser", 12), { trust: 2 }, did("promise.watch")),
    ],
  }),
  m("promise", "broken", {
    kind: "talk", when: "after-game", stage: ["college"], place: "office", if: all(games(4), sat, not(mark("promise.kept")), after("all.promise.move-in", 3)),
    lines: [
      l("narrator", "The lineup goes up on the board an hour before every game. You've learned to read it from the door, so nobody has to watch you read it."),
      l("promiser", "I know what I said. I meant it when I said it."),
      ...one("before",
        ["promiser", "And I know you've still got that piece of the box.", mark("promise.box")],
        ["promiser", "You took my word. That's the one that keeps me up.", mark("promise.word")],
        ["promiser", "You told me not to promise. I should've listened to you.", mark("promise.watch")]),
      l("promiser", "Give me two more weeks."),
    ],
    choices: [
      c("wait", "\"Two weeks. I'll be here\"", [l("promiser", "That's more than I'd have given me.")], close("promiser", 7), { trust: 3 }, did("promise.waited")),
      c("say", "\"You told my family. Call them\"", [l("narrator", "He picks up the phone in front of you and dials. He gets as far as hello."), l("promiser", "Let me do this one with the door shut.", { mood: "hurt" })], respect("promiser", 12), close("promiser", -5), { trust: -2 }, did("promise.said")),
      c("paper", "Tell the reporter in the hall", [l("narrator", "It's online before you're back in your room. He reads it on the bus, twice, with his lips moving.")], respect("promiser", -8), close("promiser", -18), { trust: -5 }, { followers: 10 }, did("promise.told")),
    ],
  }),
  m("promise", "kept", {
    kind: "talk", when: "after-game", stage: ["college"], place: "locker", if: all(games(2), started, not(mark("promise.told")), after("all.promise.move-in", 2)), do: [did("promise.kept")],
    lines: [
      l("narrator", "Your name was on the board tonight. He writes the lineup himself, so it took everybody a minute to be sure."),
      ...one("before",
        ["promiser", "You waited. I paid. We don't have to be friends about it.", mark("promise.waited")],
        ["promiser", "I called your house again this morning. That one was easier.", mark("promise.said")],
        ["promiser", "You can throw out that piece of cardboard now.", mark("promise.box")],
        ["promiser", "I said this year. I didn't say which week."]),
      l("narrator", "The man who used to have the spot reads the board too. He's a senior. He reads it for a while."),
    ],
    choices: [
      c("senior", "Go over to the senior", [l("narrator", "You don't have a speech. You say you're sorry. He says don't be, and shows you what he does with his left foot.")], respect("promiser", 10), did("promise.senior")),
      c("shake", "Shake your coach's hand", [l("promiser", "Don't thank me. If you thank me I'll think I did something.")], close("promiser", 9), did("promise.shook")),
      c("due", "\"What about next year?\"", [l("promiser", "I just got done with this one."), l("narrator", "He's smiling, though. Mostly.")], respect("promiser", 3), { trust: 2 }, did("promise.due")),
    ],
  }),
  m("promise", "left", {
    kind: "phone", when: "event", stage: ["college"], if: all(fact("transfer", 3), after("all.promise.move-in", 3), not(mark("promise.left"))), do: [did("promise.left")],
    lines: [
      l("promiser", "Heard you picked a school. They run a good program over there."),
      ...one("before",
        ["promiser", "I found your half of that box in the hallway trash. I'm not mad. It was a good box.", mark("promise.box")],
        ["promiser", "I read the first story and I read this one. This one was shorter.", mark("promise.told")],
        ["promiser", "I'd told you two weeks. It was three. I know that now.", mark("promise.waited")],
        ["promiser", "I'd have liked to talk first. I know why we didn't."]),
      l("promiser", "I had your name on the board for the next one. It was already up there."),
    ],
    choices: [
      c("really", "Was it really?", [l("promiser", "No. But I had the marker in my hand.")], close("promiser", 8), respect("promiser", 4)),
      c("year", "I learned a lot from you", [l("promiser", "Some of it on purpose, I hope.")], close("promiser", 12)),
      c("stop", "Please don't text me", [l("narrator", "The three dots come up. They go away. They don't come up again.")], close("promiser", -20), { silent: "promiser", is: true }, did("promise.cut-off")),
    ],
  }),
  m("promise", "end-spoke", {
    kind: "phone", when: "between", stage: ["predraft"], end: "he spoke for you", if: all(after("all.promise.move-in", 5), not(mark("promise.told", "promise.cut-off"))),
    lines: [
      l("promiser", "A team called me about you today. They asked what you do when you don't get what you want."),
      ...one("answer",
        ["promiser", "I said you left, and that in your shoes I'd have left sooner.", mark("promise.left")],
        ["promiser", "I told them about the senior. That you went to him before you came to me.", mark("promise.senior")],
        ["promiser", "I said you made me call your house and say it myself. He laughed, and then I heard him writing.", mark("promise.said")],
        ["promiser", "I said you gave me two weeks and never once looked at me like I'd stolen something.", mark("promise.waited")],
        ["promiser", "I said I've never had to look for you. Every morning, there you were.", mark("promise.shook")],
        ["promiser", "I said you'd ask them about next year before they'd finished this one.", mark("promise.due")],
        ["promiser", "I told them the truth. It took eleven minutes, and I only had one bad thing."]),
      l("promiser", "I didn't promise them anything. I've quit doing that."),
    ],
    choices: [
      c("thanks", "Thank you, coach", [l("promiser", "Don't. I was reading it off a card. I wrote the card in August.")], close("promiser", 10)),
      c("bad", "What was the bad thing?", [l("promiser", "That you'd ask."), l("promiser", "Your left hand.")], respect("promiser", 8)),
      c("start", "Did you tell them I'll start?", [l("promiser", "I told them to buy a marker.")], close("promiser", 6), { followers: 3 }),
    ],
  }),
  m("promise", "end-good-player", {
    kind: "talk", when: "between", stage: ["predraft"], place: "tunnel", end: "two words", if: all(after("all.promise.move-in", 5), mark("promise.told", "promise.cut-off")),
    lines: [
      l("narrator", "A scout with a clipboard catches you by the vending machine. He's been trying to get a bag of pretzels to drop."),
      l("A scout", "I called your old coach. I asked about you and he said, \"Good player.\" I waited. That was the call."),
      ...one("why",
        ["A scout", "They usually talk for twenty minutes. I looked it up after. You two were in the news.", mark("promise.told")],
        ["A scout", "He said he doesn't have your number anymore. He said it like it was a fact about the weather."]),
      l("A scout", "So I'm asking you. What would he have said?"),
    ],
    choices: [
      c("own", "\"That I hurt him. I did\"", [l("A scout", "Huh. He could've told me that himself."), l("narrator", "He writes for a while. The pretzels drop on their own.")], respect("promiser", 12), close("promiser", 6)),
      c("he", "\"He promised me something\"", [l("A scout", "They all promise something. I asked about you.")], respect("promiser", -4)),
      c("ask", "\"You'd have to ask him\"", [l("A scout", "I did, son. That's the whole reason I'm standing here.")], { followers: -3 }),
    ],
  }),
];

// ---------------------------------------------------------------- 3. the two reporters

const OTHER = "Dale Crispin";
const PRESS: Moment[] = [
  m("press", "the-light", {
    kind: "talk", when: "after-game", stage: MEET, place: "tunnel", if: all(games(2), met),
    lines: [
      l("narrator", "Two people are waiting by the door. One has a notebook. The other has a light on a stick, and it's already on."),
      l("writer", (n) => `${writer(n)}. I cover ${n.stage === "hs" ? "high schools" : "this league"}. I've been here since your bus pulled in, so take your time.`),
      l("other", `${OTHER}. I've got ninety seconds and forty thousand people who've never heard of you. Give them something.`),
      ...one("game",
        ["writer", "You looked over at your coach after nearly every play. I'd like to know what for.", won],
        ["writer", "I'll ask about the loss. I'll only ask once."]),
    ],
    choices: [
      c("notebook", "Talk to the notebook", [l("writer", "Thank you. If you wake up and wish you'd said it differently, call me before six. I mean that."), l("narrator", "The light goes off. The man holding it eats a granola bar at you.")], close("writer", 12), close("other", -8), did("press.notebook")),
      c("light", "Talk to the light", [l("other", "Beautiful. I don't know what that was, but do it every time."), l("writer", "That's all right. I got what I needed from watching.")], { followers: 30 }, close("other", 10), close("writer", -4), did("press.light")),
      c("both", "Give them a minute each", [l("narrator", "You say the same thing twice. By the second time it already sounds like somebody else said it.")], { followers: 12 }, close("writer", 4), close("other", 4), did("press.light"), did("press.notebook")),
    ],
  }),
  m("press", "closed-notebook", {
    kind: "talk", when: "after-game", stage: ["college"], place: "tunnel", if: all(games(3), lost, after("all.press.the-light", 4)),
    lines: [
      l("narrator", "The notebook's closed. That's how you know it's a real question."),
      ...one("before",
        ["writer", "You were straight with me once, in a hallway that smelled like floor wax. So I'm asking you first.", all(mark("press.notebook"), not(mark("press.light")))],
        ["writer", "You usually like the other fellow's light better. I'm asking anyway."]),
      l("writer", "From up where I sit, it looks like you've all stopped talking to each other out there. Am I seeing that right?"),
    ],
    choices: [
      c("true", "\"Yes. Me too\"", [l("writer", "Do you want that printed, or do you want me to know it?"), l("narrator", "You want it known. It never runs, not that week and not ever.")], close("writer", 14), respect("writer", 12), did("press.straight")),
      c("fine", "\"We're fine\"", [l("writer", "Then I'll write that you said you were fine."), l("narrator", "And that's exactly what it says, with your name and the word \"said.\"")], respect("writer", -5), did("press.fine")),
      c("them", "\"Ask the guys who missed\"", [l("writer", "I will. I'll have to tell them who sent me."), l("narrator", "Three lockers go quiet when you walk in the next morning.")], respect("writer", -10), { trust: -3 }, { followers: 8 }, did("press.blamed")),
    ],
  }),
  m("press", "four-seconds", {
    kind: "headline", when: "between", stage: ["college", "pro"], if: all(after("all.press.closed-notebook", 12)), do: [did("press.twisted"), { followers: 14 }, { trust: -2 }],
    title: (n) => `${n.save.player.last}: "I'm tired of waiting"`,
    lines: [
      ...one("what",
        ["other", "Those were his words, to this reporter, on camera. Waiting for whom? He didn't say. You could see it in his face.", mark("press.light")],
        ["other", "Those were his words. This reporter heard them through a door, after waiting ninety minutes for the ninety seconds he was once refused."]),
      l("other", "The full answer runs forty seconds and is about the team bus, which was late. But listen to how he says it."),
      l("other", "Sources close to the parking lot say the bus has not been the same since.", { if: mark("press.blamed") }),
    ],
  }),
  m("press", "about-the-bus", {
    kind: "phone", when: "between", stage: ["college", "pro"], if: all(mark("press.twisted"), after("all.press.four-seconds", 1)),
    lines: [
      l("writer", `You've seen what ${OTHER} put out. "I'm tired of waiting."`),
      l("writer", "You were talking about the bus. I was standing next to him. I have all forty seconds."),
      ...one("before",
        ["writer", "I never printed what you told me after that loss, so you know I ask first.", mark("press.straight")],
        ["writer", "Last time I asked you something you said it was fine. This isn't fine.", mark("press.fine")],
        ["writer", "Your teammates think it's about them. After last time, I can see why.", mark("press.blamed")]),
      l("writer", "I can run the whole thing or leave it alone. It's your name."),
    ],
    choices: [
      c("run", "Run all of it", [l("writer", "It's a very long answer about a bus."), l("writer", "I'll run it.")], { followers: -4 }, { trust: 3 }, close("writer", 8), did("press.ran-it")),
      c("team", "Leave it. I'll tell my team myself", [l("writer", "That's the better story, and I can't write it."), l("narrator", "You stand up in front of everybody and explain about the bus. Somebody makes the sound of the doors.")], respect("writer", 12), { trust: 4 }, did("press.stood-up")),
      c("war", "I'm going after him by name", [l("writer", "He'd love that."), l("narrator", "He does love that. He plays it every morning for a week.")], { followers: 25 }, close("other", -25), respect("writer", -6), { trust: -3 }, did("press.war")),
    ],
  }),
  m("press", "end-column", {
    kind: "headline", when: "after-game", stage: ["pro"], end: "the column", do: [{ followers: 10 }, { trust: 3 }],
    if: all(age(22), lost, after("all.press.about-the-bus", 8), mark("press.straight", "press.ran-it", "press.stood-up"), not(all(mark("press.blamed"), mark("press.war")))),
    title: (n) => `What ${n.save.player.last} says when nobody's writing it down`,
    lines: [
      l("writer", "They lost, and it's his turn to be the reason. I've heard it all over town. I'd like to add something."),
      l("writer", (n) => `I met ${n.save.player.first} ${n.save.player.last} when he was seventeen and still had tape on his hands.`),
      l("writer", "Once, after a bad loss, he told me something true and asked me not to print it. I haven't. I'm only saying that it happened.", { if: mark("press.straight") }),
      l("writer", "Once, he made me run a forty-second answer about a bus, because the four-second one was a lie and it was getting more attention.", { if: mark("press.ran-it") }),
      l("writer", "Once, a man twisted his words, and he didn't ask me to fix it. He went and stood in front of his own locker room.", { if: mark("press.stood-up") }),
      l("writer", "He's been wrong in front of me, too. He's blamed people. He came back from that slower than he'd like you to know.", { if: mark("press.blamed", "press.war") }),
      l("writer", "So when somebody tells you he's quit on this team, ask them who told them that. I'd like to know if they were in the room."),
    ],
  }),
  m("press", "end-four-answers", {
    kind: "talk", when: "after-game", stage: ["pro"], place: "tunnel", end: "four answers", if: all(age(22), lost, after("all.press.about-the-bus", 8)),
    lines: [
      l("narrator", (n) => `${writer(n)} is waiting where the hallway turns, with an old notebook and a new one.`),
      l("writer", "I'm not going to write that you're a bad guy. You aren't."),
      l("writer", "I'm going to write that people are asking what's wrong here, and that I looked back at every answer you ever gave me."),
      ...one("which",
        ["writer", "There's a page where you sent me to three teammates to ask why they missed. They still won't sit with me.", mark("press.blamed")],
        ["writer", "There's a page that says \"fine.\" I underlined it. I don't know what I thought would be under there.", mark("press.fine")],
        ["writer", "There's a whole week that's only you and the man with the light.", mark("press.war")]),
      l("writer", "That's the piece. Is there anything you want in it?"),
    ],
    choices: [
      c("fair", "\"No. That's fair\"", [l("writer", "That's the first one I believed right away.")], close("writer", 14), respect("writer", 8)),
      c("should", "\"What should I have told you?\"", [l("writer", "What happened. That's all. Just what happened.")], respect("writer", 10)),
      c("print", "\"Print what you like\"", [l("writer", "I always did."), l("narrator", "It's a good piece. You read it standing up.")], close("writer", -12), { followers: -5 }),
    ],
  }),
];

// ---------------------------------------------------------------- 4. the kid

const KID: Moment[] = [
  m("kid", "marker", {
    kind: "talk", when: "after-game", stage: MEET, place: "tunnel", if: all(third, met),
    lines: [
      l("narrator", "There's a kid by the exit, eight or so, in a jersey down to his knees. He's got a marker and nothing to write on."),
      l("kid", "I'm going to play your position. I already told my school."),
      ...one("game",
        ["kid", "I was counting your good ones but I ran out of fingers and then I forgot.", won],
        ["kid", "I don't care that you lost. My brother does."]),
      l("kid", "Are you tired? You look so tired."),
    ],
    choices: [
      c("tape", "Give him the tape off your wrist", [l("kid", "It's WET."), l("narrator", "He puts it on anyway. He walks off holding that arm away from his body, like it could break.")], close("kid", 12), did("kid.tape")),
      c("feet", "Show him one thing", [l("narrator", "You move his feet about an inch. He looks down at them like they're new."), l("kid", "That's IT? That's the secret?")], respect("kid", 10), close("kid", 4), did("kid.feet")),
      c("arm", "Sign his arm. Your ride's leaving", [l("kid", "My mom's going to be so mad."), l("narrator", "He sounds thrilled.")], close("kid", 3), { followers: 2 }, did("kid.arm")),
    ],
  }),
  m("kid", "moms-phone", {
    kind: "phone", when: "between", stage: ["college"], if: all(games(8), after("all.kid.marker", 5)),
    lines: [
      l("kid", (n) => `hi its ${n.tale.people["kid"]!.name.split(" ")[0]} from the door. this is my moms phone`),
      ...one("before",
        ["kid", "i still have the tape. it has to live outside now", mark("kid.tape")],
        ["kid", "i do the feet thing in line at lunch", mark("kid.feet")],
        ["kid", "it washed off. i didnt take a bath for as long as i could", mark("kid.arm")]),
      l("kid", "how many do you do a day. i do 50 is that enough"),
    ],
    choices: [
      c("slow", "Fifty slow ones is a lot", [l("kid", "ok"), l("kid", "i did one slow just now. its way harder")], respect("kid", 9), close("kid", 6), did("kid.slow")),
      c("more", "I do five hundred", [l("kid", "FIVE HUNDRED"), l("narrator", "His mother writes the next day. She'd like you to never tell him a number again.")], respect("kid", 5), did("kid.number")),
      c("later", "Leave it for later", [l("narrator", "You mean to answer. It slides under nine other messages, and then under forty.")], close("kid", -12), did("kid.no-answer")),
    ],
  }),
  m("kid", "camp", {
    kind: "talk", when: "between", stage: ["pro"], place: "gym", if: all(age(24), after("all.kid.marker", 20)),
    lines: [
      l("narrator", "A summer camp with your name on the shirts. One of the campers has to duck to get in the door."),
      l("kid", "You don't remember me."),
      ...one("before",
        ["narrator", "He turns his wrist over. There's a strip of old tape on it, brown as a leaf.", mark("kid.tape")],
        ["narrator", "Before he says anything else, he moves his feet about an inch.", mark("kid.feet")],
        ["kid", "You signed my arm. I got grounded. It was worth it, mostly.", mark("kid.arm")]),
      ...one("text",
        ["kid", "Slow ones. I still do them slow.", mark("kid.slow")],
        ["kid", "Five hundred a day. I threw up like twice a week. So, thanks.", mark("kid.number")],
        ["kid", "I texted you once. It's cool. You were probably busy. It's cool.", mark("kid.no-answer")]),
      l("kid", "Go one time with me? One."),
    ],
    choices: [
      c("hard", "Go as hard as you can", [l("narrator", "You win it. It takes more than it should, and he saw how much."), l("kid", "Again.")], respect("kid", 12), did("kid.hard")),
      c("let", "Let him have it", [l("narrator", "The gym goes crazy. He doesn't. He watches you the whole way back."), l("kid", "Don't do that.", { mood: "hurt" })], close("kid", -7), { followers: 6 }, did("kid.let")),
      c("bad", "\"Show me what you're bad at\"", [l("kid", "Everybody asks for the good stuff."), l("narrator", "He shows you. It's really bad. You're there until they turn the lights off.")], close("kid", 11), respect("kid", 5), did("kid.bad-side")),
    ],
  }),
  m("kid", "two-stalls-down", {
    kind: "talk", when: "between", stage: ["pro"], place: "locker", if: all(age(29), after("all.kid.camp", 30), (n) => !n.save.player.sight || (teamOf(n.save) ?? -1) >= 0),
    lines: [
      l("narrator", "The rookie two stalls down plays your position. He told his school he would, a long time ago."),
      l("kid", "Hi. Sir. Hi. So, this is weird."),
      ...one("before",
        ["kid", "You said go again another time. I've had it on my calendar for five years.", mark("kid.hard")],
        ["kid", "Just don't let me win anything. I'll know.", mark("kid.let")],
        ["kid", "The thing I was bad at? I'm pretty good at it now. I'm bad at a new thing.", mark("kid.bad-side")]),
      l("narrator", "The coach looks from him to you, and then at his shoes."),
    ],
    choices: [
      c("all", "Show him everything you know", [l("narrator", "It takes all winter. You think about leaving one thing out. You don't.")], respect("kid", 15), close("kid", 10), { trust: 4 }, did("kid.taught")),
      c("take", "\"Come and take it, then\"", [l("kid", "Yes sir. I'm going to try to."), l("narrator", "He says it so politely that it doesn't land until you're in the parking lot.")], respect("kid", 10), did("kid.raced")),
      c("nod", "Nod, and put your headphones on", [l("narrator", "There's nothing playing in them. He can probably tell.")], close("kid", -16), { trust: -2 }, did("kid.nodded")),
    ],
  }),
  m("kid", "end-your-seat", {
    kind: "talk", when: "after-game", stage: ["pro"], place: "tunnel", end: "his turn", do: [{ trust: 2 }], if: all(sat, gone, after("all.kid.two-stalls-down", 6), mark("kid.taught", "kid.raced")),
    lines: [
      l("narrator", "They called his name in the lineup tonight and not yours. Now he's standing in the hallway in his socks, waiting for you."),
      l("kid", "I didn't know what to do with my hands."),
      ...one("how",
        ["kid", "You taught me everything. You didn't say anything about this part.", mark("kid.taught")],
        ["kid", "I said I'd try to take it. I never thought about after.", mark("kid.raced")]),
    ],
    choices: [
      c("wrist", "Tape his wrist for him", [...one("tape", ["kid", "I've still got the other one. It lives in a jar.", mark("kid.tape")], ["narrator", "You've done it ten thousand times. You do this one slowly."])], close("kid", 18)),
      c("feet", "\"Your feet were late in the third\"", [l("kid", "I KNOW. I know. By how much?"), l("narrator", "You show him with your fingers. About an inch.")], respect("kid", 14)),
      c("hate", "\"I hate this. You were great\"", [l("kid", "Which one do I answer?"), l("narrator", "Neither. You walk out to the cars together, and he carries your bag, and you let him.")], close("kid", 14)),
    ],
  }),
  m("kid", "end-strangers", {
    kind: "talk", when: "after-game", stage: ["pro"], place: "locker", end: "strangers", if: all(sat, gone, after("all.kid.two-stalls-down", 6), mark("kid.nodded")),
    lines: [
      l("narrator", "He started in your spot tonight. He nods at you on his way to the shower, the way you'd nod at a man on an elevator."),
      l("narrator", "He got that nod from you."),
      l("narrator", "There's a text in your phone from his mother's number, years old. You never answered it.", { if: mark("kid.no-answer") }),
      l("kid", "Good luck next week, sir."),
    ],
    choices: [
      { ...c("text", "Answer the text", [l("narrator", "Fifty's enough, you write. Do them slow. Across the room he looks at his phone for a long time."), l("kid", "ok")], close("kid", 30)), if: mark("kid.no-answer") },
      c("sorry", "\"I should've said more than hello\"", [l("kid", "You didn't say hello."), l("narrator", "He isn't being mean. He just remembers.")], close("kid", 14)),
      c("nod", "Nod back", [l("narrator", "It's a good nod. You've both been working on it.")], close("kid", -5)),
    ],
  }),
  m("kid", "end-still-yours", {
    kind: "phone", when: "event", stage: ["retired"], end: "he never got it", if: all(after("all.kid.two-stalls-down", 1), kept),
    lines: [
      l("kid", "they just told me im starting next year because you quit"),
      l("kid", "i didnt want it like that. i wanted to take it off you"),
      ...one("how",
        ["kid", "you gave me everything except the job. i checked", mark("kid.taught")],
        ["kid", "came and tried like you said. every day. you were always there already", mark("kid.raced")],
        ["kid", "you never even took your headphones off man", mark("kid.nodded")]),
      l("kid", "theres a little kid by the door here every night. hes got a marker"),
    ],
  }),
];

// ---------------------------------------------------------------- the pack

export const SHARED: TalePack = {
  people: (save: CareerSave) => {
    const cast = save.story.cast;
    return [
      { id: "parent", name: cast.parent ?? "Mom", close: 40, respect: 30, where: "home", memory: [] },
      // (His name comes with the school: `world` below.)
      { id: "promiser", name: cast.coach ?? "Coach", close: 0, respect: 0, where: "other", memory: [] },
      { id: "writer", name: cast.writer ?? "Dana Mercer", close: 0, respect: 0, where: "other", memory: [] },
      { id: "other", name: OTHER, close: 0, respect: 0, where: "other", memory: [] },
      // The kid IS the rookie of the late years, so today's scenes about him are about the same man.
      { id: "kid", name: cast.rookie ?? "Eli Boone", close: 10, respect: 10, where: "other", memory: [] },
    ];
  },
  moments: [...PARENT, ...PROMISE, ...PRESS, ...KID],
  // These four are met another way now, or told whole here.
  quiet: ["all.hs.writer-intro", "nba.hs.writer-notebook", "all.hs.writer-dud", "all.college.first-sunday", "all.pro.first-check", "nba.pro.first-contract", "nba.college.promise-broken", "nfl.college.promise-broken", "all.pro.rookie-poster", "all.pro.rookie-asks", "nba.pro.rookie-poster", "nba.pro.kid-asks"],
  world: (save, door) => {
    const people = save.tale?.people;
    if (door !== "promiser" || !people?.["promiser"]) return save;
    const name = save.tale!.notes["base.coach"];
    return typeof name === "string" ? { ...save, tale: { ...save.tale!, people: { ...people, promiser: { ...people["promiser"], name } } } } : save;
  },
  aside: (scene, save) => {
    if (!save.player.sight) return false;
    if (scene.id === "all.pro.losing-year") return !badYear(save);
    // The kid from the door is the story's rookie: nobody hears him as a teammate before he has said hello in the locker room.
    const seen = save.tale?.seen;
    return !!seen?.["all.kid.marker"] && !seen["all.kid.two-stalls-down"] && (scene.from === "rookie" || scene.beats.some((b) => b.who === "rookie"));
  },
  feeling: (t) => ({ parent: t.people["parent"]?.close ?? 40, writer: t.people["writer"]?.close ?? 0, rookie: t.people["kid"]?.close ?? 0 }),
};
