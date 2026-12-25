/**
 * Arcade football over a rough line, whole matches between two equal people, through the real messages (needs a branch with play/people.ts
 * and hostView):   bun scripts/gameday/lag-foot.ts <first match> <seconds> <file>     then: ... show <file>
 * As online-match.tsx sends it: a picture every 125 ms and at once for a new cue (20 a second at most), a turn of the stick at once and a held one every
 * 140 ms (net.ts stickOut), buttons at once and once only. Delay each way is 60 to 140% of the figure, one message in twenty another 150 ms late, never out of order.
 * Lost messages: pictures and presses. The match's own messages (the call, the down, the score) always arrive here.
 * The far person is seat 1 and plays on the mirror; the near one on the host's own, late picture. Both only see their own screen.
 * Every match is played twice: seats' first possession and people's dice swapped (start from an even number). (Mirrored matches and the
 * calls of `a5dae25` by the football chat.)
 * ONLY=75,0 plays that line alone.
 */
import { appendFileSync, readFileSync } from "node:fs";
import { makeRng, mixSeed } from "../../src/lib/games/rng";
import { autoDepth, lineupFrom } from "../../src/lib/rebuild/depth";
import { graceFor, hearLag, newLag, nextLate } from "../../src/lib/rebuild/play/arcade";
import { ALL_PLAYS, callFor, type Play } from "../../src/lib/rebuild/play/design";
import { applyDown, applyFourth, applyTryKick, arcadeOf, tryOptions, DEFAULT_RULES, downSeed, fieldGoal, newMatch } from "../../src/lib/rebuild/play/match";
import { acceptInput, applySnapshot, hostView, lateBy, makeMirror, snapshotOf, stickOut } from "../../src/lib/rebuild/play/net";
import { Person } from "../../src/lib/rebuild/play/people";
import { PlaySim } from "../../src/lib/rebuild/play/sim";
import { newSave, rosterOf } from "../../src/lib/rebuild/season";
/* eslint-disable @typescript-eslint/no-explicit-any */
const [from = "1", secs = "8", file = ""] = process.argv.slice(2);
/**
 * WHY=1: what being the far phone costs with no delay at all, one difference at a time (shown as the delay's number):
 *   0 = no line: both on the down itself (this one has to come out even, or the test is wrong) · 1 = far phone, a picture and his stick
 *   every step · 2 = and the stick as the app sends it · 3 = and a picture only every 125 ms, as it is.
 */
