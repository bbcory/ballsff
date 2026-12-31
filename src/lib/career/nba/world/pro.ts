import { many } from "@/lib/many";
import { arcadeOn } from "@/lib/rebuild/arcade";
import { judge, mayLose, rosterOn, WARNING, wayBack } from "../../hard-truths";
import { CHAPTER_COACH } from "./state";
/**
 * Career · Basketball world — the pros, inside the real Rebuild league. He is one more player on a roster: his coach's
 * rotation decides his minutes, his team can trade him, send him down or waive him, and his contract runs under the
 * league's own cap rules. What the one-player story does for a franchise save, this does for a whole career.
 */
import { EARN, earnedOf, earning, roleTonight, setRole, skipped } from "./minutes";
import { makeRng, mixSeed } from "@/lib/games/rng";
import { DAY, dateText, minSalary, twoWaySalary } from "@/lib/rebuild/nba/cba";
import { talk, type Act } from "../../talks";
import { makeRoom, talkable, talkOf } from "./talks";
import { applyResult, available, standings } from "@/lib/rebuild/nba/league";
import { applyOption, askScaleOn, contractOf, faDay, interest, optionCalls, priceFor, roleFor, talkState, teamBid, type Offer as Deal } from "@/lib/rebuild/nba/market";
import { release, signPlayer, type SignWay } from "@/lib/rebuild/nba/office";
import { autoPlan } from "@/lib/rebuild/nba/rotation";
import { byId, isHurt, lastYear, rosterOf, twoWaysOf, yearsLeft, type NbaSave } from "@/lib/rebuild/nba/save";
import { ROUND_NAME, simDay } from "@/lib/rebuild/nba/season";
import { playerValue } from "@/lib/rebuild/nba/value";
import { addStat, clamp, money, NPOS, type NGame, type NPlayer } from "@/lib/rebuild/nba/types";
import { toPlayer, type PPlayer } from "@/lib/rebuild/nba/play/sim";
import type { CareerPlayer, GameAsk, GameMode, GameResult, Todo } from "../../contract";
import { hallMore, hofVote, legacyOf } from "../../math";
import { bests, cap } from "./college";
import { summerStep, syncMe, teamView } from "./league";
import { fullMate, madeName, makeMate, proCoach } from "./people";
import { oldNum, wearNumber, type Man } from "../../numbers";
import { meId, mePlayer, overall } from "./ratings";
import { addLine, bookBox, zeroLine } from "./sim";
import { BX } from "@/lib/rebuild/nba/types";
import { withMates } from "../tale/roster";
import { Log, type HoopsWorld, type ProState } from "./state";
import { nightOver, proNight } from "./rival-nights";
import { campCalls, lateMoney, lateStep, trainerLine, type Late } from "../../late";
import { numberFact, numberOn, numberTodo } from "../../number-choice";
import { rivalOf } from "./kit";
import { autoScore, choiceTodo, doChoice, drillDone, drillTodo, fans, form, goalsFor, recap, side, train, trust, turn } from "./week";

const man = (w: HoopsWorld, p: Pick<CareerPlayer, "id">) => byId(w.lg, meId(p));
const rng = (w: HoopsWorld, key: string) => makeRng(mixSeed(w.seed, `${key}:${w.season}:${w.lg.day}`));

// ---------------------------------------------------------------- arriving

export function startPro(w: HoopsWorld, p: CareerPlayer, log: Log) {
  const save = w.lg;
  const udfa = w.pre?.step === "undrafted" ? w.pre.work[0] : undefined;
  const mine = w.night?.find((x) => x.me);
  while (save.off && ["recap", "lottery", "draft", "options"].includes(save.off.step)) summerStep(save);
  w.stage = "pro";
  w.season = save.season;
  log.age = p.age + 1;
  if (udfa !== undefined) signTwoWay(save, udfa, meId(p));
  const me = man(w, p)!;
  // With the new story, the head coach of the team that takes him is Renner, on every screen.
  if (w.tale?.chair && me.t >= 0) {
    const { real: _, ...his } = save.fo[me.t]!.coach;
    save.fo[me.t]!.coach = { ...his, n: CHAPTER_COACH };
    w.tale.chair.renner = me.t;
  }
  w.pro = {
    trust: 48,
    chem: 45,
    wk: -1,
    weekDone: {},
    glStats: zeroLine(),
    glGp: 0,
    glW: [0, 0],
    t: me.t,
    ph: "summer",
    honSeen: me.hon?.length ?? 0,
    grades: [],
    starter: null,
    waits: 0,
    cs: zeroLine(),
    ...(me.r ? { r: me.r } : {}),
    ...(mine && me.t >= 0 ? { drafted: { pick: mine.pick, round: mine.round, t: me.t } } : {}),
  };
  save.team = Math.max(0, me.t);
  number(w, p, log);
  if (me.t < 0) {
    freeOffers(w, p);
    w.pro.ph = "free";
    return;
  }
  const c = me.c!;
  log.fact("contract", c.y.length, me.r === "tw" ? `Two-way deal with the ${save.teams[me.t]!.n}` : `${many(c.y.length, "year")}, ${money(c.y.reduce((a, b) => a + b, 0))} with the ${save.teams[me.t]!.n}`);
  log.note(me.r === "tw" ? "A two-way deal: up to 50 nights with the big club, the rest in the G League." : c.k === "rk" ? `${money(c.y[0]!)} in year one. The last two years are the team's choice.` : `A ${c.y.length}-year minimum deal. Nothing's promised.`);
  while (save.off?.step === "fa") summerStep(save);
  w.pro.sl = { left: 3, won: 0 };
}

/** A two-way spot on a team, clearing its longest shot out of the way if all three are taken. */
function signTwoWay(save: NbaSave, t: number, id: string): boolean {
  const tw = twoWaysOf(save, t).sort((a, b) => a.ovr + a.pot - b.ovr - b.pot);
  if (tw.length >= 3) release(tw[0]!);
  return signPlayer(save, t, id, { s: save.season, y: [twoWaySalary(save.cap)] }, "tw").ok;
}

/** Another number before the season (number-choice.ts): asked once. */
function numberChoice(w: HoopsWorld, p: CareerPlayer): Todo[] {
  const me = man(w, p);
  if (!numberOn() || !me || me.t < 0 || w.numAsked === w.season) return [];
  const mates = w.lg.players.filter((x) => x.t === me.t && x.id !== me.id);
  return numberTodo("num", "nba", p.pos, p.num, new Set(mates.map((x) => x.j)), mates.find((x) => x.j === p.num)?.n);
}

/** His number, unless somebody who has earned it already wears it. */
function number(w: HoopsWorld, p: CareerPlayer, log: Log) {
  const me = man(w, p)!;
  const before = w.lg.players.find((x) => x.t === me.t && x.id !== me.id && oldNum(x) === p.num);
  const same = w.lg.players.find((x) => x.t === me.t && x.id !== me.id && x.j === p.num);
  // (What `oldNum` is for: the row of dice is kept as it was.)
  if (before && me.t >= 0 && (before.ovr < 79 || before.ovr < me.ovr)) {
    const used = new Set(rosterOf(w.lg, me.t).map(oldNum));
    (before as Man).j0 = Array.from({ length: 99 }, (_, i) => String(i + 1)).find((x) => !used.has(x)) ?? "99";
  }
  if (!same || me.t < 0) return;
  // (Somebody made up always gives way.)
  if (same.gen || same.ovr < 79 || same.ovr < me.ovr) {
    same.j = wearNumber("nba", same.p, "pro", new Set([p.num, ...rosterOf(w.lg, me.t).map((x) => x.j)]), mixSeed(w.seed, `num:${same.id}`));
    return;
  }
  const used = new Set(rosterOf(w.lg, me.t).filter((x) => x.id !== me.id).map((x) => x.j));
  const n = Number(p.num) || 0;
  const pick = [n + 10, n + 20, n + 30, 55 - n, n + 1, n + 2, n + 3, n + 5].map((x) => String(Math.abs(x) % 100)).find((x) => !used.has(x)) ?? "98";
  log.num = pick;
  me.j = pick;
  if (numberOn()) { const f = numberFact(p.num, pick, w.season); log.fact(f.k, f.v, f.t); }
  log.note(`${same.n} has ${p.num} here. You're ${pick}.`);
}

