/**
 * The receiver's takeovers (wide receiver, tight end): each does one thing in its own moment, and it costs him something every time. BB Players/TAKEOVERS-RECEIVER.md.
 * All of them are `instead`: what they were before was badges counted twice, on every ball.
 */
import { RB } from "./rb";
import { FIELD_W } from "../design";
import type { Ctx, TakeRule } from "./rule";

export type RecTake = "double" | "spin" | "go" | "sideline" | "magnet" | "jump" | "above" | "backline"
  | "gap" | "loose" | "chains" | "grip" | "house" | "flat" | "haul"
  // (Their rule as it was, the picture new: where a covered catch has no cap there is nothing for them to win.)
  | "magnetOld" | "jumpOld" | "aboveOld" | "gripOld";

/**
 * THE SWITCH for the career's harder covered catches (sim.ts COVERED): a ball with a man on it is caught 70 of 100 at most. Off: as it was, and the takeovers that win such balls (`NEEDS_CAP`) are what
 * they were before they had a rule of their own, because then there is nothing for them to win.
 */
export const CATCH_CAP = { on: false };
export const NEEDS_CAP: ReadonlySet<string> = new Set<RecTake>(["magnet", "jump", "above", "grip"]);
export const OLD_ONES: Partial<Record<string, RecTake>> = { magnet: "magnetOld", jump: "jumpOld", above: "aboveOld", grip: "gripOld" };

export const REC_IDS: Record<string, RecTake> = { "hot.route": "double", "hot.yac": "spin", "main.yac": "go", "main.move": "go", "hot.jump": "sideline",
  "main.route": "gap", "pure.route": "loose", "hot.hands": "chains", "pure.hands": "grip", "pure.yac": "house", "hot.move": "flat", "pure.move": "haul",
  "main.hands": "magnet", "main.jump": "jump", "pure.jump": "above" };
/** The tight end has the receiver's, but for the one that is about the end zone and not the sideline. */
export const TE_IDS: Record<string, RecTake> = { ...REC_IDS, "hot.jump": "backline" };
export const REC_LINES: Record<RecTake, string> = {
  double: "Head fake first: he bites hard, and your next cut leaves him. The fake costs you speed",
  spin: "Your spin keeps full speed, again and again. Spin at nobody and you stumble",
  go: "Press RUN and you are gone, faster than ever for a second. With a man on you, you drop more",
  sideline: "Along the sideline you catch nearly anything, feet in. You fall where you catch it",
  backline: "From the 20 in you go up and get it, toes in at the back line. Anywhere else it does nothing",
  magnet: "A ball up to three yards off still sticks. You stop dead when you catch it",
  jump: "GO UP over one man and it is mostly yours. Over two it mostly isn't",
  above: "GO UP between two men and come down with it, on your back. Against one it does nothing",
  gap: "Cut in time and your man trails by more",
  loose: "Nobody gets a hand on you at the line. Against a man who plays off you it does nothing",
  chains: "CATCH it up to six yards short of the marker and you fall past it. No running after that",
  grip: "A hit as you catch it hardly ever knocks it out. You turn upfield slowly",
  house: "With nobody in front of you, nobody runs you down",
  flat: "A linebacker on you turns late when you cut. A corner doesn't",
  haul: "When one man has you, keep going forward and you drag him with you. A second man ends it",
  magnetOld: "", jumpOld: "", aboveOld: "", gripOld: "", // (Theirs is the one they always had, index.ts takeLine.)
};

