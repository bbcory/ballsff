/**
 * Career · Football: how he was recruited comes back later (Cory, Dec 30). The five-star everybody expects things from, the one
 * nobody called, the school that pulled its offer, the small one that believed in him first. Each once. No points for any of
 * them. A career without `came` on it (signed before this) has none. Pure.
 */
import type { Moment, TaleLine, TaleNow, TalePack, Test } from "../../tale/types";
import { school } from "../world/schools";
import { a, parent } from "./late";
import { all, not, pros, says, see, starts, W, week, year } from "./read";

const coach = says("Your coach"), mate = says("A teammate");
const came = (n: TaleNow) => W(n).came!;
const five: Test = (n) => came(n).stars >= 4.5;
const nobody: Test = (n) => came(n).walkon || came(n).offers <= 2;
const small: Test = (n) => !came(n).walkon && school(came(n).ab).p <= 60;
/** The school across from him: the next game on, or the one just played. */
const foe = (n: TaleNow, next: boolean) => {
  const games = W(n).col?.run.games ?? [];
  return next ? games.find((g) => !g.res) : [...games].reverse().find((g) => g.res);
};
const pulled = (next: boolean, won?: boolean): Test => (n) => {
  const g = foe(n, next);
  return !!g && came(n).pulled.includes(g.vs.ab) && (won === undefined || (!!g.res && g.res.won === won));
};
const them = (next: boolean) => (n: TaleNow) => school(foe(n, next)!.vs.ab).name;

const one = (name: string, stage: "college" | "pro", when: Moment["when"], cond: Test, lines: TaleLine[], choices?: Moment["choices"]): Moment => ({
  id: `nfl.recruit.${name}`, thread: `nfl.recruit.${name}`, kind: "talk", when, stage: [stage], place: stage === "college" ? "campus" : "home", end: "told",
  if: all((n) => !!W(n).came && !!W(n).tale?.arcade && W(n).stage === stage, cond), lines, ...(choices ? { choices } : {}),
});

export const RECRUIT_MOMENTS: Moment[] = [
  one("five-room", "college", "between", all(five, (n) => year(n) === 0), [
    mate("So you're the five-star. We all watched your tape, man. No pressure."),
  ], [
    a("watch", "Come watch me at practice.", [mate("Oh, I'm gonna. I'll be right up front, so don't trip.")]),
    a("tape", "Man, that tape's from high school.", [mate("Good answer. Say that to Coach, he'll love it.")]),
  ]),
  one("five-loss", "college", "after-game", all(five, (n) => foe(n, false)?.res?.won === false, (n) => week(n) >= 3), [
    parent("Some guy on the radio said you were supposed to fix everything. I turned him right off."),
  ], [
    a("fair", "I mean, he's not all wrong.", [parent("Well, he's not out there playing, is he? Eat something and get some sleep.")]),
    a("off", "Good. Keep him off.", [parent("Oh, he's staying off. I put the radio in the closet.")]),
  ]),
  one("five-pro", "pro", "between", all(five, (n) => pros(n) === 0), [
    see((n) => `A reporter asks if you're still that five-star kid who picked ${school(came(n).ab).name}.`),
  ], [
    a("still", "Yeah, I'm still that kid.", [see("The reporter writes that down and underlines it. You watch them do it.")]),
    a("new", "Ask me in December.", [see("The reporter laughs and says they'll hold you to it.")]),
  ]),
  one("nobody-start", "college", "between", all(nobody, starts), [
    coach("I didn't even know your name in August. Now I'm drawing up plays for you."),
  ], [
    a("know", "You know it now.", [coach("Yeah, I do. I can even spell it now.")]),
    a("thanks", "Thanks for looking.", [coach("Don't thank me. You made me look.")]),
  ]),
  one("nobody-pro", "pro", "between", all(nobody, (n) => pros(n) === 0), [
    parent("Remember when that phone never rang? Some man just called trying to sell you a truck."),
  ], [
    a("no", "Tell him I've got one.", [parent("You don't, though. I'll tell him you're thinking.")]),
    a("mine", "Wait, what color?", [parent("Listen to you! You're already picking colors.")]),
  ]),
  one("pulled-before", "college", "before-game", pulled(true), [
    mate((n) => `Hold on, isn't ${them(true)(n)} the school that dropped you? Tell me that's them.`),
  ], [
    a("yes", "That's them.", [mate("Oh, this is gonna be fun. I'm going extra hard for this one.")]),
    a("saturday", "Nah, it's just another Saturday.", [mate("Sure it is. That's why you got here an hour early.")]),
  ]),
  one("pulled-after", "college", "after-game", all(pulled(false)), [
    see((n) => `The coach from ${them(false)(n)} finds you for the handshake and says they always liked you.`),
  ], [
    a("kind", "Appreciate that, Coach.", [see("You both know that's not true, and the handshake goes on way too long.")]),
    a("funny", "You had a funny way of showing it.", [see("The coach opens their mouth, shuts it, and goes to find somebody else.")]),
  ]),
  one("small-home", "college", "between", all(small, not(five), (n) => year(n) > 0 || week(n) >= 8), [
    coach("We were the first ones in your driveway, you remember that? I hated that drive."),
  ], [
    a("glad", "I'm glad you made that drive.", [coach("Me too. Don't tell anybody I said something nice.")]),
    a("again", "Would you drive it again?", [coach("Tonight, if I had to. Now get out of my office.")]),
  ]),
  one("small-pro", "pro", "between", all(small, not(five), (n) => pros(n) === 0), [
    says("Your old coach.phone")("Half the town stayed up for you. Your jersey's going in the hall, so act surprised."),
  ], [
    a("visit", "I'll come hang it myself.", [says("Your old coach.phone")("Bring your own ladder, then, because ours is broken.")]),
    a("who", "Who else stayed up?", [says("Your old coach.phone")("The guy at the gas station. He says you still owe him for a drink.")]),
  ]),
];

export const RECRUIT: TalePack = { people: () => [], moments: RECRUIT_MOMENTS, quiet: [] };
