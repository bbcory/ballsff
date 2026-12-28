// Park online: how two phones FEEL over a made-up line. No browser, no service, made-up players.
//   bun scripts/park/feel.ts <way: together|against|football> <table: lines|breaks> [seconds of game]     through light.sh
// The real link (phone.ts), the real games, two pretend phones; delay is one way, a fifth of it uneven. Measured on what each
// phone would draw, every sixtieth of a second.
import { PARK_TEAMS, testSquad } from "../../src/lib/park/game/teams";
import { LotDoor } from "../../src/lib/park/football/lot/door";
import { crew } from "../../src/lib/park/football/people";
import { footCall, footKit, footSnap, footTry, type FootCopy, type FootGame } from "../../src/lib/park/net/foot-kit";
import { parkBench, Table, type Bench } from "../../src/lib/park/net/table";
import type { SquadCopy, SquadGame } from "../../src/lib/park/net/park-kit";
import type { ParkPhone } from "../../src/lib/park/net/phone";
/* eslint-disable @typescript-eslint/no-explicit-any */

const [way = "together", table = "lines", secs = "90"] = process.argv.slice(2);
const FOOT = way === "football";

const guestMan = () => ({ ...crew("Guest", 5)[4]!, id: "guest", n: "Guest" });
type Lot = FootGame<LotDoor>;
const doorOf = (p: ParkPhone) => (p.role === "host" && p.game ? (p.game as Lot).door : (p.copy as FootCopy<LotDoor>).door);

function footBench(seed: number): Bench {
  return {
    kit: () =>
      footKit<LotDoor>((save) =>
        save
          ? LotDoor.load(save as never, undefined, guestMan())
          : new LotDoor("night", seed, undefined, 0, undefined, undefined, false, guestMan()),
      ),
    shows: () => [0, 0, 0],
    thumb(seat, phone, _view, rng, count) {
      const k = seat === 0 ? 0 : 1;
      let last = 0, turn = 0, stick: [number, number] = [0, 0];
      let n = 0;
      return () => {
        n++;
        const pic = doorOf(phone)?.picture();
        if (!pic) return;
        const press = (p: [number, number, number]) => { if (phone.role !== "host") count(); phone.press(p); last = n; };
        if (n - last > 24 && pic.turn === k) {
          if (pic.stage === "call") return press(footCall("deep", true));
          if (pic.stage === "line" && pic.job[k] === "qb") return press(footSnap());
          if (pic.stage === "try") return press(footTry(1));
        }
        if (pic.stage !== "play") return phone.stick(0, 0);
        // A thumb that turns about twice a second and presses something about once a second.
        if (--turn < 0) { turn = 20 + Math.floor(rng.next() * 25); const a = rng.next() * Math.PI * 2; stick = [Math.cos(a), Math.sin(a)]; }
        phone.stick(stick[0], stick[1]);
        if (n - last > 45 && rng.next() < 0.03) press([4, 0, 0]);
      };
    },
  };
}

const foe = PARK_TEAMS[0]!.id;
const others = () => testSquad().map((p, i) => ({ ...p, id: `away${i}`, n: `Away ${i}` }));
function make(seed: number, ms: number, lost: number) {
  const people = way === "together" ? [0, 1] : [0, 3];
  const bench = FOOT
    ? footBench(seed)
    : parkBench(
        way === "together"
          ? ({ seed, squad: testSquad(), seats: [0, 1], foe } as any)
          : ({ seed, squad: testSquad(), seats: [0], foe, away: { squad: others(), seats: [0] } } as any),
      );
  return { people, table: new Table({ seed, people, bench, ms, lost, ...(FOOT ? { hold: 6 } : {}) }) };
}

/** Everybody on the floor as a phone draws it: [x, y] each, and whether play is live. */
function drawn(p: ParkPhone): { men: [number, number][]; ball: [number, number] | null; live: boolean; score: string } | null {
  if (FOOT) {
    const pic = doorOf(p)?.picture();
    if (!pic) return null;
    return { men: pic.men.map((m) => [m[0]!, m[1]!]), ball: pic.ball ? [pic.ball[0]!, pic.ball[1]!] : null, live: pic.stage === "play", score: pic.score.join("-") };
  }
  const sim = p.role === "host" && p.game ? (p.game as SquadGame).g.sim : (p.copy as SquadCopy).sim;
  return { men: sim.ents.map((e) => [e.x, e.y]), ball: [sim.ball.x, sim.ball.y], live: sim.phase === "live", score: `${sim.score[0]}-${sim.score[1]}` };
}
const stepOf = (p: ParkPhone): number => (FOOT ? ((p.copy as any).core?.n ?? -1) : p.state().k);

const mid = (a: number[]) => (a.length ? [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)]! : NaN);
const top = (a: number[], q = 0.95) => (a.length ? [...a].sort((x, y) => x - y)[Math.floor(a.length * q)]! : NaN);
const t = (a: number[]) => (a.length ? `${Math.round(mid(a))}/${Math.round(top(a))}` : "-");

