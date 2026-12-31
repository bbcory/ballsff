/**
 * The kicking team after the kick (KICKING-BUILD.md): on a punt the two outside men run from the snap on and are at him as he catches it, the others follow in their lanes; on a kickoff nobody moves until
 * it comes down. Near him they break down, close the ring and leave him nowhere to go; one of them gets him, just where and when the game says his run back ends. Pure movement of stand-ins (as
 * kick-return.ts, which calls this for the men who cover): nothing is decided here.
 */
export interface CoverMan { id: string; side: string; x: number; y: number }
export interface CoverPlan {
  /** Each man's lane: where he lined up. */
  lane: Record<string, number>;
  /** The side the man back cuts to (0: not yet). */
  cut: number;
  /** Who gets him, and who is there with him. Empty: nobody can be there in time. */
  last: string[];
  /** The blocker each has on him (blocker: cover man). */
  his: Record<string, string>;
}
export interface CoverKick { kind: "punt" | "ko"; fair: boolean; touchback: boolean; td: boolean }
/** `gone`: seconds since the foot (from the snap on less than nothing). `air`: how long it flies. `late`: seconds since it came down. `runs`, `pace`: how long he runs back, and how fast. */
export interface CoverAt { gone: number; air: number; late: number; dt: number; runs: number; pace: number; /** How long he stands with it before he runs. */ stands?: number }

/** They leave with the snap, this long before the foot (seconds). */
export const SNAP = 0.95;
/** Nobody runs faster than this, and the outside men are this near when he catches it (yards). */
export const FASTEST = 11, NEAR = 8;
/** Where they stop running and get low: in front of him, on their feet, ready for either side. */
export const RING = 3.2;
/** How near the one who gets him is when it happens: the tackle takes it from there. */
export const HANDS_ON = 1.25;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const BACK = "R";
export const covers = (m: CoverMan) => m.side === "o" && m.id !== "K" && m.id !== "H";

function go(m: CoverMan, x: number, y: number, v: number, dt: number) {
  const dx = x - m.x, dy = y - m.y, far = Math.hypot(dx, dy);
  if (far < 0.03 || dt <= 0) return;
  const s = Math.min(far, v * dt);
  (m.x += (dx / far) * s), (m.y += (dy / far) * s);
}
/** Where his run ends, once he has cut: `end` is where he caught it. (He runs back toward the kicker: y falls.) */
export const runsTo = (end: { x: number; y: number }, plan: Pick<CoverPlan, "cut">, at: Pick<CoverAt, "runs" | "pace">) => ({ x: end.x + plan.cut * 5, y: end.y - at.runs * at.pace });

/** One instant of all who cover. The man back has been moved already. */
export function coverStep(men: readonly CoverMan[], plan: CoverPlan, kick: CoverKick, end: { x: number; y: number }, at: CoverAt): void {
  const back = men.find((m) => m.id === BACK), all = men.filter(covers);
  if (!back || !all.length) return;
  const down = at.gone >= at.air, brought = down && !kick.fair && !kick.touchback, wide = [...all].sort((a, b) => plan.lane[a.id]! - plan.lane[b.id]!);
  // The two outside men: on a punt nobody else may leave before the foot.
  const gunner = (m: CoverMan) => kick.kind === "punt" && (m === wide[0] || m === wide.at(-1));
  if (brought && !kick.td && plan.cut && !plan.last.length) {
    // He has cut: who can be in his way where it ends? The nearest one gets him, the next one is there too, if he can.
    const to = runsTo(end, plan, at), left = at.runs + (at.stands ?? 0) - at.late, able = all.map((m) => ({ id: m.id, far: Math.hypot(m.x - to.x, m.y - (to.y - HANDS_ON)) })).filter((m) => m.far <= FASTEST * left + 0.4).sort((a, b) => a.far - b.far);
    plan.last = able.slice(0, 2).map((m) => m.id);
  }
  for (const m of all) {
    const lane = plan.lane[m.id]!, gap = Math.hypot(m.x - back.x, m.y - back.y);
    if (kick.kind === "ko" ? at.late <= 0 : at.gone < (gunner(m) ? -SNAP : 0)) continue;
    const nth = plan.last.indexOf(m.id);
    if (brought && !kick.td && nth >= 0) {
      // In his way, nearer and nearer, and at him just when it ends: the first in front of him (he gives ground, low, as the other comes), the second at his open side.
      const left = Math.max(at.runs + (at.stands ?? 0) - at.late, at.dt || 1 / 60), [x, y] = nth ? [back.x - plan.cut * (HANDS_ON + 3 * left), back.y - 1.5 * left] : [back.x, back.y - HANDS_ON - 4.5 * left];
      go(m, x, y, FASTEST, at.dt);
      continue;
    }
    // Down his lane, turning in only when he is near. In the air the outside men run just so fast that they are there with it.
    const near = clamp(1 - Math.abs(back.y - m.y) / 16, 0, 1), aim = lane + (back.x + (lane - back.x) * 0.3 - lane) * near * near * (3 - 2 * near), keep = kick.fair || kick.touchback || !down ? NEAR - 4.5 : kick.td ? 2.6 : RING;
    if (gap <= keep) {
      // (Low, and he keeps the ring: a step back for every step he takes at him.)
      if (brought && gap < keep - 0.4) go(m, m.x + (m.x - back.x), m.y + (m.y - back.y), 3.2, at.dt);
      continue;
    }
    const block = Object.entries(plan.his).some(([b, c]) => c === m.id && men.some((o) => o.id === b && Math.hypot(o.x - m.x, o.y - m.y) < 1.6));
    const flies = at.air - at.gone, wants = gunner(m) && flies > 0.05 ? clamp((Math.hypot(end.x - m.x, end.y - m.y) - NEAR) / flies, 5.5, FASTEST) : 8.6;
    // (An outside man has a long way across, too: straight at the place it comes down, from the first step.)
    if (gunner(m) && !down) {
      go(m, end.x + (lane - end.x) * 0.12, end.y - 1, wants, at.dt);
      continue;
    }
    // (From a run down to short steps over the last three yards.)
    go(m, aim, back.y, (block && !gunner(m) ? 3 : wants) * clamp((gap - keep) / 3 + 0.25, 0.25, 1), at.dt);
  }
}
/** Who gets low just now, each once: they were running and are at the ring. (Stage: `tkReady`.) */
export function breaksDown(men: readonly CoverMan[], told: Set<string>, brought: boolean): string[] {
  const back = men.find((m) => m.id === BACK);
  if (!back || !brought) return [];
  return men.filter((m) => covers(m) && !told.has(m.id) && Math.hypot(m.x - back.x, m.y - back.y) < RING + 1.2).map((m) => (told.add(m.id), m.id));
}
