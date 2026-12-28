/**
 * Career story · Basketball: the nights that get marked. Leaving a club after three seasons or more, a title, a lost Final, Finals MVP
 * and MVP: a scene the first time, a line after that. A later chapter, so only careers begun with the league story have them.
 */
import type { Moment, TaleNow, TalePack, Test } from "../../tale/types";
import { by, me, par, scene } from "./kit";
import { act as narr, all, first, W } from "./read";

const teammate = by("A teammate");
const pro = (n: TaleNow) => W(n).hist.filter((x) => x.stage === "pro");
/** The club he has just left, when he had three seasons or more with it. */
const left = (n: TaleNow) => {
  const w = W(n), h = pro(n).slice(-3), now = w.pro && w.pro.t >= 0 ? w.lg.teams[w.pro.t]?.ab : undefined;
  return now && h.length === 3 && h.every((x) => x.ab === h[0]!.ab) && h[0]!.ab !== now && h[0]!.ab !== "FA" ? h[0]!.ab : undefined;
};
const facts = (n: TaleNow, k: string, v?: string) => n.save.facts.filter((f) => f.k === k && (v === undefined || f.v === v)).length;
const rings: Test = (n) => facts(n, "title", "pro") > 0;
const titles = (k: number): Test => (n) => facts(n, "title", "pro") >= k;
const finalsMvp = (k: number): Test => (n) => facts(n, "award", "Finals MVP") >= k;
const mvps = (k: number): Test => (n) => facts(n, "mvp") >= k;
const lostFinals = (k: number): Test => (n) => pro(n).filter((x) => x.finish === "Lost in the Finals").length >= k;
const age = (n: TaleNow) => n.save.player.age;
/** So many seasons have ended since. */
const gone = (id: string, k: number): Test => (n) => { const x = n.tale.seen[`nba.${id}`]; return !!x && n.save.facts.filter((f) => f.k === "season.over" && f.at > x.at).length >= k; };

const one = (thread: string, name: string, cond: Test, lines: Moment["lines"], choices?: Moment["choices"]): Moment =>
  scene(thread, name, "talk", "between", null, all((n) => n.stage === "pro", cond), { place: "home", must: true, lines, ...(choices ? { choices } : {}) });

export const MARKED_MOMENTS: Moment[] = [
  one("leaving", "locker", (n) => !!left(n), [
    narr("Your old locker. Somebody's already got your nameplate in his pocket."),
    teammate("I'm keeping your speaker. You can come visit it."),
    teammate("Go on, before I get weird about it."),
    par("Call me before you call the movers."),
  ], [
    { id: "shoes", t: "Leave him your spare shoes.", lines: [teammate("These are two sizes wrong. I'm still taking 'em.")] },
    { id: "go", t: "Take your bag and go.", lines: [narr("You look back one time, at the wrong door.")] },
  ]),
  one("leaving", "again", all((n) => !!left(n), gone("leaving.locker", 3)), [
    narr("Another locker, another cardboard box. You've gotten pretty good at the box."),
    teammate("Now who am I supposed to complain to?"),
    par("Did you take the good towels? Take one."),
  ]),

  one("title", "one", rings, [
    ...first("night",
      narr("There's confetti in your sock, and the trophy's heavier than it looks on TV.", (n) => age(n) >= 32),
      narr("You've got confetti in your mouth. Somebody hands you the trophy and you hold it wrong.", (n) => pro(n).length <= 3),
      narr("The locker room smells like spilled bottles and wet carpet, and somebody's crying into a towel.")),
    teammate("Go on, say something."),
    me("Man, I'm trying to remember where I put my keys."),
    par("I saw it! I'm sitting down. I'll stand up later."),
  ], [
    { id: "hold", t: "Hang on to it a while longer.", lines: [narr("Nobody asks for it back.")] },
    { id: "pass", t: "Hand it to the guy at the end of the bench.", lines: [teammate("Me?"), narr("He doesn't let go of it for a while.")] },
  ]),
  one("title", "two", titles(2), [par("Two! I'm gonna need another shelf.")]),
  one("title", "three", titles(3), [narr("Three. You knew where to stand for the picture this time.")]),

  one("finals", "lost", lostFinals(1), [
    narr("It's their confetti, and you gotta walk through it to get to the tunnel."),
    teammate("Don't talk to me till Thursday."),
    par("I'm not gonna say anything. There's food."),
  ], [
    { id: "watch", t: "Stick around and watch them lift it.", lines: [narr("You watch the whole thing. You're gonna want that later.")] },
    { id: "out", t: "Go get on the bus.", lines: [narr("The bus isn't even there yet, so you wait in your socks.")] },
  ]),
  one("finals", "lost-again", lostFinals(2), [par("It's the same food as last time. I'm not superstitious, it's just what I had.")]),

  one("fmvp", "one", finalsMvp(1), [
    narr("Some guy from the league hands you a second trophy, and you've got no hands left."),
    teammate("Look at you, greedy."),
    me("Hold this one for me."),
  ]),
  one("fmvp", "two", finalsMvp(2), [teammate("Another one? Just get a truck.")]),

  one("mvp", "one", mvps(1), [
    narr("The call comes while you're eating cereal over the sink."),
    by("A voice from the league")("So you've been named Most Valuable Player. Are you sitting down?"),
    me("I'm at the sink."),
    par("Who is that on the phone? Is it good? Your face isn't telling me."),
  ], [
    { id: "tell", t: "Tell your parent first.", lines: [par("Most valuable! I've been saying that since you were four.")] },
    { id: "eat", t: "Finish your cereal.", lines: [narr("It's gone all soggy. You finish it anyway.")] },
  ]),
  one("mvp", "two", mvps(2), [par("Another one? Put it where the first one can't see it.")]),
  one("mvp", "three", mvps(3), [narr("Most Valuable Player, again. You picked up on the first ring and said thank you like a grown person.")]),
];

export const MARKED: TalePack = { people: () => [], moments: MARKED_MOMENTS, quiet: [] };