interface Break { seat: "friend" | "maker"; secs: number; at: number }
function run(seed: number, ms: number, lost: number, brk?: Break) {
  const { people, table: T } = make(seed, ms, lost);
  const [h, g] = people as [number, number];
  const host = () => T.phone(h)!, guest = () => T.phone(g)!;
  // Buttons: the friend's to the maker's screen, the maker's to the friend's, the friend's back to his own.
  const friendOther: number[] = [], makerOther: number[] = [], friendOwn: number[] = [];
  let sent: [string, number][] = [];
  const waiting: [number, number][] = [];
  const friendSeen: number[] = [], mine: [number, number][] = [];
  let hostJumps = 0, hostBall = 0, hostWas: ReturnType<typeof drawn> = null;
  let bytes = [0, 0], msgs = [0, 0];
  [h, g].forEach((seat, i) => {
    const phone = T.phone(seat)! as any;
    const wire = phone.wire;
    const send = wire.send.bind(wire);
    wire.send = (c: string, m: unknown) => { bytes[i] += JSON.stringify(m).length; msgs[i]++; send(c, m); };
    const press = phone.press.bind(phone);
    phone.press = (p: number[]) => {
      if (i === 1) sent.push([JSON.stringify(p), T.now]);
      else if (phone.game) waiting.push([phone.game.n + (FOOT ? 6 : 0) + 1, T.now]);
      press(p);
    };
    const lag = phone.copy.lag?.bind(phone.copy);
    phone.copy.lag = (v: number) => { if (i === 1) friendOwn.push(v); lag?.(v); };
  });
  let patched: unknown = null;
  let jumps = 0, ballJumps = 0, liveFrames = 0, worst = 0, stale = 0, longest = 0, gaps = 0, differs = 0, rounds = 0;
  const age: number[] = [];
  let was: ReturnType<typeof drawn> = null;
  let lastK = -1, lastWas = -1, lastHold = -1;
  const seen: string[] = [];
  let after = -1, frozen = 0;
  let backJump = 0;
  const who = brk ? (brk.seat === "friend" ? g : h) : -1;
  T.run(Number(secs), () => {
    if (brk) {
      if (T.now >= brk.at * 1000 && T.now < (brk.at + brk.secs) * 1000) T.cut(who, true);
      else if (T.now >= (brk.at + brk.secs) * 1000 && after < 0) { T.cut(who, false); after = T.now; }
    }
    const H = host(), G = guest();
    if (H.game && H.game !== patched) {
      patched = H.game;
      const game = H.game as any, press = game.press.bind(game);
      game.press = (seat: number, p: number[], late: number) => {
        if (seat === g) {
          const k = JSON.stringify(p);
          sent = sent.filter((s) => T.now - s[1] < 1600);
          const i = sent.findIndex((s) => s[0] === k);
          if (i >= 0) { friendOther.push(T.now - sent[i]![1]); mine.push([game.n + 1, sent[i]![1]]); sent.splice(i, 1); }
        }
        press(seat, p, late);
      };
    }
    if (G.role === "host") return;
    const k = stepOf(G);
    while (waiting.length && k >= waiting[0]![0]) makerOther.push(T.now - waiting.shift()![1]);
    while (mine.length && k >= mine[0]![0]) friendSeen.push(T.now - mine.shift()![1]);
    const now = drawn(G);
    if (!now) return;
    const moved = k !== lastK;
    lastWas = lastK;
    lastK = k;
    if (now.live && was?.live) {
      liveFrames++;
      stale = moved ? 0 : stale + 1000 / 60;
      if (stale > longest) longest = stale;
      if (stale > 250 && stale <= 250 + 1000 / 60) gaps++;
      if (H.game) age.push(((H.game.n - k) / 60) * 1000);
      let big = 0;
      now.men.forEach((m, i) => { const o = was!.men[i]; if (o) big = Math.max(big, Math.hypot(m[0] - o[0], m[1] - o[1])); });
      // Nobody runs more than about 0.5 ft (0.2 yd) a frame: past twice that he has skipped.
      if (big > (FOOT ? 0.6 : 1.2)) jumps++;
      if (process.env["WHY"]) {
        const bd = now.ball && was.ball ? Math.hypot(now.ball[0] - was.ball[0], now.ball[1] - was.ball[1]) : 0;
        if (bd > (FOOT ? 3 : 5) || big > (FOOT ? 0.6 : 1.2)) {
          const sim = FOOT ? null : (G.copy as SquadCopy).sim;
          const c = G.copy as any;
          seen.push(`f${T.frames} ball ${bd.toFixed(1)} man ${big.toFixed(1)} k${lastWas}>${k} ${sim ? `${sim.ball.state} holder ${sim.ball.holder}/${lastHold}` : `told ${c.told?.n} mended ${c.mended} held ${doorOf(G)?.picture()?.ball}`}`);
        }
        lastHold = FOOT ? -1 : (G.copy as SquadCopy).sim.ball.holder;
      }
      if (now.ball && was.ball && Math.hypot(now.ball[0] - was.ball[0], now.ball[1] - was.ball[1]) > (FOOT ? 3 : 5)) ballJumps++;
      worst = Math.max(worst, big);
      if (after >= 0 && T.now - after < 1500) backJump = Math.max(backJump, big);
    } else stale = 0;
    if (brk && T.now >= brk.at * 1000 && !moved) frozen += 1000 / 60;
    else if (brk && moved && T.now > (brk.at + brk.secs) * 1000 && after >= 0) brk = { ...brk, at: 1e9 };
    was = now;
    const s = H.role === "host" && H.game ? drawn(H) : null;
    // The same skips counted on the maker's own screen: what the game does by itself, line or no line.
    if (s?.live && hostWas?.live) {
      if (s.men.some((m, i) => hostWas!.men[i] && Math.hypot(m[0] - hostWas!.men[i]![0], m[1] - hostWas!.men[i]![1]) > (FOOT ? 0.6 : 1.2))) hostJumps++;
      if (s.ball && hostWas.ball && Math.hypot(s.ball[0] - hostWas.ball[0], s.ball[1] - hostWas.ball[1]) > (FOOT ? 3 : 5)) hostBall++;
    }
    hostWas = s;
    if (s && now.score !== s.score) differs += 1000 / 60;
    rounds = Math.max(rounds, G.state().round);
  });
  if (process.env["WHY"]) console.log(seen.slice(0, 40).join("\n"), "\n", seen.length);
  const sec = T.now / 1000;
  const per = liveFrames / 3600 || 1;
  return { friendOther, makerOther, friendOwn: friendSeen, hostJumps: hostJumps / per, hostBall: hostBall / per, age, jumps: jumps / per, ballJumps: ballJumps / per, longest, gaps: gaps / per, differs, down: bytes[0]! / sec, up: bytes[1]! / sec, mdown: msgs[0]! / sec, mup: msgs[1]! / sec, live: liveFrames / 60, worst, frozen, backJump, rounds, ignored: T.phone(g)!.state().ignored };
}

