/**
 * Jump In — the computer's side of a down when a person is on defense: which
 * play the offense runs. (Running the play is botStep in sim.ts: it reads the
 * field through the same rings a person sees, so it has no hidden information.)
 */
import type { Rng } from "../../games/rng";
import { hurryOf, type Hurry, type Late } from "../coach-clock";
import type { Lineup } from "../depth";
import type { Player } from "../types";
import { ALL_PLAYS, fitsCat, FORM_PLAYS, groupOf, playById, type Cat, type DefLook, type Play, type Slot } from "./design";

/** What an offense calls in a situation: weights per call-sheet section. */
export function offenseTendencies(down: number, togo: number, yl: number): Record<Cat, number> {
  const w: Record<Cat, number> = { short: 3, medium: 2.5, deep: 1, screen: 0.8, inside: 2.4, outside: 1.6 };
  if (togo <= 2) Object.assign(w, { inside: 5, outside: 2, short: 2.5, medium: 0.8, deep: 0.4, screen: 0.3 });
  else if (down >= 3 && togo >= 8) Object.assign(w, { medium: 4, deep: 2, short: 1.5, screen: 1.4, inside: 0.4, outside: 0.3 });
  else if (down >= 3) Object.assign(w, { short: 4, medium: 3, deep: 0.8, screen: 0.8, inside: 1, outside: 0.6 });
  else if (down === 2 && togo >= 8) Object.assign(w, { short: 3, medium: 3, deep: 1.2, screen: 1.2, inside: 1.4, outside: 1 });
  if (yl >= 90) {
    // Goal to go: no room for deep routes.
    w.deep = 0;
    w.medium *= 0.4;
    w.inside *= 1.5;
    w.short *= 1.4;
  }
  return w;
}

/** The clock's say on top of the down (coach-clock.ts): behind and late they throw, ahead and late they keep it on the ground, inside, where nobody runs out of bounds. */
export function lateTendencies(w: Record<Cat, number>, h: Hurry, down: number, togo: number, yl: number, left: number): Record<Cat, number> {
  if (h === "score") return { short: w.short * (left <= 25 ? 0.6 : 1), medium: w.medium * 1.6 + 0.6, deep: yl >= 88 ? w.deep : w.deep * (left <= 40 ? 2.4 : 1.5), screen: w.screen * 0.3, inside: w.inside * (togo <= 1 && left > 25 ? 0.5 : 0.06), outside: w.outside * 0.08 };
  if (h === "burn") return down >= 3 && togo >= 4 ? { ...w, deep: w.deep * 0.3, inside: w.inside * 2 } : { short: w.short * 0.2, medium: w.medium * 0.08, deep: 0, screen: w.screen * 0.15, inside: w.inside * 3, outside: w.outside * 1.2 };
  return w;
}
/** Routes that end by the sideline: a catch there can stop the clock. */
const BY_THE_LINE = new Set(["Out", "Corner", "Comeback", "Flat", "Wheel", "Switch out"]);
const byTheLine = (p: Play) => BY_THE_LINE.has(p.routes[p.read as Slot]?.name ?? "");

/** The offense's play for this down. Seeded, so the same game gives the same calls. */
export function pickOffPlay(down: number, togo: number, yl: number, rng: Rng, /** I-form and two tight ends as well (a team whose scheme runs them, against a person in the new look). */ forms = false, /** The clock and the score, where the coach knows them (coach-clock.ts). */ late?: Late): Play {
  const h = hurryOf(late), w = h ? lateTendencies(offenseTendencies(down, togo, yl), h, down, togo, yl, late!.left) : offenseTendencies(down, togo, yl);
  const cats = Object.keys(w) as Cat[];
  let r = rng.next() * cats.reduce((t, c) => t + w[c], 0);
  let cat: Cat = "short";
  for (const c of cats) {
    r -= w[c];
    if (r <= 0) {
      cat = c;
      break;
    }
  }
  const plays = (forms ? [...ALL_PLAYS, ...FORM_PLAYS] : ALL_PLAYS).filter((p) => p.cat === cat && fits(p, togo, yl));
  const side = h === "score" && (cat === "short" || cat === "medium") ? plays.filter(byTheLine) : [];
  if (side.length && rng.next() < 0.6) return rng.pick(side);
  return rng.pick(plays.length ? plays : ALL_PLAYS);
}

