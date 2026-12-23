/**
 * Checks the builder tables and prints what each position's `scale` should be so the same pool buys the same
 * quality of player everywhere: the best build money can buy (greedy, at the body that suits it) lands on TARGET.
 * `bun src/lib/career/nfl/engine/scripts/tune.ts`
 */
import { OVR_WEIGHTS, weightedAvg } from "@/lib/rebuild/positions";
import type { Body, Build } from "../../../contract";
import { POOL, SPECS, floorsOf, spentOf, tables, tidy } from "../tables";

const TARGET = 95;
const T = tables();
for (const pos of Object.keys(T) as (keyof typeof T)[]) {
  const t = T[pos];
  const s = SPECS[pos];
  const w = OVR_WEIGHTS[pos] as Record<string, number>;
  /** Best overall the pool buys at this body, by always taking the cheapest overall per point. */
  const best = (body: Body, pool: number) => {
    let b: Build = tidy(t, { pos, body, ceil: {} });
    for (;;) {
      const now = spentOf(t, b);
      let pick: Build | null = null;
      let rate = 0;
      for (const k of Object.keys(w)) {
        if ((b.ceil[k] as number) >= t.max(k, body)) continue;
        const n = tidy(t, { ...b, ceil: { ...b.ceil, [k]: (b.ceil[k] as number) + 1 } });
        const c = spentOf(t, n) - now;
        if (now + c > pool) continue;
        const r = (weightedAvg(pos, n.ceil) - weightedAvg(pos, b.ceil)) / Math.max(0.01, c);
        if (r > rate) [rate, pick] = [r, n];
      }
      if (!pick) return weightedAvg(pos, b.ceil);
      b = pick;
    }
  };
  let top = 0;
  let at: Body | null = null;
  for (let ht = s.height[0]; ht <= s.height[1]; ht += 1) for (const f of [0, 0.5, 1]) {
    const [lo, hi] = t.weight(ht);
    const [a0, a1] = t.arm(ht);
    const body: Body = { ht, wt: Math.round(lo + (hi - lo) * f), arm: (a0 + a1) / 2, hand: "right" };
    const v = best(body, POOL);
    if (v > top) [top, at] = [v, body];
  }
  // The pool that would have hit the target at that body: scale = that / POOL.
  let [lo, hi] = [100, 20000];
  for (let i = 0; i < 24; i++) {
    const m = (lo + hi) / 2;
    if (best(at as Body, m) >= TARGET) hi = m;
    else lo = m;
  }
  console.log(`${pos.padEnd(5)} best ${top.toFixed(1)} at ${at?.ht}in ${at?.wt}lb  scale should be ${(s.scale * POOL / hi).toFixed(3)} (now ${s.scale})`);
  for (const st of t.starters) {
    const fl = floorsOf(t, st.build);
    const hs = t.start(st.build, 18);
    console.log(`   ${st.name.padEnd(22)} ${st.build.body.ht}in ${st.build.body.wt}lb  ceiling ${t.overall(st.build.ceil)}  at 18: ${t.overall(hs)}  at 22: ${t.overall(t.start(st.build, 22))}  spent ${spentOf(t, st.build)}  "${t.archetype(st.build).name}"  like ${t.like(st.build).join(", ")}`);
    void fl;
  }
}
