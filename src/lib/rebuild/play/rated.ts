/**
 * Arcade career: what the ratings of the one man the person plays are worth on top of the game's own formulas (`PlayOptions.rated`). The builder's rule
 * is that a person has to notice 68 against 88 within a game, in the thing the rating is named after. Everything here starts from nothing at 60 and only
 * grows, so nobody made before plays worse than he did; left out, today's game, franchise and everybody else are exactly what they were. Pure.
 */
import type { AttrKey, Player } from "../types";

/**
 * The positions this has been measured and balanced for. A receiver runs with the ball as a back does, so without this he would have half of it, and be
 * far too good. A position goes in when it is finished. (The script that measures them adds the one it is working on.)
 */
// (Off for now, Dec 26, 2026: a 92 running back had 3,410 yards and 61 touchdowns in a season. All eight go back in with the mend:
// "EDGE", "RB", "WR", "TE", "QB", "LB", "CB", "S".)
export const RATED = new Set<string>(["RB", "WR", "TE"]);

/**
 * Is he rated? The positions above, and a corner of the builder since Dec 28, 2026 (`worth`): finished, he was hardly more than a rookie. A corner made before is as he was.
 */
export const ratedAt = (pos: string, me?: Player & { worth?: number; solid?: boolean }): boolean => RATED.has(pos) || (pos === "CB" && me?.worth !== undefined) || ((pos === "LB" || pos === "S") && !!me?.solid);
/**
 * A linebacker or a safety of the builder in new games (`solid`, Dec 31, 2026): only his way to the ball and his tackling, a linebacker's block a little. Nothing on the ball itself or the ground he
 * covers, and a takeover lifts him by `surge` of the usual. None of it counts before the ball is at `line` (yards past the line of scrimmage): at -1 he had 17 tackles for loss a season, at 0.5 five. With more of it, over whole careers, a finished linebacker had 23 tackles for loss a season and a safety was All-Pro in three seasons of four.
 */
export const SOLID = { shed: 0.1, go: 0.5, surge: 0.35, behind: false, line: -0.3 };
const some = (p: Player & { solid?: boolean }, key: AttrKey): number =>
  !p.solid ? 1 : key === "bsk" || key === "zon" || key === "man" ? 0 : key === "pur" ? SOLID.go : key === "rsh" || key === "str" || key === "bli" ? SOLID.shed : 1;

/**
 * A takeover: the ratings it is named after count this many points higher while it is on. (Only here, on top of what the game's own formulas and his
 * badges do with it, so it shows in the very things those ratings are for.)
 */
export const SURGE = 40;

/**
 * Points over 60, each worth `k`. They are here to tell 68 from 88: from there to 99 a point adds only a quarter (the game's own formulas do the
 * rest), or a star would be out of this world. Past 100 there is only a takeover, and that counts in full.
 */
const over = (v: number) => (v <= 60 ? 0 : v <= 88 ? v - 60 : v <= 100 ? 28 + (v - 88) * 0.25 : 31 + (v - 100));
export const up = (p: Player, key: AttrKey, k: number) => over(p.a[key] ?? 60) * k;

/**
 * How much the defense minds him right now: what it costs a good one, so that a season stays one somebody could believe. Two parts:
 *  - what they know before the game: by his overall, about as much as these ratings give him. Never more: a point he spends must not make him worse.
 *  - what he has done to them lately (career/nfl/engine/keen.ts, `PlayOptions.keen`): break a few and they come up, go quiet and they back off. It is what
 *    holds a star, or a strange build, or a very good thumb, to numbers somebody could believe, and an average thumb hardly meets it.
 */
