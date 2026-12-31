/**
 * Career · Football · the created player as the game engine sees him: a Rebuild `Player` with his ratings of today,
 * put into his team's lineup (or kept out of it for the drives he sits).
 */
import { autoDepth, lineupFrom, type Lineup } from "@/lib/rebuild/depth";
import { clampRating, STARTERS, ovrFrom } from "@/lib/rebuild/positions";
import type { Attrs, Player, Pos } from "@/lib/rebuild/types";
import type { CareerPlayer, FootballPos, GameAsk, Side } from "../../contract";
import { throwsOf } from "./keen";
import { overallFor } from "../../open";
import { tables } from "./tables";

/** How far his role puts him over the plain formula: nothing for anybody but a player made in the open builder. Kept when a level moves everyone's ratings. */
export const roleLift = (p: Player): number => (p as Player & { lift?: number }).lift ?? 0;
export const withLift = (p: Player, c: Pick<CareerPlayer, "open">): Player => (c.open ? ({ ...p, lift: p.ovr - ovrFrom(p.p, p.a) } as Player) : p);

/** What a point of his number over 60 is worth beside the league's own players: 95 is about their 87. (Counted, Dec 28: scripts/career-review/levels.ts.) */
const REAL = 27 / 35;
/**
 * THE SWITCH. true: a finished back is minded as a 92, under the 95 on his card. false: as an 87, like everybody else, and then he ran for about 2,000 yards a season on average (the record is 2,105).
 * Counted on single runs, scripts/gameday/lane-runs.ts: 8.1 yards a run as an 87, 6.2 as a 90, 5.3 as a 93; over seasons with a takeover a 90 still had 1,850 to 1,990 yards, best 2,351. (The 87 is from before the lit lane: minded as the 95 on his card he had 1.9.)
 * It comes in from 80 up: a back on his way there is minded exactly as he was, and never as more than his card says.
 */
export const MINDED = { honest: false };
const REAL_BACK = 32 / 35, FROM = 80;
const backAs = (ovr: number) => REAL + (REAL_BACK - REAL) * Math.max(0, Math.min(1, (ovr - FROM) / (95 - FROM)));
/** The career player as a Rebuild player, at today's ratings. */
export function toPlayer(c: CareerPlayer): Player {
  const pos = c.pos as FootballPos;
  const a = { ...c.now, ...throwsOf(pos, c.now, !!c.open && c.base !== undefined) } as Attrs;
  // Made since every build starts at 60 and ends at 95 (`base`): his number says how far along he is, not how good, and a finished one has fewer points than the
  // league's own 95s. The defense minds him as the 87 he is, whatever he put them in: a point he spends must never make him worse.
  // (`grown`: how far along he is, from 0 to 1, whatever league he is in.)
  const ovr = overallFor(tables()[pos], c, c.now), worth = c.open && c.base !== undefined ? { worth: 60 + (ovr - 60) * (pos === "RB" && MINDED.honest ? backAs(ovr) : REAL), grown: (ovr - 60) / 35 } : {};
  return withLift({
    ...worth,
    id: c.id, n: `${c.first} ${c.last}`.trim(), p: pos, t: 0, j: c.num, age: c.age, ht: c.body.ht, wt: c.body.wt, col: "", exp: 0, dy: 0, dr: 0, dp: 0, h: "", e: "",
    ovr, pot: overallFor(tables()[pos], c, c.ceil), dev: 0, arch: "", a, st: "act",
  }, c);
}

/** How many at his position are on the field in the game engine (it plays 11 personnel against nickel). */
const ON_FIELD: Record<FootballPos, number> = { QB: 1, RB: 1, WR: 3, TE: 1, EDGE: 2, LB: 2, CB: 3, S: 2 };

/** How many series a man on this roster gets before he sits (`series` on his roster entry; the new story's friend, one game): 0 = nobody. */
export const seriesOf = (roster: Player[]): number => roster.reduce((n, x) => Math.max(n, (x as Player & { series?: number }).series ?? 0), 0);
/** The same roster once those series are over. */
export const satDown = (roster: Player[]): Player[] => roster.map((x) => ((x as Player & { series?: number }).series ? { ...x, ho: 1 as const } : x));

/**
 * His team's lineup with him on the field (`inn`) and with him on the bench (`out`). On the field he takes the spot
 * his rating earns among the starters, or the last starting spot if it doesn't earn one: the coach put him in.
 */