const SEEDS = [3, 11, 27];
const join = <K extends keyof ReturnType<typeof run>>(rs: ReturnType<typeof run>[], k: K) => rs.flatMap((r) => r[k] as number[]);
const avg = (rs: ReturnType<typeof run>[], k: keyof ReturnType<typeof run>) => rs.reduce((a, r) => a + (r[k] as number), 0) / rs.length;
const unit = FOOT ? "yd" : "ft";

if (table === "why") run(3, 30, 0);
else if (table === "lines") {
  console.log(`\n${way}: each line ${SEEDS.length} games of ${secs} s. ms are middle/worst-in-20.`);
  console.log("delay lost | friend's button: on maker's screen, on own | maker's button on friend's | picture age | per live minute: man skips, ball skips, stalls>250ms | longest stall | score differs | KB/s maker, friend (msgs/s) | presses lost");
  for (const ms of [30, 80, 150, 250])
    for (const lost of [0, 0.02, 0.05]) {
      const rs = SEEDS.map((s) => run(s, ms, lost));
      console.log(
        `${ms} ${lost * 100}% | ${t(join(rs, "friendOther"))}, ${t(join(rs, "friendOwn"))} | ${t(join(rs, "makerOther"))} | ${t(join(rs, "age"))} | ${avg(rs, "jumps").toFixed(1)}, ${avg(rs, "ballJumps").toFixed(1)} (maker: ${avg(rs, "hostJumps").toFixed(1)}, ${avg(rs, "hostBall").toFixed(1)}), ${avg(rs, "gaps").toFixed(1)} | ${Math.round(Math.max(...rs.map((r) => r.longest)))} | ${(avg(rs, "differs") / 1000).toFixed(2)} s | ${(avg(rs, "down") / 1000).toFixed(1)}, ${(avg(rs, "up") / 1000).toFixed(1)} (${avg(rs, "mdown").toFixed(1)}, ${avg(rs, "mup").toFixed(1)}) | ${avg(rs, "ignored").toFixed(1)}`,
      );
    }
} else {
  console.log(`\n${way}: a break at 80 ms each way. friend's screen: stood still ms, biggest skip on return (${unit}), new host, score differs.`);
  for (const seat of ["friend", "maker"] as const)
    for (const len of [1, 3]) {
      const rs = [3, 11, 27, 41, 55].map((s) => run(s, 80, 0, { seat, secs: len, at: 20 + (s % 7) }));
      console.log(`${seat}'s line gone ${len} s | stood still ${Math.round(avg(rs, "frozen"))} | skip ${Math.max(...rs.map((r) => r.backJump)).toFixed(1)} | host changes ${Math.max(0, ...rs.map((r) => r.rounds - 1))} | differs ${(avg(rs, "differs") / 1000).toFixed(2)} s | presses lost ${avg(rs, "ignored").toFixed(1)}`);
    }
}
