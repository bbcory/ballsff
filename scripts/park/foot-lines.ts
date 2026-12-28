// Park online, football with a friend on a bad line: the Lot duel, two on two, five on five, on two pretend phones. No browser, no service.
//   bun scripts/park/foot-lines.ts <lot|mates|five> [lines|breaks]
// Delay is each way, a fifth of it uneven; lost = never arrives. "shown" is from the friend's thumb moving to his own screen showing
// his man doing it; "stall" the longest his picture stood still in a play while nothing was wrong on purpose.
import { makeRng } from "@/lib/games/rng";
import { setParkField } from "@/lib/park/field";
import { crew } from "@/lib/park/football/people";
import { LotDoor } from "@/lib/park/football/lot/door";
import { OwnLead } from "@/lib/park/net/own-lead";
import { aheadPlay } from "@/lib/park/net/own-lead-games";
import { FootCopy, FootGame, footCall, footKit, footSnap, footTry } from "@/lib/park/net/foot-kit";
import { PretendLine } from "@/lib/park/net/line";
import { TwoBall, TwoDuel } from "@/lib/park/net/one-two";
import { MateDown, MateDrive } from "@/lib/park/net/two-mates";
import { ParkPhone } from "@/lib/park/net/phone";
import { newThumb, thumbs } from "./one-two-thumbs";
import { hand } from "./two-mates-thumbs";
import { L, play } from "../air/feel";
/* eslint-disable @typescript-eslint/no-explicit-any */

/** What happens to the line or a phone, in seconds from the start. */
interface Trouble {
  name: string;
  /** The friend's phone reaches nobody. */
  cut?: [number, number];
  /** That phone is locked: its page does not run. */
  lock?: [seat: 0 | 1, from: number, to: number];
  /** That person leaves for good. */
  leave?: [seat: 0 | 1, at: number];
  /** The friend's phone only starts then. */
  late?: number;
}
const CLEAN: Trouble = { name: "clean" };
const BREAKS: Trouble[] = [
  { name: "3 s break", cut: [15, 18] },
  { name: "12 s break", cut: [15, 27] },
  { name: "friend locked 10 s", lock: [1, 15, 25] },
  { name: "maker locked 10 s", lock: [0, 15, 25] },
  { name: "friend locked 40 s", lock: [1, 15, 55] },
  { name: "friend leaves", leave: [1, 20] },
  { name: "maker leaves", leave: [0, 20] },
  { name: "friend 30 s late", late: 30 },
];

interface Out {
  end: string;
  same: string;
  secs: number;
  shown: number[];
  stall: number;
  note: string;
}
const F = 1000 / 60;
const pct = (a: number[], q: number) => (a.length ? Math.round(a.sort((x, y) => x - y)[Math.floor((a.length - 1) * q)]!) : -1);

/** The stick on the friend's phone, by when it was said: how long until his screen plays it. */
function stickClock(out: Out) {
  const said: { at: number; v: string; seen?: boolean }[] = [];
  return {
    say(now: number, v: string) {
      if (said.at(-1)?.v !== v) said.push({ at: now, v });
    },
    show(now: number, v: string) {
      for (let i = said.length - 1; i >= 0; i--)
        if (said[i]!.v === v) {
          if (!said[i]!.seen) (said[i]!.seen = true), out.shown.push(now - said[i]!.at);
          return;
        }
    },
  };
}
function stallClock(out: Out) {
  let last = -1, key: unknown = null, still = 0;
  return (live: boolean, k: unknown, n: number) => {
    if (!live || k !== key || n !== last) still = 0;
    else still++;
    [key, last] = [k, n];
    out.stall = Math.max(out.stall, still * F);
  };
}

