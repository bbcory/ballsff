/**
 * Park online, the second phone for batch 6: two and three pretend phones in basketball's Park (three friends against the
 * computer) on main as it is after batch 6. What a friend's phone is told of the new things, counted.
 *
 *   bun scripts/park/batch6.ts table [games=8]     the table's own check on every line, and every basket's word and kind on both phones
 *   bun scripts/park/batch6.ts swipe [games=8]     a second swipe made in the middle of a dribble move, the maker against a friend
 *   bun scripts/park/batch6.ts dunk  [games=8]     the 1.1 s after a dunk: how long the check lasts on each phone, and a friend's tap
 *   bun scripts/park/batch6.ts held  [games=6]     a phone that stands still for a second, or misses one: does it run apart
 */
import { canMove } from "../../src/components/rebuild/nba/gameday/thumb";
import { testSquad } from "../../src/lib/park/game/teams";
import { parkBench, Table, type Bench } from "../../src/lib/park/net/table";
import type { SquadCopy, SquadGame } from "../../src/lib/park/net/park-kit";
import { IN, MOVES, type Ev, type HoopSim } from "../../src/lib/rebuild/nba/play/sim";

const [WHAT = "table", N = "8"] = process.argv.slice(2);
const GAMES = Number(N);
const LINES = [30, 60, 100, 150];
const setup = (seed: number) => ({ seed, squad: testSquad(), seats: [0, 1, 2], foe: "sunday" as const });
// (Who runs the game goes round with the seed, so every man is the maker's in a third of the games.)
const LINE = [[0, 1, 2], [1, 2, 0], [2, 0, 1]];
const table = (seed: number, ms: number, bench: Bench = parkBench(setup(seed))) => new Table({ seed, people: LINE[seed % 3]!, bench, ms, lost: 0.03 });
const hostOf = (t: Table) => t.hosts()[0];
const pct = (a: number, b: number) => (b ? `${((100 * a) / b).toFixed(1)}%` : "-");
const mid = (v: number[]) => (v.length ? [...v].sort((a, b) => a - b)[v.length >> 1]! : NaN);
const top = (v: number[], q = 0.95) => (v.length ? [...v].sort((a, b) => a - b)[Math.min(v.length - 1, Math.floor(v.length * q))]! : NaN);

if (WHAT === "table")
  for (const ms of LINES) {
    let checked = 0, wrong = 0, makes = 0, same = 0, perfect = 0, trail = 0, trailHost = 0, over = 0;
    for (let seed = 61; seed < 61 + GAMES; seed++) {
      const t = table(seed, ms);
      const seenAt = new Map<SquadCopy, number>();
      let hostSeen = 0;
      const hostMakes: string[] = [], farMakes = new Map<number, string[]>();
      const word = (ev: Ev) => (ev.k === "make" ? `${ev.n}:${ev.e}:${ev.pts}:${ev.kind}:${ev.call ?? ""}:${ev.swish ? 1 : 0}` : ev.k === "release" ? `${ev.n}:${ev.e}:r:${ev.perfect ? 1 : 0}` : "");
      const each = () => {
        const h = hostOf(t);
        if (h?.game) {
          const g = h.game as SquadGame;
          for (; hostSeen < g.events.length; hostSeen++) {
            const ev = g.events[hostSeen]!;
            if (ev.k === "make" || ev.k === "release") hostMakes.push(word(ev));
            if (ev.k === "release" && ev.perfect) perfect++, (trailHost += g.g.sim.ball.fl?.perfect ? 1 : 0);
          }
        }
        for (const seat of [0, 1, 2]) {
          const p = t.phone(seat);
          if (!p || p.role === "host" || !p.copy) continue;
          const c = p.copy as SquadCopy;
          let k = seenAt.get(c) ?? c.sim.events.length;
          for (; k < c.sim.events.length; k++) {
            const ev = c.sim.events[k]!;
            if (ev.k === "make" || ev.k === "release") (farMakes.get(seat) ?? farMakes.set(seat, []).get(seat)!).push(word(ev));
            // (What the court asks when it hears of the release: is the ball in the air a perfect one?)
            if (ev.k === "release" && ev.perfect && c.sim.ball.fl?.perfect) trail++;
          }
          seenAt.set(c, k);
        }
      };
      t.run(900, each);
      checked += t.checked;
      wrong += t.wrong;
      for (let k = 0; k < 30; k++) (t.frame(), each());
      for (const [, list] of farMakes) {
        const have = new Set(list);
        for (const w of hostMakes) (makes++, have.has(w) ? same++ : 0);
      }
      over += t.results().every((r) => r.over) ? 1 : 0;
    }
    console.log(`${ms} ms each way, ${GAMES} games (${over} played out) | pictures checked ${checked}, ball or score WRONG ${wrong} | baskets and releases as the game had them, heard word for word on the far phones ${same} of ${makes} | perfect releases ${perfect}: the ball in the air knew it on the game's phone ${trailHost}, on the two far phones ${trail} of ${perfect * 2}`);
  }