const WHY = process.env["WHY"] === "1";
const LINES: [ms: number, lost: number][] = WHY ? [[0, 0], [1, 0], [2, 0], [3, 0]] : ([[0, 0], [75, 0], [75, 0.02], [150, 0], [150, 0.02]] as [number, number][]).filter(([ms, lost]) => !process.env["ONLY"] || process.env["ONLY"] === `${ms},${lost}`);
const pct = (a: number, b: number) => (b ? `${Math.round((100 * a) / b)}%` : "-");
if (from === "show") {
  const all = readFileSync(secs, "utf8").trim().split("\n").map((l) => JSON.parse(l));
  const out: any[] = [], press: any[] = [], odd: any[] = [];
  for (const [ms, lost] of LINES) {
    const g = all.filter((x) => x.ms === ms && x.lost === lost);
    const w = g.reduce((a, x) => a + (x.score[1] > x.score[0] ? 1 : x.score[1] === x.score[0] ? 0.5 : 0), 0) / g.length;
    const sum = (f: (x: any) => number) => g.reduce((a, x) => a + f(x), 0);
    out.push({ "each way": ms, lost: pct(lost, 1), matches: g.length, "far wins (draw = half)": `${Math.round(w * 100)}% ±${Math.round(196 * Math.sqrt((w * (1 - w)) / g.length))}`, "points near / far": `${(sum((x) => x.score[0]) / g.length).toFixed(1)} / ${(sum((x) => x.score[1]) / g.length).toFixed(1)}`, downs: sum((x) => x.downs) });
    for (const k of ["grab", "swat", "pick"]) for (const s of [0, 1]) {
      const t = (f: string) => sum((x) => x.press[s][k][f]);
      press.push({ "each way": ms, lost: pct(lost, 1), press: k, who: s ? "far" : "near", pressed: t("n"), "never arrived": pct(t("gone"), t("n")), "too late, ball down": pct(t("after"), t("n")), "refused for another reason": pct(t("no"), t("n")), "arrived after the whistle": pct(t("n") - t("gone") - t("after") - t("no") - t("ok"), t("n")), counted: pct(t("ok"), t("n")), perfect: k === "grab" ? pct(t("perfect"), t("n")) : "" });
    }
    odd.push({ "each way": ms, lost: pct(lost, 1), downs: sum((x) => x.downs), "snaps pressed again": sum((x) => x.resnap), "never ended": sum((x) => x.stuck), "end never shown": sum((x) => x.noend), "men jumping, per 100 downs far": (sum((x) => x.jump[1]) / sum((x) => x.downs) * 100).toFixed(1), near: (sum((x) => x.jump[0]) / sum((x) => x.downs) * 100).toFixed(1), "longest wait for a picture": `${Math.max(...g.map((x) => x.quiet))} ms`, "waits over 400 ms, per 100 downs": (sum((x) => x.waits) / sum((x) => x.downs) * 100).toFixed(1), "pictures a second": (sum((x) => x.pics) / sum((x) => x.secs)).toFixed(1), "host late (steps)": (sum((x) => x.lateSum) / sum((x) => x.downs)).toFixed(1) });
  }
  console.table(out); console.table(press); console.table(odd);
  process.exit(0);
}
const save = newSave(JSON.parse(readFileSync("public/rebuild-data/nfl.v7.json", "utf8")), 6, 0, 3);
const L = Array.from({ length: 32 }, (_, t) => lineupFrom(autoDepth(rosterOf(save, t)), rosterOf(save, t)));
const STICKS = new Set(["moveQb", "steerRun", "steerDir", "moveDef"]);
/** What a person counts by is his own time, not the number on the last picture. (What he presses runs on the game's: hence the bind.) */
const own = (sim: any, c: { n: number; t: number }) => new Proxy(sim, { get: (t, p) => (p === "tick" ? c.n : p === "t" ? c.t : typeof t[p] === "function" ? t[p].bind(t) : t[p]), set: (t, p, v) => ((t[p] = v), true) });
const end = Date.now() + Number(secs) * 1000;
let done = 0;
for (let g = Number(from); Date.now() < end; g++) {
  const round: string[] = [];
  for (const [ms, lost] of LINES) {
    const why = WHY ? ms : 3, wire = WHY ? 0 : ms;
    const m = newMatch(mixSeed(5, `rough${g >> 1}`), { ...DEFAULT_RULES, arcade: true } as any) as any;
    const who = [new Person("good", makeRng(mixSeed(g >> 1, g & 1 ? "far" : "near"))), new Person("good", makeRng(mixSeed(g >> 1, g & 1 ? "near" : "far")))] as any[];
    const team = L[(g >> 1) % 32]!;
    // Every match twice: the second time the other seat starts with the ball and each person has the other's dice.
    if (g & 1) m.poss = m.poss ? 0 : 1;
    const r = makeRng(mixSeed(g, `line${ms}${lost}`));
    let farLag = newLag(), late = 0, clock = 0;
    const none = () => ({ grab: { n: 0, gone: 0, after: 0, no: 0, ok: 0, perfect: 0 }, swat: { n: 0, gone: 0, after: 0, no: 0, ok: 0 }, pick: { n: 0, gone: 0, after: 0, no: 0, ok: 0 } }) as any;
    const o = { g, ms, lost, score: [0, 0], downs: 0, press: [none(), none()], resnap: 0, stuck: 0, noend: 0, jump: [0, 0], quiet: 0, waits: 0, pics: 0, secs: 0, lateSum: 0 };
    const line = () => { const q: [number, string][] = []; let last = 0; return { send(x: unknown, safe = false) { if (!safe && r.next() < lost) return false; const d = wire * (0.6 + r.next() * 0.8) + (wire && r.next() < 0.05 ? 150 : 0); last = Math.max(last, clock + (d * 60) / 1000); q.push([last, JSON.stringify(x)]); return true; }, take() { const l: any[] = []; while (q[0] && q[0][0] <= clock) l.push(JSON.parse(q.shift()![1])); return l; }, clear() { q.length = 0; } }; };
    const down = line(), up = line();
    while (!m.over) {
      const off = m.poss as 0 | 1;
      if (m.tryFor && !who[off].goesForTwo(m.score[off] - m.score[off ? 0 : 1], m.drive >= m.drives * 2 - 2, "yes")) { applyTryKick(m); continue; }
      if (!m.tryFor && m.down === 4 && !(m.togo <= 1 && m.yl > 45)) { applyFourth(m, fieldGoal(m.yl).dist <= 52 ? "fg" : "punt"); continue; }
      const [po, pd] = [who[off], who[off === 0 ? 1 : 0]];
      po.newDown(); pd.newDown(); down.clear(); up.clear();
      const at = { down: m.down, togo: m.togo, yl: m.yl, off: team };
      const play = po.callPlay({ ...at, history: m.recent[off], look: null, def: team }) as Play;
      const look = pd.callLook(at);
      late = why === 0 ? 0 : nextLate(late, farLag.avg);
      const arcade = { ...arcadeOf(m), ...(why === 0 ? {} : { grace: graceFor(farLag.avg, farLag.dev), near: late / 60, far: off === 1 ? "o" : "d" }) };
      const opt = (p: Play): any => ({ off: team, def: team, play: p, call: callFor(p), look, los: m.yl, rng: makeRng(downSeed(m)), seen: m.recent[off], ...tryOptions(m), arcade: { ...arcade } });
      const real = new PlaySim(opt(play)) as any;
      real.control(real.at("d", "LB1").id);
      o.lateSum += late;
      const pend: string[] = [];
      const near: any = late > 0 ? hostView(real, off === 0 ? "o" : "d", late, (e) => pend.push(...e)) : real;
      const out = stickOut((i) => { const c = count(1, i); if (c) c.n++; if (!up.send(i) && c) c.gone++; });
      let owner = -1;
      const count = (s: 0 | 1, i: any[]) => { const k = i[0] === "grab" ? "grab" : i[0] === "playBall" ? (Number(i[1]) ? "pick" : "swat") : i[0] === "swat" ? "swat" : ""; return k ? o.press[s][k] : null; };
      const sendIn = (i: any[]) => {
        if (why > 1) return void out.push(i as any, (clock * 1000) / 60, true);
        const c = count(1, i);
        if (c) c.n++;
        up.send(i);
      };
      const far = why === 0 ? real : (makeMirror(opt(off === 1 ? play : (ALL_PLAYS[0] as Play)), sendIn as any) as any);
      // What becomes of each timed press, where the down is run.
      let grabbed = -1;
      for (const f of ["grab", "playBall"] as const) {
        const f0 = (PlaySim.prototype as any)[f];
        real[f] = (...a: any[]) => {
          const s = owner as 0 | 1, c = count(s, [f, ...a]), up_ = !!real.ball.air, ok = f0.apply(real, a);
          if (c) { if (s === 0) c.n++; if (ok) (c.ok++, f === "grab" && (grabbed = s)); else if (!up_) c.after++; else c.no++; }
          return ok;
        };
      }
      if (off === 0) (real.heat.o >= 1 && po.fires(m.down, m.yl) && real.igniteO?.()), real.heat.d >= 1 && pd.fires(m.down, m.yl) && far.igniteD?.();
      else (real.heat.d >= 1 && pd.fires(m.down, m.yl) && real.igniteD?.()), real.heat.o >= 1 && po.fires(m.down, m.yl) && far.igniteO?.();
      const cl = [{ n: 0, t: 0 }, { n: 0, t: 0 }];
      const see = [own(near, cl[0]!), own(far, cl[1]!)];
      const was: Float64Array[] = [];
      let sentAt = -99, key = "", heard = clock, snapAt = -999, stickAt = clock, over = -1, i = 0;
      for (; i < 60 * 40; i++, clock++) {
        for (const x of up.take()) if (real.result) { const by = lateBy(real, x, (i - over) / 60); if (by !== null) farLag = hearLag(farLag, by); } else { owner = 1; acceptInput(real, off === 1 ? "o" : "d", x); owner = 0; if (real.farLag != null) (farLag = hearLag(farLag, real.farLag)), (real.farLag = null); }
        for (const s of down.take()) { if (far !== real) applySnapshot(far, s); o.pics++; const w = ((clock - heard) * 1000) / 60; if (far.phase !== "pre" && real.t > 0.3) { o.quiet = Math.max(o.quiet, Math.round(w)); if (w > 400) o.waits++; } heard = clock; }
        if (far !== real) far.events.splice(0);
        // The snap: pressed once, and again if a second later nothing has happened on his screen.
        const osee = off === 0 ? near : far;
        if (osee.phase === "pre" && clock - snapAt > 60 + (wire * 2 * 60) / 1000) { if (snapAt > 0) o.resnap++; snapAt = clock; owner = off; osee.snap(); }
        const turn = i & 1 ? [0, 1] : [1, 0];
        for (const s of turn) {
          const v = s ? far : near, c = cl[s]!;
          c.n++;
          if (v.phase !== "pre") c.t = Math.abs(v.t - c.t) > 0.35 ? v.t : c.t + 1 / 60;
          if (v.phase === "pre" || v.result) continue;
          owner = s;
          who[s].play(see[s], (s === off ? "o" : "d"));
        }
        owner = 0;
        if (!real.result) near.step(1 / 60); else if (near !== real) near.step(1 / 60);
        if (near === real) pend.push(...real.events.splice(0)); else near.events.splice(0);
        for (const e of pend) if (e === "snag:perfect" && grabbed >= 0) (o.press[grabbed].grab.perfect++, (grabbed = -1));
        if (i % 2 === 0) out.tick((clock * 1000) / 60, true);
        const k = `${real.phase}|${real.duel?.id}|${real.duel?.how}|${real.cue}|${real.eyes}|${real.lockedBy?.id}|${!!real.rusher}`;
        const gap = clock - sentAt;
        if (over < 0 && (gap > (why < 3 ? 0.5 : 7.5) || (k !== key && (gap > 3 || (real.phase === "air" && !key.startsWith("air|")))) || real.result)) { key = k; sentAt = clock; down.send(snapshotOf(real, off === 1 ? "o" : "d", pend.splice(0))); }
        if (far !== real) far.step(1 / 60);
        for (const s of [0, 1]) {
          const e = (s ? far : near).ents, w = was[s];
          if (w && (s ? far : near).phase !== "pre" && i > 40) for (let j = 0; j < e.length; j++) if (Math.hypot(e[j].x - w[j * 2]!, e[j].y - w[j * 2 + 1]!) > 0.9) o.jump[s]!++;
          was[s] = Float64Array.from(e.flatMap((x: any) => [x.x, x.y]));
        }
        if (real.result && over < 0) (over = i), down.send(snapshotOf(real, off === 1 ? "o" : "d", pend.splice(0)));
        if (over >= 0 && i - over > 60 + (wire * 60) / 1000) break;
      }
      if (!real.result) o.stuck++;
      else if (!far.result) o.noend++;
      o.downs++;
      o.secs += i / 60;
      const res = real.result ?? { kind: "away", yards: 0, air: 0, td: false, note: "" };
      applyDown(m, res, play.id);
      pd.remember(res, play.kind === "run", look);
    }
    o.score = [m.score[0], m.score[1]];
    round.push(JSON.stringify(o));
  }
  if (file) appendFileSync(file, round.join("\n") + "\n");
  done++;
}
console.log(`${done} rounds of ${LINES.length} matches from ${from}`);
