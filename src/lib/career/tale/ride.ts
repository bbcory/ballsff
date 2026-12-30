/**
 * Career · the ride to the game: the one message that comes on the phone by the window, and its two answers.
 * Words only, as data: nothing here draws, saves or knows the engines. Whoever builds the ride's screen hands in a `RideNow` and gets one
 * `RideMessage` back; the plan is in the shared notes, career/week-as-moments.md.
 *
 * Thirty messages from five senders (parent, friend, rival, coach, the team chat), picked by what happened in the last game and by
 * where the story stands with the sender. Text on the screen, no voices; every name comes from the career, so none is written here.
 * An answer may move how near somebody is, the coach's trust by one step, or followers a little. No answer makes a player better or
 * worse at playing, and nothing here is about betting or cash.
 */
import type { Stage } from "../contract";

export type RideSport = "nba" | "nfl";
export type RideFrom = "parent" | "friend" | "rival" | "coach" | "team";
/** Where the story stands with a sender. "gone" (he left, or doesn't answer) never writes. */
export type RideStanding = "close" | "plain" | "cold" | "gone";
/** The last game, as the ride needs it. Missing = the first game of a stage. */
export interface RideLast { won: boolean; night: "big" | "middling" | "bad"; started: boolean }
export interface RideNow {
  sport: RideSport;
  stage: Stage;
  last?: RideLast | undefined;
  standing?: Partial<Record<RideFrom, RideStanding>>;
  /** Ids already shown in this career. */
  seen?: readonly string[];
  /** Any whole number that changes from ride to ride (the story's step); the same number gives the same message. */
  turn: number;
}
export type RideEffect = { close: RideFrom; by: number } | { trust: 1 | -1 } | { followers: number };
export interface RideAnswer {
  id: "a" | "b";
  t: string;
  /** What comes back, if anything. */
  back?: string;
  do?: RideEffect[];
}
export interface RideMessage {
  id: string;
  from: RideFrom;
  /** One or two texts, in order. */
  t: readonly string[];
  answers: readonly [RideAnswer, RideAnswer];
  /** When it may come. Everything left out is "any". */
  sport?: RideSport;
  stage?: readonly Stage[];
  last?: "win" | "loss" | "first";
  night?: "big" | "bad";
  /** He started the last game, or didn't. */
  started?: boolean;
  standing?: readonly RideStanding[];
}

/** The longest a text or an answer may be, so both fit a phone held upright. */
export const RIDE_MAX = { text: 96, answer: 34, back: 80 } as const;
/** Stages with games to ride to. */
export const RIDE_STAGES: readonly Stage[] = ["hs", "college", "pro"];

const a = (t: string, back?: string, ...effects: RideEffect[]): RideAnswer => ({ id: "a", t, ...(back ? { back } : {}), ...(effects.length ? { do: effects } : {}) });
const b = (t: string, back?: string, ...effects: RideEffect[]): RideAnswer => ({ id: "b", t, ...(back ? { back } : {}), ...(effects.length ? { do: effects } : {}) });
const near = (who: RideFrom, by: number): RideEffect => ({ close: who, by });