const BEFORE: [overall: number, much: number][] = [[60, 0], [70, 0.1], [80, 0.35], [88, 1.15], [97, 2]];
const known2 = (p: Player & { keen?: number; worth?: number }) => {
  // (`worth`: every build of the new builder ends at 95 whatever is in it. The defense goes by what he can really do.)
  const t = BEFORE, o = p.worth ?? p.ovr;
  const k = t.findIndex((x) => o <= x[0]);
  if (k === 0) return 0;
  const [[a, x], [b, y]] = k < 0 ? [t.at(-1)!, t.at(-1)!] : [t[k - 1]!, t[k]!];
  return (b === a ? y : x + ((y - x) * (o - a)) / (b - a)) + (p.keen ?? 0);
};
const known = (p: Player) => Math.sqrt(known2(p));

/** Off a blocker: the right move against how he is set. */
export const RUSH = {
  /** Bull: yards the blocker goes back, over this long (Power rush, some Strength), and time off his hold. */
  drive: (p: Player) => up(p, "prp", 0.085) + up(p, "str", 0.045),
  driveFor: 0.42,
  bull: (p: Player) => up(p, "prp", 0.009),
  /** Around him or across his face: this much more of his hold is gone, which is most of it for the best (Finesse rush). */
  past: (p: Player) => up(p, "prf", 0.024),
  /** On a run: through him (Run stopping, some Strength). */
  shed: (p: Player) => up(p, "rsh", 0.012) + up(p, "str", 0.008),
  /** The wrong one costs him less, and he is ready again sooner (Agility). */
  forgive: (p: Player) => up(p, "agi", 0.008),
  again: (p: Player) => up(p, "agi", 0.014),
  /** Free: his first steps to the quarterback (Acceleration), for this long. */
  burst: (p: Player) => up(p, "acc", 0.003),
  burstFor: 0.9,
  /** Off with the snap, and past his man before he is set: how often, and when he is by him (Acceleration). */
  jump: (p: Player) => up(p, "acc", 0.003),
  jumpAt: 0.9,
  /** He reads the blocker wrong, sees it in time and changes his hands: how often a wrong move becomes the right one (Awareness). */
  fix: (p: Player) => up(p, "awr", 0.02),
};
/** Chasing the ball: speed over his own (Pursuit). */
export const CHASE = (p: Player) => up(p, "pur", 0.0035);
/** He has him, or nearly: a tackle he would have missed that he makes after all, how much farther he reaches, and yards the runner doesn't fall forward (Tackling). */
export const TACKLE = { again: (p: Player) => up(p, "tak", 0.03), reach: (p: Player) => up(p, "tak", 0.016), stop: (p: Player) => up(p, "tak", 0.055) };
/** Rushing, with the throw going by him: he gets a hand up (Ball skills), the farther from its way the better he feels it coming (Zone coverage). */
export const BAT = { odds: (p: Player) => up(p, "bsk", 0.0036), near: (p: Player) => 1.4 + up(p, "zon", 0.035), pick: 0.12 };
/**
 * They know who he is, the passer too (`rid`: how often he gets rid of it with this man on him: a pressure and no sack): the better he is as a whole, the more help the line gives against him (seconds more on a pass, on a run). It keeps what a good
 * one gets done in a game about where it was, while each rating by itself still shows.
 */
export const RESPECT = { pass: (p: Player) => known(p) * 2.6, run: (p: Player) => known(p) * 1.1, rid: (p: Player) => Math.min(0.85, known(p) * 0.5) };