export const REC = {
  /**
   * THE CATCHING ONES, all their odds in one place (Dec 29, 2026). A ball with a man on it is caught 70 of 100 at most (sim.ts COVERED); these are the most with one of them lit, with one man there and
   * with two. If that cap goes, these go: then set `sure` (what he is better by) down to nothing much, and their picture has to carry them.
   */
  most: { magnet: [0.74, 0.66], jump: [0.82, 0.58], above: [0.7, 0.8], sideline: [0.8, 0.76], backline: [0.8, 0.74], grip: [0.77, 0.67] },
  /** Back Line: only from here in (yards from his own goal line: 80 is their 20). How much surer, how far past the back line still counts, and what share of how far off a ball is. */
  backline: { puts: 3, toes: 4, from: 80, sure: 0.5, back: 1.6, reach: 0.55 },
  /** Uncoverable: how long the man who pressed him is a step behind (seconds). */
  loose: { late: 0.42 },
  /** Moves the Chains: caught no farther short of the marker than this (yards) he falls past it; on the way there he is brought down this much less often (times). */
  chains: { short: 6, held: 0.15 },
  /** Velcro, Vise Grip: how much of the help under the ball still counts, how much surer he is; and the most of his speed he keeps. */
  grip: { help: 0.4, sure: 0.12, keeps: 0.3 },
  /** House Call: how much faster with nobody ahead of him. */
  house: { fast: 1.06, from: 0.5 },
  /** Mismatch: how long a linebacker keeps going the old way (seconds), and what the cut is worth on top. */
  flat: { late: 0.75, pays: 0.5 },
  /** Oversized Receiver: takes/rb.ts Freight Train's, as it is there. */
  /** Magnet Hands: a ball up to so far off counts as this near; he keeps this much of his speed, and stands there so much longer. */
  magnet: { pull: 3.4, as: 1, keeps: 0.12, stops: 0.1 },
  /** Jump Ball: his edge in the air over one man. */
  jump: { sure: 0.12 },
  /** Above Everybody: his edge with two there (both this near, yards), and a ball off his hands counts only this share of how far; then he keeps this much of his speed, and is down so much longer. */
  above: { room: 4.5, sure: 0.5, reach: 0.55, keeps: 0.05, down: 0.8 },
  /** Double Move. He goes for the fake more often, for longer and farther; it is a real stop. A cut while he is still going for it leaves him: he runs on the old way for `gone` seconds. Any other cut is worth less. */
  double: { more: 0.28, most: 0.88, time: 1.3, far: 0.95, keep: 0.5, pays: 1, gone: 1.1, plain: 0.6 },
  /** Make Them Miss. A spin takes nothing off his speed and is as good the second time; his other moves are worth less. With nobody this near (yards) it turns him into a stumble (seconds, share of his speed). */
  spin: { free: 1.25, wait: 0.7, others: 0.6, near: 3.4, stumbles: 0.7, slow: 0.55 },
  /** Catch and Go. RUN pressed in time: he keeps this much of his speed, has it safe in this share of the time, and for so many seconds he is this much faster than he ever is; a man near the ball gets it out so much more. */
  go: { keeps: 1, safe: 0.3, risk: 0.2, bursts: 1.2, fast: 1.16 },
  /** Sideline King. This near the line (yards) he is so much surer with a man on him, a ball so far past it is still his, and one off his hands counts only this share of how far; there he falls toward it: he keeps this much of his speed, and it takes him so much longer to turn. */
  sideline: { puts: 3, toes: 4.5, near: 7.5, out: 1.8, sure: 0.5, reach: 0.55, keeps: 0.15, drags: 0.35 },
} as const;

/** How he pressed: 1 = GO UP, 2 = RUN. */
const RUN = 2;
const UP = 1;
/** It was a catch of the kind it is for (noted as he caught it): it doesn't wait any longer. */
const came = (_: unknown, { sim }: Ctx) => !!sim.takeMemo["came"];
/** He goes up for it, or will: nobody has thrown it yet, and the passer counts on it. */
const goesUp = (pressed: number | null, sim: Ctx["sim"]) => pressed === UP || !sim.ball.air;
const cap = (which: keyof typeof REC.most, men: number) => REC.most[which][men > 1 ? 1 : 0]!;
/** Two of them where it comes down (or round him, as long as nobody has thrown it). */
const atBall = ({ sim, me }: Ctx) => {
  const at = sim.ball.air?.to === me.id ? { x: sim.ball.air.x1, y: sim.ball.air.y1 } : me;
  return sim.ents.filter((d) => d.side === "d" && d.stun <= 0 && Math.hypot(d.x - at.x, d.y - at.y) < REC.above.room).length;
};
const crowded = (ctx: Ctx) => atBall(ctx) > 1;
/** The ball is coming down in the red zone (or he is there, as long as nobody has thrown it). */
const inEnd = ({ sim, me }: Ctx) => sim.o.los + (sim.ball.air?.to === me.id ? sim.ball.air.y1 : me.y) >= REC.backline.from;
/** The ball is coming down by the sideline (or he is there, as long as nobody has thrown it). */
const byLine = ({ sim, me }: Ctx) => { const x = sim.ball.air?.to === me.id ? sim.ball.air.x1 : me.x; return Math.min(x, FIELD_W - x) < REC.sideline.near; };
/** What stands over him in gold at the moment it is for: its name. */
export const REC_SAYS: Record<string, string> = {
  "take:double": "DOUBLE MOVE", "take:spin:won": "MAKE THEM MISS", "take:go": "CATCH AND GO", "take:sideline": "SIDELINE KING", "take:backline": "BACK LINE", "take:magnet": "MAGNET HANDS",
  "take:jump": "JUMP BALL", "take:above": "ABOVE EVERYBODY",
  "shook": "SEPARATION", "take:loose": "UNCOVERABLE", "take:chains": "MOVES THE CHAINS", "take:grip": "VELCRO", "take:vise": "VISE GRIP", "take:house": "HOUSE CALL", "take:flat": "MISMATCH", "drag": "OVERSIZED",
};
/** The man on him, if anybody is. */
const onHim = ({ sim, me }: Ctx) => sim.ents.find((d) => d.side === "d" && d.man === me.id);