/** Does a formation make sense here? Nobody lines up in goal-line heavy on 1st and 10 at midfield. */
export const fits = (p: Play, togo: number, yl: number) => fitsCat({ ...p, cat: "short" }, togo, yl);

// ---------------------------------------------------------------- what the defense has seen

const playOf = playById;
/** How far back a defense remembers. */
export const MEMORY = 10;

/**
 * How much the defense is sitting on a play (0 = not at all … 3 = they know it's coming). `history` is every play
 * this offense has called, newest first. Calling something a second time soon after is noticed a little; by the
 * fourth time in ten snaps they are waiting for it. Running the ball five times in six gets every run noticed.
 * PlaySim turns the number into quicker reads, tighter coverage on the first read and shorter blocks; the other
 * receivers come open for it, which is the way out besides calling something else.
 */
export function keyOn(history: readonly string[], play: Play): 0 | 1 | 2 | 3 {
  const seen = history.slice(0, MEMORY);
  const same = seen.filter((id) => id === play.id).length;
  let k = same >= 4 ? 3 : same === 3 ? 2 : same === 2 ? 1 : 0;
  if (same && seen[0] === play.id) k++;
  if (play.kind === "run" && seen.length >= 6 && seen.slice(0, 6).filter((id) => playOf(id)?.kind === "run").length >= 5) k = Math.max(k, 1);
  return Math.min(3, k) as 0 | 1 | 2 | 3;
}
export const KEY_TEXT = ["", "They've seen this", "They're waiting for it", "They know it's coming"] as const;

/** How much a run fake is worth right now (0–1): how often this offense has actually been running. */
export function runThreat(history: readonly string[]): number {
  const seen = history.slice(0, 8);
  if (!seen.length) return 0.45;
  const share = seen.filter((id) => playOf(id)?.kind === "run").length / seen.length;
  // A few snaps in, the start-of-game guess still counts for something.
  const w = Math.min(1, seen.length / 6);
  return Math.max(0, Math.min(1, 0.45 * (1 - w) + share * 1.5 * w));
}

// ---------------------------------------------------------------- suggested plays

export interface Situation {
  down: number;
  togo: number;
  /** Yards from the offense's own goal line. */
  yl: number;
  /** Plays this offense has called, newest first. */
  history: readonly string[];
  /** The coverage the defense is showing, if you can see one. */
  look?: DefLook | null | undefined;
  off?: Lineup | undefined;
  def?: Lineup | undefined;
  /** I-form and two tight ends can be called. */
  forms?: boolean | undefined;
  /** Points ahead (+) or behind (−), and seconds left in the half when it's late enough to matter. */
  margin?: number | undefined;
  secs?: number | undefined;
}
export interface Pick {
  play: Play;
  why: string;
}

const last = (p: Player | undefined) => {
  const w = (p?.n ?? "").split(" ").filter((x) => !/^(jr\.?|sr\.?|ii|iii|iv|v)$/i.test(x));
  return w.slice(1).join(" ") || w[0] || "";
};
/** How deep the first read is when he makes his break (0 when there isn't one). */
export function readDepth(p: Play): number {
  const route = p.read ? p.routes[p.read] : undefined;
  if (!route) return 0;
  const ups = route.pts.map((x) => x[1]);
  // A sit route is caught where he stops; a breaking route at the break or just past it.
  const y = route.end === "sit" ? (ups[ups.length - 1] as number) : Math.min(ups[ups.length - 1] as number, Math.max(...ups.slice(0, -1), ups.length > 1 ? 0 : (ups[0] as number)) + 1);
  return Math.round(p.read === "RB" ? y - 4 : y);
}
const SLOT_WORD: Record<Slot, string> = { WR1: "receiver", WR2: "receiver", SLOT: "slot", TE: "tight end", RB: "back" };