export function lineups(side: Side, me: Player): { inn: Lineup; out: Lineup } {
  const roster = [...(side.roster as Player[]).filter((p) => p.id !== me.id), me];
  const depth = autoDepth(roster);
  const pos = me.p as FootballPos & Pos;
  const order = (depth[pos] ?? []).filter((id) => id !== me.id);
  const byId = new Map(roster.map((p) => [p.id, p]));
  const n = Math.max(1, ON_FIELD[pos] ?? STARTERS[pos]);
  const rank = order.filter((id) => (byId.get(id)?.ovr ?? 0) > me.ovr).length;
  const at = Math.min(rank, n - 1);
  const inn = lineupFrom({ ...depth, [pos]: [...order.slice(0, at), me.id, ...order.slice(at)] }, roster);
  const out = lineupFrom({ ...depth, [pos]: order }, roster.filter((p) => p.id !== me.id));
  return { inn: menAt(inn, pos).slice(0, n).some((p) => p.id === me.id) ? inn : keptAt(out, me, at), out };
}

const menAt = (l: Lineup, pos: Pos): Player[] => [(l as unknown as Record<string, Player | Player[]>)[pos] ?? []].flat();
/**
 * A team short of men fills the hole with the best it has left, and that can be him: a receiver was taken as the second back, was missing at
 * his own spot, and his game stopped on its first play (or, skipped, he had a back's few yards). He stays where he plays: `without` is the team
 * lined up without him, holes filled, and he goes into it at his own position, `at` places down.
 */
export function keptAt(without: Lineup, me: Player, at: number): Lineup {
  const men = menAt(without, me.p), mine = [...men.slice(0, at), me, ...men.slice(at)].slice(0, Math.max(1, men.length));
  return { ...without, [me.p]: me.p === "QB" ? mine[0] : mine, rating: new Map(without.rating).set(me.id, me.ovr) };
}
/** Has he been taken to fill a hole at another position? */
export const elsewhere = (l: Lineup, me: Player): boolean =>
  (Object.keys(l) as (keyof Lineup)[]).some((k) => k !== "rating" && k !== me.p && menAt(l, k as Pos).some((p) => p?.id === me.id));

export const lineupOf = (side: Side): Lineup => lineupFrom(autoDepth(side.roster as Player[]), side.roster as Player[]);

/**
 * A passer's way up (new look; Cory, Dec 30: "gets harder as i go if my rating doesnt match"). Counted first (BB Players/CAREER-OFFERS-CONTRACTS.md, section 6): college was barely harder than high
 * school, because his own arm was lifted with everybody's (a 67 threw like a 90); the pros were a cliff for a 60 (seven sacks a game) and no harder than college for a 90.
 * `lift`: how much of a level's lift his throws get. `rush`: how much softer the pass rush is on somebody up to 70, who is far from ready, and how much harder on a 90, whom they take seriously; in
 * between, in between. `gap`, `open`: of what their rush is better than his line, and their coverage than his receivers, so much is taken off up to 70 (nothing for a 90): a weak passer against a
 * strong team has a bad day, not nine sacks. `cover`: how much better a 90 is covered.
 * `hands`: a weak passer's bad balls are picked less often (their hands so much worse). `after`: how much better they tackle against a 90, so a short ball stays short.
 * (The pros for a finished one, counted on whole careers, Dec 31: at -6 and 10 he won MVP in 5 of 129 seasons, at -2 and 5 in 16 of 166, with 32 touchdowns and 4,500 yards for a good thumb.)
 */
export const LEVELS = { on: true, college: { lift: 0.35, rush: [6, 0], gap: 0.9, open: 1.2, cover: 0, hands: 0, after: 0 }, pro: { rush: [11, -2], gap: 0.9, open: 1.2, cover: 5, hands: 12, after: 20 } };
const THROWS = ["thp", "ths", "thm", "thd"] as const;
const more = (p: Player, keys: readonly (keyof Attrs)[], by: number): Player => (by ? { ...p, a: { ...p.a, ...Object.fromEntries(keys.filter((k) => p.a[k] !== undefined).map((k) => [k, clampRating(Math.round(p.a[k]! + by))])) } } : p);
/** The two teams as a passer of his rating meets them. */
function passerIn(ask: GameAsk, me: Player, l: { rush: number[]; gap: number; open: number; cover: number; hands: number; after: number }, sharp: boolean): GameAsk {
  const far = Math.max(0, Math.min(1, (me.ovr - 70) / 20)), us = ask.us.roster as Player[], them = ask.them.roster as Player[];
  const best = (r: Player[], pos: string[], k: keyof Attrs, n: number) => r.filter((p) => pos.includes(p.p)).map((p) => p.a[k] ?? 60).sort((a, b) => b - a).slice(0, n).reduce((t, x) => t + x / n, 0);
  const over = Math.max(0, best(them, ["EDGE", "IDL"], "prp", 4) - best(us, ["OT", "IOL"], "pbk", 5));
  const soft = l.rush[0]! + (l.rush[1]! - l.rush[0]!) * far + over * l.gap * (1 - far) + (sharp ? strictOf(ask.player) * WINDOWS.hold : 0), tight = l.cover * far - Math.max(0, best(them, ["CB", "S", "LB"], "man", 6) - best(us, ["WR", "TE"], "rte", 4)) * l.open * (1 - far);
  return { ...ask, us: { ...ask.us, roster: us.map((p) => more(p, ["pbk"], soft / 2)) }, them: { ...ask.them, roster: them.map((p) => more(more(more(more(p, ["tak", "pur"], l.after * far), ["man", "zon", "bsk"], tight), ["prp", "prf"], -soft), ["bsk"], -l.hands * (1 - far))) } };
}