/** With the ball in his hands (a back, a receiver, a tight end). The game takes the best of three ratings against a tackler; here each has its own say. */
export const CARRY = {
  /** The first man to get to him: how often he simply isn't there (Elusiveness). And every juke and spin after that is worth more. */
  first: (p: Player) => up(p, "elu", 0.011),
  shake: (p: Player) => up(p, "elu", 0.005),
  /** Shoulder down: worth more, and he runs on through it (Power). Going down he falls forward, yards. */
  truck: (p: Player) => up(p, "pow", 0.009),
  through: (p: Player) => up(p, "pow", 0.012),
  fall: (p: Player) => up(p, "pow", 0.036),
  /** An arm, or a man still held by his blocker, doesn't bring him down (Strength). */
  arms: (p: Player) => up(p, "str", 0.011),
  /** His first steps with it: speed over the usual, for this long (Acceleration). */
  burst: (p: Player) => up(p, "acc", 0.005),
  burstFor: 1.2,
  /** One move into the next: less of a wait, and less taken out of it; and every man after the first is that much easier to beat (Agility). */
  next: (p: Player) => up(p, "agi", 0.0065),
  string: (p: Player) => Math.min(0.6, up(p, "agi", 0.017)),
  /** He sees who is coming: seconds sooner than anybody (Awareness). */
  sees: (p: Player) => up(p, "awr", 0.014),
  /** The wrong move for how a man comes, and he notices in time: how often it becomes the right one (Awareness). */
  fix: (p: Player) => Math.min(0.75, up(p, "awr", 0.021)),
  /** No move at all, and he still turns his shoulder away from a man he saw coming (Awareness). */
  turns: (p: Player) => up(p, "awr", 0.0045),
  /** Turned upfield with a catch: the speed he keeps, and gets, for his first steps (After the catch). */
  turn: (p: Player) => up(p, "yac", 0.0065),
  turnFor: 1.3,
  /** And tackles on him after a catch are that much less sure (After the catch). */
  loose: (p: Player) => up(p, "yac", 0.0075),
  /** The ball stays where it is: this share of the fumbles never happens (Ball security). */
  keeps: (p: Player) => Math.min(0.95, up(p, "bsc", 0.034)),
};
/** Without it. */
export const HANDS = {
  /** On a ball he has to go and get, or with a man on him (Catching; Contested catch only with a man on him). */
  hard: (p: Player) => up(p, "cth", 0.0065),
  crowd: (p: Player) => up(p, "cit", 0.006),
};
/** A corner of the builder since Dec 28, 2026 (`grown`, 0 to 1): all of it comes with how far along he is, next to nothing at first and well over the usual when he is finished (less so for the ball itself: a season has only so many interceptions in it). */
export const GROWN = { cover: 2.6, ball: 2.5 };
const cup = (p: Player & { grown?: number }, key: AttrKey, k: number): number => up(p, key, k) * some(p, key) * (p.grown === undefined || p.p !== "CB" ? 1 : (key === "bsk" ? GROWN.ball : GROWN.cover) * Math.max(0, p.grown) ** 2);
/** In coverage, and against a man who wants to block him. */
export const COVER = {
  /** Up on his man at the snap: how often he gets his hands on him and holds him up (Press). */
  jam: (p: Player) => cup(p, "prs", 0.02),
  /** His man's breaks are that much harder to win (Man coverage), and a beat he does lose, or time on the ground after a miss, is this much shorter (Agility). */
  stays: (p: Player) => cup(p, "man", 0.028),
  back: (p: Player) => Math.min(0.7, cup(p, "agi", 0.02)),
  /** Guarding grass he breaks on a throw this much sooner (Zone coverage), and gets there faster (Acceleration): speed over his own. */
  sooner: (p: Player) => Math.min(0.75, cup(p, "zon", 0.022)),
  close: (p: Player) => cup(p, "acc", 0.006),
  /** In his area he is on the man, not on the grass: this much nearer (Zone coverage). */
  match: (p: Player) => Math.min(0.32, cup(p, "zon", 0.011)),
  /** A safety: how much farther off a throw is still his to go and get (Zone coverage), yards. */
  range: (p: Player) => cup(p, "zon", 0.22),
  /** A throw going by him: yards farther he reaches for it (Ball skills). */
  arms: (p: Player) => cup(p, "bsk", 0.032),
  /** He jumps a route that isn't coming, and sees it in time (Awareness). */
  sees: (p: Player) => Math.min(0.8, cup(p, "awr", 0.024)),
  /** Playing the ball: knocked down, or his (Ball skills). */
  swat: (p: Player) => cup(p, "bsk", 0.009),
  pick: (p: Player) => cup(p, "bsk", 0.011),
  /** This much less of a block's time on a run (Run stopping, some Strength), and how much more often his hits knock the ball loose (Strength). */
  sheds: (p: Player) => Math.min(0.7, cup(p, "rsh", 0.012) + cup(p, "str", 0.009)),
  jars: (p: Player) => cup(p, "str", 0.0022),
  /** Going to the ball: speed over his own (Pursuit), or coming up to a run if that is more (Run stopping). The two don't add up: he would be everywhere. */
  chases: (p: Player, run: boolean) => Math.max(cup(p, "pur", 0.0022), run ? cup(p, "rsh", 0.0022) : 0),
  /** A sure tackler's second try, and his reach, are worth this much of an edge rusher's: he gets to far more of them. */
  grip: 0.42,
  /** Sent after the passer: speed over his own (Blitzing), and this much less of the time somebody who picks him up can hold him. */
  blitz: (p: Player) => cup(p, "bli", 0.007),
  past: (p: Player) => Math.min(0.85, cup(p, "bli", 0.028)),
};
/** The other side's passer knows such a corner: how often, on a down, he looks past the man he covers unless that man is wide open. Nothing at 60. */
export const SHY = { most: 0.6 };
export const shy = (p: Player & { grown?: number }): number => (p.p !== "CB" ? 0 : Math.max(0, Math.min(1, p.grown ?? 0)) ** 1.5 * SHY.most);
/** Throwing. */
const DEPTH = (yards: number): AttrKey => (yards < 10 ? "ths" : yards < 20 ? "thm" : "thd");
export const PASS = {
  /** This share of how far he misses by is gone, and the ball is that much easier to catch: his accuracy at that depth. */
  true: (p: Player, yards: number) => Math.min(0.6, up(p, DEPTH(yards), 0.012)),
  soft: (p: Player, yards: number) => up(p, DEPTH(yards), 0.0042),
  /** The same with a man in his face (Under pressure), and on the move (On the run). */
  calm: (p: Player) => Math.min(0.75, up(p, "tup", 0.022)),
  steady: (p: Player) => up(p, "tup", 0.0055),
  move: (p: Player) => Math.min(0.75, up(p, "tor", 0.022)),
  moveSoft: (p: Player) => up(p, "tor", 0.004),
  /** A rusher gets to him: he shrugs him off (Strength), or slips him when he dodges (Agility). */
  shrug: (p: Player) => up(p, "str", 0.012),
  slip: (p: Player) => up(p, "agi", 0.013),
  /** Moving in the pocket (Acceleration): speed over his own. */
  feet: (p: Player) => up(p, "acc", 0.007),
  /** A ball about to be picked: he saw that man too, and put it where only his own could get it (Awareness). */
  saved: (p: Player) => Math.min(0.85, up(p, "awr", 0.024)),
  /** They play a good one tighter: off every catch. */
  known: (p: Player) => known2(p) * 0.1,
  /** And they come after him sooner: seconds off what his line gives him. */
  rushed: (p: Player) => known2(p) * 0.9,
};
/**
 * A clean start for a receiver of the builder since Dec 28, 2026 (`worth`). It used to leave his man standing at the snap: he was open at once, got it short, and every
 * point of Release cost him yards. Now it is what it says: he is by his man on the way up, so much more often, and the long ball is on.
 */