/** The best one-on-one a receiver has: who, on whom, and by how much. */
function bestMatch(s: Situation): { slot: Slot; me: Player; him: Player; edge: number } | null {
  const { off, def } = s;
  if (!off || !def) return null;
  const pairs: [Slot, Player | undefined, Player | undefined][] = [
    ["WR1", off.WR[0], def.CB[0]],
    ["WR2", off.WR[1], def.CB[1]],
    ["SLOT", off.WR[2], def.CB[2] ?? def.S[1]],
    ["TE", off.TE[0], def.LB[1]],
  ];
  let best: ReturnType<typeof bestMatch> = null;
  for (const [slot, me, him] of pairs) {
    if (!me || !him) continue;
    const edge = me.ovr - him.ovr;
    if (!best || edge > best.edge) best = { slot, me, him, edge };
  }
  return best;
}
const avg = (l: (Player | undefined)[]) => {
  const x = l.filter((p): p is Player => !!p);
  return x.length ? Math.round(x.reduce((t, p) => t + p.ovr, 0) / x.length) : 0;
};

interface Rule {
  /** How much this matters right now; the highest ones make the sheet. */
  w: number;
  ids: string[];
  why: string | ((p: Play) => string);
}

/**
 * The plays the sheet opens on, best first, each with the reason it's there. The reasons come from the situation
 * (down, distance, field, clock), what the defense is showing, what it has seen from you, and your players
 * against theirs. Seeded: the same down always suggests the same plays.
 */