if (WHAT === "swipe")
  for (const ms of LINES)
    for (const twice of [false, true]) {
      // One seat at a time does this: with the ball and free to, a move, and 100 ms later (in the middle of it) a second
      // swipe: another kind, or the same one again. The second is kept as the screen keeps it (thumb.ts `canMove`, 500 ms)
      // and pressed when the man it looks at says he can.
      const out = { maker: { tries: 0, done: 0, gap: [] as number[], strip: 0 }, friend: { tries: 0, done: 0, gap: [] as number[], strip: 0 } };
      for (let seed = 61; seed < 61 + GAMES; seed++) {
        const base = parkBench(setup(seed));
        const tests: { seat: number; who: "maker" | "friend"; man: number; n0: number; at: number; t2: number; kept: number; k2: number; sent: boolean; ev0: number }[] = [];
        let tRef: Table | null = null;
        const bench: Bench = {
          ...base,
          thumb(seat, phone, view, rng, count) {
            const inner = base.thumb(seat, phone, view, rng, count);
            const hosting = phone.role === "host";
            const sim: HoopSim = hosting ? (view as SquadGame).g.sim : (view as SquadCopy).sim;
            const man = () => (hosting ? (view as SquadGame).g.manOf(seat) : (view as SquadCopy).man());
            let mine: (typeof tests)[number] | null = null;
            let rest = 0;
            return () => {
              const t = tRef!;
              const me = man();
              if (mine) {
                // (OLD=1: as it was before the far phone was told when its man may move again.)
                if (process.env.OLD && !hosting && me) (me.cd = 0), (me.since2 = 75);
                if (!mine.sent && t.now >= mine.t2) {
                  if (t.now > mine.t2 + 500) mine.sent = true;
                  else if (me && sim.ball.holder === me.i && me.act === "idle" && canMove(sim, me, MOVES[mine.k2 - 1])) (phone.press([IN.move, mine.k2, 1]), (mine.sent = true), (mine.kept = t.now - mine.t2));
                }
                if (t.now > mine.at + 1200) (mine = null), (rest = t.now + 2500);
                return;
              }
              if (me && t.now > rest && sim.phase === "live" && sim.ball.state === "held" && sim.ball.holder === me.i && me.act === "idle" && !me.shot && me.mv <= 0 && me.cd <= 0 && sim.park?.clear && !(view as SquadCopy).checking && rng.next() < 0.03) {
                const h = hostOf(t);
                if (!h?.game) return inner();
                const k1 = 2; // a crossover
                phone.press([IN.move, k1, 1]);
                mine = { seat, who: hosting ? "maker" : "friend", man: me.i, n0: (h.game as SquadGame).n, at: t.now, t2: t.now + 100, kept: -1, k2: twice ? k1 : 6, sent: false, ev0: (h.game as SquadGame).events.length };
                tests.push(mine);
                return;
              }
              inner();
            };
          },
        };
        const t = (tRef = table(seed, ms, bench));
        t.run(600);
        const g = hostOf(t)?.game as SquadGame | undefined;
        if (!g) continue;
        for (const x of tests) {
          const evs = g.events.slice(x.ev0).filter((e) => e.n <= x.n0 + 90);
          const moves = evs.filter((e) => e.k === "move" && e.e === x.man);
          if (moves.length < 1) continue; // the first never came about (he had lost the ball by then)
          const o = out[x.who];
          o.tries++;
          if (moves.length >= 2) (o.done++, o.gap.push(((moves[1]!.n - moves[0]!.n) / 60) * 1000));
          if (evs.some((e) => e.k === "steal" && e.e === x.man && e.how === "strip")) o.strip++;
        }
      }
      const say = (o: (typeof out)["maker"]) => `${o.tries} tries, second move made ${o.done} = ${pct(o.done, o.tries)}, it came ${Math.round(mid(o.gap))} ms after the first (95 in 100 within ${Math.round(top(o.gap))}), ball stripped in between ${o.strip} = ${pct(o.strip, o.tries)}`;
      console.log(`${ms} ms each way, second swipe ${twice ? "THE SAME MOVE AGAIN" : "another move"}\n   maker : ${say(out.maker)}\n   friend: ${say(out.friend)}`);
    }