/**
 * THE SWITCH for a receiver in college (Dec 31, 2026). Counted: 100 yards a game there against a middle team, 75 in high school. What he does himself counts so many points less there. Tried at 8: 80
 * yards, at 14: 68.
 */
export const CATCHERS = { on: true, less: 12, own: ["rte", "rel", "cth", "cit", "yac"] as const };

/**
 * THE SWITCH for a finished passer's short throws (rebuild/play/sim.ts STRICT). Nothing up to 84 on his card, all of it from 92 (from 80 it cost the 86 to 90 most). `hold`: his line blocks so much better
 * with it, because he waits longer for a man. Whole careers, Dec 31, 2026: 89 % complete to 82 % with a good thumb, about 4,500 yards and 35 touchdowns, 6 interceptions, 10 sacks (17 without `hold`).
 */
export const WINDOWS = { on: true, from: 84, full: 92, hold: 8 };
export const strictOf = (c: CareerPlayer): number => (WINDOWS.on && c.pos === "QB" ? Math.max(0, Math.min(1, (toPlayer(c).ovr - WINDOWS.from) / (WINDOWS.full - WINDOWS.from))) : 0);
/**
 * THE SWITCH for a linebacker's own bonuses (rebuild/play/rated.ts), builder players in new games only: without them his rating hardly showed. A safety ("S") can have them too and doesn't: counted, his
 * games hardly changed and he was All-Pro in three seasons of five.
 */
export const BACKERS = { on: true, who: ["LB"] };

/** Where the game engine is tuned: an average pro starter. */
const TUNED = 79;
const LEGS = new Set(["spd", "acc", "agi", "elu"]);
/** Everyone a few points better (or worse), the gaps between them untouched. */
const shifted = (p: Player, by: number): Player => {
  // Legs flatten out near the top: a fast high schooler is fast for the league he's in, not faster than any pro alive.
  const soft = (k: string, v: number) => (LEGS.has(k) && v > 84 ? 84 + (v - 84) * 0.4 : v);
  const a = Object.fromEntries(Object.entries(p.a).map(([k, v]) => [k, clampRating(Math.round(soft(k, (v ?? 50) + by)))])) as Attrs;
  // (Judged by his role, he stays as far from the plain formula as he was.)
  const w = (p as Player & { worth?: number }).worth;
  return { ...p, a, ovr: ovrFrom(p.p, a) + roleLift(p), ...(w === undefined ? {} : { worth: w + by }) };
};
/**
 * High school and college on the engine's own scale. Its running speeds, throws and tackles are made for pros: a real
 * 52-rated linebacker in it can hardly run, so a played high school game was a foot race nobody else could enter. Both
 * teams and he are lifted by the same amount until the average starter on the field is a pro one, the same way the
 * world's Sim does it. The pros are left alone.
 */