export function suggestPlays(s: Situation, rng: Rng, count = 6): Pick[] {
  const { down, togo, yl, history, look } = s;
  const toGoal = 100 - yl;
  const rules: Rule[] = [];
  const add = (w: number, ids: string[], why: Rule["why"]) => void rules.push({ w, ids, why });
  const seen = history.slice(0, MEMORY);
  const times = (ids: string[]) => seen.filter((id) => ids.includes(id)).length;
  const runs = history.slice(0, 8).filter((id) => playOf(id)?.kind === "run").length;
  const reads = (lo: number, hi: number, cats: Cat[]) => ALL_PLAYS.filter((p) => p.kind === "pass" && p.read && cats.includes(p.cat) && readDepth(p) >= lo && readDepth(p) <= hi).map((p) => p.id);
  const past = (p: Play) => `The ${SLOT_WORD[p.read as Slot]} breaks at ${readDepth(p)}, ${readDepth(p) >= togo ? "past the marker" : "with room to run"}.`;
  const long = down >= 3 && togo >= 7;
  const shortYds = togo <= 2 && down >= 2;
  const late = s.secs != null && s.secs <= 120;

  // The down.
  if (togo <= 1) add(11, ["sneak"], "One yard. The sneak almost never loses.");
  if (shortYds) add(9.5, ["slam", "duo", "dive", "power"], `${togo} to go: big bodies, straight ahead.`);
  if (shortYds && down < 4 && toGoal > 25) add(down === 2 ? 9 : 5, ["pashot", "yankee", "sluggo"], down === 2 ? `2nd & ${togo}: a free shot. Miss and it's still short.` : "They're crowding the line. Go over it.");
  if (shortYds) add(7, ["tepop", "rub", "stick", "snag"], "Short throw if they load up on the run.");
  if (down >= 3 && togo >= 3 && togo < 7) add(10, reads(togo, togo + 6, ["short", "medium"]), past), add(8, reads(togo, togo + 9, ["short", "medium"]), past);
  if (long) {
    add(10, reads(Math.min(togo, 14), 40, ["medium"]), past);
    add(9, reads(Math.min(togo, 14), 40, ["medium", "deep"]), past);
    add(6.5, ["draw", "tripsdraw", "qbdraw"], `${togo} to go: they'll drop deep. Run under it.`);
    add(6, ["rbscreen", "midscreen", "tunnel"], "They'll rush hard. Throw it behind them.");
    if (togo >= 12) add(5, ["drive", "mesh"], "Catch it short and make somebody miss.");
  }
  if (down === 1) {
    add(7, ["iz", "duo", "power", "cutback", "widezone", "stretch"], "Four yards here keeps every play open.");
    add(6, ["slants", "stick", "hitches", "snag", "spacing"], "A quick completion gets you ahead of schedule.");
    add(5, ["ycross", "sail", "dagger", "doublein", "flood"], "First down: they have to respect the run.");
    if (yl > 25 && toGoal > 30) add(4.5, ["mills", "outup", "switchverts", "wheel"], "Take a shot while you have downs to spare.");
  }
  if (down === 2 && togo >= 7) {
    add(7.5, ["curls", "levels", "drive", "mesh", "drive", "emptyopt"], `Get half of the ${togo} and 3rd down is easy.`);
    add(6, ["rbscreen", "bubble", "tripsbubble", "pascreen"], "A screen gets some of it back safely.");
    add(5, ["draw", "counter", "endaround"], "They're thinking pass. Catch them leaning.");
  }
  if (down === 2 && togo > 2 && togo < 7) {
    add(7, ["counter", "widezone", "tripssweep", "iz"], `2nd & ${togo}: run or pass, they can't sit on either.`);
    add(6.5, ["boot", "pacross", "texas", "outs"], "The middle of the field is open on 2nd & medium.");
  }

  // Where the ball is.
  if (toGoal <= 5) {
    add(10, ["slam", "sneak", "power"], `${toGoal} from the end zone. Pound it.`);
    add(10, ["rub", "tepop"], "No room to go deep. A rub gets a man loose.");
    add(8, ["cracktoss", "toss", "rub"], "Everyone's bunched inside. Beat them to the edge.");
  } else if (toGoal <= 12) {
    add(9, ["smash", "snag", "bunchcorner", "rub"], "The back corner is the only deep spot left.");
    add(7, ["draw", "power", "counter"], "They're guarding the end zone. Run at it.");
  } else if (toGoal <= 25) add(6, ["ycross", "sail", "boot", "mills"], "In range to score on one throw.");
  if (yl <= 5) {
    add(12, ["duo", "dive", "sneak"], `On your own ${yl}: get off the goal line first.`);
    add(8, ["hitches", "slants"], "Quick throw. Don't hold it in your end zone.");
  }

  // What they're showing.
  if (look === "blitz") {
    add(10.5, ["slants", "dslants", "hitches", "smoke"], "Blitz look: this is out in a second.");
    add(9, ["rbscreen", "tunnel", "bubble"], "Blitz look: let them come, throw behind it.");
  } else if (look === "man") {
    add(9.5, ["mesh", "rub", "drive", "ycross", "texas"], "Man look: make them chase through traffic.");
    if (toGoal > 30) add(6.5, ["wheel", "switchverts", "sluggo"], "Man look: one safety back there.");
  } else if (look === "zone") {
    add(9.5, ["curls", "snag", "stick", "spacing"], "3-deep zone: sit down in the soft spots.");
    add(7, ["flood", "sail", "smash", "bunchcorner"], "3-deep zone: two men in one man's area.");
  } else if (look === "deep") {
    add(9.5, ["iz", "duo", "power", "draw"], "Four deep means a light box. Run it.");
    add(8, ["drive", "stick", "bubble", "hitches"], "Four deep: they're giving you the short stuff.");
  }

  // What they've seen from you.
  if (times(["slants", "dslants"]) >= 2) add(9.8, ["sluggo"], "They've seen the slant. Fake it and go.");
  if (times(["outs", "tripsquick"]) >= 2) add(9.8, ["outup"], "They've seen the out. Turn it upfield.");
  if (times(["bubble", "tripsbubble", "smoke"]) >= 2) add(8.5, ["switchverts", "verts"], "They're jumping the screen. Go past them.");
  if (runs >= 4) add(9.2, ["pashot", "boot", "pacross", "yankee"], `${runs} runs in your last ${Math.min(8, history.length)}: the fake will hold them.`);
  if (times(["stretch", "widezone", "toss", "tripssweep"]) >= 2) add(8, ["counter", "cutback", "endaround"], "They're flowing outside. Go back against it.");

  // Your players against theirs.
  const m = bestMatch(s);
  if (m && m.edge >= 5) add(8.8, ALL_PLAYS.filter((p) => p.kind === "pass" && p.read === m.slot && (!long || readDepth(p) >= Math.min(togo, 14))).map((p) => p.id), `${last(m.me)} (${m.me.ovr}) on ${last(m.him)} (${m.him.ovr}) is the first read.`);
  if (s.off && s.def && !long) {
    const line = avg([...s.off.OT, ...s.off.IOL]);
    const front = avg([...s.def.EDGE.slice(0, 2), ...s.def.IDL.slice(0, 2), ...s.def.LB.slice(0, 2)]);
    if (line - front >= 4) add(8.2, ["duo", "iz", "power", "widezone", "stretch"], `Your line (${line}) beats their front (${front}).`);
  }

  // The clock.
  if (late && (s.margin ?? 0) < 0) {
    add(10, ["comebacks", "outs", "flood", "tripsquick"], "Clock's running: catch it by the sideline.");
    if (yl < 60) add(8, ["mills", "dagger", "verts"], "You need yards in chunks.");
  } else if (late && (s.margin ?? 0) > 0) add(11, ["duo", "power", "iz", "stretch"], "You're ahead. Stay in bounds and burn clock.");

  if (s.forms) {
    if (togo <= 2) add(11.4, ["iso", "fbdive", "leadpower", "doubleteam"], `${togo} to go: bring a blocker and go get it.`);
    if (yl >= 94) add(10.6, ["fbdive", "iso", "tepower", "doublestick"], "Goal line. Bring the big men in.");
    if (down === 1 || togo <= 6) add(8.6, ["leadpower", "weaklead", "tepower", "edgezone", "leadtoss"], "One more blocker at the point of attack.");
    if (runs >= 3) add(9.1, ["ipapost", "ipaflood", "tecross"], `${runs} runs in your last ${Math.min(8, history.length)}: the fake will hold them.`);
    if (look === "deep") add(9.3, ["iso", "doubleteam", "leadpower"], "Four deep means a light box. Bring a fullback and run it.");
    if (look === "man") add(8.4, ["fbflat", "tecross", "twoseams"], "Man look: a linebacker has to run with him.");
  }

  // Fall back on something sensible.
  add(3, ["iz", "duo", "stretch", "counter"], "Your base run. Always a sound call.");
  add(3, ["stick", "drive", "curls", "levels"], "A sound call against anything.");
  add(2, ["bubble", "rbscreen"], "Safe yards.");
  add(1, ["mesh", "hitches", "smash", "power"], "A sound call against anything.");

  const out: Pick[] = [];
  const cats: Partial<Record<Cat, number>> = {};
  const passOnly = (late && (s.margin ?? 0) < 0) || (long && togo > 12);
  const take = (rule: Rule, cap: number) => {
    const ok = rule.ids.map(playOf).filter((p): p is Play => !!p && !out.some((x) => x.play.id === p.id) && fits(p, togo, yl) && (cats[p.cat] ?? 0) < cap && !(p.cat === "deep" && toGoal < 22));
    // Fresh plays first: one they're already sitting on is a bad suggestion.
    const fresh = ok.filter((p) => keyOn(history, p) === 0);
    const pool = fresh.length ? fresh : ok.filter((p) => keyOn(history, p) === 1);
    if (!pool.length) return false;
    const play = rng.pick(pool);
    out.push({ play, why: typeof rule.why === "string" ? rule.why : rule.why(play) });
    cats[play.cat] = (cats[play.cat] ?? 0) + 1;
    return true;
  };
  rules.sort((a, b) => b.w - a.w);
  for (const rule of rules) {
    if (out.length >= count) break;
    // Leave room for a run and a pass on every sheet, so it never tells the defense what's coming.
    const leftover = count - out.length;
    const hasRun = out.some((x) => x.play.kind === "run");
    const hasPass = out.some((x) => x.play.kind !== "run");
    const isRun = rule.ids.every((id) => playOf(id)?.kind === "run");
    if (leftover === 1 && !passOnly && !hasRun && !isRun) continue;
    if (leftover === 1 && !hasPass && isRun) continue;
    take(rule, long || toGoal <= 12 ? 3 : 2);
  }
  // Still short (a very narrow situation): anything that fits.
  for (const p of ALL_PLAYS) {
    if (out.length >= count) break;
    if (!out.some((x) => x.play.id === p.id) && fits(p, togo, yl) && (toGoal >= 22 || p.cat !== "deep") && keyOn(history, p) === 0) out.push({ play: p, why: p.note });
  }
  return out;
}

