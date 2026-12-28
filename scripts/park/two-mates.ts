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
import { hand } from "./two-mates-thumbs";

interface Phone {
  seat: 0 | 1;
  game: MateDrive;
  sim: MateDown | null;
  wait: number;
  of: MateDown | null;
  leg: number;
  up: boolean;
  gone?: boolean;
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
export function playMates(o: { seed: number; ms: number; lost: number; /** Whose phone `away` puts away (left out: the friend's). */ who?: 0 | 1; most?: number; how?: "good" | "still" | "slow"; /** From this frame to that the friend's phone is put away. */ away?: [number, number]; /** From this frame to that the line is down for these seats, and nobody knows it. */ cut?: [number, number, number[]]; /** At this frame that seat's person leaves for good. */ bye?: [number, 0 | 1]; each?: (phones: Phone[], now: number) => void }): MatesRun {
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
    if (o.cut && (f === o.cut[0] || f === o.cut[1])) for (const s of o.cut[2]) line.cut(s, f === o.cut[0]);
    if (o.bye && f === o.bye[0]) phones[o.bye[1]]!.game.bye(), (phones[o.bye[1]]!.gone = true);
    if (o.away) phones[o.who ?? 1]!.game.away = f >= o.away[0] && f < o.away[1];
    for (const p of phones) {
      if (p.gone) continue;
      p.sim ??= p.game.makes();
      const s = p.sim!;
      if (s.phase === "pre" && ++p.wait > 15) s.snap();
      hand(p, s, o.how);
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
    if ((!o.cut || f > o.cut[1]) && phones.every((p) => p.gone || p.game.drive.over) && ++after > 240) break;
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