/** The duel and two on two: each phone steps its own ball once a picture. */
function small(which: "lot" | "mates", seed: number, ms: number, lost: number, t: Trouble): Out {
  if (which === "mates") setParkField("lot");
  const line = new PretendLine(makeRng(seed * 131 + 7), { ms, lost, joinMs: 0 });
  let now = 0, n = seed * 1000;
  const out: Out = { end: "", same: "", secs: 0, shown: [], stall: 0, note: "" };
  const clock = stickClock(out), stall = stallClock(out);
  const make = (seat: 0 | 1) => {
    const wire = line.wire(seat);
    const setup = { off: L[0]!, def: L[1]!, play };
    const game: any = which === "lot" ? new TwoDuel(seat, wire, "g", setup, () => now, () => ++n) : new MateDrive(seat, wire, "g", setup, () => now, () => ++n);
    wire.join("g", (m) => game.hear(m));
    return { seat, game, sim: null as any, wait: 0, thumb: newThumb(((r) => () => r.next())(makeRng(seed * 17 + seat + 1))), of: null as any, leg: 0, up: false, gone: false };
  };
  const phones = [make(0), t.late ? null : make(1)];
  const isOver = (p: any) => (which === "lot" ? p.game.over : !!p.game.drive.over);
  let after = 0, waited = 0, alone = false;
  const limit = 240;
  for (let f = 0; f < 60 * limit; f++) {
    const s = f / 60;
    now += F;
    if (t.late && s >= t.late) phones[1] ??= make(1);
    if (t.leave && s >= t.leave[1] && !phones[t.leave[0]]!.gone) {
      const p = phones[t.leave[0]]!;
      // (As the screens do: two on two says goodbye; the duel has no goodbye, the page just goes.)
      if (which === "mates") p.game.bye();
      p.gone = true;
      line.gone(p.seat);
    }
    const locked = t.lock && s >= t.lock[1] && s < t.lock[2] ? t.lock[0] : null;
    line.cut(1, (!!t.cut && s >= t.cut[0] && s < t.cut[1]) || locked === 1);
    line.cut(0, locked === 0);
    line.advance(now);
    for (const p of phones) {
      if (!p || p.gone || locked === p.seat) continue;
      if (which === "lot") {
        if (!p.sim) p.game.next(), (p.sim = p.game.make());
      } else p.sim ??= p.game.makes();
      const b = p.sim as TwoBall & MateDown;
      if (b.phase === "pre" && ++p.wait > 15) b.snap();
      if (which === "lot") thumbs(p.thumb, b);
      else hand(p, b);
      if (p.seat === 1 && b.part === "copy") clock.say(now, b.stick.join());
      const done = (b as any).done;
      b.step();
      if (p.seat === 1 && b.part === "copy") {
        for (let i = done; i < b.done; i++) clock.show(now, `${b.rows[i]![2]},${b.rows[i]![3]}`);
        stall(b.phase === "live" && !b.end, b.key, b.done);
      }
      if (b.end) p.game.ended(b);
      if ((b.end && b.ready) || p.game.wants(b)) {
        if (which === "lot") {
          if (p.game.next()) (p.sim = p.game.make()), (p.wait = 0);
        } else {
          const nx = p.game.makes();
          if (nx) (p.sim = nx), (p.wait = 0);
        }
      }
      p.game.tick();
      // (Told the friend went on alone: this one takes the button that is offered.)
      if (which === "mates" && p.game.view().passed) p.game.carryOn(), (out.note = "told the other went on alone");
    }
    const here = phones.filter((p): p is NonNullable<typeof p> => !!p && !p.gone);
    if (here.length < 2 && t.leave) {
      const p = here[0]!;
      if (p.game.view().waiting) waited += F;
      if (p.game.alone) alone = true;
      if (which === "lot" && waited > 60_000) break;
    }
    out.secs = s;
    if (phones[1] && here.every(isOver) && ++after > 240) break;
  }
  const here = phones.filter((p): p is NonNullable<typeof p> => !!p && !p.gone);
  out.end = here.every(isOver) ? "over" : "NOT OVER";
  const said = (p: any) => JSON.stringify(which === "lot" ? p.game.goes : p.game.drive);
  out.same = here.length < 2 ? "-" : said(here[0]) === said(here[1]) ? "same" : "APART";
  if (t.leave) out.note = `${alone ? "plays on with the computer" : `left waiting ${Math.round(waited / 1000)} s`}`;
  setParkField(null);
  return out;
}

