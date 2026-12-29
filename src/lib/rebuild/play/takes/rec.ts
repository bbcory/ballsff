/**
 * The receiver's takeovers (wide receiver, tight end): each does one thing in its own moment, and it costs him something every time. BB Players/TAKEOVERS-RECEIVER.md.
 * All of them are `instead`: what they were before was badges counted twice, on every ball.
 */
import type { Ctx, TakeRule } from "./rule";

export type RecTake = "double";

export const REC_IDS: Record<string, RecTake> = { "hot.route": "double" };
export const REC_LINES: Record<RecTake, string> = {
  double: "Head fake first: he bites hard, and your next cut leaves him. The fake costs you speed",
};

export const REC = {
  /** Double Move. He goes for the fake more often, for longer and farther; it is a real stop. A cut while he is still going for it leaves him: he runs on the old way for `gone` seconds. Any other cut is worth less. */
  double: { more: 0.28, most: 0.88, time: 1.3, far: 0.95, keep: 0.5, pays: 1, gone: 1.1, plain: 0.6 },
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
};
