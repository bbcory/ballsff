/**
 * The receiver's takeovers (wide receiver, tight end): each does one thing in its own moment, and it costs him something every time. BB Players/TAKEOVERS-RECEIVER.md.
 * All of them are `instead`: what they were before was badges counted twice, on every ball.
 */
import type { Ctx, TakeRule } from "./rule";

export type RecTake = "double" | "spin";

export const REC_IDS: Record<string, RecTake> = { "hot.route": "double", "hot.yac": "spin" };
export const REC_LINES: Record<RecTake, string> = {
  double: "Head fake first: he bites hard, and your next cut leaves him. The fake costs you speed",
  spin: "Your spin keeps full speed, again and again. Spin at nobody and you stumble",
};

export const REC = {
  /** Double Move. He goes for the fake more often, for longer and farther; it is a real stop. A cut while he is still going for it leaves him: he runs on the old way for `gone` seconds. Any other cut is worth less. */
  double: { more: 0.28, most: 0.88, time: 1.3, far: 0.95, keep: 0.5, pays: 1, gone: 1.1, plain: 0.6 },
  /** Make Them Miss. A spin takes nothing off his speed and is as good the second time; his other moves are worth less. With nobody this near (yards) it turns him into a stumble (seconds, share of his speed). */
  spin: { free: 1.25, wait: 0.7, others: 0.6, near: 3.4, stumbles: 0.7, slow: 0.55 },
} as const;

/** The man on him, if anybody is. */
const onHim = ({ sim, me }: Ctx) => sim.ents.find((d) => d.side === "d" && d.man === me.id);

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
};