if (WHAT === "dunk")
  for (const ms of LINES) {
    // Every thumb keeps still while the ball is checked (any button there is "get on with it"), so a check runs its own length.
    // In the odd games one friend taps a third of a second into the check after a dunk.
    const host = { dunk: [] as number[], other: [] as number[], tapped: [] as number[] }, far = { dunk: [] as number[], other: [] as number[], tapped: [] as number[] };
    const diff: number[] = [];
    let taps = 0;
    for (let seed = 61; seed < 61 + GAMES; seed++) {
      const base = parkBench(setup(seed));
      const bench: Bench = {
        ...base,
        thumb(seat, phone, view, rng, count) {
          const inner = base.thumb(seat, phone, view, rng, count);
          const on = () => (phone.role === "host" ? (view as SquadGame).g.checking : (view as SquadCopy).checking);
          return () => (on() ? undefined : inner());
        },
      };
      const t = table(seed, ms, bench);
      const tap = seed % 2 === 1;
      let hostSeen = 0, lastKind = "", hostFrom = -1, hostKind = "";
      const hostChecks: { from: number; len: number; kind: string }[] = [];
      const farFrom = new Map<number, number>(), tappedAt = new Map<number, number>();
      const farChecks: { from: number; len: number }[] = [];
      t.run(900, () => {
        const h = hostOf(t);
        if (!h?.game) return;
        const g = h.game as SquadGame;
        for (; hostSeen < g.events.length; hostSeen++) {
          const ev = g.events[hostSeen]!;
          if (ev.k === "make") lastKind = ev.kind;
        }
        const on = g.g.checking;
        if (on && hostFrom < 0) (hostFrom = t.now), (hostKind = lastKind);
        if (!on && hostFrom >= 0) (hostChecks.push({ from: hostFrom, len: t.now - hostFrom, kind: hostKind }), (hostFrom = -1));
        for (const seat of [0, 1, 2]) {
          const p = t.phone(seat);
          if (!p || p.role === "host" || !p.copy) continue;
          const c = p.copy as SquadCopy;
          if (c.checking && !farFrom.has(seat)) farFrom.set(seat, t.now);
          if (tap && c.checking && hostKind === "dunk" && hostFrom >= 0 && seat === LINE[seed % 3]![2] && !tappedAt.has(hostFrom) && t.now - farFrom.get(seat)! >= 330) (p.press([IN.steal, 0, 0]), tappedAt.set(hostFrom, t.now), taps++);
          if (!c.checking && farFrom.has(seat)) (farChecks.push({ from: farFrom.get(seat)!, len: t.now - farFrom.get(seat)! }), farFrom.delete(seat));
        }
      });
      for (const c of hostChecks) {
        const k = tappedAt.has(c.from) ? "tapped" : c.kind === "dunk" ? "dunk" : "other";
        host[k].push(c.len);
        for (const f of farChecks) if (Math.abs(f.from - c.from) < 500) (far[k].push(f.len), diff.push(Math.abs(f.len - c.len)));
      }
    }
    const s = (v: number[]) => `${(mid(v) / 1000).toFixed(2)} s (${v.length})`;
    console.log(`${ms} ms each way | the check after a DUNK: on the game's phone ${s(host.dunk)}, on a far phone ${s(far.dunk)} | after any other basket: ${s(host.other)}, far ${s(far.other)} | after a dunk with a friend's tap a third of a second in (${taps} taps): ${s(host.tapped)}, far ${s(far.tapped)} | the same check on a far phone and on the game's differ in length by ${Math.round(mid(diff))} ms (most ${Math.round(Math.max(...diff))})`);
  }

