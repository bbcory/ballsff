// Park online: football's ONE ON ONE for two on two pretend phones (src/lib/park/net/one-two.ts). No browser, no service.
//   bun scripts/park/one-two.ts [games=25]        every line: 0, 30, 60, 100, 150 ms each way, 3 in 100 messages lost
//   MS=150 bun scripts/park/one-two.ts 25         one line
// The thumbs are the computer's: a receiver who runs to the ball and jumps for it, a corner who stays on him and jumps too, each off
// his best moment by up to three steps. Each phone's thumb only knows what its own screen shows. Never shipped.
import { makeRng } from "@/lib/games/rng";
import { caught, pointsOf } from "@/lib/park/football/one/go";
import { PretendLine } from "@/lib/park/net/line";
import { TWO, TwoBall, TwoDuel } from "@/lib/park/net/one-two";
import { newThumb, thumbs, type Thumb } from "./one-two-thumbs";
import { L, play } from "../air/feel";

interface Phone {
  seat: 0 | 1;
  duel: TwoDuel;
  sim: TwoBall | null;
  wait: number;
  thumb: Thumb;
}
export interface TwoRun {
  /** Both phones say the game is over, and the same score. */
  over: boolean;
  same: boolean;
  /** By half: the points of each ball, and how each ended. */
  points: number[][];
  kinds: string[][];
  frames: number;
  /** The corner's phone: comparisons that were off, and how many were made; the biggest difference (yards). */
  wrong: number;
  checked: number;
  off: number;
  /** How far behind the corner's picture was (steps), summed, and in how many frames; the most. */
  behind: number;
  behindN: number;
  behindMost: number;
  /** The corner's presses: how old each was on arrival (steps), and how many were older than the rules make good. */
  ages: number[];
  old: number;
  /** Balls the corner's phone left before it had shown their end. */
  left: number;
  /** Frames the receiver's game stood because the friend wasn't heard. */
  stood: number;
  sent: number;
  bytes: number;
  /** Balls on which the corner pressed, and of those how many would have ended otherwise had his press counted exactly when and where his own screen showed it. */
  fought: number;
  other: number;
  /** How often the receiver's phone played a ball again for a press, and how often that changed an end its screen had shown. */
  again: number;
  undone: number;
}
/** The same ball with the corner's presses done on the step his own screen showed, not when they arrived: how it ends. */
function own(s: TwoBall): string {
  const b = new TwoBall({ off: L[0]!, def: L[1]!, play }, s.spec, "copy");
  b.rows = s.rows;
  b.cp = s.log.map(([, kind, seen], i) => [i + 1, seen, kind, 0]);
  b.snap();
  for (let i = 0; i < s.rows.length + 9 && b.done < s.rows.length; i++) b.step();
  return b.end?.kind ?? "none";
}

export function playTwo(o: { seed: number; ms: number; lost: number; most?: number; /** Called every frame with both phones. */ each?: (phones: Phone[], now: number) => void; /** Whose line `cut` takes away (left out: the friend's). */ who?: 0 | 1; /** From this frame to that one phone 1 hears and reaches nobody. */ cut?: [number, number] }): TwoRun {
  const line = new PretendLine(makeRng(o.seed * 131 + 7), { ms: o.ms, lost: o.lost, joinMs: 0 });
  let now = 0, n = o.seed * 1000;
  const phones: Phone[] = ([0, 1] as const).map((seat) => {
    const wire = line.wire(seat);
    const duel = new TwoDuel(seat, wire, "one", { off: L[0]!, def: L[1]!, play }, () => now, () => ++n);
    wire.join("one", (m) => duel.hear(m));
    return { seat, duel, sim: null, wait: 0, thumb: newThumb(((r) => () => r.next())(makeRng(o.seed * 17 + seat + 1))) };
  });
  const out: TwoRun = { over: false, same: false, points: [[], []], kinds: [[], []], frames: 0, wrong: 0, checked: 0, off: 0, behind: 0, behindN: 0, behindMost: 0, ages: [], old: 0, left: 0, stood: 0, sent: 0, bytes: 0, fought: 0, other: 0, again: 0, undone: 0 };
  const seen = new Set<TwoBall>();
  let after = 0;
  const tally = (s: TwoBall) => {
    if (seen.has(s)) return;
    seen.add(s);
    if (s.part === "host") out.ages.push(...s.ages), (out.old += s.old);
    if (s.part === "host") (out.again += s.replays), (out.undone += s.undone);
    if (s.part === "host" && s.log.length && s.end && !TWO.back) out.fought++, (out.other += own(s) === s.end.kind ? 0 : 1);
    if (s.part === "copy") (out.wrong += s.wrong), (out.off = Math.max(out.off, s.off)), (out.left += s.unseen ? 1 : 0), (out.checked += Math.floor(s.done / 30));
  };
  for (let f = 0; f < (o.most ?? 60 * 240); f++) {
    now += 1000 / 60;
    if (o.cut) line.cut(o.who ?? 1, f >= o.cut[0] && f < o.cut[1]);
    line.advance(now);
    for (const p of phones) {
      if (!p.sim) p.duel.next(), (p.sim = p.duel.make());
      const s = p.sim;
      if (s.phase === "pre" && ++p.wait > 15) s.snap();
      thumbs(p.thumb, s);
      const was = s.rows.length;
      s.step();
      if (s.part === "host" && s.phase === "live" && s.rows.length === was) out.stood++;
      if (s.end) p.duel.ended(s);
      if (((s.end && s.ready) || p.duel.wants(s)) && p.duel.next()) tally(s), (p.sim = p.duel.make()), (p.wait = 0);
      p.duel.tick();
    }
    const [a, b] = [phones[0]!.sim, phones[1]!.sim];
    const [host, copy] = a?.part === "host" ? [a, b] : [b, a];
    if (host?.part === "host" && copy?.part === "copy" && host.key === copy.key && host.phase === "live" && !host.end) {
      const d = host.rows.length - copy.done;
      (out.behind += d), out.behindN++, (out.behindMost = Math.max(out.behindMost, d));
    }
    o.each?.(phones, now);
    out.frames = f + 1;
    if (phones.every((p) => p.duel.over) && ++after > 180) break;
  }
  for (const p of phones) if (p.sim) tally(p.sim);
  const [d0, d1] = [phones[0]!.duel, phones[1]!.duel];
  out.over = d0.over && d1.over;
  out.same = JSON.stringify(d0.goes) === JSON.stringify(d1.goes);
  for (const h of [0, 1] as const) (out.points[h] = d0.goes[h].balls.map(pointsOf)), (out.kinds[h] = d0.goes[h].balls.map((x) => (caught(x) ? (x.td ? "td" : "caught") : x.kind)));
  out.sent = line.sent;
  out.bytes = line.bytes;
  return out;
}