/** Somebody is right at him as he has it. */
const beside = ({ sim, me }: Ctx) => sim.ents.some((d) => d.side === "d" && d.stun <= 0 && Math.hypot(d.x - me.x, d.y - me.y) < 2);
/** Mismatch: the man on him is a linebacker, and he turns late. */
const slow = (worth: number, ctx: Ctx) => {
  const him = onHim(ctx), { me } = ctx;
  if (!him || !him.role.startsWith("LB") || Math.hypot(him.x - me.x, him.y - me.y) > 5) return worth;
  const v = Math.hypot(him.vx, him.vy) || 1;
  him.beat = Math.max(him.beat, REC.flat.late);
  [him.bdx, him.bdy] = [him.vx / v, him.vy / v];
  ctx.sim.takeSaid(`take:flat:${him.id}`);
  return worth + REC.flat.pays;
};

export const REC_RULES: Record<RecTake, TakeRule> = {
  double: {
    instead: true,
    fake: (x) => ({ chance: Math.min(REC.double.most, x.chance + REC.double.more), time: REC.double.time, far: REC.double.far, keep: REC.double.keep }),
    cut: (worth, ctx) => {
      const him = onHim(ctx), bit = !!him && him.jumpT > 0;
      if (bit) {
        const v = Math.hypot(ctx.me.sx - ctx.me.x, ctx.me.sy - ctx.me.y) || 1;
        him.beat = REC.double.gone;
        // (The way his man was going until now.)
        [him.bdx, him.bdy] = [(ctx.me.x - ctx.me.sx) / v, (ctx.me.y - ctx.me.sy) / v];
        ctx.sim.takeSaid(`take:double:${him.id}`);
        // (For the drawing, take-show.ts: where the other one of him runs on from, and which way.)
        Object.assign(ctx.sim.takeMemo, { twinX: ctx.me.x, twinY: ctx.me.y, twinDx: him.bdx, twinDy: him.bdy, twinSide: (him.x - ctx.me.x) * him.bdy - (him.y - ctx.me.y) * him.bdx > 0 ? -1 : 1 });
      }
      return worth + (bit ? REC.double.pays : -REC.double.plain);
    },
  },
  spin: {
    instead: true,
    move: (x, { sim, me }) => {
      if (x.kind !== "spin") return { wait: x.wait, worth: x.worth * REC.spin.others };
      const near = sim.ents.some((d) => d.side === "d" && !d.blk && d.stun <= 0 && Math.hypot(d.x - me.x, d.y - me.y) < REC.spin.near);
      if (!near) sim.takeMemo["stumbles"] = sim.t + REC.spin.stumbles;
      sim.takeSaid(near ? "take:spin" : "take:spin:none");
      return { wait: x.wait * REC.spin.wait, worth: near ? 1 : x.worth };
    },
    // (In time it is the answer to anybody, however he comes; late or early it only helps, as ever.)
    fits: (fits, x) => (x.move === "spin" && x.timed ? 2 : fits),
    // (The turn itself costs him nothing; one at nobody does.)
    run: (x, { sim }) => ({ ...x, sp: x.sp * (sim.t < (sim.takeMemo["stumbles"] ?? -1) ? REC.spin.slow : sim.spinT > 0 ? REC.spin.free : 1) }),
    beaten: (x, { sim }) => (x.move !== "spin" ? x : (sim.takeSaid("take:spin:won"), { stun: x.stun + 0.2, keep: 1, stumble: 0 })),
  },
  go: {
    instead: true,
    catching: (x) => ({ ...x, jump: x.jump - (x.pressed === RUN ? REC.go.risk : 0) }),
    kept: (keep, { sim }) => {
      if (sim.grabKind !== RUN) return keep;
      sim.takeSaid("take:go");
      sim.takeMemo["bursts"] = sim.t + REC.go.bursts;
      return Math.max(keep, REC.go.keeps);
    },
    down: (secs, { sim }) => (sim.grabKind === RUN ? secs * REC.go.safe : secs),
    run: (x, { sim }) => (sim.t < (sim.takeMemo["bursts"] ?? -1) ? { ...x, sp: x.sp * REC.go.fast } : x),
  },
  sideline: {
    instead: true,
    moment: came,
    most: (most, { men }, ctx) => (byLine(ctx) ? cap("sideline", men) : most),
    edge: REC.sideline.out,
    toes: { side: REC.sideline.toes },
    // (Up to so many yards nearer to the line, and never on it: what goes over is the passer's miss.)
    puts: (x, y) => {
      const left = x < FIELD_W / 2, far = left ? x : FIELD_W - x, on = far < REC.sideline.near ? Math.max(0, Math.min(far - 0.3, REC.sideline.puts)) : 0;
      return [left ? x - on : x + on, y];
    },
    miss: (off, ctx) => (byLine(ctx) ? off * REC.sideline.reach : off),
    catching: (x, ctx) => ({ ...x, jump: x.jump + (byLine(ctx) ? REC.sideline.sure : 0) }),
    kept: (keep, ctx) => {
      if (!byLine(ctx)) return keep;
      ctx.sim.takeSaid("take:sideline");
      ctx.sim.takeMemo["came"] = 1;
      return Math.min(keep, REC.sideline.keeps);
    },
    down: (secs, ctx) => (byLine(ctx) ? secs + REC.sideline.drags : secs),
  },
  backline: {
    instead: true,
    moment: came,
    back: REC.backline.back,
    toes: { back: REC.backline.toes },
    puts: (x, y, { sim }) => {
      const far = 110 - sim.o.los - y;
      return [x, far <= 10 ? y + Math.max(0, Math.min(far - 0.4, REC.backline.puts)) : y];
    },
    miss: (off, ctx) => (inEnd(ctx) ? off * REC.backline.reach : off),
    most: (most, { men }, ctx) => (inEnd(ctx) ? cap("backline", men) : most),
    catching: (x, ctx) => ({ ...x, jump: x.jump + (inEnd(ctx) ? REC.backline.sure : 0) }),
    kept: (keep, ctx) => {
      if (inEnd(ctx)) ctx.sim.takeSaid("take:backline"), (ctx.sim.takeMemo["came"] = 1);
      return keep;
    },
  },
  magnet: {
    instead: true,
    miss: (off, { sim }) => (off > REC.magnet.as && off <= REC.magnet.pull ? ((sim.takeMemo["stuck"] = 1), REC.magnet.as) : off),
    most: (_, { men }) => cap("magnet", men),
    kept: (_, { sim }) => (sim.takeMemo["stuck"] && sim.takeSaid("take:magnet"), REC.magnet.keeps),
    down: (secs) => secs + REC.magnet.stops,
  },
  jump: {
    instead: true,
    catching: (x, { sim }) => {
      if (sim.ball.air) sim.takeMemo["jump"] = 0;
      return goesUp(x.pressed, sim) ? { ...x, jump: x.jump + REC.jump.sure } : x;
    },
    // (Only asked with a man on the ball: then it is one he took off him.)
    kept: (keep, { sim }) => (sim.takeMemo["jump"] && sim.takeSaid("take:jump"), keep),
    most: (most, { men, pressed }, { sim }) => {
      if (!goesUp(pressed, sim)) return most;
      if (sim.ball.air) sim.takeMemo["jump"] = 1;
      return cap("jump", men);
    },
  },
  above: {
    instead: true,
    moment: came,
    miss: (off, ctx) => (ctx.sim.grabKind === UP && crowded(ctx) ? off * REC.above.reach : off),
    catching: (x, { sim, me }) => {
      const up = crowded({ sim, me }) && goesUp(x.pressed, sim);
      if (sim.ball.air) sim.takeMemo["above"] = up ? 1 : 0;
      return up ? { ...x, help: 0, jump: x.jump + REC.above.sure } : x;
    },
    most: (most, { pressed }, ctx) => (crowded(ctx) && goesUp(pressed, ctx.sim) ? cap("above", 2) : most),
    kept: (keep, { sim }) => (sim.takeMemo["above"] ? (sim.takeSaid("take:above"), (sim.takeMemo["came"] = 1), REC.above.keeps) : keep),
    down: (secs, { sim }) => (sim.takeMemo["above"] ? secs + REC.above.down : secs),
  },
  // Separation: his edge is the one he has always had with it. Only the picture is new, and it comes when the break is won (the engine's own `shook:`).
  gap: {},
  loose: { instead: true, loose: REC.loose.late },
  chains: { instead: true, moment: (_, { sim }) => !!sim.takeMemo["past"], past: REC.chains.short, tackle: (p, _, { sim }) => (sim.takeMemo["past"] ? p * REC.chains.held : p) },
  grip: {
    instead: true,
    moment: came,
    catching: (x, { sim }) => {
      if (sim.ball.air) sim.takeMemo["held"] = 0;
      return { ...x, help: x.help * REC.grip.help, jump: x.jump + REC.grip.sure };
    },
    most: (_, { men }, { sim }) => (sim.ball.air && (sim.takeMemo["held"] = 1), cap("grip", men)),
    kept: (keep, { sim }) => (sim.takeMemo["held"] && ((sim.takeMemo["came"] = 1), sim.takeSaid("take:grip")), Math.min(keep, REC.grip.keeps)),
  },
  house: {
    instead: true,
    moment: (_, { sim }) => !!sim.takeMemo["home"],
    kept: (keep, { sim }) => ((sim.takeMemo["ran"] = sim.t), keep),
    run: (x, { sim, me }) => {
      if (sim.t - (sim.takeMemo["ran"] ?? sim.t) < REC.house.from || sim.ents.some((d) => d.side === "d" && d.stun <= 0 && !d.blk && d.y > me.y - 0.3 && Math.abs(d.x - me.x) < 6 + (d.y - me.y) * 1.5)) return x;
      if (!sim.takeMemo["home"] && sim.o.los + me.y < 92) (sim.takeMemo["home"] = 1), sim.takeSaid("take:house");
      return { ...x, sp: x.sp * REC.house.fast };
    },
  },
  flat: {
    instead: true,
    cut: (worth, ctx) => slow(worth, ctx),
    breaks: (worth, ctx) => slow(worth, ctx),
  },
  haul: { instead: true, moment: (_, { sim }) => !!sim.takeMemo["dragged"], drags: RB.freight },
  magnetOld: { miss: (off, { sim }) => ((sim.takeMemo["stuck"] = off > REC.magnet.as ? 1 : 0), off), kept: (keep, ctx) => ((ctx.sim.takeMemo["stuck"] || beside(ctx)) && ctx.sim.takeSaid("take:magnet"), keep) },
  jumpOld: { kept: (keep, ctx) => (ctx.sim.grabKind === UP && beside(ctx) && ctx.sim.takeSaid("take:jump"), keep) },
  aboveOld: { kept: (keep, ctx) => (crowded(ctx) && beside(ctx) && ctx.sim.takeSaid("take:above"), keep) },
  gripOld: { moment: came, kept: (keep, ctx) => (beside(ctx) && ((ctx.sim.takeMemo["came"] = 1), ctx.sim.takeSaid(ctx.me.p.p === "TE" ? "take:vise" : "take:grip")), keep) },
};