// ---------------------------------------------------------------- today

const gameOn = (save: NbaSave, t: number): NGame | undefined => save.games.find((g) => g.d === save.day && g.hs === undefined && (g.h === t || g.a === t));

/** His place in tonight's rotation, on the club's real roster with everybody who's healthy. */
export function proRole(w: HoopsWorld, p: CareerPlayer, earn = false): { share: number; starter: boolean; list: NPlayer[]; mins: Record<string, number>; ids: string[] } {
  const save = w.lg;
  const me = man(w, p)!;
  const pro = w.pro!;
  me.want = clamp(20 + ((pro.trust - 50) * 0.09 + (earn ? earnedOf(w) * EARN.rating : 0)) / 0.22, 0, 44);
  const list = available(save, me.t);
  if (!list.includes(me)) list.push(me);
  const plan = autoPlan(list);
  const m = plan.min[me.id] ?? 0;
  return { share: Math.round((m / 48) * 1000) / 1000, starter: plan.ids.slice(0, 5).includes(me.id), list, mins: plan.min, ids: plan.ids };
}
type Where = "nba" | "gl" | "out" | "free";
/** Where he plays today: the club, its G League side, or nowhere. */
function where(w: HoopsWorld, p: CareerPlayer): Where {
  const me = man(w, p);
  if (!me || me.t < 0) return "free";
  if (isHurt(me)) return "out";
  const late = w.lg.phase !== "reg";
  if (me.r === "tw" && late) return "out";
  if (me.r === "gl") return "gl";
  if (me.r === "tw" && ((me.twg ?? 0) >= 50 || proRole(w, p).share === 0)) return "gl";
  return "nba";
}

/** Notice what the league did to him while days went by: a trade, a cut, sent down, called up, honors. */
function notice(w: HoopsWorld, p: CareerPlayer, log: Log) {
  const save = w.lg;
  const pro = w.pro!;
  const me = man(w, p)!;
  if (me.t !== pro.t) {
    if (me.t >= 0 && pro.t >= 0) {
      const tm = save.teams[me.t]!;
      log.fact("trade", tm.ab, `Traded from the ${save.teams[pro.t]!.n} to the ${tm.n}`);
      log.fact("team", tm.ab);
      log.note(`You've been traded to the ${tm.city} ${tm.n}.`);
      pro.trust = 50;
      pro.chem = 42;
      pro.starter = null;
      delete pro.captain;
      delete pro.asked;
    } else if (me.t < 0 && pro.t >= 0) {
      log.fact("cut", save.teams[pro.t]!.ab, `Waived by the ${save.teams[pro.t]!.n}`);
      log.note(`The ${save.teams[pro.t]!.n} let you go.`);
      pro.ph = "free";
      freeOffers(w, p);
    }
    pro.t = me.t;
    if (me.t >= 0) {
      save.team = me.t;
      number(w, p, log);
    }
  }
  if (me.t >= 0 && me.r !== pro.r) {
    if (me.r === "gl") {
      log.fact("gleague", undefined, `Sent to the ${save.teams[me.t]!.gl}`);
      log.note(`They're sending you to the ${save.teams[me.t]!.gl} for minutes.`);
    } else if (pro.r === "gl" && me.r === "nba" && save.phase === "reg") {
      log.fact("roster.made", undefined, `Called up to the ${save.teams[me.t]!.n}`);
      log.note("You're back up with the big club.");
    }
  }
  if (me.r) pro.r = me.r;
  else delete pro.r;
  // A coach let go on his own club (joining another club isn't a change of coach).
  if (me.t >= 0) {
    const now = save.fo[me.t]!.coach;
    let name = now.n;
    const [t, was, real] = pro.cn ?? [me.t, name];
    // (A made-up new coach doesn't go by the old one's first name: "Darvin is out. Darvin is the new coach.")
    if (w.lines && t === me.t && was !== name && !now.real && name.split(" ")[0] === was.split(" ")[0]) {
      const r = makeRng(mixSeed(w.seed, `coach-name:${w.season}`));
      for (let i = 0; i < 6 && now.n.split(" ")[0] === was.split(" ")[0]; i++) now.n = madeName(r);
      name = now.n;
    }
    if (t === me.t && was !== name) {
      // (What is said of a real one goes by the name he has here. A save from before doesn't say which he was: then the league's own list does.)
      const old = [...save.fo.map((f) => f.coach), ...(save.coaches ?? [])].find((c) => c.n === was);
      const [gone, came] = [proCoach(w.seed, t, { n: was, ...(real ?? old?.real ?? (old ? 0 : 1) ? { real: 1 as const } : {}) }), proCoach(w.seed, t, now)];
      log.fact("coach.fired", gone, `The ${save.teams[me.t]!.n} let ${gone} go`);
      log.fact("coach.new", came, `The ${save.teams[me.t]!.n} hired ${came}`);
      log.note(`${gone} is out. ${came} is the new coach.`);
      pro.trust = clamp(50 + (pro.trust - 50) * 0.4, 0, 100);
    }
    pro.cn = [me.t, name, now.real ? 1 : 0];
  }
  const hon = me.hon ?? [];
  for (const h of hon.slice(pro.honSeen)) honor(h, log);
  pro.honSeen = hon.length;
}
function honor(h: string, log: Log) {
  const name = h.slice(5);
  if (name === "Champion") {
    log.fact("title", "pro", `${h.slice(0, 4)} champion`);
    log.breaks++;
  } else if (name === "MVP") {
    log.fact("mvp", Number(h.slice(0, 4)), "Most Valuable Player");
    log.breaks += 2;
  } else if (name.includes("All-Star")) log.fact("allstar", Number(h.slice(0, 4)), "Named an All-Star");
  else if (/^All-League (First|Second)/.test(name)) {
    log.fact("allpro", name, name);
    if (name.includes("First")) log.breaks++;
  } else {
    log.fact("award", name, name);
    if (/Defensive Player|Finals MVP|Rookie of the Year|Most Improved/.test(name)) log.breaks++;
  }
  log.note(name === "Champion" ? "You're a champion." : `${name}.`);
}

/** Let days pass until he has a game, something changed, or the season turned. */
export function toNext(w: HoopsWorld, p: CareerPlayer, log: Log, until = 0) {
  const save = w.lg;
  const pro = w.pro!;
  for (let guard = 0; guard < 330 && pro.ph === "season"; guard++) {
    if (save.phase === "off") {
      pro.ph = "review";
      break;
    }
    const at = where(w, p);
    if (at !== "out" && at !== "free" && gameOn(save, man(w, p)!.t) && save.day >= until) break;
    if (at === "free") break;
    // Hurt or not eligible: the club plays on without him, a week at most before he hears about it.
    if (at === "out" && guard >= 7 && save.day >= until) break;
    simDay(save);
    notice(w, p, log);
  }
  save.box = {};
  weekly(w, p, log);
}
function weekly(w: HoopsWorld, p: CareerPlayer, log: Log) {
  const pro = w.pro!;
  const wk = Math.floor(w.lg.day / 7);
  if (wk === pro.wk) return;
  const gone = pro.wk < 0 ? 0 : clamp(wk - pro.wk, 0, 6);
  // Two weeks of the year everybody in the building notices. Not worth stopping for when he's skipping past them.
  if (w.lg.phase === "reg" && !log.results.length) for (const [k, d] of [["deadline", DAY.deadline], ["break", DAY.asgFrom]] as const) if (pro.wk * 7 < d - 6 && wk * 7 >= d - 6) log.fact(k);
  pro.wk = wk;
  pro.weekDone = {};
  log.wear = clamp(Math.round(((log.wear ?? p.wear) - 9 * gone) * 10) / 10, 0, 100);
  pro.trust += (50 - pro.trust) * 0.012 * gone;
}

