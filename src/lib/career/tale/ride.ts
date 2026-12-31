/**
 * Career · the ride to the game: the one message that comes on the phone by the window, and its two answers.
 * Words only, as data: nothing here draws, saves or knows the engines. Whoever builds the ride's screen hands in a `RideNow` and gets one
 * `RideMessage` back; the plan is in the shared notes, career/week-as-moments.md.
 *
 * Ninety messages from five senders (parent, friend, rival, coach, the team chat), picked by what happened in the last game and by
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
  // ── Dec 30: sixty more, so that the later rides of a long season aren't silent ───────────────────────────
  { id: "ride.parent.jacket", from: "parent", t: ["Did you take a jacket? It gets cold on the way home."],
    answers: [a("I've got one.", "The one with the hole. Great.", near("parent", 1)), b("It's not even cold.", "You said that the last time.")] },
  { id: "ride.parent.sleep", from: "parent", t: ["I heard you up at one o'clock. Is it nerves or is it that phone?"],
    answers: [a("Nerves.", "Me too, if it helps. Go play.", near("parent", 2)), b("Phone.", "Well. At least you're honest.")] },
  { id: "ride.parent.laundry", from: "parent", started: true, t: ["Your lucky socks are still in my dryer. Please don't make this a thing."],
    answers: [a("It's a thing.", "Then come get them next time."), b("I'll survive.", "Look at you, all grown.", near("parent", 1))] },
  { id: "ride.parent.won", from: "parent", last: "win", t: ["I told the neighbor all about your last game, then I told them again. They were late for work."],
    answers: [a("Tell them again tomorrow.", "Oh, I will. They can't hide.", near("parent", 2)), b("Please stop.", "No. I've earned this.")] },
  { id: "ride.parent.lost", from: "parent", last: "loss", t: ["I'm not going to talk about last time. I made soup, though."],
    answers: [a("What kind of soup?", "The kind you like. Come home after.", near("parent", 1)), b("We should talk about it.", "Okay. You start. I'm listening.", near("parent", 2))] },
  { id: "ride.parent.big", from: "parent", night: "big", t: ["People at the store keep stopping me. I just came in for milk."],
    answers: [a("Get used to it.", "I'm wearing a nicer shirt now.", near("parent", 1)), b("Sorry about that.", "Don't be. I liked it.", near("parent", 2))] },
  { id: "ride.parent.bad", from: "parent", night: "bad", t: ["That was a rough one. But you've had rough ones since you were four, and you always got up."],
    answers: [a("I remember.", "Good. So get up.", near("parent", 2)), b("That one felt different.", "They all do. Call me after.", near("parent", 1))] },
  { id: "ride.parent.first2", from: "parent", last: "first", t: ["First one. I'm not nervous. I've cleaned the whole kitchen, but I'm not nervous."],
    answers: [a("You're nervous.", "Fine. A little. Go on.", near("parent", 2)), b("The whole kitchen?", "The fridge too. Don't ask.", near("parent", 1))] },
  { id: "ride.parent.bench2", from: "parent", started: false, t: ["Even if you don't start, I want to see you clapping over there. You know I'll be looking."],
    answers: [a("I'll clap.", "That's my kid.", near("parent", 1)), b("What if I don't?", "Then I'll clap at you. Loudly.")] },
  { id: "ride.parent.college", from: "parent", stage: ["college"], t: ["The house is too quiet. I turned your game on in two rooms."],
    answers: [a("Come see one.", "Send me the date. I'm serious.", near("parent", 2)), b("Turn one off.", "Absolutely not.")] },
  { id: "ride.parent.hs", from: "parent", stage: ["hs"], t: ["I traded shifts to get there. So do something worth watching."],
    answers: [a("I'll try.", "That's all I want. And water.", near("parent", 2)), b("No pressure.", "Some pressure. It's a long shift.", near("parent", 1))] },
  { id: "ride.parent.pro2", from: "parent", stage: ["pro"], t: ["I still have your first trophy on the shelf. It's plastic. I don't care."],
    answers: [a("Put a real one next to it.", "Bring it home and I will.", near("parent", 2)), b("Please hide that.", "It stays where company sees it.")] },
  { id: "ride.friend.song", from: "friend", standing: ["close", "plain"], t: ["okay what song are you on", "don't lie i know it's that one"],
    answers: [a("It's that one.", "knew it. so predictable", near("friend", 1)), b("Something new.", "new? who are you")] },
  { id: "ride.friend.food", from: "friend", standing: ["close", "plain"], t: ["i'm getting food after and you're buying", "i don't make the rules"],
    answers: [a("Only if we win.", "then win. i'm hungry", near("friend", 1)), b("You bought nothing all year.", "that's slander. partly")] },
  { id: "ride.friend.nervous", from: "friend", standing: ["close", "plain"], t: ["you nervous?", "it's ok you can say it. i won't tell more than five people"],
    answers: [a("Little bit.", "good. you play better scared", near("friend", 2)), b("Not even slightly.", "your leg is bouncing. i know it is")] },
  { id: "ride.friend.won", from: "friend", last: "win", standing: ["close", "plain"], t: ["so you're good now huh", "should i start being nice to you"],
    answers: [a("Yes, start now.", "ok. nice shoes. that's all i got", near("friend", 2)), b("Don't you dare.", "thank god. that was hard")] },
  { id: "ride.friend.lost", from: "friend", last: "loss", standing: ["close", "plain"], t: ["hey. last one stunk", "come over after, we don't have to talk about it"],
    answers: [a("I'll be there.", "cool. bring snacks. i have none", near("friend", 2)), b("Maybe next time.", "ok. door's open anyway")] },
  { id: "ride.friend.big2", from: "friend", night: "big", standing: ["close", "plain"], t: ["my cousin wants your autograph", "i told them i sign for you now"],
    answers: [a("Sign it neatly.", "no promises. i added a smiley", near("friend", 1)), b("Send them to me.", "wow. cutting out the middle man", { followers: 1 })] },
  { id: "ride.friend.bad2", from: "friend", night: "bad", standing: ["close", "plain"], t: ["ok so that happened", "want the funny version or the nice version"],
    answers: [a("Funny one.", "you looked at the floor like it owed you", near("friend", 2)), b("Nice one.", "you tried really hard. the end", near("friend", 1))] },
  { id: "ride.friend.bench", from: "friend", started: false, standing: ["close", "plain"], t: ["are you starting today", "asking so i know when to look up"],
    answers: [a("Not yet.", "ok i'll look up later. don't waste it"), b("Look up the whole time.", "that's a lot of looking. fine", near("friend", 1))] },
  { id: "ride.friend.start", from: "friend", started: true, standing: ["close", "plain"], t: ["look at you, starting and everything", "do you still know regular people"],
    answers: [a("I know one.", "aw. regular. rude but aw", near("friend", 1)), b("Who is this?", "hilarious. i'm crying. play well")] },
  { id: "ride.friend.hs", from: "friend", stage: ["hs"], standing: ["close", "plain"], t: ["did you do the reading for tomorrow", "asking for me. i didn't"],
    answers: [a("Yes. You can copy.", "this is why we're friends", near("friend", 2)), b("It's game day.", "so that's a no. we're doomed")] },
  { id: "ride.friend.college", from: "friend", stage: ["college"], standing: ["close", "plain"], t: ["my roommate thinks i made you up", "send proof you exist"],
    answers: [a("Watch the game.", "fine. wave or it doesn't count", near("friend", 1)), b("Tell them I'm fake.", "they'd love that. no")] },
  { id: "ride.friend.pro2", from: "friend", stage: ["pro"], standing: ["close", "plain"], t: ["remember when you couldn't afford the vending machine", "just checking you remember"],
    answers: [a("I remember. You got mine.", "every time. it's written down", near("friend", 2)), b("Never happened.", "oh so it's like that now")] },
  { id: "ride.rival.sleep", from: "rival", standing: ["close", "plain"], t: ["tell me you slept bad"],
    answers: [a("Slept great.", "that's annoying", near("rival", 1)), b("Why, did you?", "none of your business. no", near("rival", 2))] },
  { id: "ride.rival.number", from: "rival", standing: ["close", "plain"], t: ["i've got a number in mind for today. you won't like it"],
    answers: [a("Tell me.", "after. when it's real", near("rival", 1)), b("Make it a big one.", "oh it is", near("rival", 2))] },
  { id: "ride.rival.coach", from: "rival", standing: ["close", "plain"], t: ["my coach said your name in film today. i left the room"],
    answers: [a("Did you learn anything?", "yes. unfortunately", near("rival", 2)), b("Tell your coach hi.", "absolutely not", near("rival", 1))] },
  { id: "ride.rival.streak", from: "rival", standing: ["close", "plain"], t: ["people keep comparing us. i'm ahead, just so you know"],
    answers: [a("Since when?", "since i started counting", near("rival", 1)), b("Keep counting.", "i will. every day", near("rival", 2))] },
  { id: "ride.rival.won2", from: "rival", last: "win", standing: ["close", "plain"], t: ["one win and you're all over my feed. calm down"],
    answers: [a("I didn't post anything.", "someone did. i muted them", near("rival", 1)), b("Get used to it.", "no thanks", { followers: 1 })] },
  { id: "ride.rival.lost2", from: "rival", last: "loss", standing: ["close", "plain"], t: ["you lost. i'm not happy about it. that's weird, right"],
    answers: [a("Very weird.", "forget i said it", near("rival", 2)), b("You do care.", "i care about beating you. different")] },
  { id: "ride.rival.big2", from: "rival", night: "big", standing: ["close", "plain"], t: ["ok that was actually ridiculous. don't do it again"],
    answers: [a("I'm doing it again.", "yeah. i figured", near("rival", 2)), b("Say you're impressed.", "i'm typing and deleting it", near("rival", 1))] },
  { id: "ride.rival.bad2", from: "rival", night: "bad", standing: ["close", "plain"], t: ["we all have those. i had one in september. don't tell anyone"],
    answers: [a("Your secret's safe.", "it better be", near("rival", 2)), b("What happened in September?", "we are not doing this", near("rival", 1))] },
  { id: "ride.rival.bench", from: "rival", started: false, standing: ["close", "plain"], t: ["heard you're not starting. that's a mistake and i'd love it to continue"],
    answers: [a("It won't.", "shame", near("rival", 1)), b("Come take my spot then.", "i'd start. obviously", near("rival", 2))] },
  { id: "ride.rival.first", from: "rival", last: "first", standing: ["close", "plain"], t: ["first one today, right. don't trip on the way out"],
    answers: [a("You too.", "mine's tomorrow. i'll manage", near("rival", 1)), b("Watch me.", "i will. that's the problem", near("rival", 2))] },
  { id: "ride.rival.hs", from: "rival", stage: ["hs", "college"], standing: ["close", "plain"], t: ["scouts at your game today, i hear. they were at mine first"],
    answers: [a("Saving the best for last.", "cute", near("rival", 1)), b("Good for you.", "it was, actually")] },
  { id: "ride.rival.pro2", from: "rival", stage: ["pro"], standing: ["close", "plain"], t: ["we're on screen back to back tonight. guess which one they rewind"],
    answers: [a("Mine.", "keep dreaming", near("rival", 1)), b("Don't care.", "you care so much")] },
  { id: "ride.coach.water", from: "coach", t: ["Drink your water now. I don't want to hear about cramps at the end."],
    answers: [a("Drinking.", "Good. Finish the bottle.", { trust: 1 }), b("I'm fine.", "You said that right before the last cramp.")] },
  { id: "ride.coach.talk", from: "coach", t: ["I need you talking on defense today. Loud. Can you do that?"],
    answers: [a("Yes, coach.", "I'll be listening for it.", { trust: 1 }), b("I'm not really a talker.", "You are for the next two hours.")] },
  { id: "ride.coach.young", from: "coach", t: ["The new kid is shaking. Go sit by them for a few minutes."],
    answers: [a("On my way.", "That's what I wanted to see.", { trust: 1 }), b("Me? I'm getting ready.", "So are they. Go.", { trust: -1 })] },
  { id: "ride.coach.won", from: "coach", last: "win", t: ["Good one last time. It doesn't count today, so don't bring it with you."],
    answers: [a("Left it at home.", "Perfect.", { trust: 1 }), b("Can I keep a little?", "A very little. Pocket size.")] },
  { id: "ride.coach.lost", from: "coach", last: "loss", t: ["I watched it twice. It wasn't as bad as it felt. Okay, some of it was."],
    answers: [a("Which parts?", "We'll go through them Monday.", { trust: 1 }), b("It felt pretty bad.", "It should. Then you let it go.")] },
  { id: "ride.coach.hot", from: "coach", night: "big", t: ["Don't go looking for the last game. Let this one come to you."],
    answers: [a("I'll let it come.", "Good. It usually does.", { trust: 1 }), b("I'm feeling it, though.", "Feel it quietly.")] },
  { id: "ride.coach.bad2", from: "coach", night: "bad", t: ["You're still in the plan. I want you to know that before we get there."],
    answers: [a("Thank you, coach.", "Now go earn it again.", { trust: 1 }), b("Why am I?", "Because I've seen you in practice.")] },
  { id: "ride.coach.bench2", from: "coach", started: false, t: ["Your minutes are coming. Be ready the first time I look at you."],
    answers: [a("I'll be ready.", "I know. That's why I said it.", { trust: 1 }), b("When?", "When I look at you.")] },
  { id: "ride.coach.start", from: "coach", started: true, t: ["You're starting. Don't try to win it in the first two minutes."],
    answers: [a("Slow and steady.", "Steady. I never said slow.", { trust: 1 }), b("What if it's there?", "Then take it. Only if it's there.")] },
  { id: "ride.coach.first", from: "coach", last: "first", t: ["First one, so your stomach's gonna hurt. Everybody's does. Mine does too."],
    answers: [a("Yours too?", "Every single time. Don't tell.", { trust: 1 }), b("I'm okay.", "Sure you are. Breathe anyway.")] },
  { id: "ride.coach.hs", from: "coach", stage: ["hs"], t: ["Grades came in and you're eligible. Let's keep it that way, all right?"],
    answers: [a("Yes, coach.", "Good. Math especially.", { trust: 1 }), b("Close one?", "Closer than I like.", { trust: -1 })] },
  { id: "ride.coach.pro2", from: "coach", stage: ["pro"], t: ["The cameras will find you today. Play the same as when they don't."],
    answers: [a("Same way.", "That's a professional.", { trust: 1 }), b("Where are they?", "See, that's what I mean.")] },
  { id: "ride.team.music", from: "team", t: ["who's got the speaker", "whoever it is, this song has played three times"],
    answers: [a("It's me. It's a good song.", "it was, the first two times"), b("Not me.", "so it's haunted. great")] },
  { id: "ride.team.sleep", from: "team", t: ["somebody is snoring back here", "do we take their shoes or what"],
    answers: [a("Leave the shoes alone.", "fine. i'm drawing on their arm then", { followers: 1 }), b("One shoe.", "ok, one shoe. you're a fair judge")] },
  { id: "ride.team.hair", from: "team", t: ["rate the new haircut", "be honest. but be nice. but honest"],
    answers: [a("Strong. Very strong.", "thank you. somebody gets it"), b("It'll grow back.", "WOW. ok. noted")] },
  { id: "ride.team.charger", from: "team", t: ["does anyone have a charger", "i'm at two percent and i have opinions"],
    answers: [a("Here. Give it back.", "no promises but thank you"), b("Save your opinions.", "rude. my phone and i are leaving")] },
  { id: "ride.team.won2", from: "team", last: "win", t: ["we're on a good thing", "nobody say the word. you know the word"],
    answers: [a("What word?", "DON'T. that's how it starts"), b("My lips are sealed.", "thank you. professional")] },
  { id: "ride.team.lost2", from: "team", last: "loss", t: ["players only, no coaches in here", "we fix it today, right"],
    answers: [a("Today.", "that's all i needed", { followers: 1 }), b("One play at a time.", "ok captain. we hear you")] },
  { id: "ride.team.bench", from: "team", started: false, t: ["bench crew, we need a new celebration", "ideas. now"],
    answers: [a("Everybody sits down slowly.", "that's so dumb. we're doing it"), b("I'm not planning to be there.", "oh they're too good for us now")] },
  { id: "ride.team.starter", from: "team", started: true, t: ["starters get on the bus first now", "says who"],
    answers: [a("Says me.", "power has changed you already"), b("Nobody. Sit anywhere.", "a person of the people")] },
  { id: "ride.team.first", from: "team", last: "first", t: ["first one of the year", "everybody say something or it's bad luck"],
    answers: [a("Let's go.", "short. strong. accepted"), b("I don't believe in luck.", "then say that louder so it hears")] },
  { id: "ride.team.homework", from: "team", stage: ["hs", "college"], t: ["did anybody understand the homework", "asking before the game so i can worry after"],
    answers: [a("I'll send a picture.", "you're a hero"), b("There was homework?", "oh no. we're both gone")] },
  { id: "ride.team.tickets", from: "team", stage: ["pro"], t: ["my whole family wants tickets", "how many people can one family be"],
    answers: [a("Take two of mine.", "you're in the will now", { followers: 1 }), b("Charge them a hug each.", "they'd hug twice. easy")] },
  { id: "ride.team.window", from: "team", t: ["the heater is stuck on high", "we are slowly becoming soup"],
    answers: [a("Open the roof hatch.", "engineer on board"), b("Embrace it.", "i will not embrace soup")] },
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
