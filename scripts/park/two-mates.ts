// Park online: football's TWO ON TWO for two friends on two pretend phones (src/lib/park/net/two-mates.ts). No browser, no service.
//   bun scripts/park/two-mates.ts [ms=100] [seed=3]
// The thumbs are the computer's, the same on both phones: along the way that is drawn for him, to the ball when it is his, up the
// field with it. Each phone's thumb only knows what its own screen shows. Never shipped.
import { makeRng } from "@/lib/games/rng";
import { setParkField } from "@/lib/park/field";
import { PretendLine } from "@/lib/park/net/line";
import { MateDown, MateDrive } from "@/lib/park/net/two-mates";
import type { Drive } from "@/lib/park/football/two/drive";
import { L, play } from "../air/feel";

interface Phone {
  seat: 0 | 1;
  game: MateDrive;
  sim: MateDown | null;
  wait: number;
  of: MateDown | null;
  leg: number;
  up: boolean;
}
export interface MatesRun {
  /** A drive came to its end on both phones, and they say the same of it. */
  over: boolean;
  same: boolean;
  drive: [Drive, Drive];
  downs: number;
  frames: number;
  /** The friend's phone: comparisons that were off, how many were made, the biggest difference (yards). */
  wrong: number;
  checked: number;
  off: number;
  /** How far behind the friend's picture was (steps): on average, and the most. */
  behind: number;
  behindMost: number;
  /** The friend's presses: how old each was on arrival (steps); how many were older than the rules make good. */
  ages: number[];
  old: number;
  /** Downs the friend's phone left before it had shown their end; downs played again on the first phone, and ends that changed. */
  left: number;
  again: number;
  undone: number;
  /** Steps in which the friend's stick was not at rest, on the first phone; downs that went to the friend's man. */
  steered: number;
  his: number;
}
/** One phone's thumb for one picture. (The test page's computer thumbs use it too.) */
export function hand(p: { of: MateDown | null; leg: number; up: boolean }, s: MateDown) {
  if (p.of !== s) [p.of, p.leg, p.up] = [s, 0, false];
  const m = s.me, b = s.free.ball;
  if (s.phase !== "live") return;
  if (s.carry && !s.carry.over && s.wr === m) return s.thumb(m.x < 3 ? 0.3 : m.x > 50 ? -0.3 : 0, 1);
  if (s.flying && b && s.wr === m) {
    const left = b.aim.t - s.free.t, dx = b.aim.x - m.x, dy = b.aim.y - 0.3 - m.y, d = Math.hypot(dx, dy), go = Math.min(1, d / Math.max(0.1, left) / m.top + 0.03);
    if (!m.leap) s.thumb(d < 0.12 ? 0 : (dx / d) * go, d < 0.12 ? 0 : (dy / d) * go);
    if (!p.up && left <= 0.27 && b.aim.z > m.tall * 0.86) (p.up = true), s.press("jump");
    return;
  }
  if (s.end || !s.gone0) return s.thumb(0, s.end ? 0 : 0.4);
  const way = s.ways.you, to = way[Math.min(p.leg + 1, way.length - 1)]!, d = Math.hypot(to[0] - m.x, to[1] - m.y);
  if (p.leg < way.length - 1 && d < 1) p.leg++;
  s.thumb(p.leg < way.length - 1 ? (to[0] - m.x) / (d || 1) : 0, p.leg < way.length - 1 ? (to[1] - m.y) / (d || 1) : 0.25);
}
export function playMates(o: { seed: number; ms: number; lost: number; most?: number; each?: (phones: Phone[], now: number) => void }): MatesRun {
  setParkField("lot");
  const line = new PretendLine(makeRng(o.seed * 131 + 7), { ms: o.ms, lost: o.lost, joinMs: 0 });
  let now = 0, n = o.seed * 1000;
  const phones: Phone[] = ([0, 1] as const).map((seat) => {
    const wire = line.wire(seat);
    const game = new MateDrive(seat, wire, "two", { off: L[0]!, def: L[1]!, play }, () => now, () => ++n);
    wire.join("two", (m) => game.hear(m));
    return { seat, game, sim: null, wait: 0, of: null, leg: 0, up: false };
  });
  const out: MatesRun = { over: false, same: false, drive: [phones[0]!.game.drive, phones[1]!.game.drive], downs: 0, frames: 0, wrong: 0, checked: 0, off: 0, behind: 0, behindMost: 0, ages: [], old: 0, left: 0, again: 0, undone: 0, steered: 0, his: 0 };
  const seen = new Set<MateDown>();
  let after = 0, behind = 0, behindN = 0;
  const tally = (s: MateDown) => {
    if (seen.has(s)) return;
    seen.add(s);
    if (s.part === "host") out.downs++, out.ages.push(...s.ages), (out.old += s.old), (out.again += s.replays), (out.undone += s.undone), (out.steered += s.rows.filter((r) => r[2] || r[3]).length), (out.his += s.wr === s.pal && s.end ? 1 : 0);
    if (s.part === "copy") (out.wrong += s.wrong), (out.off = Math.max(out.off, s.off)), (out.left += s.unseen ? 1 : 0), (out.checked += Math.floor(s.done / 30));
  };
  for (let f = 0; f < (o.most ?? 60 * 180); f++) {
    now += 1000 / 60;
    line.advance(now);
    for (const p of phones) {
      p.sim ??= p.game.makes();
      const s = p.sim!;
      if (s.phase === "pre" && ++p.wait > 15) s.snap();
      hand(p, s);
      s.step();
      if (s.end) p.game.ended(s);
      if ((s.end && s.ready) || p.game.wants(s)) {
        const next = p.game.makes();
        if (next) tally(s), (p.sim = next), (p.wait = 0);
      }
      p.game.tick();
    }
    const [a, b] = [phones[0]!.sim, phones[1]!.sim];
    if (a?.part === "host" && b?.part === "copy" && a.key === b.key && a.phase === "live" && !a.end) {
      const d = a.rows.length - b.done;
      (behind += d), behindN++, (out.behindMost = Math.max(out.behindMost, d));
    }
    o.each?.(phones, now);
    out.frames = f + 1;
    if (phones.every((p) => p.game.drive.over) && ++after > 240) break;
  }
  for (const p of phones) if (p.sim) tally(p.sim);
  setParkField(null);
  const [d0, d1] = [phones[0]!.game.drive, phones[1]!.game.drive];
  out.drive = [d0, d1];
  out.over = !!d0.over && !!d1.over;
  out.same = JSON.stringify(d0) === JSON.stringify(d1);
  out.behind = behind / Math.max(1, behindN);
  return out;
}

if (import.meta.main) {
  const r = playMates({ seed: Number(process.argv[3] ?? 3), ms: Number(process.argv[2] ?? 100), lost: 0.03 });
  console.log(JSON.stringify({ ...r, ages: `${r.ages.length} presses, oldest ${Math.max(0, ...r.ages)} steps` }));
}