export function onScale(ask: GameAsk, steps = false, /** The newer rules (WINDOWS, CATCHERS, BACKERS): only a game begun with them, so one kept from before plays on as it was (night.ts). */ sharp = false): { ask: GameAsk; me: Player } {
  const { ask: they, me } = scaled(ask, steps, sharp);
  if (!steps) return { ask: they, me };
  const a = { ...me.a, ...(me.p === "QB" ? { thp: armOf(me.a.thp ?? 50) } : {}) }, low = FEET.on ? WEAKEST[me.p as FootballPos] : undefined;
  if (low) for (const k of ["spd", "acc", "agi"] as const) a[k] = feetOf(a[k] ?? 50, low[k]);
  const own = sharp && BACKERS.on && BACKERS.who.includes(me.p) && (me as Player & { worth?: number }).worth !== undefined ? { solid: true } : {};
  return { ask: they, me: { ...me, ...own, a } };
}
/**
 * The weakest arm there is (Dec 31, 2026). How far a ball goes is made for real passers, 60 and up: at 25, which the builder sells, it came to nothing at all, and a clever passer with a weak arm
 * completed one ball in a hundred in the pros. Under 66 every point counts a fifth: 25 throws about 28 yards, more is still always more, and nobody from 66 up is touched.
 */
export const armOf = (thp: number): number => (thp >= ARM.from ? thp : Math.round((ARM.from - (ARM.from - thp) * ARM.per) * 10) / 10);
const ARM = { from: 66, per: 0.2 };
/**
 * THE SWITCH. Nobody is slower than a pro (Dec 31, 2026): the builder leaves a skill at 25, and speeds are made for real players. A rookie receiver with 39 went 2.8 yards a second, walking, where the
 * slowest in the league has 75. In his games his speed, his first steps and his turns never count for much less than the weakest pro's at his spot; under that every point counts a tenth, so who
 * spends more there is still faster. Nothing on his card, nothing in the save, and nobody at or over it is touched.
 */
export const FEET = { on: true };
/** The league's own lowest at each spot among everybody from 65 up (data nfl.v7, a first season). */
export const WEAKEST: Record<FootballPos, { spd: number; acc: number; agi: number }> = {
  QB: { spd: 55, acc: 53, agi: 59 }, RB: { spd: 76, acc: 55, agi: 54 }, WR: { spd: 75, acc: 52, agi: 51 }, TE: { spd: 67, acc: 60, agi: 57 },
  EDGE: { spd: 52, acc: 50, agi: 59 }, LB: { spd: 71, acc: 59, agi: 58 }, CB: { spd: 75, acc: 55, agi: 58 }, S: { spd: 68, acc: 53, agi: 56 },
};
export const feetOf = (v: number, low: number): number => (v >= low ? v : Math.round((low - (low - v) * 0.1) * 10) / 10);
function scaled(ask: GameAsk, steps: boolean, sharp: boolean): { ask: GameAsk; me: Player } {
  const me = toPlayer(ask.player), hard = steps && me.p === "QB";
  if (ask.level === "pro") return { ask: hard ? passerIn(ask, me, LEVELS.pro, sharp) : ask, me };
  const best = (r: Player[]) => {
    const l = lineupFrom(autoDepth(r), r);
    const xs = Object.values(l).flat().filter((x): x is Player => !!x && typeof x === "object" && "ovr" in x && x.p !== "K" && x.p !== "P");
    return xs.length ? xs.reduce((n, x) => n + x.ovr, 0) / xs.length : 60;
  };
  const us = (ask.us.roster as Player[]).filter((p) => p.id !== me.id);
  const them = ask.them.roster as Player[];
  const by = Math.round(TUNED - (best(us) + best(them)) / 2);
  if (hard && ask.level === "college") {
    // (His arm and his aim are more his own here: the men round him are lifted all the way, his throws only so far.)
    const m = shifted(me, by), a = { ...m.a };
    for (const k of THROWS) a[k] = clampRating(Math.round((me.a[k] ?? 50) + by * LEVELS.college.lift));
    const all = { ...ask, us: { ...ask.us, roster: us.map((p) => shifted(p, by)) }, them: { ...ask.them, roster: them.map((p) => shifted(p, by)) } };
    return { me: { ...m, a }, ask: passerIn(all, me, LEVELS.college, sharp) };
  }
  if (steps && sharp && me.p === "WR" && ask.level === "college" && CATCHERS.on) {
    // (The same as the passer's: everybody round him is lifted all the way, what he does himself a little less.)
    const m = shifted(me, by), a = { ...m.a };
    for (const k of CATCHERS.own) a[k] = clampRating((a[k] ?? 50) - CATCHERS.less);
    return { me: { ...m, a }, ask: { ...ask, us: { ...ask.us, roster: us.map((p) => shifted(p, by)) }, them: { ...ask.them, roster: them.map((p) => shifted(p, by)) } } };
  }
  return { me: shifted(me, by), ask: { ...ask, us: { ...ask.us, roster: us.map((p) => shifted(p, by)) }, them: { ...ask.them, roster: them.map((p) => shifted(p, by)) } } };
}