if (WHAT === "held")
  for (const ms of [60, 150])
    for (const who of ["the phone that runs the game stands still 1 s", "a friend's phone stands still 1 s", "a friend's line is gone 1 s (he doesn't know)"] as const) {
      let wrong = 0, checked = 0, two = 0, none = 0, moved = 0, n = 0;
      const back: number[] = [], apart: number[] = [], usual: number[] = [], settle: number[] = [];
      for (let seed = 61; seed < 61 + GAMES; seed++) {
        const t = table(seed, ms);
        const stops = [20, 35, 50, 65, 80];
        let k = 0, until = -1, seat = -1, host0 = -1, right = -1, okAt = -1;
        // How far the far phones' men are from the game's right now (feet, the worst man on any of them).
        const worstNow = () => {
          const g = (hostOf(t)?.game as SquadGame | undefined)?.g.sim;
          let worst = 0;
          if (g) for (const s of [0, 1, 2]) { const p = t.phone(s); if (!p || p.role === "host" || !p.copy) continue; const c = (p.copy as SquadCopy).sim; for (const e of g.ents) worst = Math.max(worst, Math.hypot(e.x - c.ents[e.i]!.x, e.y - c.ents[e.i]!.y)); }
          return worst;
        };
        t.run(100, () => {
          const h = hostOf(t);
          if (t.now > 5000 && t.now < 19000) usual.push(worstNow());
          if (okAt >= 0) {
            // Until the men are no further off than they usually are on this line.
            if (worstNow() <= mid(usual) * 1.5 + 0.5 || t.now - okAt > 3000) (settle.push(t.now - okAt), (okAt = -1));
          }
          if (until < 0 && k < stops.length && t.now >= stops[k]! * 1000 && h) {
            host0 = h.seat;
            seat = who.startsWith("the phone") ? h.seat : [0, 1, 2].find((s) => s !== h.seat)!;
            who.includes("line") ? t.cut(seat, true) : t.sleep(seat, false);
            until = t.now + 1000;
            n++;
          } else if (until >= 0 && t.now >= until && right < 0) {
            who.includes("line") ? t.cut(seat, false) : t.wake(seat);
            right = t.now;
          } else if (right >= 0) {
            // Back when every far phone shows what the game has (the ball's man and the score) from a picture less than 0.3 s old.
            const hh = hostOf(t);
            const ok = hh?.game && [0, 1, 2].every((s) => { const p = t.phone(s); if (!p || p.role === "host") return true; const st = p.state(); return st.k >= 0 && hh.game!.n - st.k < 18; });
            if (ok) {
              back.push(t.now - right);
              // How far the friend's picture of the men is from the game's, a moment after (feet, the worst man).
              apart.push(worstNow());
              okAt = t.now;
              if (hh!.seat !== host0) moved++;
              (until = -1), (right = -1), k++;
            } else if (t.now - right > 8000) (back.push(8000), (until = -1), (right = -1), k++);
          }
        });
        wrong += t.wrong; checked += t.checked; two += t.twoHosts; none += t.noHost;
      }
      console.log(`${ms} ms each way, ${who}, ${n} times | all phones on one fresh picture again after ${Math.round(mid(back))} ms (the slowest ${Math.round(Math.max(...back))}) | at that moment the far phone's men are off the game's by ${mid(apart).toFixed(1)} ft (most ${Math.max(...apart).toFixed(1)}; usual on this line ${mid(usual).toFixed(1)}) and are as near as usual again after ${Math.round(mid(settle))} ms (the slowest ${Math.round(Math.max(...settle))}) | another phone took the game over ${moved} times | pictures checked ${checked}, ball or score WRONG ${wrong} | frames with two phones running it ${two}, with none ${none}`);
    }