/** The checks offered at the line: four different kinds of play, picked for the look in front of you. */
export function quickChecks(s: Situation, now: Play, rng: Rng): Pick[] {
  // (With men of their own per formation, only plays for the men who are out there.)
  const all = suggestPlays(s, rng, s.forms ? 40 : 14).filter((x) => x.play.id !== now.id && (!s.forms || groupOf(x.play) === groupOf(now)));
  const out: Pick[] = [];
  const kinds: ((p: Play) => boolean)[] = [(p) => p.cat === "short", (p) => p.kind === "run", (p) => p.cat === "medium" || p.cat === "deep", (p) => p.kind === "screen"];
  for (const k of kinds) {
    const x = all.find((y) => k(y.play) && !out.includes(y));
    if (x) out.push(x);
  }
  for (const x of all) if (out.length < 4 && !out.includes(x)) out.push(x);
  // (I-form and two tight ends have a handful of plays each: the rest of them, before he has nothing to change to.)
  if (s.forms && groupOf(now) !== "wr") for (const play of FORM_PLAYS) if (out.length < 4 && play.id !== now.id && groupOf(play) === groupOf(now) && fits(play, s.togo, s.yl) && !out.some((x) => x.play.id === play.id)) out.push({ play, why: play.note });
  return out.slice(0, 4);
}