if (import.meta.main) {
  if (process.env["BACK"]) TWO.back = Number(process.env["BACK"]);
  const games = Number(process.argv[2] ?? 25), lines = process.env["MS"] ? [Number(process.env["MS"])] : [0, 30, 60, 100, 150];
  const base = new Map<number, string[]>();
  for (const ms of lines) {
    let balls = 0, got = 0, pts = 0, td = 0, wrong = 0, checked = 0, off = 0, behind = 0, behindN = 0, most = 0, old = 0, left = 0, stood = 0, notOver = 0, notSame = 0, differ = 0, secs = 0, sent = 0, bytes = 0, first = 0, second = 0, fought = 0, other = 0, again = 0, undone = 0;
    const ages: number[] = [];
    for (let g = 1; g <= games; g++) {
      const r = playTwo({ seed: g, ms, lost: ms ? 0.03 : 0 });
      const kinds = [...r.kinds[0]!, ...r.kinds[1]!];
      if (!base.has(g)) base.set(g, kinds);
      else differ += kinds.filter((k, i) => k !== base.get(g)![i]).length;
      balls += kinds.length;
      got += kinds.filter((k) => k === "caught" || k === "td").length;
      td += kinds.filter((k) => k === "td").length;
      const [p0, p1] = [r.points[0]!.reduce((a, b) => a + b, 0), r.points[1]!.reduce((a, b) => a + b, 0)];
      (pts += p0 + p1), (first += p0), (second += p1);
      (wrong += r.wrong), (checked += r.checked), (off = Math.max(off, r.off)), (behind += r.behind), (behindN += r.behindN), (most = Math.max(most, r.behindMost));
      ages.push(...r.ages);
      (old += r.old), (left += r.left), (stood += r.stood), (notOver += r.over ? 0 : 1), (notSame += r.same ? 0 : 1), (secs += r.frames / 60), (sent += r.sent), (bytes += r.bytes), (fought += r.fought), (other += r.other), (again += r.again), (undone += r.undone);
    }
    ages.sort((a, b) => a - b);
    const mid = ages[Math.floor(ages.length / 2)] ?? 0, p95 = ages[Math.floor(ages.length * 0.95)] ?? 0;
    console.log(
      `${ms} ms each way: ${games} games, ${balls} balls | not finished ${notOver}, scores differ ${notSame} | caught ${got} (${((100 * got) / balls).toFixed(0)}%), touchdowns ${td}, points a ball ${(pts / balls).toFixed(2)}, first receiver ${first} second ${second}` +
        ` | ends other than with no lateness ${differ} of ${balls} | ${TWO.back ? `played again for a press ${again} times, an end the receiver had seen changed ${undone} times` : `the corner's own screen would have called it otherwise: ${other} of ${fought} balls he pressed on`} | corner's picture behind ${((behind / behindN) * 16.7).toFixed(0)} ms (most ${(most * 16.7).toFixed(0)}) | corner's presses ${ages.length}: age ${mid} steps middle, ${p95} at 95%, older than 18: ${old}` +
        ` | comparisons off ${wrong} of ${checked} (most ${off.toExponential(1)} yd) | balls whose end the corner never saw ${left} | stood ${stood} frames | ${(secs / games).toFixed(0)} s a game, ${(sent / secs).toFixed(0)} messages a second, ${(bytes / sent).toFixed(0)} bytes each`,
    );
  }
}