const atSpot = (n: number) => (n === 0 ? "Nobody else on the roster plays your spot." : n === 1 ? "One other man at your spot." : `${n} other men at your spot.`);
export function proTodos(w: HoopsWorld, p: CareerPlayer): Todo[] {
  const save = w.lg;
  const pro = w.pro!;
  const me = man(w, p)!;
  const tm = me.t >= 0 ? save.teams[me.t]! : null;
  const out: Todo[] = [];
  switch (pro.ph) {
    case "summer":
      if (pro.sl && pro.sl.left > 0) return [{ id: "game:sl", kind: "game", title: "Summer League", note: pro.sl.left === 3 ? "First time in the uniform. Half the crowd is scouts." : `${pro.sl.left} left. ${pro.sl.won ? `You've won ${pro.sl.won}.` : "Still looking for a win."}` }];
      return [{ id: "camp", kind: "advance", title: "Training camp", note: tm ? atSpot(rosterOf(save, me.t).filter((x) => x.p === me.p && x.id !== me.id).length) : "" }, ...numberChoice(w, p)];
    case "camp":
      return [{ id: "camp", kind: "advance", title: "Training camp", note: "Two weeks to show them where you belong." }, ...numberChoice(w, p)];
    case "review":
      return [{ id: "review", kind: "advance", title: "Season's over", note: "Exit meeting, then summer." }];
    case "retire":
      // (After the speech at center court the question is another one: he has already told a whole building.)
      if (w.tale?.bye !== undefined && w.tale.farewell) return [{ id: "retire", kind: "decision", title: "Was that really it?", note: `You said goodbye at center court. You're ${p.age}.`, options: [{ id: "done", label: "That was it", note: "It can't be undone." }, { id: "play", label: "Take it back, one more year", note: "Only this once. Then it's over." }] }];
      // (Who has said it was the last one, and has been said goodbye to, is asked this once.)
      if (w.tale?.bye !== undefined) return [{ id: "retire", kind: "decision", title: "One more year?", note: `You said it was the last one. You're ${p.age}.`, options: [{ id: "done", label: "No. That was it", note: "It can't be undone." }, { id: "play", label: "One more after all", note: "Only this once. Then it's over." }] }];
      {
        const late = lateAsk(w, p), over = late === "over" || late === "quiet";
        if (late !== "no") return [{ id: "retire", kind: "decision", title: over ? "Time to retire" : "One more year?", note: `You're ${p.age}. ${trainerLine(late, p.pos, p.age + 1)}`, options: over ? [{ id: "done", label: "Retire", note: "It can't be undone." }] : [{ id: "play", label: late === "last" ? "One last season" : "One more year" }, { id: "done", label: "Retire", note: "It can't be undone." }] }];
      }
      return [{ id: "retire", kind: "decision", title: "One more year?", note: `You're ${p.age}. ${yearsLeft(me, save.season + 1) ? "You're under contract." : "Your deal is up."}`, options: [{ id: "play", label: "Keep playing", note: "The body says maybe. You say yes." }, { id: "done", label: "Retire", note: "Your call, nobody else's. It can't be undone." }] }];
    case "deal":
    case "free":
      return [{ id: "deal", kind: "contract", title: pro.ph === "deal" ? "A new deal on the table" : save.phase === "off" ? "Free agency" : "Looking for a team", note: dealNote(w, p), options: dealOptions(w, p) }];
    case "season": {
      const at = where(w, p);
      if (at === "out") {
        out.push({ id: "sit", kind: "advance", title: isHurt(me) ? `Out: ${me.inj!.t.toLowerCase()}` : "Two-way players sit the playoffs", note: isHurt(me) ? (me.inj!.d >= 999 ? "Done for the season." : `About ${me.inj!.d <= 7 ? "a week" : `${Math.round(me.inj!.d / 7)} weeks`} to go.`) : "You travel with the team and watch." });
      } else {
        if (!pro.weekDone.drill && save.phase === "reg") out.push(drillTodo(w, p, pro.wk));
        if (!pro.weekDone.choice && save.phase === "reg") out.push(choiceTodo(w, p, pro.wk));
        const g = gameOn(save, me.t);
        if (g) out.push({ id: `game:${g.id}`, kind: "game", ...gameText(w, p, g, at === "gl") });
      }
      const skip = [{ id: "week", label: "A week" }, { id: "month", label: "A month" }, ...(save.phase === "reg" && save.day < DAY.asgFrom ? [{ id: "asg", label: "To the All-Star break" }] : []), ...(save.phase === "reg" ? [{ id: "po", label: "To the end of the regular season" }] : [{ id: "po", label: "To the end of the season" }])];
      out.push({ id: "skip", kind: "choice", title: "Skip ahead", note: "Games are simmed from your ratings.", options: skip });
      if (save.phase === "reg" && save.day < DAY.deadline && !pro.weekDone.ask)
        out.push({ id: "front", kind: "choice", title: "Knock on the front office door", note: "They remember who asks for what.", options: [{ id: "minutes", label: "Ask for more minutes", note: "It works better when you've been playing well." }, me.dem ? { id: "undo", label: "Take back your trade request" } : { id: "trade", label: "Ask for a trade", note: "Your coach will hear about it before you leave the room." }] });
      return out;
    }
  }
}

function gameText(w: HoopsWorld, p: CareerPlayer, g: NGame, gl: boolean): { title: string; note: string } {
  const save = w.lg;
  const me = man(w, p)!;
  const home = g.h === me.t;
  if (gl) {
    const o = save.teams[glOpp(w, g, me.t)]!;
    return { title: `${home ? "vs" : "at"} ${o.gl}`, note: `G League with the ${save.teams[me.t]!.gl}. ${dateText(save.season, save.day)}.` };
  }
  const o = save.teams[home ? g.a : g.h]!;
  const r = standings(save)[home ? g.a : g.h]!;
  const bits: string[] = [];
  if (g.k === "po") {
    const s = save.po?.series.find((x) => x.rd === g.rd && x.conf * 10 + x.sr === g.sr);
    if (s) {
      const mine = s.hi === me.t ? s.w : [s.w[1], s.w[0]];
      bits.push(`${ROUND_NAME[g.rd ?? 1]}, game ${s.w[0] + s.w[1] + 1}. ${mine[0] === mine[1] ? (mine[0] ? `Tied ${mine[0]}-${mine[1]}` : "First one") : mine[0]! > mine[1]! ? `You lead ${mine[0]}-${mine[1]}` : `You trail ${mine[0]}-${mine[1]}`}.`);
    }
  } else if (g.k === "pi") bits.push("Play-in. Lose and it might be over.");
  else {
    if (g.k === "cupko") bits.push("League Cup knockout game.");
    const old = w.pro!.drafted?.t;
    const star = rosterOf(save, home ? g.a : g.h).sort((a, b) => b.ovr - a.ovr)[0];
    if (old !== undefined && old !== me.t && (home ? g.a : g.h) === old) bits.push("The team that drafted you.");
    bits.push(`${r.w}-${r.l}${star && star.ovr >= 84 && !isHurt(star) ? `, ${star.n}'s team` : ""}.`);
    bits.push(`${dateText(save.season, save.day)}.`);
  }
  const him = proNight(w, home ? g.a : g.h);
  if (him) bits.push(him);
  return { title: `${home ? "vs" : "at"} ${o.city} ${o.n}`, note: bits.join(" ") };
}
const glOpp = (w: HoopsWorld, g: NGame, t: number) => {
  const others = w.lg.teams.map((_, i) => i).filter((i) => i !== t);
  return others[(mixSeed(w.seed, `gl:${w.season}:${g.id}`) >>> 0) % others.length]!;
};
/** A G League roster: that club's own young players who are down there, then the regulars. */
function glRoster(w: HoopsWorld, t: number, skip?: string): PPlayer[] {
  const save = w.lg;
  const r = makeRng(mixSeed(w.seed, `gls:${t}:${w.season}`));
  const real = rosterOf(save, t).filter((x) => x.id !== skip && (x.r === "gl" || (x.r === "tw" && x.ovr < 71)) && !isHurt(x));
  const taken = new Set(real.map(oldNum));
  const list = real.map(toPlayer);
  for (let i = 0; list.length < 10; i++) {
    const spot = [...NPOS].sort((a, b) => list.filter((x) => x.p === a).length - list.filter((x) => x.p === b).length)[0]!;
    list.push(fullMate(w.seed, makeMate(r, `gl${t}-${w.season}-${i}`, spot, 66 - i * 0.9 + r.normal() * 2.4, 4, taken, -1)));
  }
  return list;
}

export function proAsk(w: HoopsWorld, p: CareerPlayer, todo: string, mode: GameMode, earn = false): GameAsk {
  const save = w.lg;
  const pro = w.pro!;
  const me = man(w, p)!;
  const base = { sport: "nba" as const, mode, level: "pro" as const, player: p, trust: Math.round(pro.trust), chem: Math.round(pro.chem) };
  const mine = mePlayer(p);
  if (todo === "sl") {
    const n = pro.sl?.left ?? 1;
    const t = Math.max(0, me.t);
    const r = makeRng(mixSeed(w.seed, `sl:${w.season}:${n}`));
    const kids = (x: number, skip?: string) => {
      const taken = new Set<string>();
      const own = rosterOf(save, x).filter((y) => y.id !== skip && y.exp <= 1 && y.age <= 24).sort((a, b) => b.ovr - a.ovr).slice(0, 5).map((y) => (taken.add(oldNum(y)), toPlayer(y)));
      while (own.length < 10) own.push(fullMate(w.seed, makeMate(r, `sl${x}-${n}-${own.length}`, [...NPOS].sort((a, b) => own.filter((y) => y.p === a).length - own.filter((y) => y.p === b).length)[0]!, 65 - own.length * 0.8 + r.normal() * 2, 4, taken, -1)));
      return own;
    };
    const opp = r.pick(save.teams.map((_, i) => i).filter((i) => i !== t));
    const [a, b] = [teamView(save, t), teamView(save, opp)];
    const seed = mixSeed(w.seed, `slg:${w.season}:${n}`);
    const share = 0.62;
    return { ...base, where: "in Summer League", seed, us: side(a.name, a.ab, a.c, a.c2, [mine, ...kids(t, me.id)]), them: side(b.name, b.ab, b.c, b.c2, kids(opp)), home: r.next() < 0.5, role: earn ? setRole("pro", share) : { starter: true, share }, stakes: "Summer League", goals: goalsFor(p, share, 48, seed) };
  }
  const g = save.games.find((x) => x.id === Number(todo))!;
  const home = g.h === me.t;
  const seed = mixSeed(save.seed, `g:${save.season}:${g.id}`);
  const text = gameText(w, p, g, where(w, p) === "gl");
  if (where(w, p) === "gl") {
    const o = glOpp(w, g, me.t);
    const [a, b] = [teamView(save, me.t), teamView(save, o)];
    const share = clamp(0.62 + (pro.trust - 50) * 0.002, 0.5, 0.75);
    return { ...base, where: `with the ${save.teams[me.t]!.gl}`, seed, us: side(save.teams[me.t]!.gl, a.ab, a.c, a.c2, [mine, ...glRoster(w, me.t, me.id)]), them: side(save.teams[o]!.gl, b.ab, b.c, b.c2, glRoster(w, o)), home, role: earn ? setRole("pro", share) : { starter: true, share }, stakes: text.note, goals: goalsFor(p, share, 48, seed) };
  }
  const role = proRole(w, p, earn);
  const opp = home ? g.a : g.h;
  const [a, b] = [teamView(save, me.t), teamView(save, opp)];
  // Even the last man on the bench gets in once it's decided.
  const least = Math.max(role.share, 0.07);
  const mates = role.list.filter((x) => x.p === me.p || x.id === me.id).sort((x, y) => (role.mins[y.id] ?? 0) - (role.mins[x.id] ?? 0) || y.ovr - x.ovr).map((x) => ({ name: x.n, ovr: x.ovr, ...(x.id === me.id ? { me: true } : {}) }));
  const now = earn ? roleTonight(w, p, "pro", { starter: role.starter, share: least }, mates, 0.07) : { starter: role.starter, share: least };
  const share = now.share;
  const night: GameAsk = { ...base, seed, us: side(a.name, a.ab, a.c, a.c2, role.list.map((x) => (x.id === me.id ? mine : toPlayer(x)))), them: side(b.name, b.ab, b.c, b.c2, available(save, opp).map(toPlayer)), home, role: now, stakes: text.note, ...(g.k === "po" || g.k === "pi" || g.k === "cupko" ? { big: true } : {}), goals: goalsFor(p, share, 48, seed) };
  const final = home && arcadeOn() && (g.k ?? "reg") === "reg" && (w.tale?.bye === save.season || w.lastRun === save.season)
    && !save.games.some((x) => x.id !== g.id && x.h === me.t && (x.k ?? "reg") === "reg" && x.hs === undefined && x.d >= g.d);
  if (final) night.lastHome = true;
  return withMates(night, w.tale?.chair, save.day, mine.id, me.p, { us: me.t, them: opp });
}

const MARKS: [string, number, string][] = [["pts", 1000, "1,000 points"], ["pts", 5000, "5,000 points"], ["pts", 10_000, "10,000 points"], ["pts", 15_000, "15,000 points"], ["pts", 20_000, "20,000 points"], ["pts", 25_000, "25,000 points"], ["pts", 30_000, "30,000 points"], ["reb", 5000, "5,000 rebounds"], ["reb", 10_000, "10,000 rebounds"], ["ast", 2500, "2,500 assists"], ["ast", 5000, "5,000 assists"], ["ast", 10_000, "10,000 assists"], ["tpm", 500, "500 threes"], ["tpm", 1000, "1,000 threes"], ["tpm", 2000, "2,000 threes"], ["tpm", 3000, "3,000 threes"]];

export function proPlayed(w: HoopsWorld, p: CareerPlayer, todo: string, r: GameResult, log: Log) {
  const save = w.lg;
  const pro = w.pro!;
  const s = r.stats;
  const me = man(w, p)!;
  if (todo === "sl") {
    // (Whom he played is worked out from the games left, so before this one is counted off.)
    const o = proAsk(w, p, todo, r.mode).them;
    pro.sl = { left: (pro.sl?.left ?? 1) - 1, won: (pro.sl?.won ?? 0) + (r.won ? 1 : 0) };
    trust(w, (r.grade - 58) * 0.12);
    fans(w, log, 1 + clamp((r.grade - 50) / 300, 0, 0.15));
    log.game(r, o, 1);
    return;
  }
  const at = where(w, p);
  const g = save.games.find((x) => x.id === Number(todo))!;
  const ask = { ...proAsk(w, p, todo, r.mode), ...(r.role ? { role: r.role } : {}) };
  const starter = ask.role.starter;
  if (at === "gl") {
    addLine(pro.glStats, s);
    pro.glGp++;
    pro.glW[r.won ? 0 : 1]++;
    trust(w, (r.grade - 60) * 0.05);
    log.game(r, ask.them, 1, 82);
  } else {
    const { box, ids } = bookBox(ask, r);
    const idx = new Map(save.players.map((x, i) => [x.id, i]));
    const lines = (l: number[][]) => l.map((x) => [idx.get(ids[x[0]!]!) ?? -1, ...x.slice(1)]).filter((x) => x[0]! >= 0);
    const had = me.inj;
    applyResult(save, g, { ...box, hl: lines(box.hl), al: lines(box.al) });
    if (had) me.inj = had;
    else delete me.inj;
    addLine(pro.cs, s);
    // (His rival, if he was out there: the line he put up is in the box.)
    const him = rivalOf(w).id;
    const line = him ? (g.h === me.t ? box.al : box.hl).find((x) => ids[x[BX.i]!] === him) : undefined;
    if (line && line[BX.min]! > 0) nightOver(w, r.won, s["min"] ?? 0, s["pts"] ?? 0, line[BX.pts], log);
    const po = g.k === "po" || g.k === "pi";
    const seen = clamp((s["min"] ?? 0) / 26, 0.2, 1.2);
    trust(w, ((r.grade - 60) * 0.055 + (r.won ? 0.35 : -0.25)) * seen * (po ? 1.4 : 1));
    pro.chem = clamp(pro.chem + (r.won ? 0.35 : -0.3) + ((s["ast"] ?? 0) - 3) * 0.06, 0, 100);
    fans(w, log, 1 + clamp((r.grade - 55) / 700, 0, 0.06) * (po ? 3 : 1));
    // (With the count kept, a new role is news once it has held for five games, not every time the coach shuffles.)
    pro.swap = pro.starter === starter ? 0 : (pro.swap ?? 0) + 1;
    if (pro.starter !== starter && (!w.lines || pro.starter === null || pro.swap >= 5)) {
      if (starter) {
        log.fact("starter", undefined, pro.starter === null ? `Starting for the ${save.teams[me.t]!.n}` : "Won a starting spot");
        if (pro.starter === false) log.note(w.lines ? turn(w, "started", ["You're a starter again.", "The job is yours. Nobody made a speech about it.", "Your name is on the board with the first five, to stay."]) : "You started tonight.");
      } else if (pro.starter) {
        log.fact("benched", undefined, "Moved to the bench");
        log.note(w.lines ? turn(w, "sat", ["You're coming off the bench now.", "The coach has you with the second group. He said it fast.", "Your warm-up stays on a little longer these days."]) : "They brought you off the bench tonight.");
      }
      pro.starter = starter;
    }
    bests(w, s, log);
    for (const [k, v, t] of MARKS) if ((pro.cs[k] ?? 0) >= v && (pro.cs[k] ?? 0) - (s[k] ?? 0) < v) log.fact("milestone", t, `Reached ${t}`);
    const opp = save.teams[g.h === me.t ? g.a : g.h]!;
    log.game(r, { name: `the ${opp.n}`, ab: opp.ab }, 2, po ? 0 : 78);
  }
  pro.form = form(log, pro.form, r, { every: 20, bench: 12, mins: at === "gl" ? 0 : 10 });
  pro.grades.push(r.grade);
  if (pro.grades.length > 82) pro.grades.shift();
  train(w, log, 0.018);
  if (r.injury) {
    me.inj = { t: r.injury.what, d: r.injury.weeks * 7 };
    w.missed += r.injury.weeks;
    log.fact("injury", r.injury.what, `${r.injury.what}, out about ${r.injury.weeks} week${r.injury.weeks === 1 ? "" : "s"}`);
    log.note(`${r.injury.what}. About ${r.injury.weeks} week${r.injury.weeks === 1 ? "" : "s"}.`);
  }
  if (!pro.captain && pro.trust >= 80 && me.exp >= 4 && rosterOf(save, me.t).filter((x) => x.ovr > me.ovr).length <= 2) {
    pro.captain = 1;
    log.fact("captain", undefined, `Named captain of the ${save.teams[me.t]!.n}`);
    log.note("They made you captain.");
  }
  if (save.phase !== "off") simDay(save);
  notice(w, p, log);
  toNext(w, p, log);
}

// ---------------------------------------------------------------- deals

function dealLine(o: NonNullable<ProState["offers"]>[number]): string {
  const total = o.first * o.years;
  const role = o.min >= 30 ? "a starter's minutes" : o.min >= 20 ? "big minutes off the bench" : o.min >= 12 ? "a rotation spot" : "a fight for minutes";
  const term = o.k === "tw" ? "Two-way deal" : o.years === 1 ? `One year, ${money(o.first)}` : `${o.years} years, about ${money(total)}`;
  return `${term}${o.opt === "P" ? ", last year your choice" : ""}. ${cap(role)}. ${o.why}`;
}
function dealNote(w: HoopsWorld, p: CareerPlayer): string {
  const pro = w.pro!;
  const me = man(w, p)!;
  if (pro.ph === "deal") return pro.offers?.[0]?.k === "opt" ? "You can stay one more year on this deal, or tear it up and see what's out there." : `The ${w.lg.teams[me.t]!.n} want to keep you. Sign now or play it out.`;
  if (!pro.offers?.length) return "The phone is quiet. Stay in shape.";
  return me.rfa !== undefined ? `The ${w.lg.teams[me.rfa]!.n} can match anything you sign.` : pro.offers.length === 1 ? "One team called." : `${pro.offers.length} teams called.`;
}
function dealOptions(w: HoopsWorld, p: CareerPlayer): NonNullable<Todo["options"]> {
  const pro = w.pro!;
  const save = w.lg;
  const list = (pro.offers ?? []).map((o, i) => ({ id: String(i), c: save.teams[o.t]!.c, label: o.k === "opt" ? `Stay: ${money(o.first)} next season` : `${save.teams[o.t]!.city} ${save.teams[o.t]!.n}`, note: o.k === "opt" ? o.why : dealLine(o) }));
  if (pro.ph === "deal") return [...list, { id: "no", label: pro.offers?.[0]?.k === "opt" ? "Turn it down and be a free agent" : "Not now", note: pro.offers?.[0]?.k === "opt" ? "More teams, no safety net." : "You'll play out your deal first." }];
  const idle = save.phase === "off" ? { id: "wait", label: pro.waits < 3 ? "Wait it out" : "Go to camp without a deal", note: pro.waits < 3 ? "Better offers come to patient men, or no offers do." : "Somebody always gets hurt." } : { id: "wait", label: "Keep working", note: "Two weeks in an empty gym." };
  return [...list, idle, ...(p.age >= 28 || !list.length ? [{ id: "retire", label: "Walk away from the game", note: "It can't be undone." }] : [])];
}

/** Teams that would sign him today, best offers first, plus minimum and two-way looks when nobody's paying. */
function freeOffers(w: HoopsWorld, p: CareerPlayer, age = p.age) {
  const save = w.lg;
  const pro = w.pro!;
  const me = syncMe(save, p)!;
  const out: NonNullable<ProState["offers"]> = [];
  const why = (t: number) => interest(save, t, me).why[0] ?? "";
  if (save.phase === "off") {
    const scale = askScaleOn(1 + pro.waits * 3);
    const bids = save.teams.map((_, t) => teamBid(save, t, me, scale)).filter((b): b is NonNullable<typeof b> => !!b).sort((a, b) => b.score - a.score).slice(0, 6);
    for (const b of bids) out.push({ t: b.t, first: b.o.first, years: b.o.years, way: b.o.way, min: roleFor(save, b.t, me).minutes, why: why(b.t), ...(b.o.opt ? { opt: b.o.opt } : {}) });
  }
  if (out.length < 2) {
    const r = rng(w, `fo${pro.waits}`);
    const open = save.teams.map((_, t) => t).filter((t) => rosterOf(save, t).filter((x) => x.r !== "tw").length < (save.phase === "off" ? 16 : 15) && roleFor(save, t, me).rank <= 15);
    for (const t of r.shuffle(open).slice(0, save.phase === "off" ? 2 : me.ovr >= 68 ? 2 : r.next() < 0.45 ? 1 : 0)) if (!out.some((o) => o.t === t)) out.push({ t, first: minSalary(save.cap, me.exp), years: 1, way: "min", min: roleFor(save, t, me).minutes, why: why(t), k: "camp" });
    if (me.exp <= 3 && me.ovr < 73 && save.phase !== "po" && save.phase !== "playin") for (const t of r.shuffle(save.teams.map((_, i) => i)).slice(0, out.length ? 1 : 3)) if (!out.some((o) => o.t === t)) out.push({ t, first: twoWaySalary(save.cap), years: 1, way: "tw", min: 6, why: why(t), k: "tw" });
  }
  pro.offers = out;
  lateOffers(w, p, age);
  smallDeal(w, p, age);
}

/** Where the late years have him (late.ts), for a season he'd play at `age`. */
function lateNow(w: HoopsWorld, p: CareerPlayer, age: number): Late {
  return lateStep(p.pos, age, legacyOf(w.book ?? [], w.hist).score, w.lastRun !== undefined && w.season >= w.lastRun);
}
/** The same, as he is asked about one more: by now a camp may not call at all. */
function lateAsk(w: HoopsWorld, p: CareerPlayer): Late {
  const late = lateNow(w, p, p.age + 1);
  const me = man(w, p)!;
  if ((late !== "smaller" && late !== "camp") || w.warned === undefined || w.warned >= w.season || yearsLeft(me, w.lg.season + 1) > 0) return late;
  return campCalls(p.pos, p.age + 1, overall(p), legacyOf(w.book ?? [], w.hist).score, rng(w, "camp.call").next()) ? late : "quiet";
}
/** His offers in the late years: one year for less, then one camp invite. A last season always has a camp that will have him. */
function lateOffers(w: HoopsWorld, p: CareerPlayer, age: number) {
  const late = lateStep(p.pos, age, legacyOf(w.book ?? [], w.hist).score, false);
  if (late === "no") return;
  const save = w.lg;
  const pro = w.pro!;
  const me = man(w, p)!;
  const least = minSalary(save.cap, me.exp);
  const list = (pro.offers ?? []).filter((o, i, all) => all.findIndex((x) => x.t === o.t) === i);
  if (late === "smaller") {
    pro.offers = list.map(({ opt: _opt, ...o }) => ({ ...o, years: 1, first: o.k === "tw" ? o.first : Math.max(least, Math.round(o.first * lateMoney(p.pos, age))) }));
    return;
  }
  const t = list[0]?.t ?? (late === "last" ? save.teams.map((_, i) => i).sort((a, b) => roleFor(save, a, me).rank - roleFor(save, b, me).rank || a - b)[0] : undefined);
  pro.offers = t === undefined ? [] : [{ t, first: least, years: 1, way: "min", min: roleFor(save, t, me).minutes, why: "A camp invite. Nothing is promised.", k: "camp" }];
}

function sign(w: HoopsWorld, p: CareerPlayer, o: NonNullable<ProState["offers"]>[number], log: Log): boolean {
  const save = w.lg;
  const pro = w.pro!;
  const me = man(w, p)!;
  let t = o.t;
  const deal: Deal = { first: o.first, years: o.years, way: o.way as SignWay, ...(o.opt ? { opt: o.opt } : {}) };
  // A restricted free agent's team matches when he's worth it to them.
  const home = me.rfa;
  let matched = false;
  if (home !== undefined && home !== t && o.k !== "tw" && playerValue(save, me, save.fo[home]!.mode) > 0 && me.ovr >= 73 && rng(w, "match").next() < 0.75) {
    const r = signPlayer(save, home, me.id, contractOf(save, me, { ...deal, way: "bird" }), "bird");
    if (r.ok) {
      matched = true;
      t = home;
    }
  }
  if (!matched) {
    if (o.way === "tw") {
      if (!signTwoWay(save, t, me.id)) return false;
    } else if (!signPlayer(save, t, me.id, contractOf(save, me, deal), deal.way).ok) return false;
  }
  delete me.own;
  delete me.rfa;
  delete w.stand?.gone;
  const tm = save.teams[t]!;
  const c = me.c!;
  log.fact("contract", c.y.length, `${o.way === "tw" ? "Two-way deal" : `${c.y.length} year${c.y.length === 1 ? "" : "s"}, ${money(c.y.reduce((a, b) => a + b, 0))}`} with the ${tm.n}`);
  if (matched) log.note(`The ${tm.n} matched. You're staying.`);
  if (t !== pro.t) {
    log.fact("team", tm.ab);
    if (!matched) log.note(`You signed with the ${tm.city} ${tm.n}.`);
    pro.trust = 52;
    pro.chem = 44;
    pro.starter = null;
    delete pro.captain;
  } else pro.trust = clamp(pro.trust + 6, 0, 100);
  pro.t = t;
  if (me.r) pro.r = me.r;
  delete pro.offers;
  delete pro.talk;
  delete pro.asked;
  pro.waits = 0;
  save.team = t;
  number(w, p, log);
  return true;
}

/** What the summer needs from him first: his own option, then a new deal his club wants done early. */
function summerDeals(w: HoopsWorld, p: CareerPlayer): boolean {
  const save = w.lg;
  const pro = w.pro!;
  const me = syncMe(save, p)!;
  if (me.t < 0 || !me.c) return false;
  const call = optionCalls(save, me.t).find((x) => x.p.id === me.id && x.kind === "player");
  if (call) {
    pro.offers = [{ t: me.t, first: call.amt, years: 1, way: "opt", min: 0, k: "opt", why: call.lean ? "Your agent says take it: you wouldn't get more out there." : "Your agent says you can beat it." }];
    return true;
  }
  const late = lateNow(w, p, p.age + 1);
  if (late === "camp" || late === "last") return false;
  const st = talkState(save, me);
  const left = lastYear(me) - save.season;
  if (!st.can || left > 1 || me.ovr < 71 || playerValue(save, me, save.fo[me.t]!.mode) <= 0 || pro.trust < 30) return false;
  const first = Math.min(st.max, Math.round(priceFor(save, me.t, me, Math.min(st.years, 4), "bird", 0.96)));
  if (first > st.max + 1) return false;
  const min = roleFor(save, me.t, me).minutes;
  const long = Math.min(st.years, late === "smaller" ? 1 : p.age >= 31 ? 2 : p.age >= 29 ? 3 : st.years);
  if (late === "smaller") {
    pro.offers = [{ t: me.t, first: Math.max(minSalary(save.cap, me.exp), Math.round(first * lateMoney(p.pos, p.age + 1))), years: 1, way: "bird", min, k: "ext", why: "One more year, for less than before." }];
    return true;
  }
  pro.offers = [{ t: me.t, first, years: long, way: "bird", min, k: "ext", why: "Starts when your deal runs out." }];
  if (long >= 3) pro.offers.push({ t: me.t, first: Math.round(first * 0.96), years: 2, way: "bird", min, k: "ext", opt: "P", why: "Shorter, and you hold the last year." });
  return true;
}
function extend(w: HoopsWorld, p: CareerPlayer, o: NonNullable<ProState["offers"]>[number], log: Log) {
  const save = w.lg;
  const me = man(w, p)!;
  const c = me.c!;
  const start = lastYear(me) + 1;
  const add = contractOf(save, me, { first: o.first, years: o.years, way: "bird", ...(o.opt ? { opt: o.opt } : {}) }, start);
  c.y = [...c.y.slice(0, start - c.s), ...add.y];
  delete c.opt;
  delete c.to;
  if (add.opt) c.opt = add.opt;
  if (c.k === "rk") delete c.k;
  if (add.k === "max") c.k = "max";
  const sum = add.y.reduce((a, b) => a + b, 0);
  log.fact("contract", o.years, `${o.years}-year extension worth ${money(sum)} with the ${save.teams[me.t]!.n}`);
  log.note(`${o.years} more ${o.years === 1 ? "year" : "years"}, ${money(sum)}.`);
  trust(w, 5);
}

const FINISH = ["Missed the playoffs", "Lost in the play-in", "Lost in the first round", "Lost in the conference semifinals", "Lost in the conference finals", "Lost in the Finals", "Champions"];
function review(w: HoopsWorld, p: CareerPlayer, log: Log) {
  const save = w.lg;
  const pro = w.pro!;
  const me = man(w, p)!;
  notice(w, p, log);
  const h = save.hist[save.hist.length - 1];
  const t = me.t;
  const mine = (me.hon ?? []).filter((x) => x.startsWith(String(w.season))).map((x) => x.slice(5));
  if (h?.aw.rook.some((five) => five.includes(me.id))) {
    mine.push("All-Rookie Team");
    log.fact("award", "All-Rookie Team", "Named to the All-Rookie Team");
  }
  const s = me.s;
  const gl = s.gp === 0 && pro.glGp > 0;
  const tm = t >= 0 ? save.teams[t]! : undefined;
  const rec = t >= 0 ? h?.rec[t] : undefined;
  w.hist.push({
    season: w.season,
    stage: "pro",
    team: gl && tm ? tm.gl : tm ? `${tm.city} ${tm.n}` : "Free agent",
    ab: tm?.ab ?? "FA",
    gp: gl ? pro.glGp : s.gp,
    gs: gl ? pro.glGp : s.gs,
    stats: gl ? { ...pro.glStats } : { min: Math.round(s.min * 10) / 10, pts: s.pts, reb: s.orb + s.drb, orb: s.orb, ast: s.ast, stl: s.stl, blk: s.blk, tov: s.tov, fgm: s.fgm, fga: s.fga, tpm: s.tpm, tpa: s.tpa, ftm: s.ftm, fta: s.fta, pf: s.pf, pm: s.pm },
    record: rec ? `${rec[0]}-${rec[1]}` : "",
    finish: rec ? (FINISH[rec[2]] ?? "") : "Out of the league",
    awards: mine,
    ovr: Math.round(overall(p)),
  });
  log.fact("season.over", rec ? (FINISH[rec[2]] ?? "") : "Out of the league");
  if (rosterOn(w) && t >= 0) keptOn(w, p, log);
  // Records in this league's own book with his name on them.
  for (const [k, [v, n, , y]] of Object.entries(save.rec)) if (n === me.n && y === w.season) log.fact("record", k, `Set the league record: ${v} ${{ "g:pts": "points", "g:reb": "rebounds", "g:ast": "assists", "g:tpm": "threes", "g:blk": "blocks", "g:stl": "steals" }[k] ?? ""} in a game`);
  pro.glStats = zeroLine();
  pro.glGp = 0;
  pro.glW = [0, 0];
}

/** Whether his club keeps a man who neither starts nor helps (hard-truths.ts). */
function keptOn(w: HoopsWorld, p: CareerPlayer, log: Log) {
  const save = w.lg;
  const pro = w.pro!;
  const me = man(w, p)!;
  delete w.stand?.gone;
  const s = me.s;
  const quiet = s.gs < 21 && s.min / Math.max(1, s.gp) < 18 && overall(p) < 76;
  const tied = yearsLeft(me, save.season + 1) > 1 && (me.c?.y[save.season - me.c.s] ?? 0) >= 2.5 * minSalary(save.cap, me.exp);
  if (!mayLose(w.seed)) return;
  const { st, verdict } = judge(w.stand ?? {}, quiet, w.hist.filter((h) => h.stage === "pro").length, tied);
  w.stand = st;
  const tm = save.teams[me.t]!;
  if (verdict === "warn") {
    log.fact("roster.doubt", undefined, "Heard they're looking at other men");
    log.note(WARNING);
  }
  if (verdict !== "out") return;
  const owed = yearsLeft(me, save.season + 1) > 0;
  log.fact("cut", tm.ab, `Waived by the ${tm.n}`);
  log.note(owed ? `The ${tm.n} waived you. They're going with somebody else at your spot.` : `The ${tm.n} didn't bring you back. They're going with somebody else at your spot.`);
  release(me);
  pro.t = -1;
  pro.starter = null;
  delete pro.captain;
}
/** Let go: a small deal from the club where he'd stand best, if anybody calls. */
function smallDeal(w: HoopsWorld, p: CareerPlayer, age: number) {
  if (!rosterOn(w) || !w.stand?.gone) return;
  const save = w.lg;
  const pro = w.pro!;
  const me = man(w, p)!;
  const calls = wayBack(w.stand.outs ?? 1, age, overall(p), makeRng(mixSeed(w.seed, `wayback:${w.season}`)).next());
  const t = save.teams.map((_, i) => i).sort((a, b) => roleFor(save, a, me).rank - roleFor(save, b, me).rank || a - b)[0];
  pro.offers = !calls || t === undefined ? [] : [{ t, first: minSalary(save.cap, me.exp), years: 1, way: "min", min: roleFor(save, t, me).minutes, why: "A small deal. Nothing is promised.", k: "camp" }];
}

/** Move the summer on until something needs him, or camp opens. */
function summer(w: HoopsWorld, p: CareerPlayer, log: Log) {
  const save = w.lg;
  const pro = w.pro!;
  while (save.off && ["recap", "lottery", "draft", "options"].includes(save.off.step)) summerStep(save);
  if (w.season !== save.season) {
    w.season = save.season;
    log.age = p.age + 1;
    log.wear = clamp((log.wear ?? p.wear) - 45, 0, 100);
    pro.wk = -1;
  }
  const me = man(w, p)!;
  if (me.t < 0) {
    if (pro.t >= 0 && pro.ph !== "free") log.fact("freeagent", undefined, "Became a free agent");
    pro.ph = "free";
    freeOffers(w, p, log.age ?? p.age);
    return;
  }
  notice(w, p, log);
  pro.ph = "camp";
}

function openSeason(w: HoopsWorld, p: CareerPlayer, log: Log) {
  const save = w.lg;
  const pro = w.pro!;
  while (save.phase === "off") summerStep(save);
  save.team = Math.max(0, man(w, p)!.t);
  pro.ph = "season";
  pro.starter = null;
  notice(w, p, log);
  const me = man(w, p)!;
  if (me.t < 0) {
    pro.ph = "free";
    freeOffers(w, p);
    return;
  }
  const r = proRole(w, p);
  if (me.exp >= 3) log.fact("opening", me.exp + 1);
  if (me.exp === 0) log.fact("roster.made", undefined, `Made the ${save.teams[me.t]!.n} out of camp`);
  log.note(r.starter ? "You're starting on opening night." : r.share >= 0.4 ? "You're one of the first off the bench." : r.share > 0 ? "You're in the rotation, near the end of it." : "You'll have to make them find minutes for you.");
  toNext(w, p, log);
}

export function retire(w: HoopsWorld, p: CareerPlayer, log: Log) {
  const save = w.lg;
  const me = man(w, p)!;
  const total = addStat({ ...me.cs }, me.s);
  // The room votes on the same score the Legacy screen shows. A career saved before the book was kept is read off his honors.
  if (!w.book) {
    const old = new Log();
    for (const h of me.hon ?? []) honor(h, old);
    // (A title says its own year: the score counts one a season.)
    w.book = old.facts.map((f) => ({ ...f, s: (f.k === "title" && Number(f.t?.slice(0, 4))) || w.season, at: w.n }));
  }
  const now = log.facts.map((f) => ({ ...f, s: w.season, at: w.n }));
  const pts = legacyOf([...w.book, ...now], w.hist).score;
  const { pct, inn: yes } = hofVote(pts - hallMore(w), 1, makeRng(mixSeed(w.seed, "hof")).next());
  w.hof = { in: yes, pct, pts };
  w.stage = "retired";
  if (me.t >= 0) release(me);
  me.t = -3;
  log.fact("retire", p.age, `Retired at ${p.age} with ${total.pts.toLocaleString("en-US")} points in ${total.gp.toLocaleString("en-US")} games`);
  log.fact("hof", yes ? "in" : "out", `${yes ? "Voted into" : "Fell short of"} the Hall of Fame with ${pct} percent of the vote`);
  if (yes) save.hof.push({ id: me.id, n: me.n, s: w.season, pts: total.pts, hon: me.hon?.length ?? 0, t: w.pro?.t ?? -1 });
}

export function proAct(w: HoopsWorld, p: CareerPlayer, todo: string, input: { option?: string; score?: number }, log: Log): boolean {
  const save = w.lg;
  const pro = w.pro!;
  const me = man(w, p)!;
  // Contract talks (lib/career/talks.ts): what he tapped is kept, and signing is whatever those taps made of the table.
  if (todo === "p:talk" || todo === "p:talk-sign") {
    if (todo === "p:talk") pro.talk = JSON.parse(input.option ?? "[]") as Act[];
    const at = talkOf(w, p);
    if (!at) return false;
    const table = talk(at.facts, at.rules, at.acts);
    if (todo === "p:talk") {
      // (He turned down his own club's new deal: the summer goes on, as "Not now" did.)
      if (pro.ph !== "deal" || table.offers.length || table.signed) return true;
      delete pro.talk;
      return proAct(w, p, "deal", { option: "no" }, log);
    }
    const deal = table.signed;
    const mine = deal && talkable(pro).find((o) => o.t === deal.t);
    if (!deal) return false;
    delete pro.talk;
    if (!mine) return proAct(w, p, "deal", { option: pro.ph === "deal" ? "no" : "wait" }, log);
    pro.offers = [{ ...mine, first: deal.terms.perYear, years: deal.terms.years }];
    if (pro.ph === "free" && mine.way !== "tw") makeRoom(w.lg, mine.t);
    return proAct(w, p, "deal", { option: "0" }, log);
  }
  if (todo.startsWith("drill:")) {
    pro.weekDone.drill = 1;
    trust(w, drillDone(w, log, input.score ?? autoScore(w, p, todo), "trainer") * 0.7);
    return true;
  }
  if (todo === "choice:week") {
    pro.weekDone.choice = 1;
    doChoice(w, p, input.option, log);
    return true;
  }
  if (todo === "sit") {
    toNext(w, p, log, save.day + 1);
    if (!isHurt(man(w, p)!) && save.phase === "reg") {
      log.fact("return", undefined, "Back from injury");
      log.note("You're cleared to play.");
    }
    return true;
  }
  if (todo === "front") {
    pro.weekDone.ask = 1;
    if (input.option === "trade") {
      me.dem = 1;
      pro.asked = 1;
      trust(w, -11);
      pro.chem = clamp(pro.chem - 6, 0, 100);
      log.fact("trade.ask", save.teams[me.t]!.ab, `Asked the ${save.teams[me.t]!.n} for a trade`);
      log.note("They said they'd make some calls. By dinner it was everywhere.");
    } else if (input.option === "undo") {
      delete me.dem;
      delete pro.asked;
      trust(w, 4);
      log.note("You told them you want to stay. They took you at your word, mostly.");
    } else {
      const form = pro.grades.slice(-10);
      const avg = form.length ? form.reduce((a, b) => a + b, 0) / form.length : 50;
      const ok = avg >= 63;
      trust(w, ok ? 7 : -4);
      log.note(ok ? "He pulled up your last ten games before you finished the sentence. You'll get a longer look." : "He turned the monitor around and played your last three turnovers.");
    }
    return true;
  }
  if (todo === "skip") {
    const to = input.option === "week" ? save.day + 7 : input.option === "month" ? save.day + 30 : input.option === "asg" ? DAY.asgFrom : 999;
    const start = save.phase;
    let him = p;
    for (let guard = 0; guard < 140 && pro.ph === "season" && save.day < to && !(input.option === "po" && start === "reg" && save.phase !== "reg"); guard++) {
      const at = where(w, him);
      const g = me.t >= 0 ? gameOn(save, man(w, him)!.t) : undefined;
      if (at === "free") break;
      if (at === "out" || !g) {
        toNext(w, him, log, save.day + 1);
        continue;
      }
      if (!pro.weekDone.choice) {
        pro.weekDone.choice = 1;
        if (him.wear > 50) log.wear = clamp((log.wear ?? him.wear) - 14, 0, 100);
        else train(w, log, 0.12);
      }
      const ask = proAsk(w, him, String(g.id), "sim", earning(w)), r = skipped(w, ask);
      log.results.push({ ...r, foe: ask.them.name, ...(at === "gl" ? { where: `with the ${save.teams[me.t]!.gl}` } : {}) });
      log.wear = clamp(Math.round(((log.wear ?? him.wear) + r.wear) * 10) / 10, 0, 100);
      proPlayed(w, him, String(g.id), r, log);
      him = { ...him, wear: log.wear ?? him.wear };
    }
    // Weeks went by, so nothing that happened along the way was "tonight".
    log.notes = log.notes.filter((n) => !/ tonight\.$/.test(n));
    recap(log);
    return true;
  }
  if (todo === "num") {
    const offered = numberChoice(w, p)[0]?.options?.map((o) => o.id);
    if (!input.option || !offered?.includes(input.option)) return false;
    w.numAsked = w.season;
    if (input.option !== "keep") {
      const f = numberFact(p.num, input.option, w.season);
      log.fact(f.k, f.v, f.t);
      log.num = input.option;
      man(w, p)!.j = input.option;
      log.note(`You're number ${input.option} now.`);
    }
    return true;
  }
  if (todo === "camp") {
    if (pro.ph === "summer") delete pro.sl;
    openSeason(w, p, log);
    return true;
  }
  if (todo === "review") {
    review(w, p, log);
    // He said it was the last one, and it was: no contract talks. One way out, once: after that it is really over.
    if (w.tale?.bye !== undefined && w.tale.bye <= w.season) {
      if (w.tale.again !== undefined) {
        retire(w, p, log);
        return true;
      }
      pro.ph = "retire";
      return true;
    }
    if (p.age >= 33 || (p.age >= 30 && me.t < 0) || lateNow(w, p, p.age + 1) !== "no") {
      pro.ph = "retire";
      return true;
    }
    if (summerDeals(w, p)) pro.ph = "deal";
    else summer(w, p, log);
    return true;
  }
  if (todo === "retire") {
    if (input.option === "done") retire(w, p, log);
    else if (input.option === "play") {
      const late = lateAsk(w, p);
      if (late === "over" || late === "quiet") return false;
      if (late !== "no") w.warned ??= w.season;
      if (late === "last") w.lastRun = w.season + 1;
      if (w.tale?.bye !== undefined) (w.tale.again = w.season), (w.tale.bye = w.season + 1);
      if (summerDeals(w, p)) pro.ph = "deal";
      else summer(w, p, log);
    } else return false;
    return true;
  }
  if (todo === "deal") {
    const o = pro.offers?.[Number(input.option)];
    if (pro.ph === "deal") {
      if (o?.k === "opt" || (input.option === "no" && pro.offers?.[0]?.k === "opt")) {
        const call = optionCalls(save, me.t).find((x) => x.p.id === me.id && x.kind === "player");
        if (call) applyOption(save, call, !!o);
        log.fact("contract", o ? 1 : 0, o ? `Picked up his option with the ${save.teams[me.t]!.n}` : "Turned down his option");
      } else if (o) extend(w, p, o, log);
      else if (input.option !== "no") return false;
      delete pro.offers;
      delete pro.talk;
      summer(w, p, log);
      return true;
    }
    if (input.option === "retire") {
      retire(w, p, log);
      return true;
    }
    if (o) {
      if (!sign(w, p, o, log)) {
        log.note("Their books moved while you were deciding. That one's gone.");
        pro.offers = pro.offers!.filter((x) => x !== o);
        return true;
      }
      if (save.phase === "off") {
        while (save.off?.step === "fa") summerStep(save);
        pro.ph = "camp";
      } else {
        pro.ph = "season";
        toNext(w, p, log);
      }
      return true;
    }
    if (input.option !== "wait") return false;
    delete pro.talk;
    pro.waits++;
    if (save.phase === "off") {
      if (pro.waits > 3) {
        while (save.phase === "off") summerStep(save);
        pro.waits = 0;
      } else for (let i = 0; i < 3 && save.off?.step === "fa"; i++) faDay(save);
    } else for (let i = 0; i < 14 && (save.phase as string) !== "off"; i++) simDay(save);
    if (save.phase === "off" && !save.off?.faDay && save.off?.step === "recap") {
      pro.ph = "review";
      return true;
    }
    train(w, log, 0.4);
    freeOffers(w, p);
    return true;
  }
  return false;
}