export const RIDE: readonly RideMessage[] = [
  // ── the parent: whole sentences, full stops, never asks about the score first ──────────────────────────────
  { id: "ride.parent.eaten", from: "parent", t: ["Have you eaten. Not a bar. Food."],
    answers: [a("Yes. Real food.", "What food.", near("parent", 1)), b("A bar.", "I knew it.")] },
  { id: "ride.parent.seat", from: "parent", last: "win", t: ["I'm in the same seat as last time. I'm not saying it's the seat."],
    answers: [a("It's the seat.", "Then nobody move me.", near("parent", 2)), b("It's not the seat.", "I'm staying in it anyway.")] },
  { id: "ride.parent.gutters", from: "parent", last: "loss", t: ["I did the gutters again. They were clean. I did them anyway."],
    answers: [a("Come tonight.", "I'm already in the truck.", near("parent", 2)), b("Stay off the ladder.", "No.")] },
  { id: "ride.parent.first", from: "parent", last: "first", stage: ["hs", "college"], t: ["Your bag is by the door. So you didn't take your bag."],
    answers: [a("Bring it?", "I'm behind your bus. Don't wave.", near("parent", 2)), b("I'll borrow.", "From who. Never mind. Play.")] },
  { id: "ride.parent.bench", from: "parent", started: false, t: ["I watched the bench the whole game. You sit like your grandfather."],
    answers: [a("Is that good?", "He hated sitting.", near("parent", 1)), b("I won't be sitting long.", "That's what he said.", near("parent", 1))] },
  { id: "ride.parent.pro", from: "parent", stage: ["pro"], t: ["They showed you on the television at the yard. Nobody worked for four minutes."],
    answers: [a("Tell them hi.", "I told them to get back to work.", near("parent", 1), { followers: 1 }), b("Four whole minutes.", "I counted. Don't get big about it.")] },

  // ── the friend: lower case, fast, usually two texts ─────────────────────────────────────────────────────────
  { id: "ride.friend.window", from: "friend", standing: ["close", "plain"], t: ["are you by the window", "you always get the window"],
    answers: [a("Always.", "unbelievable. every time", near("friend", 1)), b("Aisle today.", "liar")] },
  { id: "ride.friend.big", from: "friend", night: "big", standing: ["close", "plain"], t: ["people keep asking if i know you", "i've started saying no. it's more fun"],
    answers: [a("Say yes once.", "fine. once. for a sandwich", near("friend", 2)), b("Who's asking?", "see. now you care")] },
  { id: "ride.friend.bad", from: "friend", night: "bad", standing: ["close", "plain"], t: ["i watched all of it", "i'm not going to say anything. this is me not saying it"],
    answers: [a("Say it.", "you were thinking. stop doing that", near("friend", 2)), b("Thank you.", "that's the hardest i've ever worked")] },
  { id: "ride.friend.cold", from: "friend", standing: ["cold"], t: ["good luck today"],
    answers: [a("You too. Really.", "ok", near("friend", 3)), b("Thanks.")] },
  { id: "ride.friend.nba.shoes", from: "friend", sport: "nba", stage: ["hs", "college"], standing: ["close", "plain"], t: ["did you tie them twice", "you didn't. i can tell from here and i'm not there"],
    answers: [a("Twice.", "good. now do it again", near("friend", 1)), b("Once is enough.", "it has never once been enough")] },
  { id: "ride.friend.nfl.tape", from: "friend", sport: "nfl", stage: ["hs", "college"], standing: ["close", "plain"], t: ["what's on your wrist tape today", "mine says breathe. it's not working"],
    answers: [a("Yours says breathe?", "it's a long word for a wrist", near("friend", 1)), b("Nothing. It's just tape.", "that's so sad. write something")] },
  { id: "ride.friend.pro", from: "friend", stage: ["pro"], standing: ["close", "plain"], t: ["they sell your shirt at the place by the bridge now", "i bought the wrong size on purpose so i can complain"],
    answers: [a("I'll send you one.", "no. i want to complain", near("friend", 2)), b("Which size?", "that's between me and the shirt")] },

  // ── the rival: short, never a question mark he means ────────────────────────────────────────────────────────
  { id: "ride.rival.same-day", from: "rival", standing: ["close", "plain"], t: ["we play at the same time today. don't check my score"],
    answers: [a("I'll check.", "i know", near("rival", 1)), b("Wasn't going to.", "yes you were")] },
  { id: "ride.rival.big", from: "rival", night: "big", standing: ["close", "plain"], t: ["saw your last one. fine. it was good", "i'm not writing that twice"],
    answers: [a("Screenshot taken.", "delete it", near("rival", 1), { followers: 1 }), b("Yours next.", "obviously", near("rival", 2))] },
  { id: "ride.rival.bad", from: "rival", night: "bad", standing: ["close", "plain"], t: ["that wasn't you last game. fix it. i need you good"],
    answers: [a("Why do you need me good?", "because otherwise who am i beating", near("rival", 2)), b("Worry about yours.", "always do")] },
  { id: "ride.rival.cold", from: "rival", standing: ["cold"], t: ["have a game"],
    answers: [a("You too.", undefined, near("rival", 2)), b("Leave it on read.")] },
  { id: "ride.rival.win", from: "rival", last: "win", standing: ["close", "plain"], t: ["you won. i won. this is getting boring", "one of us should lose so there's news"],
    answers: [a("After you.", "no", near("rival", 1)), b("Not it.", "not it")] },
  { id: "ride.rival.loss", from: "rival", last: "loss", standing: ["close", "plain"], t: ["heard. don't answer this"],
    answers: [a("Answer anyway.", "told you not to", near("rival", 2)), b("Don't answer.")] },

  // ── the coach: no greeting, no name at the end ──────────────────────────────────────────────────────────────
  { id: "ride.coach.first-play", from: "coach", started: true, t: ["First play is yours. Don't tell the bus."],
    answers: [a("Understood.", "Good.", { trust: 1 }), b("Which one?", "You'll know it when I call it.")] },
  { id: "ride.coach.bench", from: "coach", started: false, t: ["You sit to start. Watch their best one for five minutes, then tell me what you saw."],
    answers: [a("I'll have it.", "Three things. Not ten.", { trust: 1 }), b("I'd rather start.", "So would everybody.")] },
  { id: "ride.coach.loss", from: "coach", last: "loss", t: ["Last one is gone. I don't want to hear about it on this bus."],
    answers: [a("Gone.", "Good.", { trust: 1 }), b("One thing about it?", "After. Not before.")] },
  { id: "ride.coach.big", from: "coach", night: "big", t: ["They'll send two at you today. That's a compliment. Find the open man."],
    answers: [a("I'll find him.", "He'll be surprised. Hit him anyway.", { trust: 1 }), b("I can beat two.", "I know. Don't.")] },
  { id: "ride.coach.bad", from: "coach", night: "bad", t: ["I'm not changing anything. You are. Short memory."],
    answers: [a("Short memory.", "That's all of it.", { trust: 1 }), b("What did you see?", "Somebody waiting. Go first today.")] },
  { id: "ride.coach.headphones", from: "coach", t: ["Headphones off when we turn in. I want you to hear the place."],
    answers: [a("They're off.", "Good."), b("One more song.", "It had better be short.")] },

  // ── the team chat: several people, nobody in charge ─────────────────────────────────────────────────────────
  { id: "ride.team.seat", from: "team", t: ["who is in my seat", "it has been my seat since august"],
    answers: [a("It's me. I'm in it.", "respect for saying so. still move"), b("Seats aren't owned.", "wow. ok. a lawyer")] },
  { id: "ride.team.win", from: "team", last: "win", t: ["nobody change anything from last time", "same socks. same order off the bus. i mean it"],
    answers: [a("Same socks.", "that's a teammate", { followers: 1 }), b("I washed mine.", "then it's on you")] },
  { id: "ride.team.loss", from: "team", last: "loss", t: ["new order off the bus today", "the old order is why"],
    answers: [a("I'll go first.", "bold. fine"), b("It wasn't the order.", "it was a little bit the order")] },
  { id: "ride.team.snack", from: "team", t: ["someone opened something on this bus", "it's tuna. i can tell it's tuna"],
    answers: [a("Not me.", "that's what tuna would say"), b("It's me. Sorry.", "at least he's honest. open a window")] },
  { id: "ride.team.pro", from: "team", stage: ["pro"], t: ["rookie carries the bags today", "all of them. it's tradition since this morning"],
    answers: [a("How many bags?", "he's asking. he's going to do it"), b("Since this morning?", "traditions start somewhere")] },
];