export const CLEAN = (p: Player & { worth?: number }): number => (p.worth === undefined || p.p !== "WR" ? 0 : 0.28);
/**
 * A route runner of the builder since Dec 28, 2026: a finished one had 55 yards where the others had 85. What being one is worth to him besides (from 80 to 95 in both Route running and Release, so it is his and hardly any other receiver's): he wins more of
 * his breaks (`cut`), has his body between the man and the ball (`ball`), catches it in stride (`after`), and is looked for more (`due`, share of the throws).
 */
export const CRAFT = { cut: 1.4, ball: 0.24, after: 0.55, due: 0.09 };
export const craft = (p: Player & { worth?: number }, what: keyof typeof CRAFT): number => (p.worth === undefined || p.p !== "WR" ? 0 : Math.max(0, Math.min(1, (Math.min(p.a.rte ?? 60, p.a.rel ?? 60) - 80) / 15)) * CRAFT[what]);
/** Running a route with his own feet. */
export const FEET = {
  /** Against a corner up on him at the snap; and his first steps off the line whoever is there: speed over his own, for this long (Release). */
  release: (p: Player) => up(p, "rel", 0.05),
  off: (p: Player) => up(p, "rel", 0.0045),
  offFor: 0.8,
  /** Out of a cut: speed over his own, for this long (Acceleration), and how much of it he never loses in it (Agility). */
  out: (p: Player) => up(p, "acc", 0.005),
  outFor: 0.7,
  keep: (p: Player) => up(p, "agi", 0.008),
};
/** The corner knows him as well: every break is that much harder to win, every catch with a man on him, and the first yards after it. */
const upTo = (p: Player) => Math.min(1.3, known2(p));
export const SHADOWED = {
  cut: (p: Player) => upTo(p) * 1.5,
  ball: (p: Player) => upTo(p) * 0.2,
  after: (p: Player) => upTo(p) * 0.14 + Math.max(0, known2(p) - 1.3) * 0.035,
  /** Past that it is men again: his corner sees the throw sooner and stays nearer (shares of the time and of the trail), and a second man is there (session.ts `doubled`). */
  tight: (p: Player) => Math.min(0.7, Math.max(0, known2(p) - 1) * 0.28),
};
/**
 * A receiver better than this many overall: the best there is ends near the best season anybody ever had, not past it. (Cory, Dec 27, 2026: "real records".)
 * From nothing at `from` to all of it at 97: tackles on him after a catch are surer (`after`). And there is an end to how much of the ball he gets by asking
 * for it: so many times his share, from `least` to `top`, by how many of his cuts are on time (session.ts `most`; `fade` more at `from`, so no point he spends costs him). `dry`: none of the team's last so many throws came to him,
 * and he is looked for first (session.ts `forgotten`), so it is spread over the game.
 */
