/**
 * Football career, he is a receiver or a tight end: does his passer see him? Of every pass he is in: is he open, how soon the ball leaves then, is the man it goes to still open, and whom it goes to.
 *   bun scripts/career-nfl/eye.ts <WR|TE> <games> [overall,overall]
 */
import { readFileSync } from "node:fs";
import { blankBuild } from "../../src/lib/career/math";
import type { BuilderTable, CareerPlayer, Ratings } from "../../src/lib/career/contract";
import { autoStep } from "../../src/lib/career/nfl/engine/auto";
import { CareerSession } from "../../src/lib/career/nfl/engine/session";
import { tables } from "../../src/lib/career/nfl/engine/tables";
import { makeRng } from "../../src/lib/games/rng";
import { RATED } from "../../src/lib/rebuild/play/rated";
import { newSave, rosterOf } from "../../src/lib/rebuild/season";
/* eslint-disable @typescript-eslint/no-explicit-any */
const [pos = "WR", games = "10", ovrs = "75,85,97"] = process.argv.slice(2), G = Number(games), t = (tables() as any)[pos] as BuilderTable, attrs = t.groups.flatMap((g) => g.attrs), body = blankBuild(t).body;
RATED.add(pos);
const usual: Ratings = Object.fromEntries(attrs.map((k) => [k, Math.round(t.starters.reduce((s, x) => s + (t.start(x.build, 26)[k] ?? 70), 0) / t.starters.length)]));
const at = (o: number): Ratings => { let best = usual, d = 99; for (let k = -40; k <= 25; k++) { const x = Object.fromEntries(attrs.map((a) => [a, Math.max(40, Math.min(99, usual[a]! + k))])), e = Math.abs(t.overall(x) - o); if (e < d) [best, d] = [x, e]; } return best; };
const man = (r: Ratings): CareerPlayer => ({ id: "me-1", first: "A", last: "B", num: "1", town: "", origin: "", sport: "nfl", pos, age: 26, body, ceil: r, now: r, part: {}, points: 0, breaks: 0, look: {}, gear: {}, badges: {}, loadouts: [[], []], loadout: 0, anims: {}, persona: { me: 0, loud: 0, brand: 0 }, wear: 0 }) as any;
const save = newSave(JSON.parse(readFileSync("public/rebuild-data/nfl.v7.json", "utf8")), 6, 0, 3), team = (x: number) => ({ name: "", ab: save.teams[x]!.ab, c: "", c2: "", ovr: 80, roster: rosterOf(save, x) });
for (const o of ovrs.split(",").map(Number)) {
  const wait: number[] = []; let plays = 0, open = 0, his = 0, opensHis = 0, hisStill = 0, else9 = 0, elseStill = 0, missed = 0, missedCovered = 0, fedHigh = 0, sack = 0;
  const S: Record<string, number> = { tgt: 0, rec: 0, yds: 0, td: 0 };
  for (let i = 0; i < G; i++) {
    const seed = 1 + i, g: any = new CareerSession({ sport: "nfl", mode: "full", level: "pro", seed: 700 + seed, player: man(at(o)), us: team(seed % 32), them: team((seed * 7 + 9) % 32), home: true, role: { starter: true, share: 1 }, trust: 60, chem: 60 } as any), rng = makeRng(seed + 1);
    g.arcade = [0, 0];
    for (let b = g.next(), n = 0; b && n < 400; b = g.next(), n++) {
      const d = b.down, s = d.sim, me = d.me.id, pass = d.job === "skill" && s.o.play.kind === "pass", since = new Map<string, number>(); let was = false, gone = false, fed = (d as any).s?.fed ?? 0;
      for (let k = 0; k < 2400 && !s.result; k++) {
        if (s.phase === "pre") s.snap(); else autoStep(d, 0.7, rng);
        d.step();
        if (!pass || gone) continue;
        if (s.ball.air) {
          gone = true; const to = s.ball.air.to as string, still = (x: string) => s.rings[x] === 2 || (s.open[x] ?? 0) >= 0.55;
          if (to === me) { his++; if (since.has(me)) opensHis++, wait.push(s.t - since.get(me)!); if (still(me)) hisStill++; }
          else { else9++; if (still(to)) elseStill++; if (still(me)) { missed++; if (!still(to)) missedCovered++; if (fed > 1.1) fedHigh++; } }
        } else if (s.phase === "live" && s.t > 0.9) { for (const r of s.targets) if (s.rings[r.id] === 2) since.has(r.id) || since.set(r.id, s.t); else since.delete(r.id); if (since.has(me)) was = true; }
      }
      const p = d.report(), x = p.result; g.done(p);
      if (pass) { plays++; if (was) open++; if (x.kind === "sack") sack++; }
      if (x.target === me && ["pass", "inc", "int"].includes(x.kind)) { S["tgt"]!++; if (x.kind === "pass") (S["rec"]!++, (S["yds"]! += x.yards), (S["td"]! += x.td ? 1 : 0)); }
    }
  }
  const md = wait.sort((a, b) => a - b)[wait.length >> 1] ?? 0, pc = (a: number, b: number) => Math.round((100 * a) / Math.max(1, b)), pg = (k: string) => (S[k]! / G).toFixed(1);
  console.log(`EYE ${pos} ${t.overall(at(o))}: passes ${plays}, open at some moment ${pc(open, plays)} | thrown to him ${pc(his, plays)}: open to thrown ${md.toFixed(2)} s, within 0.6 s ${pc(wait.filter((x) => x <= 0.6).length, wait.length)}, still open ${pc(hisStill, his)} | to others ${pc(else9, plays)}: still open ${pc(elseStill, else9)}; HE was open then ${pc(missed, else9)}, and that other one covered ${pc(missedCovered, else9)}, he had had his share ${pc(fedHigh, missed)} of those | a game played: targets ${pg("tgt")}, catches ${pg("rec")}, yards ${pg("yds")}, TD ${pg("td")} | sacked ${pc(sack, plays)}`);
}