const lastKind = (l?: RideLast): "win" | "loss" | "first" => (!l ? "first" : l.won ? "win" : "loss");

/** May this message come now? */
export function rideFits(m: RideMessage, now: RideNow): boolean {
  const st = now.standing?.[m.from] ?? "plain";
  if (st === "gone") return false;
  if (m.sport && m.sport !== now.sport) return false;
  if (m.stage && !m.stage.includes(now.stage)) return false;
  if (m.last && m.last !== lastKind(now.last)) return false;
  if (m.night && m.night !== now.last?.night) return false;
  if (m.started !== undefined && m.started !== now.last?.started) return false;
  if (m.standing ? !m.standing.includes(st) : st === "cold" && (m.from === "friend" || m.from === "rival")) return false;
  return true;
}

/** How much a message is about right now: one for each thing it asks for. The most fitting ones are offered first. */
const weight = (m: RideMessage) => (m.last ? 1 : 0) + (m.night ? 1 : 0) + (m.started !== undefined ? 1 : 0) + (m.standing?.length === 1 ? 1 : 0);

/**
 * The ride's one message, or none when everybody who would write is gone. Not seen yet before seen; among those, the ones that are
 * most about the last game; `turn` picks among equals, so the same ride always shows the same message.
 */
export function rideFor(now: RideNow): RideMessage | undefined {
  const fits = RIDE.filter((m) => rideFits(m, now));
  if (!fits.length) return undefined;
  const seen = new Set(now.seen ?? []);
  const fresh = fits.filter((m) => !seen.has(m.id));
  // (All that fits has been shown: no message, rather than one he has read.)
  if (!fresh.length) return undefined;
  const top = Math.max(...fresh.map(weight));
  const best = fresh.filter((m) => weight(m) === top);
  return best[((now.turn % best.length) + best.length) % best.length];
}