// ---------------------------------------------------------------- suggested coverages

export interface DefSituation {
  down: number;
  togo: number;
  /** Yards from the OFFENSE's own goal line. */
  yl: number;
  /** What the offense has run lately, newest first: run or pass, and what it gained. */
  recent: readonly { run: boolean; yards: number }[];
  off?: Lineup | undefined;
  margin?: number | undefined;
  secs?: number | undefined;
}
export interface LookPick {
  look: DefLook;
  why: string;
}

/** Three coverages for this down, best first, each with its reason. */
export function suggestLooks(s: DefSituation): LookPick[] {
  const { down, togo, yl } = s;
  const toGoal = 100 - yl;
  const c: { look: DefLook; w: number; why: string }[] = [];
  const add = (w: number, look: DefLook, why: string) => void c.push({ look, w, why });
  const r = s.recent.slice(0, 8);
  const runs = r.filter((x) => x.run).length;
  const big = s.recent.slice(0, 6).find((x) => !x.run && x.yards >= 18);
  const wr = s.off?.WR[0];
  if (togo <= 2) add(10, "box", `${togo} to go: put a safety in the box.`), add(7, "blitz", "Blow it up before it starts.");
  if (down >= 3 && togo >= 7) {
    add(10, "cover2", `${togo} to go: let them throw short, then tackle.`);
    add(9, "zblitz", "Five rush, three still stay deep.");
    add(togo >= 12 ? 11 : 7, "deep", "Nothing over your head.");
    add(7.5, "twoman", "Tight on everyone with two safeties deep.");
  }
  if (down >= 3 && togo > 2 && togo < 7) add(9.5, "man", `Every throw at ${togo} yards is contested.`), add(8, "blitz", "Make him throw it before the route opens.");
  if (toGoal <= 8) add(10.5, "man", "No deep ball to worry about. Press them."), add(9, "box", `${toGoal} from the goal: stop the run first.`), add(6.5, "allout", "Bring everyone. Win it or lose it now.");
  if (r.length >= 4 && runs / r.length >= 0.6) add(9.2, "box", `They've run ${runs} of the last ${r.length}.`);
  if (r.length >= 4 && runs / r.length <= 0.3) add(8.4, "cover2", `They've thrown ${r.length - runs} of the last ${r.length}.`);
  if (big) add(9, "deep", `They just hit one for ${big.yards}. Keep it in front.`);
  if (wr && wr.ovr >= 90 && toGoal > 15) add(8.2, "twoman", `${last(wr)} is a ${wr.ovr}. Give his corner help deep.`);
  if (s.secs != null && s.secs <= 120 && (s.margin ?? 0) > 0) add(10.2, "deep", "You're ahead late. Make them take the slow way.");
  add(6, "zone", down === 1 ? "Sound against the run and the pass." : "Keeps the ball in front of you.");
  add(5, "man", "Tight on the short throws.");
  add(4, "zblitz", "Pressure without giving up the deep ball.");
  c.sort((a, b) => b.w - a.w);
  const out: LookPick[] = [];
  for (const x of c) if (out.length < 3 && !out.some((o) => o.look === x.look)) out.push({ look: x.look, why: x.why });
  return out;
}