const guest = () => ({ ...crew("Guest", 5)[4]!, id: "guest", n: "Guest" });
function five(seed: number, ms: number, lost: number, t: Trouble): Out {
  const line = new PretendLine(makeRng(seed), { ms, lost });
  const kit = () => footKit<LotDoor>((save) => (save ? LotDoor.load(save as never, undefined, guest()) : new LotDoor("night", seed, undefined, 0, undefined, undefined, false, guest())));
  const out: Out = { end: "", same: "", secs: 0, shown: [], stall: 0, note: "" };
  const clock = stickClock(out), stall = stallClock(out);
  const make = (seat: 0 | 3) => new ParkPhone({ room: "f", seat, line: [0, 3], kit: kit(), wire: line.wire(seat), begin: true });
  const phones: (ParkPhone | null)[] = [make(0), t.late ? null : make(3)];
  const doorOf = (p: ParkPhone) => (p.role === "host" && p.game ? (p.game as FootGame<LotDoor>).door : (p.copy as FootCopy<LotDoor>).door);
  const last = [-1e9, -1e9], gone = [false, false], was = [false, false];
  // The friend's own man as his phone draws him (own-lead.ts), picture by picture: how often he moves more in one than his legs carry him.
  const lead = new OwnLead();
  let thumb: [number, number] = [0, 0], drawn: { x: number; y: number; down: unknown } | null = null, pictures = 0, jumps = 0, biggest = 0;
  let now = 0, hosts = "", mended = 0, frozen = 0, apart = 0, checked = 0;
  for (let f = 0; f < 60 * 200; f++) {
    const s = f / 60;
    now += F;
    if (t.late && s >= t.late) phones[1] ??= make(3);
    if (t.leave && s >= t.leave[1] && !gone[t.leave[0]]) {
      const p = phones[t.leave[0]]!;
      p.close();
      line.gone(p.seat);
      gone[t.leave[0]] = true;
    }
    const locked = t.lock && s >= t.lock[1] && s < t.lock[2] ? t.lock[0] : null;
    line.cut(3, (!!t.cut && s >= t.cut[0] && s < t.cut[1]) || locked === 1);
    line.cut(0, locked === 0);
    line.advance(now);
    for (let i = 0; i < 2; i++) {
      const p = phones[i];
      if (!p || gone[i]) continue;
      const off = locked === i;
      if (off !== was[i]) (off ? p.away() : p.back()), (was[i] = off);
      if (off) continue;
      const pic = doorOf(p)?.picture();
      const me = i as 0 | 1;
      if (pic && now - last[i]! >= 400 && pic.turn === me) {
        const press = pic.stage === "call" ? footCall("deep", true) : pic.stage === "line" && pic.job[me] === "qb" ? footSnap() : pic.stage === "try" ? footTry(1) : null;
        if (press) p.press(press), (last[i] = now);
      }
      // A thumb that moves somewhere new twice a second.
      if (f % 30 === i * 7) {
        const k = Math.floor(f / 30) + i * 3;
        const [x, y] = [((k % 5) - 2) / 2, (((k * 3) % 7) - 3) / 3];
        p.stick(x, y);
        if (i === 1) thumb = [x, y];
        if (i === 1 && p.role !== "host") clock.say(now, `${Math.round(x * 16) / 16},${Math.round(y * 16) / 16}`);
      }
      p.tick(now);
    }
    const [a, b] = phones;
    if (b && !gone[1] && b.role !== "host") {
      const c = b.copy as any;
      if (c.core) {
        clock.show(now, c.core.sticks[1].join());
        const pic = c.core.door.picture();
        stall(pic.stage === "play" && !t.lock && !t.cut && !t.leave, 0, c.core.n);
        // How long his picture stands though the game should be going.
        if (t.lock || t.cut || t.leave) stall(pic.stage === "play", 1, c.core.n);
        frozen = Math.max(frozen, c.behind);
      }
      mended = c.mended;
      const down = c.core?.door.game.now?.down, sim = down?.sim, id = c.core?.door.game.other?.id;
      if (sim && id && sim.byId.get(id)) {
        const put = aheadPlay(lead, sim, id, thumb, c.core.sticks[1] as [number, number], now / 1000, F / 1000);
        const me = sim.byId.get(id)!, at = { x: me.x, y: me.y, down: down as unknown };
        const v = Math.hypot(me.vx, me.vy) * (F / 1000);
        put?.();
        if (drawn && drawn.down === at.down) {
          const off = Math.hypot(at.x - drawn.x, at.y - drawn.y) - v;
          pictures++;
          if (off > 1 / 3) jumps++;
          biggest = Math.max(biggest, off);
        }
        drawn = at;
      } else drawn = null;
    }
    hosts = `${phones.map((p, i) => (p && !gone[i] ? p.role : "-")).join("/")}`;
    if (a && b && !gone[0] && !gone[1] && f % 120 === 0) {
      const [x, y] = [doorOf(a)?.picture().score, doorOf(b)?.picture().score];
      if (x && y) checked++, (apart += x.join() === y.join() ? 0 : 1);
    }
    out.secs = s;
    const left = phones.filter((p, i): p is ParkPhone => !!p && !gone[i]);
    if (phones[1] && left.every((p) => doorOf(p)?.picture().stage === "over")) break;
  }
  const left = phones.filter((p, i): p is ParkPhone => !!p && !gone[i]);
  out.end = left.every((p) => doorOf(p)?.picture().stage === "over") ? "over" : `at ${left.map((p) => doorOf(p)?.picture().score.join("-") ?? "no game").join(" | ")}`;
  const scores = left.map((p) => doorOf(p)?.picture().score.join("-") ?? "none");
  out.same = left.length < 2 ? "-" : scores[0] === scores[1] ? "same" : `APART ${scores.join(" vs ")}`;
  out.note = `drawn jumps over 1 ft ${jumps} of ${pictures} (biggest ${(biggest * 3).toFixed(1)} ft), roles ${hosts}, mended ${mended}, scores differed ${apart} of ${checked} looks, most behind ${Math.round(frozen * F)} ms`;
  return out;
}

const which = (process.argv[2] ?? "lot") as "lot" | "mates" | "five";
const mode = process.argv[3] ?? "lines";
const run = (ms: number, lost: number, t: Trouble) => {
  const seeds = which === "five" ? [5] : [3, 4, 5];
  const rs = seeds.map((seed) => (which === "five" ? five(seed, ms, lost, t) : small(which, seed, ms, lost, t)));
  const shown = rs.flatMap((r) => r.shown);
  const uniq = (k: "end" | "same" | "note") => [...new Set(rs.map((r) => r[k]))].filter(Boolean).join(" ; ");
  console.log(`${which} ${String(ms).padStart(3)} ms ${String(lost * 100).padStart(1)}% ${t.name}: ${uniq("end")} ${uniq("same")} | shown ${pct(shown, 0.5)} ms (95%: ${pct(shown, 0.95)}) | stall ${Math.round(Math.max(...rs.map((r) => r.stall)))} ms | ${Math.round(Math.max(...rs.map((r) => r.secs)))} s | ${uniq("note")}`);
};
if (mode === "lines") for (const ms of [30, 80, 150, 250]) for (const lost of [0, 0.02, 0.05]) run(ms, lost, CLEAN);
else for (const t of BREAKS) run(80, 0.02, t);
