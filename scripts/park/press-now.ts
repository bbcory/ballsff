/**
 * Park online, a count only: if a friend's own shot, pass and steal BEGAN on his own phone in the picture of the press,
 * how often would the game's word say otherwise when it comes?
 *
 *   bun scripts/park/press-now.ts [games=4] [seconds=900]
 *
 * The real three-man game over the pretend line (net/table.ts), every thumb a good player's, looking only at its own
 * phone. At every press on a phone that isn't running the game: what that phone's own picture says would happen (he
 * holds the ball and is free: the shot begins; he holds it: the pass leaves; he is defending: he reaches), and then what
 * the running phone's game really did with that press when it got there.
 */
import { IN } from "../../src/lib/rebuild/nba/play/sim";
import { parkBench, Table } from "../../src/lib/park/net/table";
import { testSquad } from "../../src/lib/park/game/teams";
const GAMES = Number(process.argv[2] ?? 4), SECONDS = Number(process.argv[3] ?? 900);
type Guess = { at: number; seat: number; code: number; does: boolean; kind: string; to: number; why: string; used?: boolean };
type Word = { at: number; seat: number; code: number; did: boolean; kind: string; to: number; why: string; used?: boolean };
const pct = (a: number, b: number) => (b ? `${((100 * a) / b).toFixed(1)}%` : "-");
for (const ms of [30, 60, 100, 150]) {
  const guesses: Guess[] = [], words: Word[] = [];
  let secs = 0;
  for (let seed = 31; seed < 31 + GAMES; seed++) {
    const t: any = new Table({ seed, people: [0, 1, 2], bench: parkBench({ seed, squad: testSquad(), seats: [0, 1, 2], foe: "sunday" }), ms, lost: 0.03 });
    const g0 = guesses.length, w0 = words.length;
    t.run(SECONDS, () => {
      for (const seat of [0, 1, 2]) {
        const p = t.phone(seat);
        if (!p) continue;
        // The far phone: what its own picture says the press would do.
        if (!p.__seen) {
          p.__seen = true;
          const press = p.press.bind(p);
          p.press = (b: [number, number, number]) => {
            // (Only a press the phone takes: the same button again within a tenth of a second is none.)
            const no = p.pressNo;
            press(b);
            if (p.pressNo === no) return;
            if (p.role !== "host" && p.copy && (b[0] === IN.shootDown || b[0] === IN.pass || b[0] === IN.steal)) {
              const c = p.copy, sim = c.sim, me = c.man();
              if (me) {
                const has = sim.ball.state === "held" && sim.ball.holder === me.i, live = sim.phase === "live" && !c.checking;
                let does = false, kind = "", to = -1, why = "", dist = 0, speed = 0;
                if (b[0] === IN.shootDown) {
                  does = live && has && me.act === "idle" && (!sim.park || sim.park.clear);
                  why = !live ? "dead ball" : !has ? "not his ball" : me.act !== "idle" ? "busy" : "not cleared";
                  // (BACK=1: guessed from where the game last had him, not from where he is drawn ahead.)
                  if (does) try {
                    const o = process.env.BACK ? (c as any).off as [number, number] : [0, 0];
                    [me.x, me.y] = [me.x - o[0], me.y - o[1]];
                    const r = sim.peek(me); kind = r.kind; dist = r.dist; speed = Math.hypot(me.vx, me.vy);
                    [me.x, me.y] = [me.x + o[0], me.y + o[1]];
                  } catch { kind = "?"; }
                } else if (b[0] === IN.pass) {
                  does = live && has;
                  why = !live ? "dead ball" : "not his ball";
                  if (does) try { to = (sim.ents[b[1]]?.side === me.side && b[1] !== me.i ? sim.ents[b[1]] : sim.passTarget(me))?.i ?? -1; } catch { to = -1; }
                } else {
                  // (His phone knows when he last reached: he can't again for 46 steps.)
                  does = live && me.side === 1 && me.stun <= 0 && me.jump <= 0 && t.now - (p.__reached ?? -1e9) > (46 * 1000) / 60;
                  if (does) p.__reached = t.now;
                  why = !live ? "dead ball" : me.side !== 1 ? "not defending" : "busy";
                }
                guesses.push({ at: t.now, seat, code: b[0], does, kind, to, why, dist, speed } as any);
              }
            }
          };
        }
        // The running phone: what its game really did with each press.
        const g = p.role === "host" ? p.game?.g : null;
        if (g && !g.__seen) {
          g.__seen = true;
          const apply = g.apply.bind(g);
          g.apply = (inp: [number, number, number, number, number]) => {
            const [, s, code] = inp;
            if (s === seat || (code !== IN.shootDown && code !== IN.pass && code !== IN.steal)) return apply(inp);
            const sim = g.sim, me = g.manOf(s);
            if (!me) return apply(inp);
            const was = { act: me.act, has: sim.ball.state === "held" && sim.ball.holder === me.i, rcd: me.rcd, stun: me.stun, side: me.side, live: sim.phase === "live" && !sim.park?.check, clear: !sim.park || sim.park.clear, down: me.down, jump: me.jump };
            apply(inp);
            let did = false, kind = "", to = -1, why = "";
            if (code === IN.shootDown) {
              did = was.act === "idle" && me.act === "shoot" && !!me.shot;
              kind = did ? me.shot.kind : "";
              why = !was.live ? "dead ball" : !was.has ? "not his ball" : was.act !== "idle" ? "busy" : !was.clear ? "not cleared" : "other";
            } else if (code === IN.pass) {
              did = was.has && !(sim.ball.state === "held" && sim.ball.holder === me.i);
              to = did ? sim.ball.to : -1;
              why = !was.live ? "dead ball" : !was.has ? "not his ball" : "other";
            } else {
              did = was.side === 1 && (me.rcd !== was.rcd || me.stun !== was.stun || me.down !== was.down || me.jump !== was.jump);
              why = !was.live ? "dead ball" : was.side !== 1 ? "not defending" : "busy";
            }
            words.push({ at: t.now, seat: s, code, did, kind, to, why });
          };
        }
      }
    });
    secs += t.now / 1000;
    void g0; void w0;
  }
  // Each press with the word about it: the first of the same button from the same seat after it.
  for (const q of guesses) {
    const w = words.find((x) => !x.used && x.seat === q.seat && x.code === q.code && x.at >= q.at && x.at < q.at + 1200);
    if (w) (w.used = true), ((q as any).w = w);
  }
  const line = (name: string, code: number) => {
    const all = guesses.filter((q) => q.code === code), heard = all.filter((q: any) => q.w), begun = heard.filter((q) => q.does);
    const back = begun.filter((q: any) => !q.w.did), late = heard.filter((q: any) => !q.does && q.w.did);
    const whys = new Map<string, number>();
    for (const q of back as any[]) whys.set(q.w.why, (whys.get(q.w.why) ?? 0) + 1);
    const other = code === IN.shootDown ? begun.filter((q: any) => q.w.did && q.w.kind !== q.kind).length : code === IN.pass ? begun.filter((q: any) => q.w.did && q.to >= 0 && q.w.to !== q.to).length : 0;
    const wait = heard.length ? Math.round(heard.reduce((a, q: any) => a + q.w.at - q.at, 0) / heard.length) : 0;
    const pairs = new Map<string, number>();
    if (code === IN.shootDown) for (const q of begun as any[]) if (q.w.did && q.w.kind !== q.kind) pairs.set(`${q.kind} became ${q.w.kind}`, (pairs.get(`${q.kind} became ${q.w.kind}`) ?? 0) + 1);
    if (code === IN.shootDown) for (const [lo, hi] of [[0, 6], [6, 9], [9, 12], [12, 16], [16, 99]]) { const inb = (begun as any[]).filter((q) => q.w.did && q.dist >= lo! && q.dist < hi!); console.log(`    ${lo}-${hi} ft: ${inb.length} shots, another kind ${inb.filter((q) => q.w.kind !== q.kind).length} | guessed ${['jumper','layup','dunk'].map((k) => `${k} ${inb.filter((q) => q.kind === k).length} (wrong ${inb.filter((q) => q.kind === k && q.w.kind !== k).length})`).join(', ')}`); }
    if (pairs.size) console.log(`    (${[...pairs].map(([k, v]) => `${k} ${v}`).join(", ")})`);
    return `  ${name}: ${all.length} presses (${all.length - heard.length} never got there) | begun at once on his phone ${begun.length} | TAKEN BACK ${back.length} = ${pct(back.length, begun.length)} of them (${[...whys].map(([k, v]) => `${k} ${v}`).join(", ") || "none"}) | ${code === IN.shootDown ? "another kind of shot" : code === IN.pass ? "to another man" : "-"} ${other} = ${pct(other, begun.length)} | not begun on his phone but the game did it ${late.length} | press to the game ${wait} ms`;
  };
  console.log(`${ms} ms each way, ${GAMES} games, ${Math.round(secs / 60)} minutes\n${line("SHOT", IN.shootDown)}\n${line("PASS", IN.pass)}\n${line("STEAL", IN.steal)}`);
}