export const STAR = { from: 88, after: 0.6, most: 1.8, cuts: 0.55, thumb: 4, least: 1.2, top: 2.1, fade: 0.3, dry: 4, share: 0.33 };
export const star = (p: Player) => (p.p === "WR" ? Math.max(0, Math.min(1, (((p as Player & { worth?: number }).worth ?? p.ovr) - STAR.from) / (97 - STAR.from))) : 0);
/** A break won by more (Route running), and seconds longer on a man he blocks (Pass blocking, Run blocking). */
export const ROUTE = (p: Player) => up(p, "rte", 0.045);
/** `flat`: how often a man he gets to in time goes on his back there and then. */
export const HOLD = { pass: (p: Player) => up(p, "pbk", 0.05), run: (p: Player) => up(p, "rbk", 0.035), flat: (p: Player, pass: boolean) => up(p, pass ? "pbk" : "rbk", pass ? 0.022 : 0.009) };
/**
 * The defense knows who has it. Tackles on a good one are surer, but by no more than his own ratings take off them: his moves go on working. Past that it is
 * men, not magic, and he can see all of it: the front gets off its blocks sooner, everybody reads the run sooner and is quicker to the ball, and the
 * safeties stand closer before the snap (which leaves the grass behind them to somebody else).
 */
export const KEYED = (p: Player) => Math.min(1.1, known2(p)) * 0.5 + Math.max(0, known2(p) - 1.1) * (p.p === "RB" ? 0.065 : 0.01);
const men = (p: Player) => known2(p);
export const STACKED = (p: Player) => Math.min(0.85, men(p) * 0.3);
export const CROWD = {
  reads: (p: Player) => Math.min(0.75, men(p) * 0.22),
  quick: (p: Player) => Math.max(0, men(p) - 1) * (p.p === "RB" ? 0.068 : 0.13),
  down: (p: Player) => Math.min(6, Math.max(0, men(p) - 1) * 3.2),
};
